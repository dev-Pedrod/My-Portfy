import { defineConfig } from 'vite';

import { apiProxy } from './vite.api-proxy.ts';

// Config do preview que serve o front no container da stack local/E2E
// (ver Dockerfile). A imagem de runtime instala só as dependências de
// produção (#1122), então este arquivo não pode importar o que só
// existe em desenvolvimento (plugin do React, vitest), como o
// vite.config.ts faz: aqui entra só o necessário para servir o dist,
// que é a seção preview (host, porta e o proxy /api).
export default defineConfig({
  preview: {
    // 0.0.0.0: dentro do container da stack E2E o preview precisa
    // aceitar a porta publicada e o healthcheck (127.0.0.1); o
    // default localhost pode prender no IPv6 e o container nunca
    // fica healthy.
    host: '0.0.0.0',
    port: 3000,
    proxy: apiProxy,
  },
});
