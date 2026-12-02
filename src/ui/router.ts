import { signal } from '@preact/signals'

function current(): string {
  const h = location.hash.replace(/^#/, '')
  return h.startsWith('/') ? h : '/'
}

/** Rota atual (path + query), ex.: "/noite/abc?aba=mesa". */
export const route = signal(current())

if (typeof window !== 'undefined') {
  window.addEventListener('hashchange', () => { route.value = current() })
}

export function navigate(path: string): void {
  location.hash = path
  route.value = current()
}

export function parseRoute(r: string): { segments: string[]; query: URLSearchParams } {
  const [path, q = ''] = r.split('?')
  return { segments: path.split('/').filter(Boolean), query: new URLSearchParams(q) }
}
