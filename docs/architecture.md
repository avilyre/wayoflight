# Architecture

The monorepo has two private pnpm workspaces. The web app owns browser UI and the design system. The API manages accounts and sessions, validates character creation, and persists the official character state in PostgreSQL.

The app composes features from shared primitives. Lint checks import boundaries and cycles. Fastify separates application construction, server startup, and domain routes. The unified production image serves the web build and API on the same origin. Vite proxies relative API requests during development.

The application requests native fullscreen on the first supported user interaction across all routes. It respects manual exit until the next full page load. The layout uses the available viewport when fullscreen is unavailable.

## Authentication

React Router maps `/` to a redirect to `/welcome`, and provides `/register`, `/login`, and the protected `/character-selection` route. Its loader requests the current session before rendering. The character menu shows the current character and offers New Character and Sign Out.

PostgreSQL stores normalized users and hashes of opaque session tokens. The API stores passwords with Argon2id and sets a seven-day HttpOnly cookie at login. Cookie-authenticated writes require the configured browser origin. Rate limits are shared across instances through PostgreSQL and use the client IP resolved by Fastify through one trusted reverse proxy in hosted HTTPS deployments. Registration allows five attempts and login twelve per ten-minute window. Registration and login require passwords of 6 to 16 Unicode code points and accept any composition. Account responses expose an ID and username. The session endpoint returns 401 for missing or expired authentication, and logout removes the current session.

## Character creation

