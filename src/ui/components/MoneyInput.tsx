import { useEffect, useState } from 'preact/hooks'
import { formatBRL, parseBRL } from '../../domain/money'

interface Props {
  value: number | null
  onChange: (cents: number | null) => void
  label?: string
  placeholder?: string
}

const toText = (v: number | null) => (v === null ? '' : formatBRL(v).replace(/^R\$\s?/, '').replace(/\s/g, ''))

/** Campo de valor em reais; emite centavos (null se vazio/inválido). */
export function MoneyInput({ value, onChange, label = 'Valor', placeholder = '0,00' }: Props) {
  const [text, setText] = useState(value === null ? '' : formatBRL(value).replace(/^R\$\s?/, '').replace(/ /g, ''))
  // Segue mudanças externas de `value`; não mexe no texto enquanto ele já representa `value`.
  useEffect(() => {
    if (parseBRL(text) !== value) setText(toText(value))
  }, [value])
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
