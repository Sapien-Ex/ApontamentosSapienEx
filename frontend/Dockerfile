# 1ª parte: gera os arquivos do site.
FROM node:24-alpine AS build

WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci

COPY . .
# Mesmo endereço do site: o Caddy repassa /api e /agente (veja deploy/Caddyfile).
ENV VITE_API_URL=/api VITE_AGENTE_URL=/agente
RUN npm run build

# 2ª parte: a imagem final só tem o Caddy e o site pronto, sem Node nem código-fonte.
FROM caddy:2-alpine
COPY --from=build /app/dist /srv
