import AVFoundation
import ExpoModulesCore
import UIKit

/// The microphone and the speaker of a conversation, at the same time. iOS takes the app's own voice out of what the microphone hears, so you can talk through it.
public final class VoiceModule: Module {
  private let line = DispatchQueue(label: "everything.voice")
  private var talk: Talk?

  public func definition() -> ModuleDefinition {
    Name("Voice")

    // heard: what you said, as base64 of 16-bit sound at 16,000 a second. loud: how loud the app speaks, 0 to 1.
    // quiet: everything it had to say was heard. ended: iOS took the sound away, for a phone call.
    Events("heard", "loud", "quiet", "ended")

    AsyncFunction("start") { (rate: Double, needsMicrophone: Bool) in
      self.talk?.stop()
      let talk = Talk(rate: rate) { [weak self] name, body in self?.sendEvent(name, body) }
      do {
        try talk.start(needsMicrophone: needsMicrophone)
      } catch {
        talk.stop()
        throw error
      }
      self.talk = talk
      DispatchQueue.main.async { UIApplication.shared.isIdleTimerDisabled = true }
    }.runOnQueue(line)

    AsyncFunction("play") { (sound: String) in self.talk?.play(sound) }.runOnQueue(line)
    AsyncFunction("hush") { self.talk?.hush() }.runOnQueue(line)
    AsyncFunction("mute") { (on: Bool) in self.talk?.muted = on }.runOnQueue(line)
    AsyncFunction("stop") { self.end() }.runOnQueue(line)

    OnDestroy { self.line.async { self.end() } }
  }

  private func end() {
    talk?.stop()
    talk = nil
    DispatchQueue.main.async { UIApplication.shared.isIdleTimerDisabled = false }
  }
}

private final class NoSound: Exception, @unchecked Sendable {
  override var reason: String { "The iPhone gave no microphone. Another app or a call may be using it." }
}

private final class Talk {
  var muted = false
  private let say: (String, [String: Any]) -> Void
  private let engine = AVAudioEngine()
  private let voice = AVAudioPlayerNode()
  private let spoken: AVAudioFormat
  private let wanted = AVAudioFormat(commonFormat: .pcmFormatInt16, sampleRate: 16_000, channels: 1, interleaved: true)!
  private var watching: [NSObjectProtocol] = []
  private var needsMicrophone = true
  private var tapped = false
  /// How many pieces of sound still have to be heard. Pieces from before an interruption don't count.
  private var left = 0, round = 0
  private let count = NSLock()

  init(rate: Double, say: @escaping (String, [String: Any]) -> Void) {
    self.say = say
    spoken = AVAudioFormat(commonFormat: .pcmFormatFloat32, sampleRate: rate, channels: 1, interleaved: false)!
  }

  func start(needsMicrophone: Bool) throws {
    self.needsMicrophone = needsMicrophone
    let session = AVAudioSession.sharedInstance()
    try session.setCategory(.playAndRecord, mode: .voiceChat, options: [.defaultToSpeaker, .allowBluetoothHFP])
    try session.setActive(true)
    if session.isInputAvailable { try engine.inputNode.setVoiceProcessingEnabled(true) } else if needsMicrophone { throw NoSound() }
    engine.attach(voice)
    engine.connect(voice, to: engine.mainMixerNode, format: spoken)
    try run()

    let center = NotificationCenter.default
    // Other headphones, for example. The microphone can have another format then.
    watching.append(center.addObserver(forName: .AVAudioEngineConfigurationChange, object: engine, queue: .main) { [weak self] _ in
      guard let self else { return }
      do { try self.run() } catch { self.say("ended", [:]) }
    })
    watching.append(center.addObserver(forName: AVAudioSession.interruptionNotification, object: session, queue: .main) { [weak self] note in
      let kind = note.userInfo?[AVAudioSessionInterruptionTypeKey] as? UInt
      if kind == AVAudioSession.InterruptionType.began.rawValue { self?.say("ended", [:]) }
    })
  }

