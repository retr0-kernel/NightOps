import type { ChaosScenario } from './types';
import { verifySignature } from './crypto';
import {
  applyChaos,
  getRegistration,
  getTenantState,
  putRegistration,
  remediateRestart,
  remediateRollback,
} from './state';
import { forwardAlert } from './alerts';
import { buildA2aJsonRpcResponse, type JsonRpcRequest } from './a2a';

export interface Env {
  TENANTS: KVNamespace;
}

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function cloudIdFromUrl(url: URL): string | null {
  return url.searchParams.get('cloudId');
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    const path = url.pathname.replace(/\/$/, '') || '/';

    if (path === '/' && request.method === 'GET') {
      return json({
        service: 'nightops-demo-worker',
        ok: true,
        hint: 'API-only host for NightOps Forge app — connect from Night Console, do not open in browser for demos.',
        endpoints: {
          health: 'GET /health?cloudId=<site-cloud-id>',
          register: 'POST /register (Forge only)',
          chaos: 'POST /chaos/worker-down|bad-deploy|unknown?cloudId=…',
          a2a: 'POST /a2a/json-rpc',
        },
        cloudId:
          'After Connect Worker in Night Console, copy from connectDemoWorker response or getSetupStatus.cloudId',
      });
    }

    if (path === '/health' && request.method === 'GET') {
      const cloudId = cloudIdFromUrl(url);
      if (!cloudId) return json({ error: 'cloudId required' }, 400);
      const state = await getTenantState(env.TENANTS, cloudId);
      return json({ status: state.status === 'ok' ? 'ok' : 'degraded', services: state.services });
    }

    if (path === '/register' && request.method === 'POST') {
      const body = await request.text();
      let payload: {
        cloudId?: string;
        webTriggerUrl?: string;
        secret?: string;
        previousSecret?: string;
      };
      try {
        payload = JSON.parse(body);
      } catch {
        return json({ error: 'invalid json' }, 400);
      }
      if (!payload.cloudId || !payload.webTriggerUrl || !payload.secret) {
        return json({ error: 'cloudId, webTriggerUrl, secret required' }, 400);
      }
      const result = await putRegistration(
        env.TENANTS,
        {
          cloudId: payload.cloudId,
          webTriggerUrl: payload.webTriggerUrl,
          secret: payload.secret,
        },
        payload.previousSecret,
      );
      if (!result.ok) return json({ error: result.error }, 403);
      return json({ ok: true });
    }

    if (path.startsWith('/chaos/') && request.method === 'POST') {
      const scenario = path.slice('/chaos/'.length) as ChaosScenario;
      const cloudId = cloudIdFromUrl(url);
      if (!cloudId) return json({ error: 'cloudId required' }, 400);
      if (!['worker-down', 'bad-deploy', 'unknown'].includes(scenario)) {
        return json({ error: 'unknown scenario' }, 400);
      }
      await applyChaos(env.TENANTS, cloudId, scenario);
      const reg = await getRegistration(env.TENANTS, cloudId);
      if (!reg) return json({ error: 'not registered' }, 400);
      const fwd = await forwardAlert(reg, scenario);
      const text = await fwd.text();
      return json(
        { ok: fwd.ok, forgeStatus: fwd.status, forgeBody: text },
        fwd.ok ? 200 : 502,
      );
    }

    if (path === '/remediate/restart' && request.method === 'POST') {
      return handleRemediate(request, env, 'restart');
    }

    if (path === '/remediate/rollback' && request.method === 'POST') {
      return handleRemediate(request, env, 'rollback');
    }

    if ((path === '/a2a' || path === '/a2a/json-rpc') && request.method === 'POST') {
      return handleA2a(request);
    }

    return json({ error: 'not found' }, 404);
  },
};

async function handleRemediate(
  request: Request,
  env: Env,
  kind: 'restart' | 'rollback',
): Promise<Response> {
  const body = await request.text();
  const sig = request.headers.get('X-NightOps-Signature');
  let payload: { cloudId?: string; service?: string };
  try {
    payload = JSON.parse(body);
  } catch {
    return json({ error: 'invalid json' }, 400);
  }
  if (!payload.cloudId || !payload.service) {
    return json({ error: 'cloudId and service required' }, 400);
  }
  const reg = await getRegistration(env.TENANTS, payload.cloudId);
  if (!reg) return json({ error: 'not registered' }, 400);
  if (!(await verifySignature(reg.secret, body, sig))) {
    return json({ error: 'invalid signature' }, 401);
  }
  const state =
    kind === 'restart'
      ? await remediateRestart(env.TENANTS, payload.cloudId, payload.service)
      : await remediateRollback(env.TENANTS, payload.cloudId, payload.service);
  return json({ ok: true, status: state.status, services: state.services });
}

async function handleA2a(request: Request): Promise<Response> {
  let body: JsonRpcRequest;
  try {
    body = (await request.json()) as JsonRpcRequest;
  } catch {
    return json({ jsonrpc: '2.0', error: { code: -32700, message: 'Parse error' }, id: null }, 400);
  }
  return json(buildA2aJsonRpcResponse(body));
}