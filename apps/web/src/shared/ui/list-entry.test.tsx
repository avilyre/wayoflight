import { render, screen } from '@testing-library/react'
import { expect, it } from 'vitest'
import { ListEntry } from './list-entry'

it('renders the complete description and image without adding an interactive row', () => {
  render(
    <ListEntry
      icon={<img src="/slime.webp" alt="Ícone do Slime" />}
      title="Slime"
      description="Uma criatura gelatinosa."
    />,
  )
  expect(screen.getByText('Slime')).toBeTruthy()
  expect(screen.getByText('Uma criatura gelatinosa.')).toBeTruthy()
  expect(screen.getByRole('img').getAttribute('src')).toBe('/slime.webp')
  expect(screen.queryByRole('button')).toBeNull()
})

it('can render an entry with only an icon and title', () => {
  const { container } = render(<ListEntry icon={null} title="Folhas" />)
  expect(container.textContent).toBe('Folhas')
})
