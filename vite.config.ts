import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

// https://vite.dev/config/
// Untuk GitHub Pages (bps5107.github.io/dinamika/), jalankan `npm run build:gh-pages`
// atau set VITE_BASE_PATH=/dinamika/ pada environment build.
export default defineConfig({
  base: process.env.VITE_BASE_PATH || '/',
  plugins: [react(), tailwindcss()],
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          echarts: ['echarts'],
          vendor: ['react', 'react-dom', 'lucide-react', 'papaparse'],
        },
      },
    },
  },
});
