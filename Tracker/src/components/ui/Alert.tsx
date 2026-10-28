import type { ReactNode } from 'react'

const tones = {
  error: 'bg-red-50 text-red-900 dark:bg-red-950 dark:text-red-200',
  warning: 'bg-amber-50 text-amber-900 dark:bg-amber-950 dark:text-amber-200',
  success: 'bg-emerald-50 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-200',
}

export function Alert({severity, className = '', children}: {
  severity: keyof typeof tones
  className?: string
  children: ReactNode
}) {
  return (
    <div role="alert" className={`rounded-md px-4 py-3 text-sm ${tones[severity]} ${className}`}>
      {children}
    </div>
  )
}
