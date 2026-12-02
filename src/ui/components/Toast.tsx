import { signal } from '@preact/signals'

const message = signal<string | null>(null)
let timer: ReturnType<typeof setTimeout> | undefined

export function toast(msg: string, ms = 4000): void {
  message.value = msg
  clearTimeout(timer)
  timer = setTimeout(() => { message.value = null }, ms)
}

export function ToastHost() {
  const m = message.value
  if (!m) return null
  return <div class="toast" role="alert" onClick={() => { message.value = null }}>{m}</div>
}
