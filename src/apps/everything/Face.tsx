import { Image as Sharp } from 'expo-image'
import { useState } from 'react'
import { Image } from 'react-native'

/** A round photo, made exactly as big as it is shown. A big one squeezed into a small circle looks jagged. */
export function Face({ uri, size }: { uri: string; size: number }) {
  const [plain, setPlain] = useState(false), round = { width: size, height: size, borderRadius: size / 2 }
  if (plain) return <Image source={{ uri }} style={round} />
  return <Sharp source={{ uri }} contentFit="cover" cachePolicy="memory" onError={() => setPlain(true)} style={round} />
}
