import { readdirSync, readFileSync } from 'node:fs'
import { fileURLToPath, URL } from 'node:url'
import console from 'node:console'
import process from 'node:process'

const feature = new URL('../apps/web/src/features/game/', import.meta.url)
const shared = new URL('../apps/web/src/shared/ui/', import.meta.url)

const rules = [
  [
    'Use a design-system color token',
    /#[0-9a-f]{3,8}(?![\w-])|\b(?:rgba?|hsla?|oklch)\(/i,
  ],
  [
    'Use a design-system color token',
    /\b(?:bg|text|border|ring|shadow|fill|stroke|from|via|to|outline|divide)-(?:black|white|(?:slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)-\d+)\b/,
  ],
  [
    'Use a design-system radius, border width, or shadow',
    /\b(?:rounded(?:-[trblse]{1,2})?|border(?:-[trblxyse])?|shadow)-\[(?!var\(--[\w-]+\)])/,
  ],
  [
    'Use a design-system radius or border width',
    /\b(?:rounded-(?:sm|md|lg|xl|[2-9]xl)|border(?:-[trblxyse])?-[2-9])(?:\s|["'`])/,
  ],
  [
    'Use a design-system radius or border width',
    /\b(?:border-radius|border-width):\s*\d+(?:px|rem|em)\b/,
  ],
]

export function gameStyleViolations(source) {
  return source
    .split('\n')
    .flatMap((line, index) =>
      rules
        .filter(([, pattern]) => pattern.test(line))
        .map(([message]) => ({ line: index + 1, message })),
    )
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const files = [
    ...readdirSync(feature)
      .filter((name) => name.endsWith('.tsx') && !name.endsWith('.test.tsx'))
      .map((name) => new URL(name, feature)),
    ...[
      'back-button.tsx',
      'bottom-sheet.tsx',
      'item-slot.tsx',
      'slot-grid.tsx',
      'image-action-button.tsx',
      'character-portrait.tsx',
    ].map((name) => new URL(name, shared)),
    new URL('../apps/web/src/styles/bottom-sheet.css', import.meta.url),
  ]
  for (const file of files) {
    for (const { line, message } of gameStyleViolations(
      readFileSync(file, 'utf8'),
    )) {
      console.error(`${fileURLToPath(file)}:${line}: ${message}`)
      process.exitCode = 1
    }
  }
}
