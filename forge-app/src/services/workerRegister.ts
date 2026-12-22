import api from '@forge/api';
import { webTrigger } from '@forge/api';
import { kvs } from '@forge/kvs';
import { randomSecret } from '../utils/crypto';
import { KVS_SECRET_ALERT_HMAC } from '../storage/keys';
import { getConfig, setConfig } from '../storage/store';

const WEBTRIGGER_MODULE_KEY = 'nightops-alert-ingest';

/** Dev installs use hello.atlassian-dev.net; production uses webtrigger.atlassian.app. */
const ALLOWED_WEBTRIGGER_HOST_SUFFIXES = [
  '.webtrigger.atlassian.app',
  '.hello.atlassian-dev.net',
] as const;

export function isAllowedWebTriggerUrl(url: string): boolean {
  try {
    const u = new URL(url);
    if (u.protocol !== 'https:') return false;
    return ALLOWED_WEBTRIGGER_HOST_SUFFIXES.some((suffix) => u.hostname.endsWith(suffix));
  } catch {
    return false;
  }
}

export async function connectWorker(workerBaseUrl: string, cloudId: string): Promise<{
  ok: boolean;
  workerConnected: boolean;
  error?: string;
}> {
  const base = workerBaseUrl.replace(/\/$/, '');
  let secret = (await kvs.getSecret(KVS_SECRET_ALERT_HMAC).catch(() => undefined)) as
    | string
    | undefined;
  if (!secret) {
    secret = randomSecret();
    await kvs.setSecret(KVS_SECRET_ALERT_HMAC, secret);
  }

  const webTriggerUrl = await webTrigger.getUrl(WEBTRIGGER_MODULE_KEY);
  if (!isAllowedWebTriggerUrl(webTriggerUrl)) {
    return { ok: false, workerConnected: false, error: 'webTrigger URL failed allowlist check' };
  }

  const registerBody = JSON.stringify({ cloudId, webTriggerUrl, secret });
  const res = await api.fetch(`${base}/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: registerBody,
  });

  if (!res.ok) {
    const text = await res.text();
    return { ok: false, workerConnected: false, error: `Worker register failed: ${text}` };
  }

  await setConfig({
    workerBaseUrl: base,
    workerConnected: true,
    cloudId,
  });

  return { ok: true, workerConnected: true };
}

export async function triggerWorkerChaos(
  scenario: string,
  cloudId: string,
  workerBaseUrl: string,
) {
  return api.fetch(
    `${workerBaseUrl.replace(/\/$/, '')}/chaos/${encodeURIComponent(scenario)}?cloudId=${encodeURIComponent(cloudId)}`,
    { method: 'POST' },
  );
}