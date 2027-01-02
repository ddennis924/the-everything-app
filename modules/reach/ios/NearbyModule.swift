import ExpoModulesCore
import Network
import UIKit

/// Devices on the same Wi-Fi, such as a speaker or a lamp.
public final class NearbyModule: Module {
  private var busy: [Look] = []

  public func definition() -> ModuleDefinition {
    Name("ReachNearby")

    // iOS has no way to ask about the local network, or to hear the answer. So this calls out to itself and sees whether it hears that.
    AsyncFunction("ask") { (promise: Promise) in
      let look = Look()
      self.busy.append(look)
      look.test { [weak self] may in
        self?.busy.removeAll { $0 === look }
        promise.resolve(may)
      }
    }.runOnQueue(.main)
    AsyncFunction("find") { (type: String, ms: Double, promise: Promise) in
      let look = Look()
      self.busy.append(look)
      look.find(type, min(20_000, ms) / 1000) { [weak self] found in
        self?.busy.removeAll { $0 === look }
        promise.resolve(found)
      }
    }.runOnQueue(.main)
  }
}

private final class Look {
  private var browser: NWBrowser?, listener: NWListener?, timer: Timer?, lines: [NWConnection] = []
  private func stop() {
    browser?.cancel()
    listener?.cancel()
    timer?.invalidate()
    lines.forEach { $0.cancel() }
  }

  func test(_ done: @escaping (Bool) -> Void) {
    let name = UUID().uuidString, type = "_everything._tcp"
    var over = false
    let end = { (may: Bool) in
      if over { return }
      over = true
      self.stop()
      done(may)
    }
    listener = try? NWListener(using: .tcp)
    listener?.service = NWListener.Service(name: name, type: type)
    listener?.newConnectionHandler = { $0.cancel() }
    listener?.stateUpdateHandler = { _ in }
    listener?.start(queue: .main)
    browser = NWBrowser(for: .bonjour(type: type, domain: nil), using: .tcp)
    browser?.browseResultsChangedHandler = { found, _ in
      if found.contains(where: { if case let .service(n, _, _, _) = $0.endpoint { return n == name } else { return false } }) { end(true) }
    }
    browser?.start(queue: .main)
    // While iOS asks, the app isn't active. Six seconds after that without hearing itself means no.
    var heard = 0.0
    timer = Timer.scheduledTimer(withTimeInterval: 0.5, repeats: true) { _ in
      if UIApplication.shared.applicationState == .active { heard += 0.5 }
      if heard > 6 { end(false) }
    }
  }

  func find(_ type: String, _ seconds: Double, _ done: @escaping ([[String: Any]]) -> Void) {
    var out: [String: [String: Any]] = [:]
    browser = NWBrowser(for: .bonjour(type: type, domain: nil), using: .tcp)
    browser?.browseResultsChangedHandler = { [weak self] found, _ in
      for one in found {
        guard case let .service(name, type, _, _) = one.endpoint, out[name] == nil else { continue }
        out[name] = ["name": name, "type": type, "address": "", "port": 0]
        // Only a line to it tells where it is.
        let line = NWConnection(to: one.endpoint, using: .tcp)
        line.stateUpdateHandler = { state in
          if case .ready = state, case let .hostPort(host, port)? = line.currentPath?.remoteEndpoint {
            out[name] = ["name": name, "type": type, "address": "\(host)".components(separatedBy: "%")[0], "port": Int(port.rawValue)]
            line.cancel()
          }
        }
        line.start(queue: .main)
        self?.lines.append(line)
      }
    }
    browser?.start(queue: .main)
    timer = Timer.scheduledTimer(withTimeInterval: seconds, repeats: false) { _ in
      self.stop()
      done(Array(out.values))
    }
  }
}