The protected route `/character-creation` previews the single `male-01` model and collects the character name in memory on the same screen. Returning to the menu or reloading discards the draft. The frontend maps the model ID to [body and portrait assets](design-system.md#character-artwork).

### Starting state

The API sets level 1, experience 0, gold 0, 100 current HP, and 100 maximum HP. Strength, defense, and speed each start at 30. Only the name, model ID, and expected character ID come from the form.

PostgreSQL stores one character per account, including the case-preserving name, model ID, level, experience, strength, defense, speed, current and maximum HP, gold, and creation time.

### Character API

All character endpoints require a session and send `Cache-Control: no-store`.

| Operation                         | Contract                                                                                 |
| --------------------------------- | ---------------------------------------------------------------------------------------- |
| `GET /api/characters/me`          | Returns `{ character }` or `{ character: null }`                                         |
| `GET /api/characters/creation`    | Returns `modelId` and `currentCharacterId`                                               |
| `GET /api/characters/random-name` | Returns `{ name }`. Accepts `exclude` and allows 60 requests per ten minutes per account |
| `POST /api/characters`            | Accepts `name`, `modelId`, and `replaceCharacterId`. Returns 201 with `{ character }`    |

Names are globally unique across ASCII case and contain 3–20 ASCII letters. A suggestion checks the database at the time of the request. The unique index enforces availability at creation. The session supplies the owner and the server supplies all starting values. The API locks the account row and checks that the current character ID matches the submitted ID. A first creation requires a null ID. A confirmed replacement deletes the old character and inserts a fresh character in one transaction. The player may reuse their own name, including a change of capitalization. Choosing a different name releases the previous one at commit.

Concurrent requests for one account serialize on the account lock. A stale confirmation returns `CHAR-04` and the client refreshes the current ID before another attempt. When two accounts claim the same name, the unique index rejects one write with `CHAR-02`. The transaction rolls back any deletion, preserving the previous character.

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

## Game screen

The protected game layout owns the player bar and inventory. Its loader checks the session and reads `GET /api/characters/me`. A missing character redirects to character selection. Settings use the existing account logout flow.

Continuing, creating or replacing a character opens the outskirts at `/game/entrance`. The game index redirects there as well. The child routes `/game/entrance`, `/game/city`, `/game/city/market`, and `/game/city/market/store` share the game layout and its character state. Entering and exiting the city or opening the Market and My Store change the URL. The entrance loader reads `GET /api/locations`. The authenticated response contains `{ locations }` with each location's name, description, artwork keys, and ordered resource and enemy previews. The remaining interior cards and ranking preview are informational.

The API keeps static material, enemy and location catalogs. Locations reference materials and enemies by ID. Multiple locations can reference the same definition, and other game features can use those definitions independently. Gathering settings, enemy attributes and loot tables stay on the server. The location read cannot change character state.

`GET /api/locations` returns 200 for a valid session, 401 with `AUTH-06` for a missing or expired session, and 500 with `LOC-01` when the lookup fails.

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

Use the shared Button for menu actions. Solid is the primary variant and the default. Outline is for secondary actions. Reserve Ghost for quiet actions where the design calls for it. See [character controls](design-system.md#character-controls) for the menu variants. Use PageLayout with PageHeader for internal pages that need a circular back button. The screen supplies the destination through a callback.

Use the Button loading state for pending requests. It displays a centered spinner, keeps the button dimensions stable, prevents activation, and respects reduced motion. Supply a short Brazilian Portuguese loading label for assistive technology. Disable the page header's back action during form submission.

## Database readiness

`GET /api/health/live` returns HTTP 200 with `{"status":"ok"}` when the process responds. `GET /api/health/ready` checks database access to `users`, `sessions`, `auth_attempts`, `characters` (including `inventory_revision` and `achievements_revision`), `character_items`, `character_gathering`, `character_combat`, `character_rewards`, `character_achievements`, `character_achievement_slots`, `character_masteries`, `character_exploration`, and `market_listings`. It returns HTTP 200 with `{"status":"ready"}` or HTTP 503 with `{"error":{"code":"HEALTH-01"}}` when the application cannot serve database-backed requests.

## Inventory

The items module owns catalog definitions, equipment modifiers and consumable effects. The character module owns the starter kit, and the inventory module applies item definitions to backpack and equipment operations. PostgreSQL stores stable entry IDs, catalog IDs, quantities and equipped slots in `character_items`. One entry occupies one backpack slot, including a stack. Each character has ten backpack slots and one slot each for a weapon and armor. Equipped items occupy a separate slot.

Character reads, creation and successful inventory commands return the same character shape, including base and effective attributes, backpack entries, equipment, capacity, revision and projections for equipping or removing gear. The UI uses the returned snapshot for the player bar, inventory and detail. The XP bars use the current-level balance and `experienceForNextLevel`. The threshold is `null` at level 30.

Use `POST /api/characters/me/inventory/{equip,unequip,use,discard}` with `characterId`, `entryId` and `revision`. Include `quantity` for discard and for consuming multiple units. Omitted consumption quantities default to one. A batch restores HP up to the maximum and rejects quantities beyond the number of units needed to reach that maximum. Authentication and allowed origins apply to the commands. The API acquires the same account lock as character replacement, verifies the character and revision, then persists item and HP changes together. Successful commands increment the revision. Clients reconcile conflicts and uncertain results through the character read.

New characters start at full HP with the items configured in `starterKit` in every environment. The array is currently empty. Inventory tests seed their own fixtures.

Each star grants 1 XP. The authoritative character rules require 20 × the current level to advance and carry the remaining XP between levels. Each level adds 4 current and maximum HP, 0.50 base strength and 0.25 base defense. Level 30 requires 8,700 total XP and resets the current-level balance to zero. XP item responses include `experiencePerUnit` and `maxUsefulQuantity`. The existing consumption command commits stock, progression and revision together. The effective attributes include gear modifiers, while the persisted attributes remain the level-based values.

| Code   | HTTP | Meaning                                           |
| ------ | ---- | ------------------------------------------------- |
| INV-01 | 400  | Invalid command or quantity                       |
| INV-02 | 404  | Entry unavailable for this character              |
| INV-03 | 409  | Character or inventory revision has changed       |
| INV-04 | 409  | Insufficient quantity                             |
| INV-05 | 409  | Action incompatible with the item or its location |
| INV-06 | 409  | HP is already full                                |
| INV-07 | 409  | Equipped item must be unequipped before discard   |
| INV-08 | 409  | Backpack is full                                  |
| INV-09 | 500  | Inventory request failed                          |
| INV-10 | 409  | Quantity exceeds the units needed to restore HP   |
| INV-11 | 409  | Character has already reached the level cap       |
| INV-12 | 409  | Quantity would waste XP beyond the level cap      |

## Resource gathering

Use `POST /api/characters/me/gathering/start` with `characterId`, `revision`, `locationId`, `areaId`, `explorationRevision`, `resourceId` and integer `quantity` from 1 to 10. The API returns `gatheringId` `durationMs` and `readyAt`. Every listed resource can be collected manually at one second per point of effort.

Send `gatheringId` and the one-based `sequence` to `POST /api/characters/me/gathering/collect`. A success returns `character`, `acquired`, `collected` and `nextInMs`, which is null when the batch is complete. The API checks elapsed time against PostgreSQL and atomically grants one unit using the locked inventory transaction. Repeating an accepted sequence returns its acquisition and the current character snapshot with no additional grant. The UI reads the cumulative count so repeated responses cannot inflate the feedback quantity. An early confirmation includes `remainingMs` so the UI can wait and try again.

Send `gatheringId` to `POST /api/characters/me/gathering/stop` to close the batch and receive the current character snapshot, cumulative `collected` count, and cumulative `acquired` item. The item is null when no units were granted. Starting a batch requires the previous batch to be closed, completed, or expired. The server grants items only when it accepts a unit confirmation. Gathering leaves experience unchanged.

| Code   | HTTP   | Meaning                                           |
| ------ | ------ | ------------------------------------------------- |
| GAT-01 | 400    | Malformed gathering command                       |
| GAT-02 | 404    | Unknown outdoor location                          |
| GAT-03 | 404    | Resource unavailable at the location              |
| GAT-04 | 403    | Character level is below the location requirement |
| GAT-05 | 409    | Gathering batch is unavailable or closed          |
| GAT-06 | 409    | Unit duration has not elapsed                     |
| GAT-07 | 409    | Sequence skips an unconfirmed unit                |
| GAT-08 | 500    | Gathering command failed                          |
| GAT-09 | Client | Network failure                                   |
| GAT-10 | 409    | Exploration position changed or batch is active   |

The API also uses `AUTH-06` for expired sessions, `INV-01` for invalid quantities, `INV-03` for character or revision changes, and `INV-08` for a full backpack. Error toasts include the code. One item feedback overlay summarizes the confirmed gains when a batch ends, including partial gains. The game feedback queue accepts confirmed item grants from each operation and displays them alongside level-up feedback in arrival order.

## Outdoor combat and rewards

The location catalog provides the available encounters. Under the same account lock as inventory and gathering, combat validates membership, character revision and required level. Starting a fight requires any active gathering batch to end first. The API owns fractional HP, initiative, attack timing and all rolls. The client interpolates the initiative markers from server timestamps. Cosmetic animations never affect combat. Turn snapshots carry the enemy ID and an optional event with the actual damage, individual skill hits, and optional defense, upgrade, or strengthening flags. A defeat response carries the fatal damage before health recovery. The client deduplicates effects by battle and revision or terminal result.

Combat commands live under `/api/characters/me/combat`. Send a page UUID with each battle command and a battle UUID for `start`, `sync`, `action` and `abort`. Starting requires the location, area, character ID, character revision, and exploration revision. Actions require the current battle revision and an intent of `attack`, `flee`, `use` or `skill`. Consumption also requires an inventory entry ID and quantity and uses the normal healing and XP rules. An accepted turn increments the battle revision. A terminal result removes the battle in the same transaction as its effects on the character.

The application calls `enter` with a fresh page UUID when entering the game. It invalidates an encounter from another page. The API treats a battle as expired after 45 seconds without an accepted command. The client synchronizes at action deadlines and every ten seconds while waiting for input. It attempts to abort on page exit. On the same page, a connection interruption triggers a fresh sync and pauses commands until the server responds. A new page never loads a previous fight. HP and consumables committed before interruption are retained. An interrupted fight grants no defeat recovery or rewards.

On victory, the server credits gold and applicable XP and stores a pending reward bundle alongside those updates. The inventory can be managed during reward collection. Opening a single chest through `POST /api/characters/me/inventory/open` consumes it and creates a bundle atomically. Each chest grants one item from its rarity-specific weighted table. Ordinary enemies drop a Common Chest with 20% probability. Bosses guarantee one chest, with Rare from Slime King and Wolf King, Super Rare from Goblin King, and Ultra Rare from Skeleton King. The Power Stone definition has no source. One bundle may be pending at a time.

`GET /api/characters/me/rewards` returns the pending bundle and character. `POST /api/characters/me/rewards/claim` accepts the bundle and line IDs, adds the item and marks it claimed atomically. Repeated claims return the existing state. An `INV-08` leaves the line untouched. `POST /api/characters/me/rewards/close` accepts the bundle ID and an explicit abandonment flag. A bundle can be recovered after reload independently of its source.

| Code   | Status | Meaning                                                                    |
| ------ | ------ | -------------------------------------------------------------------------- |
| COM-01 | 400    | Invalid combat command                                                     |
| COM-02 | 404    | Encounter unavailable at the specified location                            |
| COM-03 | 409    | Battle missing, expired, or belongs to a different page                    |
| COM-04 | 409    | Turn is unavailable or revision has changed                                |
| COM-05 | 409    | Battle cannot begin or rewards are pending                                 |
| COM-06 | 500    | Combat command failed                                                      |
| COM-07 | 403    | Character level is insufficient                                            |
| COM-08 | Client | Request timed out, failed to connect, or returned unreadable data          |
| COM-09 | 409    | Skill is unavailable for this family, level, cooldown, or protection state |
| REW-01 | 400    | Invalid reward command                                                     |
| REW-02 | 409    | Bundle or reward line unavailable                                          |
| REW-03 | 409    | Bundle conflicts with pending rewards                                      |
| REW-04 | 500    | Reward command failed                                                      |
| INV-13 | 409    | Standalone inventory or gathering action blocked during combat             |

Weapon mastery belongs to the character and weapon family. The server derives the level from accumulated XP. Each battle snapshots the equipped family and its level. Skills use the existing action revision and require a `skillId`. Cooldowns advance on accepted player turns. Effects and cooldowns live in the battle state.

The victory transaction increments mastery XP from the enemy's base XP, records crossed milestones in the reward bundle, and removes the active battle. An enemy-turn sync can produce a victory via Counterattack. Repeated terminal commands cannot credit XP again. If the action response is uncertain, the client syncs the battle before accepting another command. A missing battle falls back to the stored reward. After the reward closes, the client presents separate skill unlock and upgrade notifications before the character level-up feedback.

After an interrupted command, the web client reconciles the character and pending rewards before enabling conflicting commands. The player can retry a failed reconciliation.

## Blacksmith

`GET /api/characters/me/crafting` returns the recipe catalog in display order with
the inventory revision, projected equipment attributes, ingredient balances,
and quantity bounds. A null minimum means no ingredient can free a slot.
A batch can be valid even when a single unit cannot free a backpack slot.

`POST /api/characters/me/crafting` takes `characterId`, `revision`, `recipeId`
and `quantity`. Under the account lock, the API verifies the inventory revision,
consumes ingredients and adds the result in the same transaction. It increments
the revision once and returns the updated character and the acquisition.
Equipment is built one unit at a time. Materials and consumables can be built in
batches. Crafting and gathering send confirmed acquisitions to the same feedback
queue. Loot from combat and chests uses the reward dialog.

| Code   | HTTP | Meaning                              |
| ------ | ---- | ------------------------------------ |
| CRF-01 | 400  | Invalid crafting command or quantity |
| CRF-02 | 404  | Recipe does not exist                |
| CRF-03 | 409  | Insufficient ingredients             |
| CRF-04 | 409  | A reward dialog is pending           |
| CRF-05 | 500  | Unexpected crafting failure          |

Crafting also uses the existing `AUTH-06`, `INV-03`, `INV-08` and `INV-13`
codes for session, inventory, capacity and combat conflicts.

## Achievements

Unlocks, acknowledgements and cosmetic equipment belong to the character. Migration 007 moves account unlocks to their current characters and preserves unlock dates, acknowledgements and equipment. Character replacement deletes the old character's achievements. New characters receive Pedra Fundamental while the inaugural phase is open.

Gameplay checks eligibility in its own domain and calls the central function with its open transaction.

```ts
const revision = await grantAchievement(
  client,
  character.id,
  'foundation_stone',
)
if (revision !== null) character.achievementsRevision = revision
```

Register each achievement in the typed catalog. A grant inserts the unlock with a pending acknowledgement and returns the new character achievement revision. Duplicate grants return null and preserve the original unlock. Commit the unlock with the gameplay action. If the response uses an older character row, use the returned revision as shown above or read the character again after granting.

Character responses include `achievementsRevision`, which is independent of inventory and combat. When a response announces a newer revision, the game fetches the achievement state. It also refreshes when the tab becomes visible or reconnects. Pending notices wait behind other game feedback and remain pending until acknowledged by the server.

The game loader reads `GET /api/characters/me/achievements`. It returns `{ characterId, revision, achievements }`. Each achievement includes its ID, name, image key, unlock time, acknowledgement flag, and equipped slot or null. All routes require a session and POST commands require an allowed origin.

| POST suffix    | Fields in addition to `characterId` and `revision` |
| -------------- | -------------------------------------------------- |
| `/equip`       | `achievementId` and `slot` (1–3)                   |
| `/remove`      | `achievementId`                                    |
| `/acknowledge` | `achievementIds`                                   |

Commands use the existing account lock and return the updated state. Equipping replaces the target slot atomically and acknowledges its unlock. Removing only clears the slot. Limits and ownership are also enforced by foreign keys and unique constraints.

| Code   | Status | Meaning                                                     |
| ------ | ------ | ----------------------------------------------------------- |
| ACH-01 | 400    | Invalid command                                             |
| ACH-01 | 413    | Request too large                                           |
| ACH-01 | 415    | Unsupported request content type                            |
| ACH-02 | 409    | Missing or changed character, or stale achievement revision |
| ACH-03 | 404    | Achievement unavailable to this character                   |
| ACH-04 | 500    | Achievement operation failed                                |

## Outdoor exploration

The location catalog publishes an entry area and a connected path of scenes for each outdoor location. The exploration endpoints under `/api/characters/me/exploration` read, enter, move, and exit. Commands carry the expected character and exploration revision. Movement also carries the current area and a connection ID. The server serializes changes using the character account lock. Existing characters start outside, and exploration has its own revision.

Gathering start takes the area and exploration revision. Its resource must be present in the scene. The position response exposes the ID and deadline of a pending gathering batch, which the player can stop on return. A batch accepts new unit confirmations until 60 seconds after the next scheduled unit becomes ready. Completed and previously confirmed units retain their normal inventory behavior. `GAT-10` (409) indicates an outdated scene or an active batch.

Combat start takes the area and exploration revision and selects an eligible enemy uniformly. Replaying the start returns the same encounter. Gathering, combat, and travel exclude one another. A second page retains the current exploration position when it abandons the previous page's encounter. Defeat clears the stored position in the same transaction as health recovery.

| Code   | HTTP          | Meaning                                |
| ------ | ------------- | -------------------------------------- |
| EXP-01 | 400, 413, 415 | Malformed exploration command          |
| EXP-02 | 409           | Expected character or position changed |
| EXP-03 | 403           | Location or connection unavailable     |
| EXP-04 | 409           | Gathering or combat is active          |
| EXP-05 | 500           | Exploration request failed             |

## Player market

PostgreSQL stores active player listings in `market_listings` (migration 010) with foreign-key cascade on character deletion, unit price bounds from 1 to 999,999 gold, and indexes for newest-first browsing and seller lookup.

All market endpoints require a session and send `Cache-Control: no-store`. Write commands require an allowed browser origin and verify that the acting character is in the city, not in combat, and has no pending reward bundle.

| Operation                                            | Contract                                                                                                                                   |
| ---------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| `GET /api/characters/me/market`                      | Returns `{ listings }` ordered newest-first with item metadata, projections, and `isOwnListing`                                            |
| `GET /api/characters/me/market/store`                | Returns `{ listings, maxListings: 5 }` for the current character ordered newest-first                                                      |
| `POST /api/characters/me/market/listings`            | Accepts `characterId`, `revision`, `entryId`, `quantity`, `unitPrice`. Returns 201 `{ character, listing }`                                |
| `POST /api/characters/me/market/listings/:id/remove` | Accepts `characterId`, `revision`. Returns remaining stock to backpack and returns 200 `{ character }`                                     |
| `POST /api/characters/me/market/listings/:id/buy`    | Accepts `characterId`, `revision`, `quantity`. Transfers items and 100% of gold atomically; returns 200 `{ character, acquired, listing }` |

Each character may hold at most 5 active listings. Equipped gear, chests, and experience stars cannot be listed. Stackable items are priced per unit and support partial purchases. Purchases acquire `FOR UPDATE` locks on both accounts in deterministic UUID order before locking the listing row, preventing deadlocks while crediting 100% of the purchase total directly to the seller's gold balance.

| Code   | HTTP          | Meaning                                                     |
| ------ | ------------- | ----------------------------------------------------------- |
| MKT-01 | 400, 413, 415 | Invalid market command or quantity                          |
| MKT-02 | 400           | Unit price outside the allowed 1–999,999 range              |
| MKT-03 | 409           | Item is not tradable (equipped, chest, or experience star)  |
| MKT-04 | 409           | Character has reached the maximum of 5 active listings      |
| MKT-05 | 404           | Listing not found or no longer active                       |
| MKT-06 | 409           | Requested quantity exceeds remaining listing stock          |
| MKT-07 | 409           | Characters cannot buy their own listings                    |
| MKT-08 | 409           | Buyer has insufficient gold                                 |
| MKT-09 | 409           | Character is outside the city or seller gold would overflow |
| MKT-10 | 409           | Pending rewards block market operations                     |
| MKT-11 | 500           | Unexpected market operation failure                         |

Market commands also reuse `AUTH-06`, `AUTH-10`, `INV-02`, `INV-03`, `INV-04`, `INV-08`, and `INV-13`.

## City status and mail

PostgreSQL stores character mail in `character_mail` (migration 011) with foreign-key cascade on character deletion, optional gold and catalog item rewards, read and claimed timestamps, and a 30-day `expires_at` deadline. Partial index `character_mail_unread_idx` supports lightweight unread checks without loading mail bodies or reward payloads.

Backend domains deliver mail through `sendCharacterMail(client, characterId, input)`. Character creation automatically delivers a welcome mail containing `weapon_simple_sword` (Espada Simples) and `weapon_simple_bow` (Arco Simples) inside the same transaction. Every query filters `expires_at > now()`, mail reads and commands lazily delete expired rows for the acting character, and the API runs a periodic cleanup sweep for inactive accounts. Expired mail is removed after 30 days regardless of read or claimed state.

All mail endpoints require a session and send `Cache-Control: no-store`. Write commands require an allowed browser origin and execute under the character account lock.

| Operation                                | Contract                                                                                                                                                                      |
| ---------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET /api/characters/me/city-status`     | Returns lightweight city shortcut indicators (`{ mail: { hasUnread } }`) using an indexed `EXISTS` check without loading mail items                                           |
| `GET /api/characters/me/mail`            | Returns `{ characterId, mails, cityStatus }` with all active mail ordered newest-first, paragraphs, reward metadata, and expiration                                           |
| `POST /api/characters/me/mail/:id/read`  | Accepts `{ characterId }`. Marks an announcement (no rewards) as read idempotently and returns `{ mail, cityStatus }`                                                         |
| `POST /api/characters/me/mail/:id/claim` | Accepts `{ characterId, revision }`. Grants all items and gold atomically, marks read and claimed, and returns `{ character, mail, acquiredItems, acquiredGold, cityStatus }` |

Claiming rewards validates total backpack capacity and gold bounds atomically: if the backpack cannot fit every reward item, the transaction aborts with `INV-08` (409) and leaves the mail unread and unclaimed.

| Code    | HTTP          | Meaning                                                             |
| ------- | ------------- | ------------------------------------------------------------------- |
| MAIL-01 | 400, 413, 415 | Malformed mail request, identifier, or command payload              |
| MAIL-02 | 404           | Mail not found or expired                                           |
| MAIL-03 | 409           | Action incompatible with mail type (e.g. marking unclaimed rewards) |
| MAIL-04 | 409           | Pending rewards block claim or character gold would overflow        |
| MAIL-05 | 500           | Unexpected mail operation failure                                   |

Mail endpoints also reuse `AUTH-06`, `AUTH-10`, `INV-03`, `INV-08`, and `INV-13`.
