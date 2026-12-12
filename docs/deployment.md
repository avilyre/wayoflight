# Deployment

The unified image serves React and Fastify on the same origin. It requires a migrated PostgreSQL database. Local development uses Docker Compose and its PostgreSQL owner. Development deployments use the existing Fly.io app `wayoflight` and Supabase project `wayoflight-db`. The workflow preserves the live Fly.io primary region.

## Bootstrap Supabase

Confirm the project reference and region for `wayoflight-db` in the Supabase dashboard. Use PostgreSQL directly and keep the `wayoflight` schema out of the Data API's exposed schemas.

1. Connect with `psql` as the Supabase database administrator and run `\i infrastructure/postgres/bootstrap.sql` from the repository root. The script creates two roles and a private schema in a transaction. Run it once per database. If the roles or schema already exist, inspect their ownership and permissions before applying the script again.
2. Run `\password wayoflight_migrator` and `\password wayoflight_app` in the same administrator session. Use two independently generated passwords. The migrator owns the schema. The runtime role gets schema usage and the specific table operations granted by the SQL migrations.
3. In Supabase's **Connect** panel, use the Session pooler when the clients require IPv4. Use the direct endpoint when IPv6 is available and verified. Substitute the technical role into the endpoint's username format. For the Session pooler, the username is `<role>.<project-ref>`. Percent-encode special characters and use `sslmode=verify-full`. Use the provider's trusted CA if the selected endpoint requires it. Keep the runtime and migration URLs pointed at the same database.

## Configure the development deployment

| Platform                         | Setting                         | Value                                    |
| -------------------------------- | ------------------------------- | ---------------------------------------- |
| GitHub Environment `development` | `FLY_APP_NAME` variable         | `wayoflight`, also the workflow default  |
| GitHub Environment `development` | `FLY_API_TOKEN` secret          | App-scoped deploy token for `wayoflight` |
| GitHub Environment `development` | `MIGRATION_DATABASE_URL` secret | TLS connection as `wayoflight_migrator`  |
| Fly.io app `wayoflight`          | `DATABASE_URL` secret           | TLS connection as `wayoflight_app`       |

Use the dashboards or a trusted terminal to enter credentials securely. Rotate any previously shared deploy token. Stage the Fly.io database secret before the merge. For example, after loading the URL securely into a shell variable, pass it through standard input with `printf 'DATABASE_URL=%s\n' "$DATABASE_URL" | fly secrets import --stage --app wayoflight`. Keep connection strings out of logs, chat, and Git. Configure `APP_ORIGIN` explicitly if you use a custom domain.

## Migrations and health checks

Add numbered SQL files under `apps/api/migrations`. Keep applied migrations immutable. Grant the runtime role only the operations it needs on new tables, guarded for the hosted role and schema as in migration 002. Keep changes backward compatible with the currently deployed image.

Only a successful push to `development` can run remote migrations. The deploy job checks the secrets and current Fly.io region, installs the pinned dependencies, and runs `pnpm db:migrate` with the migrator secret. PostgreSQL serializes migrations using an advisory lock. A migration failure rolls back the transaction and stops the workflow before Fly.io deploys. Pull requests test against an isolated PostgreSQL service.

The API verifies the required tables before it listens. `GET /api/health/live` reports process health. `GET /api/health/ready` probes PostgreSQL and the required tables and returns HTTP 503 with `HEALTH-01` if the check fails. Fly.io uses readiness to check the deployment. The smoke script checks both endpoints and the browser routes.

After the first remote deploy, verify registration, login, session restoration, and logout over HTTPS with a disposable account. Confirm persistence across an application restart and that the runtime role cannot create tables.

## Rollback

Identify the last healthy image with `fly releases --app wayoflight --image`. Redeploy it with its matching Fly.io configuration and current primary region. Check the health endpoints supported by that revision, and verify the public page. The initial authentication migrations are additive and can remain applied during an application rollback.

Use a separate Supabase project and separate secrets for any future production environment.
