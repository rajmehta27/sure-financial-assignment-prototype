FROM node:22-slim AS base
RUN npm install -g pnpm@10.28.0
WORKDIR /app
COPY package.json pnpm-workspace.yaml pnpm-lock.yaml tsconfig.base.json ./
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
COPY packages/engine/package.json packages/engine/
COPY packages/schemas/package.json packages/schemas/
RUN pnpm install --frozen-lockfile
COPY packages packages

FROM base AS api
COPY apps/api apps/api
ENV NODE_ENV=production
USER node
WORKDIR /app/apps/api
EXPOSE 4000
CMD ["node", "--import", "tsx", "src/server.ts"]

FROM base AS web
COPY apps/web apps/web
# Rewrites are fixed at build time, so the API address is a build argument.
ARG API_URL=http://api:4000
ENV API_URL=$API_URL NEXT_TELEMETRY_DISABLED=1
RUN pnpm --filter @scorepath/web build
ENV NODE_ENV=production
USER node
WORKDIR /app/apps/web
EXPOSE 3000
CMD ["node", "node_modules/next/dist/bin/next", "start", "-p", "3000"]

# Web app and API in one container, for a free public demo. See render.yaml.
FROM base AS demo
COPY apps apps
COPY scripts scripts
RUN node scripts/demo.mjs --build-only
USER node
ENV PORT=3000
EXPOSE 3000
CMD ["node", "scripts/demo.mjs"]
