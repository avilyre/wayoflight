import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Toaster } from 'sonner'

function GatheringToaster() {
  const [host] = useState(() => document.createElement('div'))
  const layer = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const popover = layer.current!
    function placeLayer() {
      const modal = Array.from(document.querySelectorAll('dialog:modal')).at(-1)
      const parent = modal ?? document.body
      // A modal makes outside elements inert. Move the portal host without
      // remounting Sonner or resetting its active notifications.
      if (host.parentElement !== parent) {
        if (popover.matches(':popover-open')) popover.hidePopover()
        parent.append(host)
      }
      if (!popover.matches(':popover-open')) popover.showPopover()
    }

    placeLayer()
    const observer = new MutationObserver((records) => {
      if (
        !host.isConnected ||
        records.some(({ type }) => type === 'attributes')
      )
        placeLayer()
    })
    observer.observe(document.body, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ['open'],
    })
    return () => {
      observer.disconnect()
      host.remove()
    }
  }, [host])

  return createPortal(
    <div
      ref={layer}
      popover="manual"
      className="pointer-events-none fixed inset-0 m-0 size-full max-h-none max-w-none overflow-visible border-none bg-transparent p-0"
    >
      <Toaster
        id="gathering"
        position="top-center"
        visibleToasts={1}
        theme="dark"
        duration={4000}
        toastOptions={{
          classNames: {
            toast: 'game-toast',
            description: 'game-toast-description',
          },
        }}
      />
    </div>,
    host,
  )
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
      <GatheringToaster />
    </>
  )
}
