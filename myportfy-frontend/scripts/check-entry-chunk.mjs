#!/usr/bin/env node
/**
 * Orçamento do chunk de entrada (#626): o script module referenciado
 * pelo index.html é o código do app que toda rota baixa sempre. O
 * vendor vive em chunks próprios com cache longo (manualChunks no
 * vite.config) e não entra nesta conta. Se o app crescer além do
 * teto, o build falha para o peso não voltar em silêncio.
 */
import { readFileSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const LIMIT_BYTES = 128 * 1024;
// O script vive dentro de myportfy-frontend/scripts: todo contexto
// de build (local, Netlify e a imagem Docker da stack E2E) enxerga
// este diretório, o que não vale para a raiz do repositório.
const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const dist = join(root, "dist");
const html = readFileSync(join(dist, "index.html"), "utf8");
const match = html.match(/<script[^>]+type="module"[^>]+src="([^"]+)"/);
if (!match) {
  console.error(
    "check-entry-chunk: script de entrada não encontrado no index.html",
  );
  process.exit(1);
}
const entryPath = join(dist, match[1].replace(/^\//, ""));
const size = statSync(entryPath).size;
if (size > LIMIT_BYTES) {
  console.error(
    `check-entry-chunk: chunk de entrada com ${size} bytes, acima do teto de ${LIMIT_BYTES}. ` +
      "Tire o peso do caminho inicial (lazy/manualChunks) ou ajuste o teto com justificativa.",
  );
  process.exit(1);
}
console.log(
  `check-entry-chunk: entrada com ${size} bytes (teto ${LIMIT_BYTES}).`,
);
