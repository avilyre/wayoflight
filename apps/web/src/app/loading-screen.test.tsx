import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, expect, it } from 'vitest'
import rootManifest from '../../../../package.json'
import { LoadingScreen } from './loading-screen'

afterEach(cleanup)

it('renders the branded loading screen without menu controls or version', () => {
  const { container } = render(<LoadingScreen />)

  expect(screen.getByRole('heading', { level: 1 }).textContent).toBe(
    'Caminho da Luz',
  )
  expect(screen.queryByRole('heading', { level: 2 })).toBeNull()

  const status = screen.getByRole('status', { name: 'Carregando jogo' })
  expect(status).toBeTruthy()

  const label = screen.getByText('Carregando…')
  const progressbar = screen.getByRole('progressbar', {
    name: 'Carregando jogo',
  })
  expect(progressbar.hasAttribute('aria-valuenow')).toBe(false)
  expect(
    label.compareDocumentPosition(progressbar) &
      Node.DOCUMENT_POSITION_FOLLOWING,
  ).toBeTruthy()

  expect(container.querySelectorAll('.activity-dot')).toHaveLength(3)
  expect(screen.queryByText(`v${rootManifest.version}`)).toBeNull()
  expect(screen.queryAllByRole('button')).toHaveLength(0)
  expect(screen.queryAllByRole('link')).toHaveLength(0)
})