  private func run() throws {
    if tapped {
      engine.inputNode.removeTap(onBus: 0)
      engine.mainMixerNode.removeTap(onBus: 0)
      tapped = false
    }
    if AVAudioSession.sharedInstance().isInputAvailable { try listen() } else if needsMicrophone { throw NoSound() }
    engine.mainMixerNode.installTap(onBus: 0, bufferSize: 4096, format: nil) { [weak self] sound, _ in
      guard let self, self.voice.isPlaying else { return }
      self.count.lock(); let speaks = self.left > 0; self.count.unlock()
      if speaks { self.say("loud", ["loud": Self.loudness(sound)]) }
    }
    tapped = true
    engine.prepare()
    try engine.start()
    voice.play()
  }

  private func listen() throws {
    let input = engine.inputNode, format = input.outputFormat(forBus: 0)
    guard format.sampleRate > 0, format.channelCount > 0,
      let one = AVAudioFormat(commonFormat: .pcmFormatFloat32, sampleRate: format.sampleRate, channels: 1, interleaved: false),
      let change = AVAudioConverter(from: one, to: wanted) else { throw NoSound() }
    let wanted = self.wanted
    input.installTap(onBus: 0, bufferSize: 2048, format: format) { [weak self] sound, _ in
      guard let self, !self.muted, let all = sound.floatChannelData, let first = AVAudioPCMBuffer(pcmFormat: one, frameCapacity: sound.frameLength), sound.frameLength > 0 else { return }
      // With the echo taken out there can be more channels than one, and the first is the clean one.
      first.frameLength = sound.frameLength
      first.floatChannelData![0].update(from: all[0], count: Int(sound.frameLength))
      let room = AVAudioFrameCount(Double(sound.frameLength) * wanted.sampleRate / one.sampleRate) + 32
      guard let out = AVAudioPCMBuffer(pcmFormat: wanted, frameCapacity: room) else { return }
      var given = false
      change.convert(to: out, error: nil) { _, status in
        status.pointee = given ? .noDataNow : .haveData
        defer { given = true }
        return given ? nil : first
      }
      guard out.frameLength > 0, let words = out.int16ChannelData else { return }
      self.say("heard", ["sound": Data(bytes: words[0], count: Int(out.frameLength) * 2).base64EncodedString()])
    }
  }

  func play(_ sound: String) {
    guard let data = Data(base64Encoded: sound), data.count >= 2, engine.isRunning,
      let piece = AVAudioPCMBuffer(pcmFormat: spoken, frameCapacity: AVAudioFrameCount(data.count / 2)) else { return }
    piece.frameLength = AVAudioFrameCount(data.count / 2)
    let to = piece.floatChannelData![0]
    data.withUnsafeBytes { from in
      for i in 0..<Int(piece.frameLength) { to[i] = Float(Int16(littleEndian: from.loadUnaligned(fromByteOffset: i * 2, as: Int16.self))) / 32768 }
    }
    count.lock(); left += 1; let mine = round; count.unlock()
    voice.scheduleBuffer(piece, completionCallbackType: .dataPlayedBack) { [weak self] _ in
      guard let self else { return }
      self.count.lock()
      let over: Bool
      if mine == self.round { self.left -= 1; over = self.left == 0 } else { over = false }
      self.count.unlock()
      if over { self.say("quiet", [:]) }
    }
  }

  /// You talked through it, so the rest of what it had to say is dropped.
  func hush() {
    count.lock(); let spoke = left > 0; left = 0; round += 1; count.unlock()
    voice.stop()
    if engine.isRunning { voice.play() }
    if spoke { say("quiet", [:]) }
  }

  func stop() {
    watching.forEach(NotificationCenter.default.removeObserver)
    watching = []
    count.lock(); left = 0; round += 1; count.unlock()
    if tapped {
      engine.inputNode.removeTap(onBus: 0)
      engine.mainMixerNode.removeTap(onBus: 0)
      tapped = false
    }
    voice.stop()
    engine.stop()
    try? AVAudioSession.sharedInstance().setActive(false, options: .notifyOthersOnDeactivation)
  }

  private static func loudness(_ sound: AVAudioPCMBuffer) -> Double {
    guard let all = sound.floatChannelData, sound.frameLength > 0 else { return 0 }
    var sum: Float = 0
    for i in 0..<Int(sound.frameLength) { sum += all[0][i] * all[0][i] }
    return min(1, Double((sum / Float(sound.frameLength)).squareRoot()) * 5)
  }
}
