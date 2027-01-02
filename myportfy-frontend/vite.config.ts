import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

import { apiProxy } from './vite.api-proxy.ts';

export default defineConfig({
  plugins: [react()],
  build: {
    // Avatares da biblioteca Personas (#1166): os 24 SVGs são
    // arquivos pequenos e o inline padrão os viraria base64
    // dentro do chunk de entrada, estourando o orçamento da
    // #626. Como arquivo, cada um só baixa quando é exibido.
    assetsInlineLimit(filePath) {
      if (/[/\\]assets[/\\]images[/\\]personas[/\\]/.test(filePath)) {
        return false;
      }
      return undefined;
    },
    rollupOptions: {
      output: {
        // Vendor estável em chunks próprios (#626): react/roteador,
        // dados e UI mudam pouco entre deploys e ganham cache longo;
        // o chunk de entrada fica só com o código do app. Ícones
        // (react-icons) ficam fora de propósito: são por página e o
        // Rollup já os divide pelo uso.
        manualChunks(id) {
          if (!id.includes('node_modules')) return undefined;
          if (
            /[\\/]node_modules[\\/](react|react-dom|react-router|react-router-dom|scheduler)[\\/]/.test(
              id,
            )
          ) {
            return 'vendor-react';
          }
          if (
            /[\\/]node_modules[\\/](@tanstack[\\/]react-query|@tanstack[\\/]query-core|axios|zustand)[\\/]/.test(
              id,
            )
          ) {
            return 'vendor-data';
          }
          if (
            /[\\/]node_modules[\\/](styled-components|sonner)[\\/]/.test(id)
          ) {
            return 'vendor-ui';
          }
          return undefined;
        },
      },
    },
  },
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
    // Suítes pesadas de jsdom (editor, perfil público) estouram o
    // padrão de 5s em runner compartilhado sem erro de asserção —
    // timeout de 15s para o render, não para a lógica.
    testTimeout: 15000,
    // E2E é do Playwright (e2e/), nunca do Vitest.
    exclude: ['**/node_modules/**', 'e2e/**', 'e2e-live/**'],
  },
});
