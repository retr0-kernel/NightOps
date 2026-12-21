/**
 * Forge bridge: NEVER static-import @forge/bridge — its modules call getCallBridge() at load time.
 * Wait until the host injects globalThis.__bridge, then dynamic-import.
 */
import { TimeoutError, withTimeout } from '../utils/timeout';

const USE_MOCK = import.meta.env.VITE_MOCK_BRIDGE === 'true';
const BRIDGE_TIMEOUT_MS = 25_000;

type ForgeBridge = typeof import('@forge/bridge');

function hostBridgeReady(): boolean {
  const b = (globalThis as { __bridge?: { callBridge?: unknown } }).__bridge;
  return typeof b?.callBridge === 'function';
}

async function waitForHostBridge(): Promise<void> {
  const start = Date.now();
  while (!hostBridgeReady()) {
    if (Date.now() - start > BRIDGE_TIMEOUT_MS) {
      throw new TimeoutError(
        'Forge host bridge (__bridge) never appeared in this iframe. Reinstall the app, hard-refresh Jira, or open Apps → NightOps. If you opened only a bookmarked /jira/apps/… URL, try the Apps menu.',
      );
    }
    await new Promise((r) => setTimeout(r, 25));
  }
}

let forgeApi: ForgeBridge | undefined;
let forgeLoad: Promise<ForgeBridge> | undefined;

async function getForgeApi(): Promise<ForgeBridge> {
  if (forgeApi) return forgeApi;
  if (!forgeLoad) {
    forgeLoad = (async () => {
      await waitForHostBridge();
      forgeApi = await import('@forge/bridge');
      return forgeApi;
    })();
  }
  return forgeLoad;
}

let serial: Promise<unknown> = Promise.resolve();

function runSerial<T>(fn: () => Promise<T>): Promise<T> {
  const next = serial.then(fn, fn);
  serial = next.then(
    () => undefined,
    () => undefined,
  );
  return next;
}

/** Call before React mounts. */
export async function primeForgeBridge(): Promise<void> {
  if (USE_MOCK) return;
  await runSerial(async () => {
    const { view } = await getForgeApi();
    await withTimeout(view.theme.enable(), BRIDGE_TIMEOUT_MS, 'theme.enable timed out');
  });
}

export async function bridgeGetContext<T>(): Promise<T> {
  if (USE_MOCK) throw new Error('bridgeGetContext in mock mode');
  return runSerial(async () => {
    const { view } = await getForgeApi();
    return withTimeout(view.getContext() as Promise<T>, BRIDGE_TIMEOUT_MS, 'getContext timed out');
  });
}

/** Not serialised: polls fire several resolvers at once and one slow call must not stall the rest. */
export async function bridgeInvoke(name: string, payload: Record<string, unknown>): Promise<unknown> {
  if (USE_MOCK) throw new Error('bridgeInvoke in mock mode');
  const { invoke } = await getForgeApi();
  return withTimeout(
    invoke(name, payload),
    BRIDGE_TIMEOUT_MS,
    `invoke("${name}") timed out — run forge logs in Terminal.`,
  );
}

export async function bridgeOpen(url: string): Promise<void> {
  if (USE_MOCK) {
    window.open(url, '_blank', 'noopener,noreferrer');
    return;
  }
  await runSerial(async () => {
    const { router } = await getForgeApi();
    await router.open(url);
  });
}