import CoreBluetooth
import ExpoModulesCore

/// Small devices nearby, such as a scale or a heart rate strap.
public final class BluetoothModule: Module {
  private lazy var radio = Radio { [weak self] body in self?.sendEvent("heard", body) }

  public func definition() -> ModuleDefinition {
    Name("ReachBluetooth")
    // Something new from a device you follow.
    Events("heard")

    Function("may") { () -> String in
      switch CBManager.authorization {
      case .allowedAlways: return "yes"
      case .notDetermined: return "ask"
      default: return "no"
      }
    }
    // Starting the radio is what makes iOS ask.
    AsyncFunction("ask") { (promise: Promise) in self.radio.ready { _ in promise.resolve() } }.runOnQueue(.main)
    AsyncFunction("near") { (services: [String], ms: Double, promise: Promise) in self.radio.near(services, ms, promise) }.runOnQueue(.main)
    AsyncFunction("connect") { (id: String, promise: Promise) in self.radio.connect(id, promise) }.runOnQueue(.main)
    AsyncFunction("read") { (id: String, what: String, promise: Promise) in self.radio.read(id, what, promise) }.runOnQueue(.main)
    AsyncFunction("write") { (id: String, what: String, base64: String, promise: Promise) in self.radio.write(id, what, base64, promise) }.runOnQueue(.main)
    AsyncFunction("follow") { (id: String, what: String, on: Bool, promise: Promise) in self.radio.follow(id, what, on, promise) }.runOnQueue(.main)
    AsyncFunction("leave") { (id: String) in self.radio.leave(id) }.runOnQueue(.main)
  }
}

/// Everything here runs on the main thread, and so do the answers of CoreBluetooth.
private final class Radio: NSObject, CBCentralManagerDelegate, CBPeripheralDelegate {
  private let heard: ([String: Any]) -> Void
  private var central: CBCentralManager?
  private var waiting: [(CBManagerState) -> Void] = []
  private var seen: [String: CBPeripheral] = [:], list: [String: [String: Any]] = [:]
  /// Who waits for an answer, by device and what was asked.
  private var asked: [String: (turn: Int, promise: Promise)] = [:]
  private var turn = 0
  private var open: [String: Int] = [:]

  init(_ heard: @escaping ([String: Any]) -> Void) { self.heard = heard }

  func ready(_ then: @escaping (CBManagerState) -> Void) {
    if let central, central.state != .unknown, central.state != .resetting { return then(central.state) }
    waiting.append(then)
    if central == nil { central = CBCentralManager(delegate: self, queue: .main, options: [CBCentralManagerOptionShowPowerAlertKey: false]) }
  }
  func centralManagerDidUpdateState(_ central: CBCentralManager) {
    guard central.state != .unknown, central.state != .resetting else { return }
    let all = waiting
    waiting = []
    all.forEach { $0(central.state) }
  }
  private func on(_ promise: Promise, _ then: @escaping (CBCentralManager) -> Void) {
    ready { [weak self] state in
      guard let central = self?.central, state == .poweredOn else {
        return promise.reject(Trouble(state == .unauthorized ? "Bluetooth isn't allowed for Everything." : state == .unsupported ? "This iPhone has no Bluetooth for this." : "Bluetooth is off."))
      }
      then(central)
    }
  }

  func near(_ services: [String], _ ms: Double, _ promise: Promise) {
    on(promise) { central in
      self.list = [:]
      central.scanForPeripherals(withServices: services.isEmpty ? nil : services.map(CBUUID.init(string:)))
      DispatchQueue.main.asyncAfter(deadline: .now() + min(30_000, ms) / 1000) {
        central.stopScan()
        promise.resolve(Array(self.list.values))
      }
    }
  }
  func centralManager(_ central: CBCentralManager, didDiscover p: CBPeripheral, advertisementData data: [String: Any], rssi: NSNumber) {
    let id = p.identifier.uuidString
    seen[id] = p
    let services = (data[CBAdvertisementDataServiceUUIDsKey] as? [CBUUID] ?? []).map(\.uuidString)
    list[id] = ["id": id, "name": data[CBAdvertisementDataLocalNameKey] as? String ?? p.name ?? "", "strength": rssi.intValue, "services": services]
  }

  private func wait(_ key: String, _ promise: Promise, _ seconds: Double = 15) {
    asked.removeValue(forKey: key)?.promise.reject(Trouble("Asked again before there was an answer."))
    turn += 1
    let mine = turn
    asked[key] = (mine, promise)
    DispatchQueue.main.asyncAfter(deadline: .now() + seconds) { [weak self] in
      guard let self, let late = self.asked[key], late.turn == mine else { return }
      self.asked[key] = nil
      if key.hasPrefix("connect "), let p = self.seen[String(key.dropFirst(8))] { self.central?.cancelPeripheralConnection(p) }
      late.promise.reject(Trouble("The device didn't answer."))
    }
  }
  private func answer(_ key: String, _ value: Any?, _ error: Error?) {
    guard let promise = asked.removeValue(forKey: key)?.promise else { return }
    if let error { promise.reject(Trouble(error.localizedDescription)) } else { promise.resolve(value) }
  }

