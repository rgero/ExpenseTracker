import type { ButtonHTMLAttributes, ComponentProps } from 'react'

type Variant = 'contained' | 'outlined' | 'text'
type Tone = 'primary' | 'error'

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant
  tone?: Tone
  size?: 'sm' | 'md'
  fullWidth?: boolean
}

const styles: Record<Tone, Record<Variant, string>> = {
  primary: {
    contained: 'bg-emerald-700 text-white hover:bg-emerald-800 dark:bg-emerald-600 dark:hover:bg-emerald-500',
    outlined: 'border border-emerald-700 text-emerald-800 hover:bg-emerald-50 dark:border-emerald-500 dark:text-emerald-400 dark:hover:bg-emerald-950',
    text: 'text-emerald-800 hover:bg-emerald-50 dark:text-emerald-400 dark:hover:bg-emerald-950',
  },
  error: {
    contained: 'bg-red-700 text-white hover:bg-red-800 dark:bg-red-600 dark:hover:bg-red-500',
    outlined: 'border border-red-700 text-red-700 hover:bg-red-50 dark:border-red-400 dark:text-red-400 dark:hover:bg-red-950',
    text: 'text-red-700 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950',
  },
}

export function Button({
  variant = 'text',
  tone = 'primary',
  size = 'md',
  fullWidth,
  className = '',
  type = 'button',
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={`inline-flex items-center justify-center gap-2 rounded-md font-medium transition-colors disabled:pointer-events-none disabled:opacity-50 ${
        size === 'sm' ? 'px-2.5 py-1 text-sm' : 'px-4 py-2'
      } ${fullWidth ? 'w-full' : ''} ${styles[tone][variant]} ${className}`}
      {...props}
    />
  )
}

export function IconButton({
  tone = 'primary',
  className = '',
  type = 'button',
  ...props
}: ComponentProps<'button'> & { tone?: Tone }) {
  return (
    <button
      type={type}
      className={`inline-flex min-h-11 min-w-11 items-center justify-center rounded-full transition-colors disabled:pointer-events-none disabled:opacity-50 sm:min-h-0 sm:min-w-0 sm:p-2 ${
        tone === 'error'
          ? 'text-red-700 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950'
          : 'text-neutral-600 hover:bg-black/5 dark:text-neutral-300 dark:hover:bg-white/10'
      } ${className}`}
      {...props}
    />
  )
}
