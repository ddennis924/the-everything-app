import { useDark, type Colors } from '../../kit/theme'

/** The colors of Replies: thin airmail paper, with the two inks of a post office. */
export function usePaper(): Partial<Colors> {
  return useDark()
    ? { page: '#0e1720', card: '#1a2631', ink: '#eff4f8', soft: '#a9b8c5', faint: '#7d8d9b', line: '#2c3b48', fill: '#22303c', pale: '#263a4b', tint: '#86c0ec', high: '#2f6c99', bad: '#ff9a86', badBg: '#43231b' }
    : { page: '#e6eff5', card: '#fffefb', ink: '#1c2830', soft: '#52636f', faint: '#81919d', line: '#d9e1e6', fill: '#f2f5f6', pale: '#dfecf5', tint: '#1c5f90', high: '#8fbfe0', bad: '#b83a26', badBg: '#fbe7e1' }
}
