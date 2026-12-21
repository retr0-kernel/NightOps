import { defineConfig } from 'vite';

// Bridge smoke build: writes to the same build/ dir the manifest resource points at, replacing the full app.
// Run from this package dir (npm scripts do); root/outDir are relative to it.
export default defineConfig({
  root: 'smoke',
  base: './',
  build: {
    outDir: '../build',
    emptyOutDir: true,
  },
  server: { port: 3000, strictPort: true },
});
