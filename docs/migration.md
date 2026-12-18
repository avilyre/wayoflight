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

The navbar and inventory display character data from the existing API. Their XP bars use a temporary 50/100 value for visual review while the next-level threshold is unavailable. Before persistent inventory, the game screen displayed ten empty item slots and five equipment slots, including three locked spaces. Settings provide a return to character selection and account logout.

## Inventory rules and item artwork

Migration 003 adds persistent item ownership, authoritative equipment and potion actions, and inventory revisions. The browser renders backpack and equipment entries from the character response. The Onmaway inventory detail informed the footer layout. The Way of Light components and visual tokens provide its presentation.

The first playable definitions are Espada Simples, Armadura Simples and Poção de Vida. Item artwork comes from Onmaway commit `6da822615dfd36e8b9b323e2a16e6187f5dc93f4`. The import includes all 38 WebP files in the equipment, materials and tools directories and reuses the two existing interface images referenced by items. The three additional files found during the directory audit are `steel_sword.webp`, `stone_spear.webp` and `scroll.webp`. Archived PNG sources in the legacy backup directory stay with the source artwork.

## Character progression

Wayoflight applies the Onmaway level curve in the API and adopts its level-up overlay. The level cap is 30. Inventory tests seed XP stars and iron equipment to validate progression and modifiers.

## City

The outskirts and interior reuse nine original Onmaway illustrations from commit `6da822615dfd36e8b9b323e2a16e6187f5dc93f4`. The source files live under `images/cities/oakhaven` and `images/cities/dunmore` in the legacy web public directory. The two Dunmore files, `mine.png` and `stone-forest.png`, depict the mine and ruins of Oakhaven in the legacy catalog. The city artwork uses lossless WebP with the original dimensions. The original tavern illustration becomes `chat.webp`. Both screens use existing interface icons.

## Outdoor location catalogs

The four outskirts locations use 17 material definitions and 11 enemy definitions from Onmaway commit `6da8226`. Ten original enemy WebP files are served from the web app, with the two wolves sharing one image. Each location keeps its original resource order. Rei Lobo joins the forest and Rei Goblin joins the mine. All four bosses appear without a mission requirement. Enemy definitions are reusable across locations and features. Legacy drops for items still pending migration remain catalog references for a future rewards implementation.

Gathering uses the shared game feedback overlay for the confirmed batch total. The same queue can present item grants from future game features.
