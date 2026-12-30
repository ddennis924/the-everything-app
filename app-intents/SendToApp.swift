import AppIntents
internal import ExpoAppIntents
import Foundation
import UserNotifications

// One action in the Shortcuts app for every app inside this one. An app says in its `app.ts` what it takes,
// and src/kit/outside.ts keeps the list below up to date, so a new app needs no new action.

/// One of the apps that take something.
struct Receiver: AppEntity {
  static let typeDisplayRepresentation: TypeDisplayRepresentation = "App"
  static let defaultQuery = ReceiverQuery()

  var id: String
  var name: String

  var displayRepresentation: DisplayRepresentation { DisplayRepresentation(title: "\(name)") }
}

struct ReceiverQuery: EntityQuery {
  func entities(for identifiers: [String]) async throws -> [Receiver] {
    try await AppIntentEntityStore.shared.entities(ofKind: "app", matching: identifiers).map { Receiver(id: $0.id, name: $0.title) }
  }

  func suggestedEntities() async throws -> [Receiver] {
    try await AppIntentEntityStore.shared.entities(ofKind: "app").map { Receiver(id: $0.id, name: $0.title) }
  }
}

/// Takes the outside of a notification: who and where. There is no place for what a message says, on purpose.
struct SendToApp: AppIntent {
  static let title: LocalizedStringResource = "Send to an App"
  static let description: IntentDescription? = IntentDescription("Passes a title on to one of your apps, such as who sent a message. It works in the background.")
  static let openAppWhenRun = false

  @Parameter(title: "App")
  var app: Receiver

  @Parameter(title: "Title")
  var text: String

  @Parameter(title: "Details", description: "The second line, such as the name of a group chat.")
  var details: String?

  @Parameter(title: "From", description: "The app it came from.")
  var source: String?

  static var parameterSummary: some ParameterSummary {
    Summary("Send \(\.$text) to \(\.$app)") {
      \.$details
      \.$source
    }
  }

  func perform() async throws -> some IntentResult {
    guard let record = try await AppIntentEntityStore.shared.entities(ofKind: "app", matching: [app.id]).first else { return .result() }
    let title = oneLine(text), more = oneLine(details ?? "")
    // What the app doesn't want is dropped here, so it is never kept, not even until the app opens.
    if let skip = record.metadata["skip"], "\(title)\n\(more)".range(of: skip, options: [.regularExpression, .caseInsensitive]) != nil { return .result() }
    await AppIntentDispatcher.shared.dispatch(name: "arrived", params: ["app": .string(record.id), "title": .string(title), "details": .string(more), "source": .string(source ?? "")])
    await remind(record)
    return .result()
  }

  private func oneLine(_ s: String) -> String {
    String(s.split(whereSeparator: \.isWhitespace).joined(separator: " ").prefix(200))
  }

  /// The app may be closed, and its own code then waits until you open it. So its reminder is set here, unless there is one already.
  private func remind(_ record: AppIntentEntityRecord) async {
    guard let hour = record.metadata["hour"].flatMap({ Int($0) }), let body = record.metadata["arrived"] else { return }
    let center = UNUserNotificationCenter.current(), id = "daily-\(record.id)"
    guard await !center.pendingNotificationRequests().contains(where: { $0.identifier == id }) else { return }
    let content = UNMutableNotificationContent()
    content.title = record.title
    content.body = body
    content.userInfo = ["open": record.metadata["open"] ?? ""]
    try? await center.add(UNNotificationRequest(identifier: id, content: content, trigger: UNCalendarNotificationTrigger(dateMatching: DateComponents(hour: hour, minute: 0), repeats: false)))
  }
}
