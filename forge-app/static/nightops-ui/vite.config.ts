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
    // Do NOT manualChunk @forge/bridge: rollup then hoists shared helpers into that chunk, the entry
    // statically imports it, and the bridge's top-level getCallBridge() runs before __bridge exists.
    rollupOptions: {
      output: {
        inlineDynamicImports: true,
      },
    },
  },
  // tunnel.port in manifest.yml
  server: { port: 3000, strictPort: true },
});