# Dublê local do siteverify do Turnstile para a stack E2E
# (docker-compose.e2e.yml): servidor Node sem dependências, só a
# biblioteca padrão. Mesma imagem base pinada do front.
FROM node:22-alpine@sha256:83d923b3c7447fd998cbada9d918d67f64efc7375a104f4ce681f0e8cd496400
WORKDIR /app
COPY server.js ./
USER node
EXPOSE 8080
CMD ["node", "server.js"]
