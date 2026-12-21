#!/usr/bin/env node
/**
 * Live Worker smoke (no Forge). Set NIGHTOPS_WORKER_URL and optional NIGHTOPS_CLOUD_ID.
 */
const WORKER = (process.env.NIGHTOPS_WORKER_URL || 'https://nightops-demo.krish22092003.workers.dev').replace(
  /\/$/,
  '',
);
const CLOUD_ID = process.env.NIGHTOPS_CLOUD_ID;

let failed = 0;

function fail(msg) {
  console.error(`✗ ${msg}`);
  failed += 1;
}

function pass(msg) {
  console.log(`✓ ${msg}`);
}

async function jsonPost(path, body) {
  const res = await fetch(`${WORKER}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const text = await res.text();
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    data = text;
  }
  return { res, data };
}

async function main() {
  console.log(`Worker: ${WORKER}\n`);

  const healthNoId = await fetch(`${WORKER}/health`);
  if (healthNoId.status === 400) pass('GET /health without cloudId → 400');
  else fail(`GET /health without cloudId → expected 400, got ${healthNoId.status}`);

  const a2aBody = {
    jsonrpc: '2.0',
    method: 'SendMessage',
    id: 1,
    params: { message: { taskId: 'smoke-1', parts: [{ kind: 'text', text: 'smoke' }] } },
  };
  let a2a = await jsonPost('/a2a/json-rpc', a2aBody);
  if (a2a.res.status === 404) a2a = await jsonPost('/a2a', a2aBody);
  const task = a2a.data?.result?.task;
  if (a2a.res.ok && task?.status?.state === 'completed') {
    pass('POST A2A SendMessage → completed task');
  } else if (a2a.res.status === 404) {
    fail('A2A routes missing — run `cd worker && npm run deploy`');
  } else {
    fail(`A2A smoke failed: ${a2a.res.status} ${JSON.stringify(a2a.data)}`);
  }

  if (CLOUD_ID) {
    const health = await fetch(`${WORKER}/health?cloudId=${encodeURIComponent(CLOUD_ID)}`);
    const healthBody = await health.json().catch(() => ({}));
    if (health.ok && healthBody.services) {
      pass(`GET /health?cloudId=… → ${healthBody.status ?? 'ok'}`);
    } else if (health.status === 400) {
      fail('GET /health with cloudId → 400 (tenant not registered on Worker — connect from Night Console)');
    } else {
      fail(`GET /health with cloudId → ${health.status}`);
    }

    const chaos = await fetch(
      `${WORKER}/chaos/worker-down?cloudId=${encodeURIComponent(CLOUD_ID)}`,
      { method: 'POST' },
    );
    const chaosBody = await chaos.json().catch(() => ({}));
    if (chaos.ok && chaosBody.ok) {
      pass(`POST /chaos/worker-down → Forge ingest ${chaosBody.forgeStatus} (check Night Console / Jira)`);
    } else if (chaos.status === 400 && String(chaosBody.error).includes('not registered')) {
      fail('Chaos → not registered — run Setup + Connect Worker in Night Console first');
    } else {
      fail(`Chaos smoke: ${chaos.status} ${JSON.stringify(chaosBody)}`);
    }
  } else {
    console.log('\n(skip chaos + tenant health: set NIGHTOPS_CLOUD_ID from Night Console after Connect Worker)');
  }

  console.log(failed ? `\n${failed} check(s) failed` : '\nAll automated Worker checks passed');
  process.exit(failed ? 1 : 0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});