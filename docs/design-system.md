# Design system

The foundations live under `apps/web/src/styles`. Tokens carry the dark espresso canvas (`#1a120d` and `--canvas-glow`), high-opacity espresso panel surfaces for sheets and modals alongside translucent `--surface` / `--shortcut-bg` / `--card-footer` tokens for cards and interactive controls, warm antique-gold translucent borders (`--border`, `--border-strong`, `--divider`), gold and bronze accents (`--gold-primary: #d6a256`, `--ring: #d6a256`), parchment text tones (`--text-heading`, `--text-primary`, `--text-secondary`, `--text-tertiary`), semantic/resource/upgrade colors, gradients, shadows, larger rounded radii (`--rounded: 0.75rem`, `--rounded-lg` / `--location-radius: 1rem`, `--rounded-xl` / `--card-radius: 1.125rem`, `--rounded-2xl: 24px`), spacing, and type scale. Application defaults are layered on top of Tailwind.

| Font           | Role                       |
| -------------- | -------------------------- |
| Cinzel         | Headings and game identity |
| Nunito Sans    | Body and controls          |
| JetBrains Mono | Version labels and values  |

Fontsource bundles the fonts locally. Shared primitives include `Button` (`solid`, `outline` with translucent `--surface`, and `ghost`, all with hover/active transitions and `xs`–`xl` + `icon-*` sizes), `SectionLabel` (uppercase tracked label with a fading gold rule), `Input`, `Text`, `Panel`, `Separator`, `OrnamentDivider`, and `ActivityDots`. Use the shared `cn` utility to merge Tailwind classes. Prefer semantic variants and keep feature decisions in the feature. `BrandScreen` provides the shared centered title, ornamental divider, safe-area padding, and transparent panel shell for `LoadingScreen`. `LoadingScreen` pairs a `label-mono` status label with the three staggered `ActivityDots` diamonds reused by temporary activity overlays, omitting the version label and menu actions. The dot animation honors `prefers-reduced-motion`. The ornamental divider is hidden from assistive technology.

## Character artwork

Store transparent WebP assets under `apps/web/public/assets/characters/<modelId>/`. The `male-01` model pairs a 522 × 1152 px `body.webp` with a 400 × 400 px `portrait.webp`, and provides optional weapon-family full-body variants (`body-sword.webp` and `body-bow.webp`) used in the inventory when a sword or bow is equipped and previewable on `/character-creation`. On `/character-creation`, the preview shifts the body and a token-based concentric bronze/gold ornamental SVG ring slightly left on narrow screens to give room for the three equal-size icon-only circular buttons (`Padrão`, `Espada`, and `Arco`) along the right arc — the active option uses a Solid button with an attached left label pill, while inactive options use Outline circular buttons — above a caption flanked by `Separator` lines. Under `prefers-reduced-motion: no-preference`, the inner ring layers counter-rotate slowly while the cardinal diamonds and arc beads stay fixed, and the artwork, active label pill, and caption animate smoothly on load and selection changes. The preview crops below the belt and fades the bottom 40 px. The circular portrait appears at 64 px in the menu.

## Character controls

Below the preview caption on `/character-creation`, the rounded name input uses a placeholder and an accessible name. A circular 44 px Outline button with a dice icon sits 12 px to its right. Keep its accessible label and loading indicator available while suggesting a name.

The character selection menu displays `CharacterSummary` as a full-width card using the village entrance backdrop, `--card-radius`, and a translucent `--card-footer` footer bar. When no character exists, the card shows `Criar Personagem` above an Outline `Sair` action. Once a character exists, the card overlays the full-body character artwork (reflecting any equipped sword or bow) above the character name and level, followed by Outline `Novo personagem` and `Sair` actions.

## Confirmation dialog

`ConfirmationModal` takes an open state, title, content, action labels, and confirm and cancel callbacks. Its centered native dialog has two right-aligned actions, Outline cancel followed by Solid confirm. Focus starts on cancel and returns to the trigger when it remains mounted. Escape and backdrop clicks cancel. While confirmation is pending, pass `loading` and a localized `loadingLabel` to show progress and block dismissal and repeated submissions.

## Player controls

The fixed player bar uses a rounded surface with a 12 px viewport inset, a 512 px maximum width, and space for mobile safe areas. The player bar shows health and XP in two 16 px tracks. The inventory stacks the same resource bars vertically, with the value centered inside each bar. Above the inventory bars, the player level sits on the left and the coin icon and formatted balance sit together on the right. XP displays a temporary 50/100 for visual review. Health colors use the success, warning, and danger tokens. Color thresholds describe the display and do not change player state.

Use `ImageActionButton` for round image controls with a required accessible label. The large variant is 48 px with a 32 px image. The medium variant is 44 px with a 28 px image. The player bar swaps from medium to large at 375 px. Both use the shared Button, muted surface, and standard border and focus tokens.

