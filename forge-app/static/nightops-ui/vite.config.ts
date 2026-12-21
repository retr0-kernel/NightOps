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
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/@forge/bridge')) return 'forge-bridge';
        },
      },
    },
  },
  // tunnel.port in manifest.yml
  server: { port: 3000, strictPort: true },
});
