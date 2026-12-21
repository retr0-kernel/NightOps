// Minimal Forge Custom UI probe: no React, no Atlaskit. Proves the iframe → host bridge → resolver path.
const boot = document.getElementById('nightops-boot')!;
const out = document.getElementById('out')!;

function log(line: string, data?: unknown) {
  const text = data === undefined ? line : `${line}\n${JSON.stringify(data, null, 2)}`;
  console.info('[nightops-smoke]', line, data ?? '');
  out.textContent += `${text}\n\n`;
}

async function run() {
  const start = Date.now();
  while (typeof (globalThis as { __bridge?: { callBridge?: unknown } }).__bridge?.callBridge !== 'function') {
    if (Date.now() - start > 30_000) throw new Error('globalThis.__bridge never appeared (30s)');
    boot.textContent = `Waiting for __bridge… ${Math.round((Date.now() - start) / 1000)}s`;
    await new Promise((r) => setTimeout(r, 50));
  }
  log(`__bridge ready after ${Date.now() - start}ms`);
  const { view, invoke } = await import('@forge/bridge');
  boot.textContent = 'Bridge loaded — calling getContext…';
  const ctx = (await view.getContext()) as { moduleKey?: string; extension?: unknown };
  log('view.getContext()', { moduleKey: ctx?.moduleKey, extension: ctx?.extension });
  boot.textContent = 'Calling invoke("getSetupStatus")…';
  log('invoke("getSetupStatus", {})', await invoke('getSetupStatus', {}));
  boot.textContent = 'SMOKE OK';
}

run().catch((e: unknown) => {
  const msg = e instanceof Error ? e.message : String(e);
  boot.textContent = `SMOKE FAILED: ${msg}`;
  log('error', msg);
  console.error('[nightops-smoke]', e);
});
