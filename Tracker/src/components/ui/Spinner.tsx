export function Spinner({ label, className = '' }: { label?: string; className?: string }) {
  return (
    <div
      role="progressbar"
      aria-label={label}
      className={`size-6 animate-spin rounded-full border-2 border-emerald-700 border-t-transparent dark:border-emerald-400 dark:border-t-transparent ${className}`}
    />
  )
}
