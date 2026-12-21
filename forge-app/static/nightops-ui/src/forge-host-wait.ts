/**
 * Waits for Forge-injected globalThis.__bridge before importing @forge/bridge.
 */
const MAX_MS = 30_000;

function setBoot(msg: string) {
  const el = document.getElementById('nightops-boot');
  if (el) el.textContent = msg;
}

function bridgeReady(): boolean {
  const b = (globalThis as { __bridge?: { callBridge?: unknown } }).__bridge;
  return typeof b?.callBridge === 'function';
}

export async function waitForHostBridge(): Promise<void> {
  const start = Date.now();
  while (!bridgeReady()) {
    if (Date.now() - start > MAX_MS) {
      const secs = Math.round((Date.now() - start) / 1000);
      const msg = `Forge host bridge missing after ${secs}s (globalThis.__bridge). Open Apps → NightOps, disable extensions (Grammarly), run forge install --upgrade, try a fresh app link.`;
      console.error('[nightops]', msg);
      setBoot(msg);
      throw new Error(msg);
    }
    setBoot(`Waiting for Jira Forge bridge… ${Math.round((Date.now() - start) / 1000)}s`);
    await new Promise((r) => setTimeout(r, 50));
  }
  setBoot('Forge bridge detected — loading NightOps…');
}