FROM node:24-bookworm-slim AS dependencies
WORKDIR /app
ENV HUSKY=0
RUN --mount=type=secret,id=npm_ca \
    if [ -f /run/secrets/npm_ca ]; then export NODE_EXTRA_CA_CERTS=/run/secrets/npm_ca; fi; \
    npm install --global pnpm@11.25.0
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/web/package.json apps/web/
COPY apps/api/package.json apps/api/
RUN --mount=type=secret,id=npm_ca \
    if [ -f /run/secrets/npm_ca ]; then export NODE_EXTRA_CA_CERTS=/run/secrets/npm_ca; fi; \
    pnpm install --frozen-lockfile

FROM dependencies AS build
COPY . .
RUN --mount=type=secret,id=npm_ca \
    if [ -f /run/secrets/npm_ca ]; then export NODE_EXTRA_CA_CERTS=/run/secrets/npm_ca; fi; \
    pnpm build && pnpm --filter @wayoflight/api deploy --prod --legacy /runtime/api

FROM node:24-bookworm-slim AS production
WORKDIR /app
ENV NODE_ENV=production WEB_ROOT=/app/web
COPY --from=build --chown=node:node /runtime/api/package.json ./package.json
COPY --from=build --chown=node:node /runtime/api/node_modules ./node_modules
COPY --from=build --chown=node:node /app/apps/api/dist ./dist
COPY --from=build --chown=node:node /app/apps/api/migrations ./migrations
COPY --from=build --chown=node:node /app/apps/web/dist ./web
USER node
EXPOSE 3000
CMD ["/bin/sh", "-c", "node dist/migrate-cli.js && exec node dist/server.js"]
