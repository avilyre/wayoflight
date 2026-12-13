# Development and testing

Use Node.js 24.7 or newer within the 24.x series and the pnpm version specified by `packageManager`. Install with `pnpm install --frozen-lockfile`.

## Local development

Start PostgreSQL with `docker compose up -d --wait db`, run `pnpm db:migrate`, and start Vite and Fastify with `pnpm dev`. Vite serves port 5173 and proxies `/api` to Fastify on port 3000. Both processes use the same browser origin. A root `.env` file can override the database URL. See `.env.example`.

Run `docker compose up --build --wait` to start web, API, and PostgreSQL in Docker. The API container applies pending migrations before startup. Source mounts support Vite HMR and tsx watch. Rebuild after dependency changes. `docker compose down` preserves the database volume.

## Validation

- `pnpm check` checks formatting, lint, module boundaries, type checking, unit tests, and builds.
- `TEST_DATABASE_URL=<test-connection> pnpm test:integration` exercises Fastify with PostgreSQL. It creates and removes a unique test schema. Use a disposable database whose role can create schemas.
- `pnpm exec playwright install chromium` installs the browser. With a migrated local database and a built app, run `PORT=3100 WEB_ROOT=apps/web/dist node --env-file-if-exists=.env apps/api/dist/server.js` in one terminal and `pnpm test:e2e` in another. Set `PLAYWRIGHT_BASE_URL` to use another running instance.
- `node scripts/smoke.mjs http://127.0.0.1:3100` checks the unified HTTP build and its direct routes.

CI runs on pull requests targeting `development` or `production`, pushes to `production`, and manual dispatches. It checks formatting, lint, types, and unit tests, then runs PostgreSQL integration tests. The Docker build compiles the application once in CI. The production container applies migrations to an empty database before the smoke and Playwright checks.

For changes to startup, Docker, or persistence, also verify the following with a disposable database.

- Create an account, stop and restart the production container against the same database, then run the smoke test and sign in with the same account.
- Confirm graceful shutdown sends a zero exit code when the running server receives SIGTERM.
- Start a fresh container with invalid database configuration. Confirm a safe startup error and a nonzero exit code before the API listens.