`BottomSheet` uses a native modal dialog. It keeps the header and Voltar action visible while content scrolls, and restores focus to the trigger after dismissal. It floats above the safe area with a 12 px minimum inset and the shared 24 px radius. Use the content size for settings and the expanded size for inventory.

Use `getGameImage(category, name)` for game artwork. Its typed catalog covers interface WebP icons and character body and portrait artwork. Game style lint checks the new surfaces for hard-coded colors, radii, border widths, and shadows.

Use `ItemSlot` for static inventory spaces and interactive item controls. `SlotGrid` arranges five squares per row, up to 64 px per slot, with the same token for row and column gaps. Both sheets use the shared `BackButton` also found in the authentication header.

## Inventory actions

Use the optional `footerRight` slot for bottom-sheet actions. The circular Voltar control sits on the left. Group actions on the right, with the Outline secondary action before the Solid primary action. Keep the footer visible as the content scrolls. The equipment detail uses Descartar (Outline) and Equipar (Solid), or only Desequipar (Solid) for equipped gear. The potion detail uses Descartar (Outline) and Consumir (Solid).

Use the shared confirmation dialog for consumption and permanent discard. Use the item name in the body and append the quantity for stackable items, such as `Poção P x2`. Acquisition and reward overlays follow the same rule. Focus starts on Cancelar. Use Solid for primary positive actions and Outline for secondary actions, dismissal, removal, discard, exit, and flee. Retain the danger token for destructive confirmations. Use Outline for Continuar when it is the only or secondary action in a bottom sheet. Keep the quantity selector above the bottom-sheet footer.

`ItemSlot` displays a text-only counter such as `x5` at the lower right inside the slot when an item is stackable and the quantity exceeds one. Include the full quantity in the slot's accessible name.

The item detail shows current and projected Vida, Força, Velocidade, and Defesa. Keep the current value and chevron muted. Apply the success, danger, or tertiary token to the entire projected value and its signed difference. Use 14 px text for the description and attributes and the 12 px mono variant for the attributes heading.

Use `QuantitySlider` for consuming or discarding stacked items. Its upper limit is the stack count. For consumables, dragging near the largest useful quantity snaps to it. Keyboard selection stays precise, and quantities above the useful limit can be discarded. Display the quantity control above the sheet footer. Item slot artwork occupies 80% of the slot, with stack counts overlaid in the lower right.

The level-up overlay reproduces the Onmaway typography, backdrop and entry animation. It shows one final level and the changed effective attributes after a confirmed gain. The dialog supports Escape and reduced motion. Use the shared modal with a single Solid Fechar action when the player tries to unequip an item with a full backpack.

## City

Use the existing Cinzel, JetBrains Mono and Nunito Sans styles for the city title, area labels and descriptions. Both `/game/entrance` and `/game/city` share `CityView` with a top village hero banner fading into the dark espresso canvas, a full-viewport scrolling container clearing the floating player bar by at least 24 px, and the shared 360 ms `.content-enter` animation. On `/game/entrance`, the pill-shaped `Entrar` link uses `--cta-bg`, `--cta-shadow`, and the door icon beside its label, followed by the outskirts grid switching to two columns at 360 px. In `/game/city`, the header places the `Voltar aos arredores` link above the city title on the left. Below it, `Construção`, `Ranking`, `Eventos`, `Correio`, `Conquistas`, and `Armazém` render as `--shortcut-bg` buttons with 30 px artwork above each label, an 8 px gap, horizontal scrolling on narrow screens, and circular Outline `Button` chevron controls when overflow is present; `Construção` (using `interface/craft-table`) opens the expanded `CraftingSheet` Bottom Sheet, `Conquistas` opens achievements, and inactive shortcuts show their names in a toast. A fading bronze divider separates the shortcuts from the two-column interior grid, where `Chat` and `Ferreiro` span both columns. The shared Bottom Sheet backdrop uses 75% opacity and a 4 px blur.

Use native links for travel between these two views and static articles for informational cards. Animate the scrolling content on entry and honor reduced motion.

Outdoor cards open an illustrated scene. Center the forward arrow below the heading, the search button halfway between the arrows and the return arrow near the bottom. The header back button mirrors the lower arrow. Both exit at the entry area. Both tabs use the same translucent gold-bordered search control and at least 44 px touch targets.

Keep the scene, tabs, instructions and player bar stationary. Only the resource and enemy lists scroll vertically.

In Recursos, one free search reveals the area's resources in order at one-second intervals, including the first item. Show the shared three diamonds until the first result, then replace them with the collection hint above the list. Each new resource fades in over 300 ms. The magnifier is disabled and pulses until the last result appears. Reduced motion shows all results immediately without a pulse. Each pill-shaped `ListEntry` opens the quantity dialog. Further searches scroll to the results. Keep them through tab changes and collection until the player leaves the area.

