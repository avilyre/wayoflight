# Development and testing

Use Node.js 24.7 or newer within the 24.x series and the pnpm version specified by `packageManager`. Install with `pnpm install --frozen-lockfile`.

## Local development

Start PostgreSQL with `docker compose up -d --wait db`, run `pnpm db:migrate`, and start Vite and Fastify with `pnpm dev`. Vite serves port 5173 and proxies `/api` to Fastify on port 3000. Both processes use the same browser origin. A root `.env` file can override the database URL. See `.env.example`.

Run `docker compose up --build --wait` to start web, API, and PostgreSQL in Docker. The API container applies pending migrations before startup. Source mounts support Vite HMR and tsx watch. Rebuild after dependency changes. `docker compose down` preserves the database volume.

## Validation

- `pnpm check` checks formatting, lint, module boundaries, type checking, unit tests, and builds.
- `TEST_DATABASE_URL=<test-connection> pnpm test:integration` exercises Fastify with PostgreSQL. It creates and removes a unique test schema. Use a disposable database whose role can create schemas.
- `pnpm exec playwright install chromium` installs the browser. With a migrated local database and a built app, run `NODE_ENV=test PORT=3100 WEB_ROOT=apps/web/dist node --env-file-if-exists=.env apps/api/dist/server.js` in one terminal and `pnpm test:e2e` in another. Set `PLAYWRIGHT_BASE_URL` to use another running instance.
- `node scripts/smoke.mjs http://127.0.0.1:3100` checks the unified HTTP build and its direct routes.

### Character validation

The PostgreSQL integration suite covers starting values, session ownership, invalid input, name reuse and release, and rollback on a name conflict. It also exercises concurrent creation on one account and competing claims for a name across accounts.

The Playwright character test covers preview framing at 320, 375, 430, and 1440 px, name validation and suggestions, navigation, persistence after reload, cancellation, and replacement. It reports fullscreen as unavailable for this test because Chromium cannot resize a fullscreen window. The dedicated fullscreen test exercises native entry and manual exit.

With the built application running, set either or both output directories to capture screenshots. Use absolute paths to control where Playwright writes the PNGs.

```sh
AUTH_SCREENSHOTS=/tmp/wayoflight/auth CHARACTER_SCREENSHOTS=/tmp/wayoflight/characters pnpm test:e2e
```

`AUTH_SCREENSHOTS` captures authentication and the empty menu. `CHARACTER_SCREENSHOTS` captures the preview, details screen, and populated menu. Review the images before updating the affected files in `docs/review/auth/`.

### CI and deployment checks

CI runs on pull requests targeting `development` or `production`, pushes to `production`, and manual dispatches. It checks formatting, lint, types, and unit tests, then runs PostgreSQL integration tests. The Docker build compiles the application once in CI. The production container applies migrations to an empty database before the smoke and Playwright checks.

For changes to startup, Docker, or persistence, also verify the following with a disposable database.

- Create an account and character, restart the production container against the same database, run the smoke test, and sign in again to verify the saved character.
- Confirm graceful shutdown sends a zero exit code when the running server receives SIGTERM.
- Start a fresh container with invalid database configuration. Confirm a safe startup error and a nonzero exit code before the API listens.

### Game screen validation

The Playwright game test checks the protected route, entry from character selection, reload, responsive player controls, inventory dismissal and focus, equipment and backpack slots, and the logout failure and retry flow. Set `GAME_SCREENSHOTS` to an absolute directory to capture the navbar, inventory, and settings during the test.

### Inventory validation

Inventory tests create their own item fixtures. Use `NODE_ENV=test` for the built E2E server. CI smoke-tests the production image, then uses the same image with a separate database and the test environment for Playwright.

The browser tests that need a wounded character use `E2E_DATABASE_URL` to seed only the character created by the test in the disposable database serving the E2E instance.

### Character progression review

| Check                                          | Expected result                                                                                    |
| ---------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| Create a new character in development or test  | Level 1, 100/100 HP, 0/20 XP and six backpack entries, including 9,000 stars and five potions      |
| Equip the simple sword and armor               | Effective strength, defense and speed are 33, 33 and 30                                            |
| Replace them with the iron axe and armor       | Effective stats are 40, 38 and 24. The replacement and removal previews match the resulting stats  |
| Cancel a 10-star confirmation, then consume 10 | Cancellation preserves stock. Consumption gives 10/20 XP with no overlay                           |
| Consume 10 more stars                          | Level 2, 0/40 XP, 104/104 HP and one overlay                                                       |
| Consume 130 more stars                         | Level 4, 30/80 XP, 112/112 HP and one overlay showing the combined gains                           |
| Move the slider to 9,000 on a fresh character  | The quantity exceeds the useful limit of 8,700 and consumption is disabled                         |
| Drag near 8,700 and confirm the snapped value  | Level 30, 216/216 HP, base stats 44.50, 37.25 and 30, and 300 stars remaining                      |
| Try using the remaining stars                  | Both XP bars show Máx., the consume button is disabled and stock is preserved                      |
| Reload after leveling up                       | Character and inventory values persist and the overlay stays closed                                |
| Open a healing potion at full HP               | Consumption is disabled. The wounded-character test covers capped healing                          |
| Try to unequip while the backpack is full      | A Mochila cheia modal offers only Fechar and returns focus to Desequipar. Free one slot and retry. |
| Discard a star after reaching the cap          | Stock decreases while XP and attributes stay the same                                              |

Set `INVENTORY_REVIEW_DIR` to an absolute output directory for browser screenshots. The reviewed captures live in [docs/review/inventory](review/inventory).

The combat tests use the existing API fixtures with disposable accounts. Set `COMBAT_SCREENSHOTS` to an absolute directory when running `pnpm test:e2e e2e/combat.spec.ts` to capture the search, battle, rewards and inventory states for review.
