# Way of Light

Way of Light is a mobile-first web RPG. Its player-facing name is **Caminho da Luz**. Version 0.1.0 displays the main menu and exposes a standalone API liveness check.

## Local setup

Use Node.js 24 and the pnpm version declared in the root package manifest.

```sh
pnpm install --frozen-lockfile
pnpm dev
pnpm check
```

Open the web app at <http://localhost:5173> and check the API at <http://localhost:3000/api/health/live>. Run `pnpm dev:web` or `pnpm dev:api` to start one app. Use `docker compose up --build` for containerized development.

See [development and testing](docs/development.md), [architecture](docs/architecture.md), [design system](docs/design-system.md), [deployment](docs/deployment.md), [legacy assessment](docs/migration.md), and [contributing](CONTRIBUTING.md).
