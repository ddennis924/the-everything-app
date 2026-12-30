declare module 'everything/kept' {
  export function useKept<T>(key: string, first: T): [T, (v: T) => void]
}
