import { useDark } from '../../kit/theme'

/** Ink on paper, and nothing else. The photograph is the only color. */
const light = { paper: '#f4f0e8', ink: '#23241f', soft: '#67665d', faint: '#b9b3a6', line: '#dcd6c9', well: '#e8e2d6' }
const dark: typeof light = { paper: '#131411', ink: '#ece7dc', soft: '#a5a195', faint: '#5c5b53', line: '#31322c', well: '#20211d' }
export const useInk = () => (useDark() ? dark : light)

/** The same paper for the pages that slide up. */
const sheetLight = { page: light.paper, card: '#fbf9f4', ink: light.ink, soft: light.soft, faint: '#8d887b', line: light.line, fill: light.well, tint: light.ink, high: light.ink }
const sheetDark: typeof sheetLight = { page: dark.paper, card: '#1e1f1b', ink: dark.ink, soft: dark.soft, faint: '#85827a', line: dark.line, fill: '#2a2b26', tint: dark.ink, high: '#4b4c44' }
export const useSheetLook = () => (useDark() ? sheetDark : sheetLight)
