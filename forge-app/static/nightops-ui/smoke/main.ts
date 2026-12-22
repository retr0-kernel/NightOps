// Minimal Forge Custom UI probe: no React, no Atlaskit. Proves iframe → __bridge → resolver.
const boot = document.getElementById('nightops-boot')!;
const out = document.getElementById('out')!;

type CallBridge = (method: string, payload?: unknown) => Promise<unknown>;

function log(line: string, data?: unknown) {
  const text = data === undefined ? line : `${line}\n${JSON.stringify(data, null, 2)}`;
  console.info('[nightops-smoke]', line, data ?? '');
  out.textContent += `${text}\n\n`;
}

function callBridge(): CallBridge {
  const b = (globalThis as { __bridge?: { callBridge?: CallBridge } }).__bridge;
  if (typeof b?.callBridge !== 'function') throw new Error('__bridge.callBridge missing');
  return b.callBridge.bind(b);
}

async function run() {
  const start = Date.now();
  while (typeof (globalThis as { __bridge?: { callBridge?: unknown } }).__bridge?.callBridge !== 'function') {
    if (Date.now() - start > 30_000) throw new Error('globalThis.__bridge never appeared (30s)');
    boot.textContent = `Waiting for __bridge… ${Math.round((Date.now() - start) / 1000)}s`;
    await new Promise((r) => setTimeout(r, 50));
  }
  log(`__bridge ready after ${Date.now() - start}ms`);
  const cb = callBridge();
  boot.textContent = 'Calling getContext…';
  const ctx = (await cb('getContext')) as { moduleKey?: string; extension?: unknown };
  log('getContext', { moduleKey: ctx?.moduleKey, extension: ctx?.extension });
  boot.textContent = 'Calling invoke("getSetupStatus")…';
  log('invoke("getSetupStatus", {})', await cb('invoke', { functionKey: 'getSetupStatus', payload: {} }));
  boot.textContent = 'SMOKE OK';
}

run().catch((e: unknown) => {
  const msg = e instanceof Error ? e.message : String(e);
  boot.textContent = `SMOKE FAILED: ${msg}`;
  log('error', msg);
  console.error('[nightops-smoke]', e);
});