# Architecture

The monorepo has two private pnpm workspaces. The web app owns browser UI and the design system. The API owns HTTP behavior, accounts, and sessions. It will own official gameplay outcomes and persistent game state.

The app composes features from shared primitives. Lint checks import boundaries and cycles. Fastify separates application construction, server startup, and domain routes. The unified production image serves the web build and API on the same origin. Vite proxies relative API requests during development.

The application requests native fullscreen on the first supported user interaction across all routes. It respects manual exit until the next full page load. The layout uses the available viewport when fullscreen is unavailable.

## Authentication

React Router maps `/` to a redirect to `/welcome`, and provides `/register`, `/login`, and the protected `/character-selection` route. Its loader requests the current session before rendering. The character menu shows Continue, New Character, and Sign Out. Continue will resume the last character created. Continue and New Character are disabled until character persistence is implemented.

PostgreSQL stores normalized users and hashes of opaque session tokens. The API stores passwords with Argon2id and sets a seven-day HttpOnly cookie at login. Cookie-authenticated writes require the configured browser origin. Rate limits are shared across instances through PostgreSQL and use the client IP resolved by Fastify through one trusted reverse proxy in hosted HTTPS deployments. Registration allows five attempts and login twelve per ten-minute window. Registration and login require passwords of 6 to 16 Unicode code points and accept any composition. Account responses expose an ID and username. The session endpoint returns 401 for missing or expired authentication, and logout removes the current session.

## API error codes

Each new or changed API operation must define stable codes for errors it exposes. Use `<DOMAIN>-<NUMBER>` and return a JSON object shaped as `{ "error": { "code": "AUTH-01" } }` with the correct HTTP status. Field validation can also include `error.fields`, a map from field name to a stable reason. Keep published codes stable, document them by domain, and test both the status and code. Log the same code with the request ID. Keep credentials, session tokens, cookies, and database details out of public errors and logs.

| Code    | Status           | Meaning                                                         |
| ------- | ---------------- | --------------------------------------------------------------- |
| AUTH-01 | 401              | Invalid credentials, including unknown users                    |
| AUTH-02 | 429              | Authentication attempt limit reached                            |
| AUTH-03 | Client           | No response due to a network error                              |
| AUTH-04 | 500              | Registration failed                                             |
| AUTH-05 | 500              | Login or session lookup failed                                  |
| AUTH-06 | 401              | Missing, invalid, or expired session                            |
| AUTH-07 | 500              | Logout failed                                                   |
| AUTH-08 | 400, 413, or 415 | Invalid fields, invalid body, too large, or unsupported content |
| AUTH-09 | 409              | Username unavailable                                            |
| AUTH-10 | 403              | Invalid request origin                                          |

The frontend maps codes to short Brazilian Portuguese messages and shows the code on error toasts. Inline field errors and success toasts show text alone.

## Web action controls

Use the shared Button for menu actions. Solid is the primary variant and the default. Outline is for secondary actions. Reserve Ghost for quiet actions where the design calls for it. On the character menu, Continue uses Solid, while New Character and Sign Out use Outline. Use PageLayout with PageHeader for internal pages that need a circular back button. The screen supplies the destination through a callback.

Use the Button loading state for pending requests. It displays a centered spinner, keeps the button dimensions stable, prevents activation, and respects reduced motion. Supply a short Brazilian Portuguese loading label for assistive technology. Disable the page header's back action during form submission.

## Database readiness

`GET /api/health/live` returns HTTP 200 with `{"status":"ok"}` when the process responds. `GET /api/health/ready` checks the database and required authentication tables. It returns HTTP 200 with `{"status":"ready"}` or HTTP 503 with `{"error":{"code":"HEALTH-01"}}` when the application cannot serve database-backed requests.
