import { expect, it, vi } from 'vitest'
import { toast } from 'sonner'
import { showItemAcquiredToast } from './item-acquired-toast'

vi.mock('sonner', () => ({ toast: vi.fn() }))

it.each([
  [true, 1, 'Pedra x1'],
  [true, 4, 'Pedra x4'],
  [false, 1, 'Pedra'],
])(
  'formats feedback for stackable=%s, quantity=%s',
  (stackable, quantity, title) => {
    showItemAcquiredToast(
      {
        itemId: 'mat_stone',
        name: 'Pedra',
        image: 'materials/stone',
        stackable,
        quantity,
      },
      'unit-id',
    )
    expect(toast).toHaveBeenLastCalledWith(
      title,
      expect.objectContaining({
        id: 'unit-id',
        icon: expect.objectContaining({
          props: expect.objectContaining({
            src: '/assets/materials/stone.webp',
          }),
        }),
      }),
    )
  },
)
