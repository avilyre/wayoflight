# Design system

The foundations live under `apps/web/src/styles`. Tokens carry the Onmaway dark surfaces, bronze and gold accents, text and semantic colors, resource and upgrade colors, gradients, borders, shadows, radii, spacing, and type scale. Application defaults are layered on top of Tailwind.

| Font           | Role                       |
| -------------- | -------------------------- |
| Cinzel         | Headings and game identity |
| Nunito Sans    | Body and controls          |
| JetBrains Mono | Version labels and values  |

Fontsource bundles the fonts locally. Shared primitives include Button, Input, Text, Panel, Separator, and OrnamentDivider. Use the shared `cn` utility to merge Tailwind classes. Prefer semantic variants and keep feature decisions in the feature. The menu uses responsive type and safe-area padding. The ornamental divider is hidden from assistive technology.

## Character artwork

Store transparent WebP assets under `apps/web/public/assets/characters/<modelId>/`. The `male-01` model pairs a 522 × 1152 px `body.webp` with a 400 × 400 px `portrait.webp`. The preview centers the body at the top, crops below the belt and fades the bottom 40 px into a panel with 20 px corners. The circular portrait appears at 128 px on the details screen and 64 px in the menu.

## Character controls

The details screen keeps its heading accessible to screen readers. The rounded name input uses a placeholder and an accessible name. A circular 44 px Outline button with a dice icon sits 12 px to its right. Keep its accessible label and loading indicator available while suggesting a name.

The empty menu highlights New Character with Solid. Once a character exists, the menu shows the portrait, level and name above two Outline actions. The summary has a fully rounded border matching the portrait ring, with a 4 px gap around the portrait. Sign Out always uses Outline.

## Confirmation dialog

`ConfirmationModal` takes an open state, title, content, action labels, and confirm and cancel callbacks. Its centered native dialog has two right-aligned actions, Outline cancel followed by Solid confirm. Focus starts on cancel and returns to the trigger when it remains mounted. Escape and backdrop clicks cancel. While confirmation is pending, pass `loading` and a localized `loadingLabel` to show progress and block dismissal and repeated submissions.
