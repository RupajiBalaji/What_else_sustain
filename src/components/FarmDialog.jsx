import { useLayoutEffect, useRef } from 'react'

// Native modal semantics keep focus inside the top layer and restore the opener.
export default function FarmDialog({ onClose, children, ...props }) {
  const ref = useRef(null)
  useLayoutEffect(() => {
    const dialog = ref.current
    dialog.showModal()
    // A scrollable wrapper can otherwise receive initial focus in Chrome.
    dialog.querySelector('button:not([disabled]), select, input')?.focus({ preventScroll: true })
    return () => dialog.close()
  }, [])
  return (
    <dialog {...props} ref={ref}
      onKeyDown={event => event.stopPropagation()}
      onCancel={event => {
        if (event.target !== event.currentTarget) return
        event.stopPropagation()
        event.preventDefault()
        onClose()
      }}
      onClick={event => {
        if (event.target === event.currentTarget) onClose()
      }}>
      {children}
    </dialog>
  )
}
