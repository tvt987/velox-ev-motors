import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss()],
  build: {
    sourcemap: false,
    chunkSizeWarningLimit: 600,
    rollupOptions: {
      output: {
        manualChunks(id) {
          const normalized = id.replace(/\\/g, '/');
          if (normalized.includes('/node_modules/three/')) {
            return 'three';
          }
          if (
            normalized.includes('/node_modules/react/') ||
            normalized.includes('/node_modules/react-dom/') ||
            normalized.includes('/node_modules/scheduler/')
          ) {
            return 'react';
          }
          if (normalized.includes('/src/engines/')) {
            return 'engines';
          }
          if (normalized.includes('/src/data/')) {
            return 'catalog';
          }
          if (normalized.includes('/src/components/Icons')) {
            return 'icons';
          }
          if (normalized.includes('/node_modules/qrcode/')) {
            return 'qrcode';
          }
          return undefined;
        },
      },
    },
  },
});
