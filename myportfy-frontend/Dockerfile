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
COPY package.json ./
# node_modules inteiro: o preview carrega o vite.config.ts (proxy /api).
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
COPY vite.config.ts ./
EXPOSE 3000
CMD ["npx", "vite", "preview", "--host", "0.0.0.0", "--port", "3000"]
