import ExpoModulesCore
import Foundation

/// What went wrong, in words the person can read.
final class Trouble: GenericException<String>, @unchecked Sendable {
  override var reason: String { param }
}
/// JavaScript counts time in milliseconds.
func date(_ ms: Double) -> Date { Date(timeIntervalSince1970: ms / 1000) }
func ms(_ date: Date) -> Double { (date.timeIntervalSince1970 * 1000).rounded() }
