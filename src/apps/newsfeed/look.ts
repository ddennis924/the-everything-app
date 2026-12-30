import { useDark, type Colors } from '../../kit/theme'

/** A morning paper: cool white stock, green-black ink, and one green for what you can tap. */
export function usePaper(): Partial<Colors> {
  return useDark()
    ? { page: '#0f1311', card: '#1a201d', ink: '#eef2ee', soft: '#a5b0a9', faint: '#78847d', line: '#2b332f', fill: '#222a26', pale: '#38433d', tint: '#86cfae', high: '#2c7a5a' }
    : { page: '#f5f7f4', card: '#ffffff', ink: '#16201b', soft: '#56625b', faint: '#828e87', line: '#dbe1dc', fill: '#ebefea', pale: '#d3dbd5', tint: '#1d6b4f' }
}
