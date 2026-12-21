import { createRoot } from 'react-dom/client';
import { waitForHostBridge } from './forge-host-wait';
import { enableTheme } from './api/context';
import './styles.css';

async function bootstrap() {
  const rootEl = document.getElementById('root')!;
  const bootEl = document.getElementById('nightops-boot');
  try {
    await waitForHostBridge();
    await enableTheme();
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
    rootEl.innerHTML = `<p style="font:14px system-ui;padding:12px;color:#ae2e24">${msg}</p>`;
  }
}

void bootstrap();
