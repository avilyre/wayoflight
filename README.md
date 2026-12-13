# Way of Light

Way of Light is a mobile-first web RPG. Its player-facing name is **Caminho da Luz**. Players can register, sign in, and create one character per account. The menu displays the saved character on subsequent visits. Players can replace it after confirming the permanent loss of its progress.

## Local setup

Use Node.js 24.7 or newer within the 24.x series and the pnpm version declared in the root package manifest.

```sh
pnpm install --frozen-lockfile
docker compose up -d --wait db
pnpm db:migrate
pnpm dev
pnpm check
```

Open the web app at <http://localhost:5173> and check the API at <http://localhost:3000/api/health/live>. Run `pnpm dev:web` or `pnpm dev:api` to start one app. Use `docker compose up --build` for containerized development.

See [development and testing](docs/development.md), [architecture](docs/architecture.md), [design system](docs/design-system.md), [deployment](docs/deployment.md), [legacy assessment](docs/migration.md), and [contributing](CONTRIBUTING.md).
