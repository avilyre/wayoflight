# Deployment on Render

The Docker image serves React and Fastify on one origin. It applies pending SQL migrations before it starts the API. GitHub Actions builds and tests the image against disposable PostgreSQL. The service uses the existing Supabase project `wayoflight-db` and the `wayoflight` schema.

## Prepare Supabase

Use the connection information in **Connect** for the existing project. Prefer **Session pooler** for IPv4 and use its full username. Use **Direct connection** when the service has connectivity to that endpoint. The migration and runtime rely on connections that preserve session state. Set `sslmode=verify-full` and use the exact hostname shown by Supabase. Percent-encode special characters in the password.

Before the first deploy, verify the target database, existing schema, table owners, and migration history. Confirm a current backup or recovery point. Check both `public` and `wayoflight` if the database has been used with earlier configurations. If both schemas contain V2 data, reconcile them before publishing. The current Supabase Session Pooler deployment required an additional CA to pass TLS verification.

```sql
SELECT current_database(), current_user;
SELECT to_regclass('wayoflight.schema_migrations');
SELECT table_schema, table_name
FROM information_schema.tables
WHERE table_schema IN ('public', 'wayoflight')
  AND table_name IN ('users', 'sessions', 'auth_attempts', 'characters', 'schema_migrations');
```

The development credential needs access to the existing tables and the ability to run pending migrations in `wayoflight`. Prefer a dedicated role with privileges scoped to that schema. If a dedicated role needs ownership changes, review them first and keep them scoped to the V2 objects. Keep the schema outside the exposed schemas of the Supabase Data API.

## Create the Web Service

After merging the deployment PR, create a new Web Service using these settings.

| Setting                               | Value                                            |
| ------------------------------------- | ------------------------------------------------ |
| Name                                  | `wayoflight`, if available                       |
| Repository                            | `avilyre/wayoflight`                             |
| Branch                                | `development`                                    |
| Runtime                               | Docker                                           |
| Region                                | Available region closest to the Supabase project |
| Root Directory                        | Leave blank                                      |
| Dockerfile Path                       | `./Dockerfile`                                   |
| Docker Build Context                  | `.`                                              |
| Docker Command and Pre-Deploy Command | Leave blank                                      |
| Auto-Deploy                           | Off                                              |
| Health Check Path                     | `/api/health/ready`                              |
| Persistent Disk                       | None                                             |

Set the following in the service environment before publishing. The current Supabase Session Pooler deployment required an additional CA to pass TLS verification.

| Variable              | Value                                                                                           |
| --------------------- | ----------------------------------------------------------------------------------------------- |
| `DATABASE_URL`        | Verified TLS connection string for the existing Supabase database                               |
| `APP_ORIGIN`          | Actual public HTTPS origin, without a trailing slash, such as `https://wayoflight.onrender.com` |
| `NODE_EXTRA_CA_CERTS` | `/etc/secrets/supabase-ca.crt` if the endpoint needs an additional CA                           |

For an additional CA, obtain the official PostgreSQL CA from the Supabase dashboard and add it on Render as a Secret File named `supabase-ca.crt`. Both Node processes use the same trust store settings. Keep credentials in the dashboard. Render provides `PORT`, and the image sets `NODE_ENV` and `WEB_ROOT`.

## Publish and verify

After the pull request passes CI, merge it and publish manually from the Render dashboard. Use a manual CI dispatch on `development` when you need to validate the exact merge commit before deployment. Check the build and startup logs. The container should report successful migrations before it starts listening. Use the service URL to run `node scripts/smoke.mjs https://YOUR-SERVICE.onrender.com`. The migration `002-characters.sql` creates `wayoflight.characters` and its unique name index. After deployment, confirm that the following query returns one row with the expected table.

```sql
SELECT name, to_regclass('wayoflight.characters') AS character_table
FROM wayoflight.schema_migrations
WHERE name = '002-characters.sql';
```

Use a disposable account over HTTPS for these checks. Confirming replacement permanently deletes that account’s previous character and progress.

1. Register, sign in, create a character, and reload. Verify that the session and character summary return.
2. Start a replacement and cancel. Verify that the original character remains. Then confirm a replacement with a different name and check the updated summary.
3. Sign out. After a restart or second deploy, sign in again and verify the replacement name and level.

If startup fails, use the reported configuration, database, web assets, or port error to diagnose the issue. A failed migration exits before the API listens. A running API returns HTTP 503 with `HEALTH-01` when its database readiness check fails. Share the deployed commit and sanitized logs when requesting help.

Keep applied SQL migrations immutable and compatible with the previous release. For rollback, choose a previously healthy Render deploy after checking compatibility with the applied migrations. A container rollback leaves the database history in place.
