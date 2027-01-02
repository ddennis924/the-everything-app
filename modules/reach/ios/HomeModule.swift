import ExpoModulesCore
import HomeKit

/// What is in the Home app: lamps, plugs, locks and scenes.
public final class HomeModule: Module {
  private lazy var keeper = HomeKeeper()

  public func definition() -> ModuleDefinition {
    Name("ReachHome")

    // Looking at the home is what makes iOS ask, so `src/kit/doors.ts` remembers whether that was done.
    AsyncFunction("ask") { (promise: Promise) in self.keeper.ready { promise.resolve($0) } }.runOnQueue(.main)
    AsyncFunction("things") { (promise: Promise) in self.keeper.things(promise) }.runOnQueue(.main)
    AsyncFunction("set") { (id: String, value: Double, promise: Promise) in self.keeper.set(id, value, promise) }.runOnQueue(.main)
    AsyncFunction("scenes") { (promise: Promise) in
      self.keeper.ready { may in
        promise.resolve(may ? self.keeper.homes.flatMap { h in h.actionSets.map { ["id": $0.uniqueIdentifier.uuidString, "name": $0.name, "home": h.name] } } : nil)
      }
    }.runOnQueue(.main)
    AsyncFunction("run") { (id: String, promise: Promise) in
      self.keeper.ready { _ in
        for home in self.keeper.homes {
          guard let scene = home.actionSets.first(where: { $0.uniqueIdentifier.uuidString == id }) else { continue }
          return home.executeActionSet(scene) { error in if let error { promise.reject(Trouble(error.localizedDescription)) } else { promise.resolve() } }
        }
        promise.reject(Trouble("That scene isn't in your home."))
      }
    }.runOnQueue(.main)
  }
}

private final class HomeKeeper: NSObject, HMHomeManagerDelegate {
  private var manager: HMHomeManager?, loaded = false, waiting: [(Bool) -> Void] = []
  var homes: [HMHome] { manager?.homes ?? [] }
  private var may: Bool { manager?.authorizationStatus.contains(.authorized) ?? false }
  /// What can be read or set, in words. Anything else a device has stays out.
  private static let KINDS: [String: String] = [
    HMCharacteristicTypePowerState: "on", HMCharacteristicTypeBrightness: "brightness", HMCharacteristicTypeHue: "hue", HMCharacteristicTypeSaturation: "saturation",
    HMCharacteristicTypeCurrentTemperature: "temperature", HMCharacteristicTypeTargetTemperature: "wanted temperature", HMCharacteristicTypeCurrentRelativeHumidity: "humidity",
    HMCharacteristicTypeTargetPosition: "position", HMCharacteristicTypeCurrentLockMechanismState: "locked", HMCharacteristicTypeContactState: "open", HMCharacteristicTypeMotionDetected: "motion",
  ]

  func ready(_ then: @escaping (Bool) -> Void) {
    if loaded || (manager?.authorizationStatus.contains(.determined) == true && !may) { return then(may) }
    waiting.append(then)
    if manager == nil {
      manager = HMHomeManager()
      manager?.delegate = self
    }
  }
  private func tell() {
    let all = waiting
    waiting = []
    all.forEach { $0(may) }
  }
  func homeManagerDidUpdateHomes(_ manager: HMHomeManager) { loaded = true; tell() }
  func homeManager(_ manager: HMHomeManager, didUpdate status: HMHomeManagerAuthorizationStatus) { if status.contains(.determined), !status.contains(.authorized) { tell() } }

  private var all: [(HMHome, HMAccessory, HMCharacteristic, String)] {
    homes.flatMap { h in h.accessories.flatMap { a in a.services.flatMap { s in s.characteristics.compactMap { c in Self.KINDS[c.characteristicType].map { (h, a, c, $0) } } } } }
  }
  func things(_ promise: Promise) {
    ready { may in
      guard may else { return promise.resolve(nil) }
      let found = self.all, group = DispatchGroup()
      var over = false
      for (_, a, c, _) in found where a.isReachable && c.properties.contains(HMCharacteristicPropertyReadable) {
        group.enter()
        c.readValue { _ in group.leave() }
      }
      let end = {
        if over { return }
        over = true
        promise.resolve(found.map { h, a, c, kind -> [String: Any] in
          ["id": c.uniqueIdentifier.uuidString, "thing": a.name, "room": a.room?.name ?? "", "home": h.name, "kind": kind, "value": (c.value as? NSNumber)?.doubleValue ?? 0, "known": c.value is NSNumber,
           "sets": c.properties.contains(HMCharacteristicPropertyWritable), "here": a.isReachable]
        })
      }
      group.notify(queue: .main, execute: end)
      // One lamp that is unplugged doesn't keep you waiting.
      DispatchQueue.main.asyncAfter(deadline: .now() + 5, execute: end)
    }
  }
  func set(_ id: String, _ value: Double, _ promise: Promise) {
    ready { _ in
      guard let (_, _, c, _) = self.all.first(where: { $0.2.uniqueIdentifier.uuidString == id }) else { return promise.reject(Trouble("That isn't in your home.")) }
      let wanted: Any
      switch c.metadata?.format {
      case HMCharacteristicMetadataFormatBool: wanted = value != 0
      case HMCharacteristicMetadataFormatFloat: wanted = value
      default:
        guard let whole = Int(exactly: value.rounded()) else { return promise.reject(Trouble("That isn't a number it can have.")) }
        wanted = whole
      }
      c.writeValue(wanted) { error in if let error { promise.reject(Trouble(error.localizedDescription)) } else { promise.resolve() } }
    }
  }
}
