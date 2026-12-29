import { memo } from 'react'
import { SvgXml } from 'react-native-svg'
import { useDark } from '../../kit/theme'
import { INCOME, NOT_COUNTED } from './core/spending'
import { icon } from './icons'
import { paint, PORTRAIT, portrait } from './pipeArt'

/** A character from the pipe, by its look. Money that isn't spending has none, so it gets a small drawing. */
export const Face = memo(function Face({ id, height = 52 }: { id: string; height?: number }) {
  const p = paint(useDark()), width = (height * PORTRAIT.w) / PORTRAIT.h
  if (id in INCOME || id in NOT_COUNTED) return <SvgXml xml={icon(p, id)} width={width} height={width} />
  return <SvgXml xml={portrait(p, id)} width={width} height={height} />
})
