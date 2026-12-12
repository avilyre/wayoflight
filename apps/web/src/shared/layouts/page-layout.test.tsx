import { fireEvent, render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { PageHeader } from '@/shared/ui/page-header'
import { PageLayout } from './page-layout'

it('renders the optional circular back control and respects its disabled state', () => {
  const onBack = vi.fn()
  const { rerender } = render(<PageLayout title="Login">Form</PageLayout>)
  expect(screen.queryByRole('button', { name: 'Voltar' })).toBeNull()
  rerender(
    <PageLayout title="Login" header={<PageHeader onBack={onBack} disabled />}>
      Form
    </PageLayout>,
  )
  const back = screen.getByRole<HTMLButtonElement>('button', { name: 'Voltar' })
  expect(back.dataset.variant).toBe('outline')
  expect(back.classList.contains('rounded-full')).toBe(true)
  expect(back.classList.contains('size-10')).toBe(true)
  fireEvent.click(back)
  expect(onBack).not.toHaveBeenCalled()
  rerender(
    <PageLayout title="Login" header={<PageHeader onBack={onBack} />}>
      Form
    </PageLayout>,
  )
  fireEvent.click(back)
  expect(onBack).toHaveBeenCalledOnce()
})
