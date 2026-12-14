import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, expect, it } from 'vitest'
import { ResourceBar, previewExperience } from './resource-bar'

afterEach(cleanup)

it('shows the temporary experience value at half width with the experience token', () => {
  render(<ResourceBar resource="experience" {...previewExperience} showValue />)
  const bar = screen.getByRole('progressbar', { name: 'Experiência' })
  const fill = bar.firstElementChild as HTMLElement
  expect(bar.textContent).toBe('50/100')
  expect(bar.getAttribute('aria-valuenow')).toBe('50')
  expect(fill.style.width).toBe('50%')
  expect(fill.style.backgroundColor).toBe('var(--experience)')
})

it('handles an unavailable maximum and ignores non-finite values', () => {
  render(<ResourceBar resource="health" value={NaN} max={0} showValue />)
  const bar = screen.getByRole('progressbar', { name: 'Vida' })
  expect(bar.getAttribute('aria-valuenow')).toBeNull()
  expect(bar.textContent).toBe('0/—')
  expect((bar.firstElementChild as HTMLElement).style.width).toBe('0%')
})

it('keeps every digit when health values are large', () => {
  render(
    <ResourceBar
      resource="health"
      value={123456789}
      max={999999999}
      showValue
    />,
  )
  expect(screen.getByRole('progressbar', { name: 'Vida' }).textContent).toBe(
    '123456789/999999999',
  )
})
