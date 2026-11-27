import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

const api_target = 'http://127.0.0.1:4005';

export default defineConfig({
  plugins: [react()],
  server: {
    host: '0.0.0.0',
    port: 6005,
    strictPort: true,
    allowedHosts: true,
    proxy: {
      '/api': api_target,
    },
  },
  preview: {
    host: '0.0.0.0',
    port: 6005,
    strictPort: true,
    allowedHosts: true,
    proxy: {
      '/api': api_target,
    },
  },
});
