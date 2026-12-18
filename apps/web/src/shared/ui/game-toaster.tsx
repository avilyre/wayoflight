import { Toaster } from 'sonner'

const toasterLayer = 'game-toaster-layer'

export function raiseGameToasts() {
  const layer = document.getElementById(toasterLayer)
  if (!layer) return
  // Native modal dialogs sit above ordinary stacking contexts.
  if (layer.matches(':popover-open')) layer.hidePopover()
  layer.showPopover()
}

export function GameToaster() {
  return (
    <>
      <Toaster
        position="top-center"
        theme="dark"
        visibleToasts={3}
        duration={4000}
        toastOptions={{
          classNames: {
            toast: 'game-toast',
            description: 'game-toast-description',
          },
        }}
      />
      <div
        id={toasterLayer}
        popover="manual"
        className="pointer-events-none fixed inset-0 m-0 size-full max-h-none max-w-none overflow-visible border-none bg-transparent p-0"
      >
        <Toaster
          id="gathering"
          position="top-center"
          theme="dark"
          duration={4000}
          toastOptions={{
            classNames: {
              toast: 'game-toast pointer-events-none',
              description: 'game-toast-description',
            },
          }}
        />
      </div>
    </>
  )
}
