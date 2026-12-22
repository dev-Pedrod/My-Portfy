import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

// Proxy /api -> back, espelhando o proxy da Netlify. Usado pela stack
// local/E2E (VITE_API_BASE_URL=/api); no dev comum o front chama
// http://localhost:8080 direto e o proxy fica sem uso.
const apiProxy = {
  '/api': {
    target: process.env.VITE_PROXY_TARGET ?? 'http://localhost:8080',
    changeOrigin: true,
    rewrite: (path: string) => path.replace(/^\/api/, ''),
  },
};

export default defineConfig({
  plugins: [react()],
  server: {
    port: 3000,
    proxy: apiProxy,
  },
  preview: {
    // 0.0.0.0: dentro do container da stack E2E o preview precisa
    // aceitar a porta publicada e o healthcheck (127.0.0.1); o
    // default localhost pode prender no IPv6 e o container nunca
    // fica healthy.
    host: '0.0.0.0',
    port: 3000,
    proxy: apiProxy,
  },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./src/setupTests.ts'],
    // E2E é do Playwright (e2e/), nunca do Vitest.
    exclude: ['**/node_modules/**', 'e2e/**'],
  },
});
