// The color of the light on the horizon, which follows the time of day.

export interface Light { /** Right below you. */ mid: string; /** Further to the sides, and in the air above it. */ side: string }

/** From midnight to midnight. In between, one turns into the next. */
const DAY: [hour: number, light: Light][] = [
  [0, { mid: '#d3dbff', side: '#6673dc' }],
  [5, { mid: '#d3dbff', side: '#6673dc' }],
  [7, { mid: '#ffdcc4', side: '#ee9ab8' }],
  [10, { mid: '#eef8ff', side: '#7fc0f2' }],
  [16, { mid: '#eef8ff', side: '#7fc0f2' }],
  [19, { mid: '#ffd09a', side: '#ee7f86' }],
  [21.5, { mid: '#fbdcc0', side: '#a396ee' }],
  [24, { mid: '#d3dbff', side: '#6673dc' }],
]
/** The two lights around an hour, such as 18.5, and how far it is from one to the other. */
export function lightsAt(hour: number): { from: Light; to: Light; t: number } {
  const at = ((hour % 24) + 24) % 24, i = DAY.findIndex(([h]) => h > at), [a, from] = DAY[i - 1], [b, to] = DAY[i]
  return { from, to, t: (at - a) / (b - a) }
}
export const hourNow = (now = new Date()) => now.getHours() + now.getMinutes() / 60
