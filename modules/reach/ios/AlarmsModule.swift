import AlarmKit
import ExpoModulesCore
import SwiftUI

/// Alarms like those of the Clock app: they ring in silent mode and while a Focus is on.
public final class AlarmsModule: Module {
  public func definition() -> ModuleDefinition {
    Name("ReachAlarms")

    Function("may") { () -> String in
      guard #available(iOS 26.0, *) else { return "gone" }
      return say(AlarmManager.shared.authorizationState)
    }
    AsyncFunction("ask") { () async throws -> String in
      guard #available(iOS 26.0, *) else { return "gone" }
      return say(try await AlarmManager.shared.requestAuthorization())
    }
    // Once at a time, or on days of the week at an hour and minute. Day 0 is Sunday.
    AsyncFunction("set") { (title: String, at: Double?, hour: Int, minute: Int, days: [Int]) async throws -> String in
      guard #available(iOS 26.0, *) else { throw Trouble("Alarms need iOS 26 or later.") }
      return try await ring(title, at, hour, minute, days)
    }
    AsyncFunction("list") { () throws -> [String] in
      guard #available(iOS 26.0, *) else { return [] }
      return try AlarmManager.shared.alarms.map(\.id.uuidString)
    }
    AsyncFunction("stop") { (id: String) throws in
      guard #available(iOS 26.0, *), let it = UUID(uuidString: id) else { return }
      try AlarmManager.shared.cancel(id: it)
    }
  }
}

@available(iOS 26.0, *)
private nonisolated struct Plain: AlarmMetadata {}

@available(iOS 26.0, *)
private func say(_ s: AlarmManager.AuthorizationState) -> String {
  switch s {
  case .authorized: return "yes"
  case .notDetermined: return "ask"
  default: return "no"
  }
}

@available(iOS 26.0, *)
private func ring(_ title: String, _ at: Double?, _ hour: Int, _ minute: Int, _ days: [Int]) async throws -> String {
  let week: [Locale.Weekday] = [.sunday, .monday, .tuesday, .wednesday, .thursday, .friday, .saturday]
  let schedule: Alarm.Schedule
  if let at {
    schedule = .fixed(date(at))
  } else {
    let on = days.filter { week.indices.contains($0) }.map { week[$0] }
    schedule = .relative(.init(time: .init(hour: hour, minute: minute), repeats: on.isEmpty ? .never : .weekly(on)))
  }
  let stop = AlarmButton(text: "Stop", textColor: .white, systemImageName: "stop.circle")
  let alert = AlarmPresentation.Alert(title: LocalizedStringResource(stringLiteral: title), stopButton: stop)
  let looks = AlarmAttributes<Plain>(presentation: AlarmPresentation(alert: alert), metadata: Plain(), tintColor: .indigo)
  let id = UUID()
  _ = try await AlarmManager.shared.schedule(id: id, configuration: AlarmManager.AlarmConfiguration<Plain>(schedule: schedule, attributes: looks))
  return id.uuidString
}
