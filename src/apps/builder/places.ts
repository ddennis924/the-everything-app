// Where you are in an unfinished app that has many pages. Works like Expo Router, which the finished app uses. No screens in here.

/** A page by its file, such as `(tabs)/month/index`, with what was passed to it. */
export interface Place { route: string; params: Record<string, string>; key: number }
export type To = string | { pathname: string; params?: Record<string, unknown> }
export type How = 'push' | 'navigate' | 'replace'

/** A file's address: groups in brackets and `index` don't show in it. */
const address = (route: string) => route.split('/').filter((p) => !/^\(.*\)$/.test(p)).filter((p, i, all) => p !== 'index' || i < all.length - 1)
export const isPage = (route: string) => !/(^|\/)[_+][^/]*$/.test(route)

/** The page an address leads to. Null when it isn't one of this app's. */
export function pageAt(routes: string[], folder: string, to: To): Omit<Place, 'key'> | null {
  const { pathname, params = {} } = typeof to === 'string' ? { pathname: to } : to, [path, query = ''] = pathname.split('?')
  const parts = path.split('/').filter((p) => p && p !== '.')
  if (path.startsWith('/') && parts.shift() !== folder) return null
  const given = Object.fromEntries([...query.split('&').filter(Boolean).map((q) => q.split('=').map(decodeURIComponent)), ...Object.entries(params).filter(([, v]) => v !== undefined && v !== null).map(([k, v]) => [k, String(v)])]) as Record<string, string>
  const wanted = parts.filter((p) => !/^\(.*\)$/.test(p))
  // A page with exactly this address comes before one that fills in a part of it.
  for (const exact of [true, false]) for (const route of routes.filter(isPage)) {
    const mine = address(route), filled: Record<string, string> = {}
    if (mine.length !== wanted.length) continue
    if (mine.every((m, i) => { const open = /^\[(\w+)\]$/.exec(m)?.[1]; if (open && !exact) filled[open] = given[open] ?? decodeURIComponent(wanted[i]); return m === wanted[i] || (open && !exact) })) return { route, params: { ...given, ...filled } }
  }
  return null
}

/** The folder a page's tabs are in, when it is the first page of one of them. */
const tabsOf = (routes: string[], route: string) => {
  const parts = route.split('/')
  return parts.length > 2 && parts.at(-1) === 'index' && routes.includes(`${parts.slice(0, -2).join('/')}/_layout`) ? parts.slice(0, -2).join('/') : parts.length === 2 && routes.includes(`${parts[0]}/_layout`) ? parts[0] : null
}

/** Where you are after going somewhere. Another tab takes the place of all that was open, and any other page goes on top. */
export function go(stack: Place[], routes: string[], to: Omit<Place, 'key'>, how: How): Place[] {
  const next = { ...to, key: Math.max(0, ...stack.map((p) => p.key)) + 1 }, tabs = tabsOf(routes, to.route)
  if (!stack.length || (tabs && stack[0].route.startsWith(`${tabs}/`))) return stack.length && stack[0].route === to.route ? [{ ...stack[0], params: to.params }] : [next]
  if (how === 'replace') return [...stack.slice(0, -1), next]
  const at = how === 'navigate' ? stack.findLastIndex((p) => p.route === to.route) : -1
  return at < 0 ? [...stack, next] : [...stack.slice(0, at), { ...stack[at], params: to.params }]
}
/** What is still there after the code changed. A page that is gone isn't shown any more. */
export const still = (stack: Place[], routes: string[], start: Omit<Place, 'key'>): Place[] => {
  const left = stack.filter((p) => routes.includes(p.route))
  return left.length && left[0] === stack[0] ? left : [{ ...start, key: 1 }]
}
