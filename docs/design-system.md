# Design system

The foundations live under `apps/web/src/styles`. Tokens carry the Onmaway dark surfaces, bronze and gold accents, text and semantic colors, resource and upgrade colors, gradients, borders, shadows, radii, spacing, and type scale. Application defaults are layered on top of Tailwind.

| Font           | Role                       |
| -------------- | -------------------------- |
| Cinzel         | Headings and game identity |
| Nunito Sans    | Body and controls          |
| JetBrains Mono | Version labels and values  |

Fontsource bundles the fonts locally. Shared primitives include Button, Input, Text, Panel, Separator, and OrnamentDivider. Use the shared `cn` utility to merge Tailwind classes. Prefer semantic variants and keep feature decisions in the feature. The menu uses responsive type and safe-area padding. The character summary uses a rounded border matching the portrait ring and 4 px of padding around the portrait. The shared confirmation dialog uses a centered panel and a right-aligned footer with an Outline cancel button and a Solid confirm button. The ornamental divider is hidden from assistive technology.
