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
    // Single JS file for Forge CDN (many async chunks have 404’d on site). Safe now: we use __bridge directly, not @forge/bridge.
    rollupOptions: {
      output: {
        inlineDynamicImports: true,
      },
    },
  },
  // tunnel.port in manifest.yml
  server: { port: 3000, strictPort: true },
});