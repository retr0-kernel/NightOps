/**
 * Forge iframe bridge via host-injected globalThis.__bridge only.
 * Do not import @forge/bridge — its modules call getCallBridge() at load time.
 */
import { withTimeout } from '../utils/timeout';

const USE_MOCK = import.meta.env.VITE_MOCK_BRIDGE === 'true';
const BRIDGE_TIMEOUT_MS = 25_000;

type CallBridge = (method: string, payload?: unknown) => Promise<unknown>;

function getHostCallBridge(): CallBridge {
  const b = (globalThis as { __bridge?: { callBridge?: CallBridge } }).__bridge;
  if (typeof b?.callBridge !== 'function') {
    throw new Error('Forge host bridge (__bridge.callBridge) is not available yet.');
  }
  return b.callBridge.bind(b);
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

/** Call after globalThis.__bridge exists. */
export async function primeForgeBridge(): Promise<void> {
  if (USE_MOCK) return;
  await runSerial(async () => {
    const callBridge = getHostCallBridge();
    await withTimeout(callBridge('enableTheming'), BRIDGE_TIMEOUT_MS, 'enableTheming timed out');
  });
}

export async function bridgeGetContext<T>(): Promise<T> {
  if (USE_MOCK) throw new Error('bridgeGetContext in mock mode');
  return runSerial(async () => {
    const callBridge = getHostCallBridge();
    return withTimeout(callBridge('getContext') as Promise<T>, BRIDGE_TIMEOUT_MS, 'getContext timed out');
  });
}

/** Not serialised: polls invoke several resolvers at once. */
export async function bridgeInvoke(name: string, payload: Record<string, unknown>): Promise<unknown> {
  if (USE_MOCK) throw new Error('bridgeInvoke in mock mode');
  const callBridge = getHostCallBridge();
  return withTimeout(
    callBridge('invoke', { functionKey: name, payload }),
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
    const callBridge = getHostCallBridge();
    await callBridge('navigate', { url, type: 'new-tab' });
  });
}