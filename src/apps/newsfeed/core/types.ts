/** A place stories come from. All of it is yours to set. */
export interface Source {
  id: string
  name: string
  /** The page or feed, as you'd type it. The phone works out where its feed is. */ address: string
  /** A shortcut without stories, for places that don't share a feed, such as Reddit. */ onlyLink: boolean
  /** Where its stories open: over the feed, or in the place's own app if you have it. */ opens: 'here' | 'app'
  /** The newest few of each day, for a place that posts a lot. Null shows all. */ mostADay: number | null
}

/** A story as a feed gives it. */
export interface Item {
  /** Its link without tracking, so the same story from two places is one. */ id: string
  title: string
  link: string
  /** The first lines, as the source shares them. */ text: string
  /** Empty when there is none. */ picture: string
  /** The picture is too small to be shown wide. */ small?: boolean
  /** When it came out, in milliseconds. */ at: number
  video?: boolean
}
export interface Story extends Item { /** The address of its source. */ from: string }

export interface Settings {
  pictures: boolean
  /** YouTube's short vertical videos. */ shorts: boolean
  /** Stories with one of these in the title or first lines stay out. */ hide: string[]
}

/** What the phone knows about a source's feed, by address. */
export interface Check {
  feed: string
  /** The last time it worked. 0 is never. */ at: number
  tried: number
  problem: string
  /** What the site said about this version, so it only sends a newer one. */ etag?: string
  modified?: string
}

export interface Data {
  sources: Source[]
  settings: Settings
  /** Kept whole, so they stay after their source has moved on. */ saved: Story[]
  // The rest stays on the phone. It can be fetched again.
  read: string[]
  stories: Story[]
  checks: Record<string, Check>
}
