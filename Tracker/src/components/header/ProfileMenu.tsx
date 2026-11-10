import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { IconButton } from '../ui/Button.tsx'
import { UserIcon } from '../ui/Icons.tsx'

export function ProfileMenu({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false)
  const id = useId()
  const rootRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const menuRef = useRef<HTMLDivElement>(null)
  const initialFocus = useRef<'first' | 'last'>('first')

  const enabledItems = () =>
    Array.from(menuRef.current?.querySelectorAll<HTMLButtonElement>('[role="menuitem"]:not(:disabled)') ?? [])

  useEffect(() => {
    if (!open) return
    const items = enabledItems()
    const item = initialFocus.current === 'last' ? items.at(-1) : items[0]
    item?.focus()

    const onPointerDown = (event: PointerEvent) => {
      if (event.target instanceof Node && !rootRef.current?.contains(event.target)) {
        setOpen(false)
      }
    }
    document.addEventListener('pointerdown', onPointerDown)
    return () => document.removeEventListener('pointerdown', onPointerDown)
  }, [open])

  return (
    <div
      ref={rootRef}
      className="relative"
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false)
      }}
      onKeyDown={(event) => {
        if (event.key === 'Escape' && open) {
          event.preventDefault()
          event.stopPropagation()
          setOpen(false)
          triggerRef.current?.focus()
        }
      }}
    >
      <IconButton
        ref={triggerRef}
        id={`${id}-trigger`}
        title="Profile menu"
        aria-label="Profile menu"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? `${id}-menu` : undefined}
        onClick={() => {
          initialFocus.current = 'first'
          setOpen(!open)
        }}
        onKeyDown={(event) => {
          if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
            event.preventDefault()
            initialFocus.current = event.key === 'ArrowUp' ? 'last' : 'first'
            if (open) {
              const items = enabledItems()
              const item = event.key === 'ArrowUp' ? items.at(-1) : items[0]
              item?.focus()
            } else {
              setOpen(true)
            }
          }
        }}
      >
        <UserIcon />
      </IconButton>
      {open && (
        <div
          ref={menuRef}
          id={`${id}-menu`}
          role="menu"
          aria-labelledby={`${id}-trigger`}
          className="absolute right-0 z-40 mt-2 w-60 max-w-[calc(100vw-2rem)] rounded-lg border border-neutral-200 bg-white p-1 shadow-lg dark:border-neutral-700 dark:bg-[#222624] [&>button]:flex [&>button]:min-h-11 [&>button]:w-full [&>button]:items-center [&>button]:gap-3 [&>button]:rounded-md [&>button]:px-3 [&>button]:py-2 [&>button]:text-left [&>button]:text-sm [&>button]:text-neutral-700 [&>button:hover]:bg-black/5 [&>button:focus-visible]:bg-black/5 [&>button:disabled]:pointer-events-none [&>button:disabled]:opacity-50 dark:[&>button]:text-neutral-200 dark:[&>button:hover]:bg-white/10 dark:[&>button:focus-visible]:bg-white/10"
          onClick={(event) => {
            const item = event.target instanceof Element ? event.target.closest<HTMLButtonElement>('[role="menuitem"]') : null
            if (item && !item.disabled) {
              setOpen(false)
              triggerRef.current?.focus()
            }
          }}
          onKeyDown={(event) => {
            if (event.key === 'Tab') {
              triggerRef.current?.focus()
              setOpen(false)
              return
            }
            if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return
            event.preventDefault()
            const items = enabledItems()
            const index = items.findIndex((item) => item === document.activeElement)
            let nextIndex = 0
            if (event.key === 'End') nextIndex = items.length - 1
            if (event.key === 'ArrowDown') nextIndex = (index + 1) % items.length
            if (event.key === 'ArrowUp') nextIndex = (index - 1 + items.length) % items.length
            items[nextIndex]?.focus()
          }}
        >
          {children}
        </div>
      )}
    </div>
  )
}
