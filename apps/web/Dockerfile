# Contexto de build: a raiz do repositório (npm workspaces).
#   docker build -f apps/web/Dockerfile .

# ---- 1. Build do Vite ----
FROM node:24-alpine AS build
WORKDIR /repo
COPY package.json package-lock.json ./
COPY packages/contratos/package.json packages/contratos/
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
RUN npm ci -w @cr-digital/web -w @cr-digital/contratos --include-workspace-root
COPY tsconfig.base.json ./
COPY packages/contratos packages/contratos
COPY apps/web apps/web
RUN npm run build -w @cr-digital/web

# ---- 2. Nginx serve os estáticos e encaminha /api e /health para a API ----
FROM nginx:alpine
COPY apps/web/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /repo/apps/web/dist /usr/share/nginx/html
EXPOSE 80
