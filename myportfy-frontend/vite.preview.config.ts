import { defineConfig, type Plugin } from 'vite';

import { apiProxy } from './vite.api-proxy.ts';

// O provedor de imagens da stack E2E (perfil `e2e` do back) não
// persiste os bytes: ele devolve a URL local
// http://localhost:3000/e2e-images/<nome>.jpg e descarta o conteúdo.
// Sem ninguém servindo esse caminho, o preview responde o fallback
// da SPA (HTML) e o navegador marca toda foto da suíte como
// quebrada (naturalWidth 0), o que torna inalcançável qualquer
// teste que espera a foto carregar. Este middleware responde uma
// imagem válida para qualquer nome nesse caminho, só no preview
// (a stack E2E/local); produção é Netlify e nunca o carrega.
const E2E_IMAGE_PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAYAAABytg0kAAAAEUlEQVR42mP8z8AARAwMDAADAF2EBAGCfNAAAAAElFTkSuQmCC',
  'base64',
);

function e2eImages(): Plugin {
  return {
    name: 'e2e-images',
    configurePreviewServer(server) {
      server.middlewares.use('/e2e-images', (_req, res) => {
        res.setHeader('Content-Type', 'image/png');
        res.setHeader('Cache-Control', 'no-store');
        res.end(E2E_IMAGE_PNG);
      });
    },
  };
}

// Config do preview que serve o front no container da stack local/E2E
// (ver Dockerfile). A imagem de runtime instala só as dependências de
// produção (#1122), então este arquivo não pode importar o que só
// existe em desenvolvimento (plugin do React, vitest), como o
// vite.config.ts faz: aqui entra só o necessário para servir o dist,
// que é a seção preview (host, porta e o proxy /api).
export default defineConfig({
  plugins: [e2eImages()],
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
