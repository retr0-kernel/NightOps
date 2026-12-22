import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  // Forge serves Custom UI from a relative path inside the iframe.
  base: './',
  build: {
    outDir: 'build',
    emptyOutDir: true,
    chunkSizeWarningLimit: 2000,
    // Do NOT set inlineDynamicImports: true — it merges dynamic import('@forge/bridge') into the
    // entry chunk; @forge/bridge calls getCallBridge() at module init and breaks before __bridge exists.
    // Do NOT manualChunks for @forge/bridge either (hoists shared code into entry). Default code-split is OK.
  },
  // tunnel.port in manifest.yml
  server: { port: 3000, strictPort: true },
});