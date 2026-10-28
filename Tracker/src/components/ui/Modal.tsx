import { useEffect, useId, type FormEventHandler, type ReactNode } from 'react'

interface ModalProps {
  open: boolean
  title: string
  onClose?: () => void
  maxWidth?: string
  children: ReactNode
  actions?: ReactNode
  as?: 'div' | 'form'
  onSubmit?: FormEventHandler<HTMLFormElement>
}

export function Modal({
  open,
  title,
  onClose,
  maxWidth = 'max-w-md',
  children,
  actions,
  as = 'div',
  onSubmit,
}: ModalProps) {
  const titleId = useId()

  useEffect(() => {
    if (!open || !onClose) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [open, onClose])

  if (!open) return null

  const Container = as as 'form'
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/50 p-4"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose?.()
      }}
    >
      <Container
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onSubmit={onSubmit}
        className={`my-auto w-full ${maxWidth} rounded-lg bg-white shadow-xl dark:bg-[#222624]`}
      >
        <h2 id={titleId} className="px-4 pt-5 pb-3 text-xl font-semibold sm:px-6">{title}</h2>
        <div className="grid gap-4 px-4 py-2 sm:px-6">{children}</div>
        {actions && <div className="flex justify-end gap-2 px-6 pt-4 pb-4">{actions}</div>}
      </Container>
    </div>
  )
}
