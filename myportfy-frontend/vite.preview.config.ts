import { existsSync, readFileSync } from 'node:fs';
import { extname, join, normalize } from 'node:path';

import { defineConfig, type Plugin } from 'vite';

import { apiProxy } from './vite.api-proxy.ts';

// O provedor de imagens da stack E2E (perfil `e2e` do back)
// guarda os bytes no volume compartilhado (E2E_IMAGES_DIR) e
// devolve a URL local http://localhost:3000/e2e-images/<nome>.jpg.
// Sem ninguém servindo esse caminho, o preview responde o fallback
// da SPA (HTML) e o navegador marca toda foto da suíte como
// quebrada (naturalWidth 0), o que torna inalcançável qualquer
// teste que espera a foto carregar ou medir a proporção dela
// (#1156). Este middleware serve o arquivo real do volume; sem
// arquivo (ou sem o volume), responde um PNG válido padrão. Só no
// preview (a stack E2E/local); produção é Netlify e nunca o carrega.
const E2E_IMAGE_PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAYAAABytg0kAAAAEUlEQVR42mP8z8AARAwMDAADAF2EBAGCfNAAAAAElFTkSuQmCC',
  'base64',
);

const E2E_IMAGE_TYPES: Record<string, string> = {
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
};

function e2eImages(): Plugin {
  return {
    name: 'e2e-images',
    configurePreviewServer(server) {
      server.middlewares.use('/e2e-images', (req, res) => {
        const dir = process.env.E2E_IMAGES_DIR;
        const name = normalize(
          decodeURIComponent((req.url ?? '').split('?')[0]),
        )
          .replace(/^[/\\]+/, '')
          .replace(/^\.\./, '');
        if (dir && name && !name.includes('..')) {
          const file = join(dir, name);
          if (existsSync(file)) {
            res.setHeader(
              'Content-Type',
              E2E_IMAGE_TYPES[extname(file).toLowerCase()] ?? 'image/jpeg',
            );
            res.setHeader('Cache-Control', 'no-store');
            res.end(readFileSync(file));
            return;
          }
        }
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
