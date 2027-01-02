import ExpoModulesCore
import MediaPlayer

/// The music in your library, and what the Music app plays.
public final class MusicModule: Module {
  public func definition() -> ModuleDefinition {
    Name("ReachMusic")

    Function("may") { () -> String in Self.say(MPMediaLibrary.authorizationStatus()) }
    AsyncFunction("ask") { (promise: Promise) in MPMediaLibrary.requestAuthorization { promise.resolve(Self.say($0)) } }
    AsyncFunction("now") { () -> [String: Any]? in MPMusicPlayerController.systemMusicPlayer.nowPlayingItem.map(Self.tell) }.runOnQueue(.main)
    AsyncFunction("playing") { () -> Bool in MPMusicPlayerController.systemMusicPlayer.playbackState == .playing }.runOnQueue(.main)
    // `by` is played, for what you play most, or recent, for what you played last.
    AsyncFunction("songs") { (by: String, count: Int) -> [[String: Any]] in
      let all = MPMediaQuery.songs().items ?? []
      let sorted = by == "played" ? all.sorted { $0.playCount > $1.playCount } : all.sorted { ($0.lastPlayedDate ?? .distantPast) > ($1.lastPlayedDate ?? .distantPast) }
      return sorted.prefix(count).map(Self.tell)
    }
    AsyncFunction("playlists") { () -> [[String: Any]] in
      (MPMediaQuery.playlists().collections ?? []).compactMap { $0 as? MPMediaPlaylist }.map { ["id": String($0.persistentID), "name": $0.name ?? "", "count": $0.count] }
    }
    AsyncFunction("play") { (ids: [String], playlist: String) in
      let player = MPMusicPlayerController.systemMusicPlayer
      if let id = UInt64(playlist), let list = (MPMediaQuery.playlists().collections ?? []).first(where: { $0.persistentID == id }) {
        player.setQueue(with: list)
      } else if !ids.isEmpty {
        let wanted = ids.compactMap(UInt64.init), all = Dictionary((MPMediaQuery.songs().items ?? []).map { ($0.persistentID, $0) }, uniquingKeysWith: { a, _ in a })
        player.setQueue(with: MPMediaItemCollection(items: wanted.compactMap { all[$0] }))
      }
      player.play()
    }.runOnQueue(.main)
    AsyncFunction("control") { (what: String) in
      let player = MPMusicPlayerController.systemMusicPlayer
      switch what {
      case "pause": player.pause()
      case "next": player.skipToNextItem()
      case "back": player.skipToPreviousItem()
      default: player.play()
      }
    }.runOnQueue(.main)
  }

  private static func say(_ s: MPMediaLibraryAuthorizationStatus) -> String { s == .authorized ? "yes" : s == .notDetermined ? "ask" : "no" }
  private static func tell(_ i: MPMediaItem) -> [String: Any] {
    ["id": String(i.persistentID), "title": i.title ?? "", "artist": i.artist ?? "", "album": i.albumTitle ?? "", "seconds": i.playbackDuration, "played": i.playCount, "last": i.lastPlayedDate.map(ms) ?? 0]
  }
}
