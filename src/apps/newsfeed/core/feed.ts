import type { Item } from './types'

// Reads the feeds that sites publish for readers: RSS and Atom. The phone has no XML reader of its own, and this needs only a few tags.

const NAMED: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', ndash: '–', mdash: '—', lsquo: '‘', rsquo: '’', ldquo: '“', rdquo: '”', hellip: '…', pound: '£', euro: '€', eacute: 'é', middot: '·', bull: '•' }
const point = (n: number) => (n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : '')
const decode = (t: string) => t.replace(/&(?:#x([0-9a-f]+)|#(\d+)|([a-z]+));/gi, (all, hex?: string, num?: string, name?: string) => (hex ? point(parseInt(hex, 16)) : num ? point(Number(num)) : (NAMED[name!] ?? all)))
const escape = (t: string) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
/** Text for people. It is often HTML inside XML, so it is unpacked twice. */
const plain = (t: string) => decode(decode(t).replace(/<(script|style)\b[\s\S]*?<\/\1>/gi, ' ').replace(/<\/?[a-z!][^>]*>/gi, ' ')).replace(/\s+/g, ' ').trim()

const inside = (xml: string, tag: string) => xml.match(new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)</${tag}>`, 'i'))?.[1] ?? ''
const attributes = (tag: string): Record<string, string> => Object.fromEntries([...tag.matchAll(/([\w:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)].map((m) => [m[1].toLowerCase(), decode(m[2] ?? m[3])]))
const tags = (xml: string, tag: string) => [...xml.matchAll(new RegExp(`<${tag}(?=[\\s/>])[^>]*>`, 'gi'))].map((m) => attributes(m[0]))

/** A full address, from one that may lean on the page it was on. Empty when it isn't a web address. */
export function full(link: string, base: string): string {
  const l = link.trim(), site = base.match(/^https?:\/\/[^/?#]+/i)?.[0] ?? ''
  const url = l.startsWith('//') ? `https:${l}` : l.startsWith('/') ? site + l : l
  return /^https?:\/\/[^\s/]+\.[^\s]+$/i.test(url) ? url : ''
}

const MONTHS = 'janfebmaraprmayjunjulaugsepoctnovdec'
const ZONES: Record<string, number> = { est: -5, edt: -4, cst: -6, cdt: -5, mst: -7, mdt: -6, pst: -8, pdt: -7, bst: 1, cet: 1, cest: 2 }
/** Milliseconds, or null when the feed doesn't say or says it oddly. */
export function when(text: string): number | null {
  const t = text.trim(), m = t.match(/(\d{1,2})\s+([a-z]{3})[a-z]*\s+(\d{4}|\d{2})\s+(\d{1,2}):(\d{2})(?::(\d{2}))?\s*([+-]\d{4}|[a-z]+)?/i)
  if (!m) {
    const iso = /^\d{4}-\d{2}-\d{2}/.test(t) ? Date.parse(t) : NaN
    return Number.isNaN(iso) ? null : iso
  }
  const month = MONTHS.indexOf(m[2].toLowerCase()), zone = (m[7] ?? '').toLowerCase()
  if (month < 0 || month % 3) return null
  const minutes = /^[+-]/.test(zone) ? (zone[0] === '-' ? -1 : 1) * (Number(zone.slice(1, 3)) * 60 + Number(zone.slice(3))) : (ZONES[zone] ?? 0) * 60
  return Date.UTC(m[3].length === 2 ? 2000 + Number(m[3]) : Number(m[3]), month / 3, Number(m[1]), Number(m[4]), Number(m[5]), Number(m[6] ?? 0)) - minutes * 60_000
}

const untracked = (link: string) => link.replace(/#.*$/, '').replace(/([?&])(?:(?:utm|at)_[^=&]*|ftcamp|ref|cmpid)=[^&]*/gi, '$1').replace(/[?&]+$/, '').replace(/\?&+/, '?').replace(/&{2,}/g, '&')

function picture(item: string, body: string, base: string): { picture: string; small?: boolean } {
  const image = (a: Record<string, string>) => a.medium === 'image' || /^image\//.test(a.type ?? '') || /\.(jpe?g|png|webp)(\?|$)/i.test(a.url ?? '')
  const wide = (a: Record<string, string>) => Number(a.width ?? 0), found = [...tags(item, 'media:thumbnail'), ...[...tags(item, 'media:content'), ...tags(item, 'enclosure')].filter(image)].sort((a, b) => wide(b) - wide(a))[0]
  const url = found?.url ?? tags(item, 'itunes:image')[0]?.href ?? tags(decode(body), 'img')[0]?.src ?? ''
  return { picture: full(url, base).replace(/^http:/i, 'https:'), ...(found && wide(found) > 0 && wide(found) < 400 && { small: true }) } // iOS loads only https.
}

export interface Feed { title: string; stories: Item[] }
/** Null when the text isn't a feed. `now` stands in for a missing date. */
export function readFeed(text: string, base: string, now: number): Feed | null {
  if (!/<(rss|feed|rdf:rdf)[\s>]/i.test(text.slice(0, 3000))) return null
  const xml = text.replace(/<!--[\s\S]*?-->/g, '').replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, (_, t: string) => escape(t))
  const items = [...xml.matchAll(/<(item|entry)(?:\s[^>]*)?>([\s\S]*?)<\/\1>/gi)].map((m) => m[2])
  const first = xml.search(/<(item|entry)[\s>]/i), head = first < 0 ? xml : xml.slice(0, first)
  const stories = items.slice(0, 60).flatMap((item): Feed['stories'] => {
    const video = inside(item, 'yt:videoId').trim(), links = tags(item, 'link').filter((a) => a.href)
    const guid = inside(item, 'guid').trim()
    const link = full(decode(inside(item, 'link')) || (links.find((a) => !a.rel || a.rel === 'alternate') ?? links[0])?.href || (/^https?:/.test(guid) ? decode(guid) : ''), base)
    const title = plain(inside(item, 'title'))
    if (!link || !title) return []
    const body = inside(item, 'description') || inside(item, 'summary') || inside(item, 'media:description') || inside(item, 'content:encoded') || inside(item, 'content')
    const text = plain(body), at = when(plain(inside(item, 'pubDate') || inside(item, 'published') || inside(item, 'dc:date') || inside(item, 'updated')))
    return [{
      id: untracked(link), title, link, at: Math.min(at ?? now, now), ...(video && { video: true }),
      // A video's description is mostly links and thanks, so only its title counts.
      text: video || text === title ? '' : text.length > 280 ? `${text.slice(0, 280).replace(/\s+\S*$/, '')}…` : text,
      ...picture(item, inside(item, 'content:encoded') || body, base),
    }]
  })
  return { title: plain(inside(head, 'title')), stories }
}

const YOUTUBE = 'https://www.youtube.com/feeds/videos.xml?'
export const isYouTube = (url: string) => /^https?:\/\/([a-z]+\.)?(youtube\.com|youtu\.be)\//i.test(url)
/** Reddit ended its feeds in November 2026 and gives nothing in their place. */
export const isReddit = (url: string) => /^https?:\/\/([a-z]+\.)?(reddit\.com|redd\.it)(\/|$)/i.test(url)

/** Where a page's feed is, when that can be told from its address alone. */
export function feedFrom(address: string): string {
  if (isYouTube(address)) {
    const channel = address.match(/\/channel\/(UC[\w-]{22})/)?.[1], list = address.match(/[?&]list=([\w-]+)/)?.[1]
    return channel ? `${YOUTUBE}channel_id=${channel}` : list ? `${YOUTUBE}playlist_id=${list}` : address
  }
  if (/^https?:\/\/(www\.)?ft\.com(\/|$)/i.test(address) && !/\/rss\/|format=rss/.test(address)) {
    const path = address.replace(/^https?:\/\/[^/]+/i, '').replace(/[?#].*$/, '').replace(/\/+$/, '')
    return path ? `https://www.ft.com${path}?format=rss` : 'https://www.ft.com/rss/home'
  }
  return address
}
/** The feed a page points to. Empty when it names none. */
export function feedIn(html: string, address: string): string {
  if (isYouTube(address)) {
    const channel = html.match(/"externalId":"(UC[\w-]{22})"/)?.[1] ?? html.match(/channel_id=(UC[\w-]{22})/)?.[1]
    return channel ? `${YOUTUBE}channel_id=${channel}` : ''
  }
  const found = tags(html, 'link').find((a) => /\balternate\b/i.test(a.rel ?? '') && /^application\/(rss|atom)\+xml/i.test(a.type ?? '') && a.href)
  return found ? full(found.href, address) : ''
}
