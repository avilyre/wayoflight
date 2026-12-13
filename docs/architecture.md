# Architecture

The monorepo has two private pnpm workspaces. The web app owns browser UI and the design system. The API owns HTTP behavior, accounts, and sessions. It will own official gameplay outcomes and persistent game state.

The app composes features from shared primitives. Lint checks import boundaries and cycles. Fastify separates application construction, server startup, and domain routes. The unified production image serves the web build and API on the same origin. Vite proxies relative API requests during development.

The application requests native fullscreen on the first supported user interaction across all routes. It respects manual exit until the next full page load. The layout uses the available viewport when fullscreen is unavailable.

## Authentication

React Router maps `/` to a redirect to `/welcome`, and provides `/register`, `/login`, and the protected `/character-selection` route. Its loader requests the current session before rendering. The character menu shows the current character and offers New Character and Sign Out.

PostgreSQL stores normalized users and hashes of opaque session tokens. The API stores passwords with Argon2id and sets a seven-day HttpOnly cookie at login. Cookie-authenticated writes require the configured browser origin. Rate limits are shared across instances through PostgreSQL and use the client IP resolved by Fastify through one trusted reverse proxy in hosted HTTPS deployments. Registration allows five attempts and login twelve per ten-minute window. Registration and login require passwords of 6 to 16 Unicode code points and accept any composition. Account responses expose an ID and username. The session endpoint returns 401 for missing or expired authentication, and logout removes the current session.

## Character creation

The protected routes `/character-creation` and `/character-creation/details` preview the single `male-01` model and collect a draft name in memory. The frontend maps the model ID to bundled body and portrait assets. PostgreSQL stores one character per account, including the case-preserving name, model ID, level, experience, strength, defense, speed, current and maximum HP, gold, and creation time. The API returns an empty inventory.

All character endpoints require a session and send `Cache-Control: no-store`.

| Operation                         | Contract                                                                                 |
| --------------------------------- | ---------------------------------------------------------------------------------------- |
| `GET /api/characters/me`          | Returns `{ character }` or `{ character: null }`                                         |
| `GET /api/characters/creation`    | Returns `modelId`, `initialAttributes`, and `currentCharacterId`                         |
| `GET /api/characters/random-name` | Returns `{ name }`. Accepts `exclude` and allows 60 requests per ten minutes per account |
| `POST /api/characters`            | Accepts `name`, `modelId`, and `replaceCharacterId`. Returns 201 with `{ character }`    |

Names are globally unique across ASCII case and contain 3–20 ASCII letters. A suggestion checks the database at the time of the request. The unique index enforces availability at creation. The session supplies the owner and the server supplies all starting values. The API locks the account row and checks that the current character ID matches the submitted ID. A first creation requires a null ID. A confirmed replacement deletes the old character and inserts a fresh character in one transaction. Conflicts roll back the transaction.

| Code    | Status        | Meaning                                                 |
| ------- | ------------- | ------------------------------------------------------- |
| CHAR-01 | 400           | Invalid name                                            |
| CHAR-02 | 409           | Name already in use                                     |
| CHAR-03 | 400           | Unsupported model                                       |
| CHAR-04 | 409           | Character state changed since confirmation              |
| CHAR-05 | 500           | Character or creation configuration could not be loaded |
| CHAR-06 | 500           | Character could not be saved                            |
| CHAR-07 | 503           | A name could not be suggested                           |
| CHAR-08 | 429           | Name suggestion limit reached                           |
| CHAR-09 | 400, 413, 415 | Invalid request payload                                 |
| CHAR-10 | Client        | Network failure                                         |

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

Use the shared Button for menu actions. Solid is the primary variant and the default. Outline is for secondary actions. Reserve Ghost for quiet actions where the design calls for it. On the character menu, New Character uses Solid when the account has no character. With a character, the menu shows its summary and New Character uses Outline. Sign Out uses Outline in both states. Use PageLayout with PageHeader for internal pages that need a circular back button. The screen supplies the destination through a callback.

Use the Button loading state for pending requests. It displays a centered spinner, keeps the button dimensions stable, prevents activation, and respects reduced motion. Supply a short Brazilian Portuguese loading label for assistive technology. Disable the page header's back action during form submission.

## Database readiness

`GET /api/health/live` returns HTTP 200 with `{"status":"ok"}` when the process responds. `GET /api/health/ready` checks the database and required authentication tables. It returns HTTP 200 with `{"status":"ready"}` or HTTP 503 with `{"error":{"code":"HEALTH-01"}}` when the application cannot serve database-backed requests.
