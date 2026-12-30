// Reads the little marks Claude writes with: headings, lists, bold, code and links. No screens in here.

export interface Bit { text: string; bold?: true; italic?: true; code?: true; link?: string }
export type Block = { kind: 'text' | 'heading' | 'quote'; bits: Bit[] } | { kind: 'item'; mark: string; deep: number; bits: Bit[] } | { kind: 'code'; text: string } | { kind: 'line' }

const MARKS = /`([^`\n]+)`|\*\*(?=\S)(.+?)\*\*|(?<![*\w])\*(?=\S)([^*\n]+?)\*(?![*\w])|(?<!\w)_(?=\S)([^_\n]+?)_(?!\w)|\[([^\]\n]+)\]\((https?:\/\/[^\s)]+)\)/g

export function bits(text: string, as: Partial<Bit> = {}): Bit[] {
  const out: Bit[] = []
  let at = 0
  const plain = (t: string) => { if (t) out.push({ ...as, text: t }) }
  for (const m of text.matchAll(MARKS)) {
    plain(text.slice(at, m.index))
    if (m[1] !== undefined) out.push({ ...as, text: m[1], code: true })
    else if (m[2] !== undefined) out.push(...bits(m[2], { ...as, bold: true }))
    else if (m[5] !== undefined) out.push({ ...as, text: m[5], link: m[6] })
    else out.push(...bits(m[3] ?? m[4], { ...as, italic: true }))
    at = m.index + m[0].length
  }
  plain(text.slice(at))
  return out
}

/** `open` is for words that are still coming in, where a mark may not be closed yet. */
export function blocks(text: string, open = false): Block[] {
  const out: Block[] = []
  let code: string[] | null = null, went = false
  const lines = text.split('\n')
  if (open) {
    const last = lines.length - 1
    if (lines[last].split('**').length % 2 === 0) lines[last] = lines[last].endsWith('**') ? lines[last].slice(0, -2) : `${lines[last]}**`
  }
  for (const line of lines) {
    if (/^\s*```/.test(line)) {
      if (code) { out.push({ kind: 'code', text: code.join('\n') }); code = null } else code = []
      went = false
      continue
    }
    if (code) { code.push(line); continue }
    const item = /^(\s*)([-*•]|\d+[.)])\s+(.*)$/.exec(line), heading = /^#{1,6}\s+(.*)$/.exec(line), quote = /^>\s?(.*)$/.exec(line), last = out.at(-1)
    if (!line.trim()) { went = false; continue }
    if (/^\s*([-*_])\1{2,}\s*$/.test(line)) out.push({ kind: 'line' })
    else if (heading) out.push({ kind: 'heading', bits: bits(heading[1]) })
    else if (item) out.push({ kind: 'item', mark: /\d/.test(item[2]) ? item[2].replace(')', '.') : '•', deep: Math.min(2, Math.floor(item[1].length / 2)), bits: bits(item[3]) })
    else if (quote) out.push({ kind: 'quote', bits: bits(quote[1]) })
    // A line right below another one goes on with it.
    else if (went && last && 'bits' in last && last.kind !== 'heading') { last.bits.push({ text: '\n' }, ...bits(line.trim())) } else out.push({ kind: 'text', bits: bits(line.trim()) })
    went = true
  }
  if (code) out.push({ kind: 'code', text: code.join('\n') })
  return out
}

/** The same words without any marks, on one line. */
export const plain = (text: string) => blocks(text).map((b) => ('bits' in b ? b.bits.map((x) => x.text).join('') : 'text' in b ? b.text : '')).filter(Boolean).join(' ').replace(/\s+/g, ' ')

/** What Claude did, in one line: the last thing, and how many more. */
export function inShort(steps: string[]): string {
  const known = [...new Set(steps)], last = known.at(-1) ?? ''
  return known.length > 1 ? `${last} and ${known.length - 1} more` : last
}
/** How long it has been at work. */
export const lasting = (ms: number) => { const s = Math.max(0, Math.floor(ms / 1000)); return s < 60 ? `${s}s` : `${Math.floor(s / 60)}m ${s % 60}s` }
