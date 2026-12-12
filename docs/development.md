# Development and testing

Use Node.js 24 and the pnpm version specified by `packageManager`. Install with `pnpm install --frozen-lockfile`. The workspace explicitly allows the esbuild installation script needed by tsx.

- `pnpm dev` starts Vite on port 5173 and Fastify on port 3000.
- `pnpm dev:web` and `pnpm dev:api` run either app independently.
- `pnpm check` runs formatting, lint, import checks, type checks, Vitest, and builds.
- `pnpm test:watch` starts both workspace test runners in watch mode.
- `pnpm build && WEB_ROOT=apps/web/dist pnpm start` runs the combined build locally.

Run `docker compose up --build --wait` to start the two development containers. Source mounts support Vite HMR and tsx watch. Rebuild after dependency or manifest changes. Run `docker compose down` to stop the services. Published development ports are bound to loopback.

The web test covers the menu, disabled actions, version, and absence of fetch calls during rendering and clicks. The API tests use Fastify injection for liveness and unknown routes. Deployment smoke checks exercise the actual container. Review the menu visually at widths 320, 375, 430, 768, and 1440 pixels.