Active tab content uses the same 360 ms entrance animation as the city interior. The content fades in while moving up and scaling to its final size on first display and each tab change. The tab bar stays in place. The animation respects the user's reduced-motion preference.

The Mercado card navigates to `/game/city/market`, which reuses the shared full-screen scene layout (`.scene-screen`, `.scene-layout`, `.scene-stage`, `.scene-scrim`, and `.scene-results`, switching to a side-by-side layout on short landscape viewports). Its top-aligned stall illustration (`city/market_stall`) sits behind the header `BackButton` and uppercase title, with a circular Outline `ImageActionButton` (`interface/store`) anchored at the bottom-left of the stage above the `Equipamentos`, `Materiais`, and `Consumíveis` tabs to open `Meu Comércio` (`/game/city/market/store`). While listings load, the active panel centers `ActivityDots`; once loaded, it shows the shared `ActivityHint` (`Toque para comprar`) and a scrollable list of `ListEntry` rows displaying each item's artwork, `<Nome> x<quantidade>` title, description, and right-aligned gold unit price (`MarketPriceBadge`). Selecting a row opens `BuyListingDetail` with a read-only pill `GoldPriceInput` showing the purchase total beside `Comprar` (disabling the slider and button for the player's own listings). `Meu Comércio` uses `city/my_store`, `BackButton` returning to `/game/city/market`, and `Gerenciar | Disponíveis` tabs (defaulting to `Disponíveis`). `Disponíveis` renders tradable backpack entries in the inventory `SlotGrid` and opens `SellItemDetail` with an editable pill `GoldPriceInput` (default `0`, coin icon on the left) beside `Vender`; `Gerenciar` renders active listings with `ActivityHint` (`Toque para gerenciar X/5`) and opens `ManageListingDetail` with a read-only price pill and `Remover` confirmation. All gold displays across the UI use `formatGold` to abbreviate values from `1.000` (`1k`, `1,5k`, `90k`, `1M`, truncated down to one decimal place in `pt-BR`).

## Combat and rewards

Caçada lists possible enemies. Searching starts a random encounter and opens the shared feedback dialog with the location artwork and three staggered loading diamonds. Combat uses a scrolling full-screen layout with the existing floating player bar. The enemy portrait, health, initiative, attributes and skill/action controls sit above the floating player bar. Action and damage animations follow confirmed responses and respect reduced motion.

Offensive impacts and floating damage numbers anchor to the enemy portrait in `--text-primary` and move outside the defeated sprite wrapper on terminal victory so they remain visible while the enemy fades. Incoming player damage centers in the viewport with a `--combat-damage-received` ripple, a `32–48 px` damage number, and the red edge vignette, while preparation skills flash briefly on the player's initiative portrait using `--combat-defense` or `--combat-counterattack`. Damage amounts are announced to screen readers in Brazilian Portuguese through a `status` live region. Under `prefers-reduced-motion: reduce`, impacts switch to a fade that preserves strike angles, and terminal victory or defeat settles with `0 ms` delay.

Combat skill rows reuse `IconOverlay` inside `ListEntry` to show a padlock when locked or the remaining turn count while cooling down. Outside the player's turn, skill buttons use `aria-disabled` styling matching disabled action controls so players can still inspect skill details through long-press or `Shift+Enter` without triggering a cast. In this combat layout, the side-by-side Atacar and Fugir actions intentionally reuse `ListEntry` with equal visual weight below the skill list, rather than the Solid vs Outline distinction used for menu and modal buttons, with Fugir displaying only its current flee chance.

Battle and chest rewards add compact Outline actions to the shared list entries. Keep each physical item visible and disable its Pegar button after the claim succeeds. Gold and XP use informational rows. The inventory icon in the footer opens the standard inventory sheet above the reward dialog and returns focus to the icon on dismissal. Use the existing top-layer toaster for capacity errors and the confirmation dialog when leaving rewards behind.

### Achievements

The Conquistas city shortcut opens an expanded Bottom Sheet with the shortcut star, the Suas eyebrow, and one ListEntry per unlocked achievement. Each row uses the compact Outline action from battle rewards and switches between Equipar and Remover. The inventory places a matching Panel below Atributos with three circular buttons. They show a plus when empty or the achievement artwork when occupied. Each button opens the same sheet over the inventory and selects its own slot.

Use the interactive FeedbackOverlay for Nova conquista with the Atualização eyebrow, and the same achievement row. Show it after any active combat and reward or level feedback. Dismissible feedback overlays show the shared “Toque para continuar” control between two dividers below their content. Temporary activity and reconnection overlays omit the control. Combat and chest rewards share the same Outline Inventário action. Achievement interface artwork uses the `achievement_` prefix and transparent 128 × 128 WebP assets.
