FROM node:22-bookworm-slim AS build
RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates \
    && rm -rf /var/lib/apt/lists/* && npm install -g pnpm@9.15.9
WORKDIR /app
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY packages/database/package.json packages/database/
COPY packages/shared/package.json packages/shared/
COPY apps/api/package.json apps/api/
COPY apps/worker/package.json apps/worker/
COPY apps/web/package.json apps/web/
RUN pnpm install --frozen-lockfile
COPY tsconfig.json ./
COPY packages packages
COPY apps apps
RUN pnpm db:generate && pnpm build

FROM build AS backend
USER node
CMD ["node", "apps/api/dist/index.js"]

FROM nginx:1.28-alpine AS web
COPY docker/nginx.conf /etc/nginx/nginx.conf
COPY --from=build /app/apps/web/dist /srv/sweety
USER nginx
ENTRYPOINT ["nginx", "-g", "daemon off;"]

# Single-instance demo host. Compose selects the backend and web targets above.
FROM build AS hosted
RUN apt-get update && apt-get install -y --no-install-recommends redis-server tini \
    && rm -rf /var/lib/apt/lists/*
COPY docker/hosted.sh /app/docker/hosted.sh
USER node
ENV NODE_ENV=production SERVE_WEB=1
ENTRYPOINT ["/usr/bin/tini", "--", "bash", "/app/docker/hosted.sh"]
