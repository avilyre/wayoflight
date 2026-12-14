# Legacy assessment

The reference is [Onmaway development at 6da8226](https://github.com/avilyre/onmaway/tree/6da822615dfd36e8b9b323e2a16e6187f5dc93f4). This assessment covers the project layout and the parts used by the scaffold. Domain behavior and data migration require separate audits.

| Area          | Observation                                                                         | Decision                                                       |
| ------------- | ----------------------------------------------------------------------------------- | -------------------------------------------------------------- |
| Monorepo      | npm workspaces include web, API, contracts, and game data                           | Rewrite the foundation with pnpm and two apps                  |
| Web bootstrap | Multiple gameplay and persistence providers wrap the application                    | Start with a small entry point and defer feature state         |
| Entry UI      | The main menu, login, and registration are separate legacy views                    | Provide a public menu and account flows                        |
| Visual system | Global CSS combines reusable tokens and feature animations                          | Migrate tokens and basic styles. Defer specialized effects     |
| Primitives    | Shared UI uses Radix, CVA, clsx, and tailwind-merge                                 | Adapt six base components and extract the class utility        |
| Gameplay      | The browser contains gameplay calculation and save logic                            | Rebuild incrementally around backend-owned state               |
| API           | Fastify provides business modules, liveness, readiness, and optional static hosting | Reuse the liveness contract and the static hosting approach    |
| Persistence   | Prisma and PostgreSQL support the existing API                                      | Keep V2 SQL migrations and the existing Supabase database      |
| Delivery      | The legacy Docker image bundles web and API and runs database migration at startup  | Run V2 migrations before starting the API in the unified image |
| Telegram      | Legacy web configuration includes Telegram integration                              | Use credential-based authentication in a subsequent phase      |

## V2 progress

The pnpm monorepo, unified Docker image, PostgreSQL migrations, registration, login, and sessions are implemented. The Render deployment was validated with the existing Supabase database before merge. The protected character menu displays the persisted character. Character creation and replacement use server-controlled defaults. Gameplay remains to be implemented.

Migrate gameplay slice by slice with server validation and persistence tests. Keep legacy hosting and player data intact during this work.

## Player navbar and inventory

The protected game screen reuses the Onmaway interface artwork at commit `6da8226`. The local catalog contains 27 WebP icons and uses the WebP version of the chest. The legacy `trasure.webp` filename is normalized to `treasure.webp`.

The navbar and inventory display character data from the existing API. Their XP bars use a temporary 50/100 value for visual review while the next-level threshold is unavailable. The inventory displays ten empty item slots and five equipment slots, including three locked spaces. Settings provide a return to character selection and account logout.
