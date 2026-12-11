# Stage 1: Build Vite static frontend bundle (ARM64 compatible)
FROM node:24-alpine AS builder
WORKDIR /build
COPY package.json package-lock.json ./
RUN npm ci
COPY index.html vite.config.js ./
COPY src ./src
COPY assets ./assets
RUN npm run build

# Stage 2: Minimal production runtime (only server + ws + built dist/)
FROM node:24-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production \
    PORT=3000 \
    DB_PATH=/app/data/noc_warriors.db

COPY package.json package-lock.json ./
RUN npm ci --omit=dev && mkdir -p /app/data && chown -R node:node /app

COPY --chown=node:node server ./server
COPY --from=builder --chown=node:node /build/dist ./dist

USER node
EXPOSE 3000

HEALTHCHECK --interval=20s --timeout=4s --start-period=10s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:3000/health').then((r)=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

CMD ["node", "server/index.js"]
