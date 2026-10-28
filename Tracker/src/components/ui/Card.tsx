import type { HTMLAttributes } from 'react'

export function Card({ className = '', ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={`rounded-lg border border-black/15 bg-white dark:border-white/15 dark:bg-[#222624] ${className}`}
      {...props}
    />
  )
}
