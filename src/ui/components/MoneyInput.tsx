import { useState } from 'preact/hooks'
import { formatBRL, parseBRL } from '../../domain/money'

interface Props {
  value: number | null
  onChange: (cents: number | null) => void
  label?: string
  placeholder?: string
}

/** Campo de valor em reais; emite centavos (null se vazio/inválido). */
export function MoneyInput({ value, onChange, label = 'Valor', placeholder = '0,00' }: Props) {
  const [text, setText] = useState(value === null ? '' : formatBRL(value).replace(/^R\$\s?/, '').replace(/ /g, ''))
  const invalid = text.trim() !== '' && parseBRL(text) === null
  return (
    <input
      class={`input${invalid ? ' input-error' : ''}`}
      type="text"
      inputMode="decimal"
      aria-label={label}
      aria-invalid={invalid}
      placeholder={placeholder}
      value={text}
      onInput={(e) => {
        const t = (e.currentTarget as HTMLInputElement).value
        setText(t)
        onChange(parseBRL(t))
      }}
    />
  )
}