  func connect(_ id: String, _ promise: Promise) {
    on(promise) { central in
      guard let uuid = UUID(uuidString: id), let p = self.seen[id] ?? central.retrievePeripherals(withIdentifiers: [uuid]).first else { return promise.reject(Trouble("That device isn't near.")) }
      self.seen[id] = p
      p.delegate = self
      self.wait("connect \(id)", promise)
      if p.state == .connected { p.discoverServices(nil) } else { central.connect(p) }
    }
  }
  func leave(_ id: String) { if let p = seen[id] { central?.cancelPeripheralConnection(p) } }
  func centralManager(_ central: CBCentralManager, didConnect p: CBPeripheral) { p.discoverServices(nil) }
  func centralManager(_ central: CBCentralManager, didFailToConnect p: CBPeripheral, error: Error?) { answer("connect \(p.identifier.uuidString)", nil, error ?? Trouble("The device didn't connect.")) }
  func centralManager(_ central: CBCentralManager, didDisconnectPeripheral p: CBPeripheral, error: Error?) {
    let id = p.identifier.uuidString
    for key in asked.keys where key.hasSuffix(id) || key.contains("\(id) ") { answer(key, nil, error ?? Trouble("The device is gone.")) }
    heard(["id": id, "what": "", "value": "", "gone": true])
  }
  func peripheral(_ p: CBPeripheral, didDiscoverServices error: Error?) {
    let id = p.identifier.uuidString, services = p.services ?? []
    if error != nil || services.isEmpty { return answer("connect \(id)", [[String: Any]](), error) }
    open[id] = services.count
    services.forEach { p.discoverCharacteristics(nil, for: $0) }
  }
  func peripheral(_ p: CBPeripheral, didDiscoverCharacteristicsFor service: CBService, error: Error?) {
    let id = p.identifier.uuidString, left = (open[id] ?? 1) - 1
    open[id] = left
    if left > 0 { return }
    let all = (p.services ?? []).flatMap { s in (s.characteristics ?? []).map { c -> [String: Any] in
      ["service": s.uuid.uuidString, "what": c.uuid.uuidString, "reads": c.properties.contains(.read), "writes": c.properties.contains(.write) || c.properties.contains(.writeWithoutResponse), "follows": c.properties.contains(.notify) || c.properties.contains(.indicate)]
    } }
    answer("connect \(id)", all, nil)
  }

  private func find(_ id: String, _ what: String, _ promise: Promise) -> (CBPeripheral, CBCharacteristic)? {
    let uuid = CBUUID(string: what)
    guard let p = seen[id], p.state == .connected, let c = (p.services ?? []).flatMap({ $0.characteristics ?? [] }).first(where: { $0.uuid == uuid }) else {
      promise.reject(Trouble("Connect to the device first."))
      return nil
    }
    return (p, c)
  }
  private func key(_ p: CBPeripheral, _ c: CBCharacteristic, _ kind: String) -> String { "\(kind) \(p.identifier.uuidString) \(c.uuid.uuidString)" }
  func read(_ id: String, _ what: String, _ promise: Promise) {
    guard let (p, c) = find(id, what, promise) else { return }
    wait(key(p, c, "read"), promise)
    p.readValue(for: c)
  }
  func write(_ id: String, _ what: String, _ base64: String, _ promise: Promise) {
    guard let (p, c) = find(id, what, promise) else { return }
    guard let data = Data(base64Encoded: base64) else { return promise.reject(Trouble("That can't be sent.")) }
    let waits = c.properties.contains(.write)
    if waits { wait(key(p, c, "write"), promise) }
    p.writeValue(data, for: c, type: waits ? .withResponse : .withoutResponse)
    if !waits { promise.resolve() }
  }
  func follow(_ id: String, _ what: String, _ on: Bool, _ promise: Promise) {
    guard let (p, c) = find(id, what, promise) else { return }
    wait(key(p, c, "follow"), promise)
    p.setNotifyValue(on, for: c)
  }
  func peripheral(_ p: CBPeripheral, didUpdateValueFor c: CBCharacteristic, error: Error?) {
    let value = c.value?.base64EncodedString() ?? "", reads = key(p, c, "read")
    if asked[reads] != nil { return answer(reads, value, error) }
    if error == nil { heard(["id": p.identifier.uuidString, "what": c.uuid.uuidString, "value": value, "gone": false]) }
  }
  func peripheral(_ p: CBPeripheral, didWriteValueFor c: CBCharacteristic, error: Error?) { answer(key(p, c, "write"), nil, error) }
  func peripheral(_ p: CBPeripheral, didUpdateNotificationStateFor c: CBCharacteristic, error: Error?) { answer(key(p, c, "follow"), nil, error) }
}
