// Spoken words are full of ums, restarts and things you take back. The phone's own small model leaves those out, and this checks its work.

const words = (t: string): string[] => t.toLowerCase().replace(/[’']/g, '').match(/[\p{L}\p{N}]+/gu) ?? []
/** Without these a wish turns into its opposite. */
const NOT = /^(not|never|without|nothing|none|cannot|(do|does|did|is|are|was|were|wo|ca|could|should|would|have|has|had|ai)nt)$/
/** Only leaving words out is fine. A new word, another order or a lost "not" means your own words are used instead. */
export function kept(said: string, clean: string): boolean {
  const from = words(said), to = words(clean)
  let at = 0
  for (const w of to) {
    const next = from.indexOf(w, at)
    if (next < 0) return false
    at = next + 1
  }
  const nots = (all: string[]) => all.filter((w) => NOT.test(w)).length
  return to.length >= Math.max(1, from.length * 0.4) && nots(to) === nots(from)
}
/** What you meant to say. It never takes long: after that, it is what you said. */
export async function tidied(said: string, tidy: (text: string) => Promise<string>, most = 2000): Promise<string> {
  if (words(said).length < 6) return said
  const clean = (await Promise.race([tidy(said).catch(() => ''), new Promise<string>((r) => setTimeout(() => r(''), most))])).trim()
  return clean && kept(said, clean) ? clean : said
}
