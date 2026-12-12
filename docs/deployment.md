# Deployment

The unified image serves React and Fastify on the same origin. It requires a migrated PostgreSQL database. Local development uses Docker Compose and its PostgreSQL owner. Development deployments use the existing Fly.io app `wayoflight` and Supabase project `wayoflight-db`. The root `fly.toml` defines the Fly.io configuration. The app has two provisioned machines in `iad` in the `app` process group, with one shared CPU and 256 MB of memory each. Automatic stop allows both machines to stop when idle.

## Connect to Supabase

Open **Connect** in the existing `wayoflight-db` project and copy its PostgreSQL URI for the `postgres` user. Use the **Direct connection** on networks with IPv6 access. Use the **Session pooler** on IPv4-only networks, where Supabase shows the username as `postgres.<project-ref>`. Both endpoints reach the same database. Percent-encode special characters in the password, use `sslmode=verify-full`, and configure the provider's trusted CA if the selected endpoint requires it.

Before deploying, verify the project and database with a read-only connection. Check whether the `wayoflight` schema and migration history already exist.

```sql
SELECT current_database(), current_user, to_regnamespace('wayoflight');
SELECT to_regclass('wayoflight.schema_migrations');
```

If the schema is already initialized, inspect the object owners and the migration history before changing permissions. The migration job reuses existing tables and history. If objects were installed under another owner, verify that `postgres` can manage them before deploying. If ownership must change, limit the change to the game schema and its four tables. Keep the schema out of the Supabase Data API's exposed schemas.

## Configure the development deployment

GitHub Actions is the sole automatic publisher. Before merging the config change, check the Fly.io dashboard and turn off native GitHub auto-deploy if it is enabled. If the dashboard only offers disconnection, verify the GitHub Actions token works independently before disconnecting the publishing integration. Keep the app, machines, and secrets in place.

The Fly.io dashboard can report a missing `fly.toml` when the selected branch lacks that file at its root. A temporary config generated during a workflow run is invisible to the dashboard. Verify that the dashboard references `development` when investigating this message.

| Platform                         | Setting                         | Value                                    |
| -------------------------------- | ------------------------------- | ---------------------------------------- |
| GitHub Environment `development` | `FLY_API_TOKEN` secret          | App-scoped deploy token for `wayoflight` |
| GitHub Environment `development` | `MIGRATION_DATABASE_URL` secret | TLS connection as `postgres`             |
| Fly.io app `wayoflight`          | `DATABASE_URL` secret           | TLS connection as `postgres`             |

Use the dashboards or a trusted terminal to enter credentials securely. Rotate any previously shared deploy token. Stage the Fly.io database secret before the merge. For example, after loading the URL securely into a shell variable, pass it through standard input with `printf 'DATABASE_URL=%s\n' "$DATABASE_URL" | fly secrets import --stage --app wayoflight`. Keep connection strings out of logs, chat, and Git. Configure `APP_ORIGIN` explicitly if you use a custom domain.

### PostgreSQL CA for GitHub Actions

If the migration step reports a TLS trust-chain error, download the PostgreSQL root certificate from the Supabase dashboard for the target project. In GitHub **Settings → Environments → development → Environment variables**, create `SUPABASE_CA_CERT` and paste the full PEM contents, including the `BEGIN CERTIFICATE` and `END CERTIFICATE` lines. A CA certificate is public. Keep the connection URL and password in `MIGRATION_DATABASE_URL`.

The workflow validates the PEM and adds it to Node's trust store for the migration step. Keep `sslmode=verify-full` and use the hostname from Supabase Connect. If Fly.io reports a trust-chain error after migrations pass, check the CA for the Fly.io endpoint separately.

## Migrations and health checks

Add numbered SQL files under `apps/api/migrations`. Keep applied migrations immutable. Keep changes backward compatible with the currently deployed image.

Only a successful push to `development` can run remote migrations. The deploy job checks the GitHub and Fly.io secrets, installs the pinned dependencies, and runs `pnpm db:migrate` with the migration secret. The migrator creates the private `wayoflight` schema if needed and applies migrations inside it. The API uses the same schema on every connection. If an earlier deployment recorded a retired migration, its ledger entry is preserved. PostgreSQL serializes migrations using an advisory lock. A migration failure rolls back the transaction and stops the workflow before Fly.io deploys. Pull requests validate the versioned Fly configuration and test against an isolated PostgreSQL service. After a successful CI run on `development`, the deploy job runs `flyctl deploy --remote-only --config fly.toml` from the repository root.

The API verifies the required tables before it listens. `GET /api/health/live` reports process health. `GET /api/health/ready` probes PostgreSQL and the required tables and returns HTTP 503 with `HEALTH-01` if the check fails. Fly.io uses readiness to check the deployment. The smoke script checks both endpoints and the browser routes.

The workflow reports migration, deployment, and smoke-test results in separate steps. For a deploy failure, inspect the Fly build output, machine events, and app logs. For a smoke-test failure, inspect the health endpoints and application logs for the new release.

After the first remote deploy, verify registration, login, session restoration, and logout over HTTPS with a disposable account. Confirm persistence across an application restart. The shared `postgres` credential has administrative privileges and is for the development project.

## Rollback

Before merging a deploy change, identify the last healthy image with `fly releases --app wayoflight --image`. Redeploy it with its matching Fly.io configuration and current primary region. Check the health endpoints supported by that revision, and verify the public page. The initial authentication migrations are additive and can remain applied during an application rollback.

Use a separate Supabase project and separate secrets for any future production environment.
