import type { ComponentChildren } from 'preact'

interface Props {
  children: ComponentChildren
  onClick?: () => void
  variant?: 'primary' | 'secondary' | 'danger'
  disabled?: boolean
  type?: 'button' | 'submit'
  label?: string
}

export function BigButton({ children, onClick, variant = 'primary', disabled, type = 'button', label }: Props) {
  return (
    <button type={type} class={`btn btn-${variant}`} onClick={onClick} disabled={disabled} aria-label={label}>
      {children}
    </button>
  )
}
