import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { resolve } from 'node:path';

export default defineConfig({
  plugins: [react()],
  base: './',
  publicDir: 'audio',
  server: {
    host: '127.0.0.1',
    port: 5173,
    strictPort: true,
  },
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    rollupOptions: {
      input: {
        // Root page forwards to the Birthday experience (the gift entry point)
        main: resolve(__dirname, 'index.html'),
        // The untouched Cupid Player app, served at /player/
        player: resolve(__dirname, 'player/index.html'),
      },
    },
  },
});
