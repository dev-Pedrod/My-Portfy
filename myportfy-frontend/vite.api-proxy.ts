import type { ProxyOptions } from 'vite';

// Proxy /api -> back, espelhando o proxy da Netlify. Usado pela stack
// local/E2E (VITE_API_BASE_URL=/api); no dev comum o front chama
// http://localhost:8080 direto e o proxy fica sem uso. Fica num módulo
// próprio, sem imports de desenvolvimento, para o vite.preview.config.ts
// (runtime do container, #1122) reaproveitar a mesma regra.
export const apiProxy: Record<string, ProxyOptions> = {
  '/api': {
    target: process.env.VITE_PROXY_TARGET ?? 'http://localhost:8080',
    changeOrigin: true,
    rewrite: (path: string) => path.replace(/^\/api/, ''),
  },
};
