import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { CityShortcutButton } from './city-shortcut-button'

afterEach(cleanup)

it.each([
  [true, 'Nova notificação'],
  [false, null],
  [undefined, null],
] as const)(
  'renders the shortcut with notification %s',
  (hasNotification, description) => {
    const onClick = vi.fn()
    render(
      <CityShortcutButton
        name="Correio"
        image="mail"
        {...(hasNotification === undefined ? {} : { hasNotification })}
        onClick={onClick}
      />,
    )

    const button = screen.getByRole('button', { name: 'Correio' })
    expect(button.getAttribute('aria-description')).toBe(description)
    expect(Boolean(button.querySelector('span[aria-hidden="true"]'))).toBe(
      hasNotification === true,
    )
    button.focus()
    expect(document.activeElement).toBe(button)
    fireEvent.click(button)
    expect(onClick).toHaveBeenCalledOnce()
  },
)
