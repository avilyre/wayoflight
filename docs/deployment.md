# Deployment

Build the unified image from the repository root with `docker build -t wayoflight:local .`. It runs Fastify as an unprivileged user, serves the web build on the same origin, and requires a migrated PostgreSQL database. Set `DATABASE_URL`, `PORT`, and `APP_ORIGIN` when testing an image outside Fly.io. On Fly.io the origin defaults to `https://<app>.fly.dev`. Set `APP_ORIGIN` explicitly when using a custom domain.

## Supabase setup before the first auth deploy

1. Create a Supabase project dedicated to Way of Light, preferably close to the Fly.io region. Disable the Supabase Data API if it is unused. The web client talks to Fastify, which owns credential validation and sessions.
2. In the SQL editor, create a dedicated login role with a strong password and a private schema that role owns. Set its default search path to the private schema. Enter the password securely and keep the schema out of the Data API's exposed schemas.

   ```sql
   CREATE ROLE wayoflight LOGIN PASSWORD '<generated-password>';
   CREATE SCHEMA wayoflight AUTHORIZATION wayoflight;
   REVOKE ALL ON SCHEMA wayoflight FROM PUBLIC;
   ALTER ROLE wayoflight IN DATABASE postgres SET search_path TO wayoflight;
   ```

3. Use the Supabase **Connect** panel to obtain a direct connection or a **Session pooler** connection for IPv4 access. Use the dedicated database role with that endpoint's username format, encode any special characters in its password, and require verified TLS using `sslmode=verify-full`. Use the provider's CA certificate if your client needs an explicit trust root. Avoid the transaction pooler for this setup.
4. In a trusted terminal, load the connection URL into `DATABASE_URL` securely and run `pnpm db:migrate` from the new revision. The migrations are transactional and safe to re-run. Keep credentials out of shell history, logs, and Git.
5. Set that `DATABASE_URL` as a Fly.io secret for the correct app. For an already-running app, use staged secrets (`fly secrets set --stage`) so the new value is applied with the next deploy. Keep the app-scoped `FLY_API_TOKEN` in the GitHub `development` environment. Set its `FLY_APP_NAME` variable to the intended app if the default `wayoflight-dev` differs.

The server checks for the schema at startup. Apply migrations and stage the secret before merging the auth PR into `development`. A successful push CI run deploys the unified image and checks the public site, direct browser routes, assets, and API liveness. Verify registration and login on the deployed origin with a disposable account.

## Rollback

Identify the last healthy image with `fly releases --app <app> --image`. Redeploy it with `fly deploy --app <app> --config infrastructure/fly/development.toml --image <image>` and run `node scripts/smoke.mjs https://<app>.fly.dev`. Use the configuration from the matching revision if it changed. The initial authentication migration is additive and can remain in place during an application rollback.
