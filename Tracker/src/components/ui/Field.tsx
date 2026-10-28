import { useId, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react'

const control =
  'w-full min-w-0 rounded-md border border-black/25 bg-transparent px-3 py-2 text-base outline-none focus:border-emerald-700 focus:ring-1 focus:ring-emerald-700 dark:border-white/25 dark:focus:border-emerald-400 dark:focus:ring-emerald-400 disabled:opacity-50'

function Wrapper({ label, id, helperText, className, children }: {
  label?: string
  id: string
  helperText?: string
  className?: string
  children: ReactNode
}) {
  return (
    <div className={`flex min-w-0 flex-col gap-1 ${className ?? ''}`}>
      {label && <label htmlFor={id} className="text-sm text-neutral-600 dark:text-neutral-300">{label}</label>}
      {children}
      {helperText && <p className="text-xs text-neutral-600 dark:text-neutral-400">{helperText}</p>}
    </div>
  )
}

interface FieldProps {
  label?: string
  helperText?: string
  wrapperClassName?: string
}

export function TextField({label, helperText, wrapperClassName, className = '', ...props}: FieldProps & InputHTMLAttributes<HTMLInputElement>) {
  const id = useId()
  return (
    <Wrapper label={label} id={id} helperText={helperText} className={wrapperClassName}>
      <input id={id} className={`${control} ${className}`} {...props} />
    </Wrapper>
  )
}

export function TextArea({label, helperText, wrapperClassName, className = '', ...props}: FieldProps & TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const id = useId()
  return (
    <Wrapper label={label} id={id} helperText={helperText} className={wrapperClassName}>
      <textarea id={id} className={`${control} ${className}`} {...props} />
    </Wrapper>
  )
}

export function SelectField({label, helperText, wrapperClassName, className = '', children, ...props}: FieldProps & SelectHTMLAttributes<HTMLSelectElement>) {
  const id = useId()
  return (
    <Wrapper label={label} id={id} helperText={helperText} className={wrapperClassName}>
      <select id={id} className={`${control} ${className}`} {...props}>
        {children}
      </select>
    </Wrapper>
  )
}
