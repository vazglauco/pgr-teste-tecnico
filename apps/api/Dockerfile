# Contexto de build: a raiz do repositório (npm workspaces).
#   docker build -f apps/api/Dockerfile .

# ---- 1. Compila a API (precisa das devDependencies) ----
FROM node:24-alpine AS build
WORKDIR /repo
COPY package.json package-lock.json ./
COPY packages/contratos/package.json packages/contratos/
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
RUN npm ci -w @cr-digital/api -w @cr-digital/contratos --include-workspace-root
COPY tsconfig.base.json ./
COPY packages/contratos packages/contratos
COPY apps/api apps/api
RUN npm run build -w @cr-digital/api

# ---- 2. Dependências só de produção ----
FROM node:24-alpine AS dependencias
WORKDIR /repo
COPY package.json package-lock.json ./
COPY packages/contratos/package.json packages/contratos/
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
RUN npm ci -w @cr-digital/api --omit=dev && npm cache clean --force

# ---- 3. Imagem final: sem devDependencies, sem código-fonte, sem root ----
FROM node:24-alpine
ENV NODE_ENV=production
WORKDIR /app
COPY --from=dependencias /repo/node_modules ./node_modules
COPY --from=build /repo/apps/api/dist ./dist
COPY apps/api/package.json ./package.json
USER node
EXPOSE 3000
# A mesma imagem aplica as migrações: node dist/migrar.js
CMD ["node", "dist/main.js"]
