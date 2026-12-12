# Legacy assessment

The reference is [Onmaway development at 6da8226](https://github.com/avilyre/onmaway/tree/6da822615dfd36e8b9b323e2a16e6187f5dc93f4). This assessment covers the project layout and the parts used by the scaffold. Domain behavior and data migration require separate audits.

| Area          | Observation                                                                         | Decision                                                            |
| ------------- | ----------------------------------------------------------------------------------- | ------------------------------------------------------------------- |
| Monorepo      | npm workspaces include web, API, contracts, and game data                           | Rewrite the foundation with pnpm and two apps                       |
| Web bootstrap | Multiple gameplay and persistence providers wrap the application                    | Start with a small entry point and defer feature state              |
| Entry UI      | The main menu, login, and registration are separate legacy views                    | Adapt the main menu with inactive buttons                           |
| Visual system | Global CSS combines reusable tokens and feature animations                          | Migrate tokens and basic styles. Defer specialized effects          |
| Primitives    | Shared UI uses Radix, CVA, clsx, and tailwind-merge                                 | Adapt six base components and extract the class utility             |
| Gameplay      | The browser contains gameplay calculation and save logic                            | Rebuild incrementally around backend-owned state                    |
| API           | Fastify provides business modules, liveness, readiness, and optional static hosting | Reuse the liveness contract and the static hosting approach         |
| Persistence   | Prisma and PostgreSQL support the existing API                                      | Defer persistence and evaluate separate Supabase environments later |
| Delivery      | The legacy Docker image bundles web and API and runs database migration at startup  | Build a fresh portable image with no migration step                 |
| Telegram      | Legacy web configuration includes Telegram integration                              | Use credential-based authentication in a subsequent phase           |

Next, audit the legacy account and session flow before adding credential-based authentication. Evaluate the data model and migration requirements before introducing a database. Migrate gameplay slice by slice with server validation and persistence tests. Keep legacy hosting and player data intact throughout this work.
