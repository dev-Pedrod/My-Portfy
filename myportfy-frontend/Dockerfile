# Front para a stack local/E2E (produção continua na Netlify).
# Build com VITE_API_BASE_URL=/api e o preview faz proxy de /api para
# VITE_PROXY_TARGET, espelhando o proxy da Netlify.
FROM node:22-alpine@sha256:83d923b3c7447fd998cbada9d918d67f64efc7375a104f4ce681f0e8cd496400 AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
ARG VITE_API_BASE_URL=/api
ENV VITE_API_BASE_URL=$VITE_API_BASE_URL
# Site key do Turnstile (#880): na stack E2E entra a chave de
# teste oficial que sempre aprova; fora dela o build segue sem
# widget (desafio desligado no front).
ARG VITE_TURNSTILE_SITE_KEY=
ENV VITE_TURNSTILE_SITE_KEY=$VITE_TURNSTILE_SITE_KEY
RUN npm run build

FROM node:22-alpine@sha256:83d923b3c7447fd998cbada9d918d67f64efc7375a104f4ce681f0e8cd496400
WORKDIR /app
ENV NODE_ENV=production
COPY package.json package-lock.json ./
# Runtime enxuto e sem root (#1122): só as dependências de produção
# (o vite é uma delas, porque é ele quem serve o preview); testes,
# Playwright e typecheck ficam fora da imagem. O cache do npm sai na
# mesma camada, senão ele pesa a imagem final.
RUN npm ci --omit=dev && npm cache clean --force
COPY --from=build /app/dist ./dist
# O preview do container usa o vite.preview.config.ts: o vite.config.ts
# importa pacotes de desenvolvimento (plugin do React, vitest), que
# não existem nesta imagem.
COPY vite.api-proxy.ts vite.preview.config.ts ./
# O preview grava o config compilado em node_modules/.vite-temp, e o
# processo roda como o usuário node: a árvore inteira é dele.
RUN chown -R node:node /app
USER node
EXPOSE 3000
CMD ["npx", "vite", "preview", "--config", "vite.preview.config.ts", "--host", "0.0.0.0", "--port", "3000"]
