import assert from 'node:assert/strict'
import { test } from 'node:test'
import { gameStyleViolations } from './check-game-styles.mjs'

test('accepts tokens, standard circular borders and computed geometry', () => {
  assert.deepEqual(
    gameStyleViolations(`
    className="size-12 rounded-full border border-[var(--border)]"
    className="shadow-[var(--shadow-panel)] bg-[var(--panel-background)]/80"
    className="rounded-[var(--rounded-md)] text-[0.625rem] bottom-[max(12px,env(safe-area-inset-bottom))]"
    border-radius: var(--rounded-2xl);
    style={{ width: value + '%', backgroundColor: color }}
  `),
    [],
  )
})

test('rejects inline colors, palette utilities and arbitrary radii and shadows', () => {
  for (const value of [
    '#fff',
    'rgba(0, 0, 0, .8)',
    'hover:bg-red-700',
    'ring-white/50',
    'rounded-[24px]',
    'border-[3px]',
    'shadow-[0_1px_black]',
    'border-radius: 24px;',
  ]) {
    assert.ok(gameStyleViolations(value).length, value)
  }
})
