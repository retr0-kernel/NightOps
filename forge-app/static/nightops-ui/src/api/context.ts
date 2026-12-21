import { USE_MOCK } from './client';
import { bridgeGetContext, bridgeOpen, primeForgeBridge } from './bridge';
export { TimeoutError } from '../utils/timeout';

export const MODULES = {
  console: 'nightops-console',
  project: 'nightops-project',
  issuePanel: 'nightops-issue-panel',
  handoverMacro: 'nightops-handover-macro',
} as const;

export interface AppContext {
  moduleKey: string;
  issueKey?: string;
}

/** Mock mode: pick the surface with `?module=nightops-issue-panel&issueKey=NOPS-42`. */
export async function getAppContext(): Promise<AppContext> {
  if (USE_MOCK) {
    const q = new URLSearchParams(window.location.search);
    return {
      moduleKey: q.get('module') ?? MODULES.console,
      issueKey: q.get('issueKey') ?? 'NOPS-42',
    };
  }
  const ctx = await bridgeGetContext<{ moduleKey: string; extension?: { issue?: { key?: string } } }>();
  const ext = ctx.extension ?? {};
  return { moduleKey: ctx.moduleKey, issueKey: ext.issue?.key };
}

export async function enableTheme(): Promise<void> {
  if (USE_MOCK) {
    const { setGlobalTheme } = await import('@atlaskit/tokens/set-global-theme');
    const pref = new URLSearchParams(window.location.search).get('theme');
    const colorMode = pref === 'dark' || pref === 'light' ? pref : 'auto';
    await setGlobalTheme({ colorMode });
    return;
  }
  await primeForgeBridge();
}

/** Opens a URL in a new tab; inside Forge the iframe must go through the bridge router. */
export async function openExternal(url: string): Promise<void> {
  await bridgeOpen(url);
}
