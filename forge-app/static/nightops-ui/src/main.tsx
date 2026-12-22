import { createRoot } from 'react-dom/client';
import { waitForHostBridge } from './forge-host-wait';
import { USE_MOCK } from './api/client';
import './styles.css';

async function bootstrap() {
  const rootEl = document.getElementById('root')!;
  const bootEl = document.getElementById('nightops-boot');
  try {
    console.info('[nightops] boot', { mock: USE_MOCK, hasBridge: !!(globalThis as { __bridge?: unknown }).__bridge });
    if (!USE_MOCK) await waitForHostBridge();
    console.info('[nightops] host bridge ready');
    // Load context only after __bridge exists (it pulls our bridge wrapper → dynamic @forge/bridge).
    const { enableTheme } = await import('./api/context');
    await enableTheme().catch((e) => console.warn('[nightops] theme.enable failed, continuing', e));
    if (bootEl) bootEl.textContent = 'Loading NightOps UI…';
    const { default: App } = await import('./App');
    if (bootEl) bootEl.remove();
    createRoot(rootEl).render(<App />);
  } catch (e) {
    console.error('[nightops] bootstrap failed', e);
    const msg = e instanceof Error ? e.message : String(e);
    if (bootEl) {
      bootEl.textContent = msg;
      bootEl.setAttribute('role', 'alert');
    }
    const p = document.createElement('p');
    p.style.cssText = 'font:14px system-ui;padding:12px;color:#ae2e24';
    p.textContent = msg;
    rootEl.replaceChildren(p);
  }
}

void bootstrap();
