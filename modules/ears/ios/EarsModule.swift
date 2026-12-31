import AVFoundation
import ExpoModulesCore
import Speech
import UIKit

/// Writes down what you say, with Apple's own speech model. The sound never leaves the phone.
public final class EarsModule: Module {
  /// The one that listens now. Only touched on the main thread.
  private var listening: Any?

  public func definition() -> ModuleDefinition {
    Name("Ears")

    // words: what was said, `sure` when it won't change any more. loud: how loud you are, 0 to 1.
    // getting: iOS fetches the speech model, once. ended: iOS took the microphone away, or something went wrong.
    Events("words", "loud", "getting", "ended")

    AsyncFunction("start") { (language: String) async throws in
      guard #available(iOS 26.0, *) else { throw NoEars("Talking needs iOS 26 or later.") }
      try await self.begin(language)
    }
    // Makes sure of everything said so far, and goes on listening.
    AsyncFunction("settle") { () async in
      if #available(iOS 26.0, *) { await self.now()?.settle() }
    }
    AsyncFunction("stop") { () async in
      if #available(iOS 26.0, *) { await self.end() }
    }
    OnDestroy {
      if #available(iOS 26.0, *) { Task { await self.end() } }
    }
  }

  @available(iOS 26.0, *) @MainActor private func now() -> Listening? { listening as? Listening }

  @available(iOS 26.0, *) @MainActor private func begin(_ language: String) async throws {
    await end()
    let mine = Listening { [weak self] name, body in self?.sendEvent(name, body) }
    listening = mine
    do {
      try await mine.start(language)
    } catch {
      mine.stop()
      if now() === mine { listening = nil }
      throw error
    }
    // The screen would go dark while you think.
    if now() === mine { UIApplication.shared.isIdleTimerDisabled = true }
  }

  @available(iOS 26.0, *) @MainActor private func end() async {
    now()?.stop()
    listening = nil
    UIApplication.shared.isIdleTimerDisabled = false
  }
}

private final class NoEars: GenericException<String>, @unchecked Sendable {
  override var reason: String { param }
}

@available(iOS 26.0, *)
@MainActor
private final class Listening {
  private let say: (String, [String: Any]) -> Void
  private let engine = AVAudioEngine()
  private var analyzer: SpeechAnalyzer?
  private var reading: Task<Void, Never>?
  private var input: AsyncStream<AnalyzerInput>.Continuation?
  private var wanted: AVAudioFormat?
  private var watching: [NSObjectProtocol] = []
  private var tapped = false, stopped = false

  init(say: @escaping (String, [String: Any]) -> Void) { self.say = say }

  func start(_ language: String) async throws {
    let asked = Locale(identifier: language)
    // The newest model. An iPhone too old for it has the one the keyboard uses.
    let module: any SpeechModule
    if SpeechTranscriber.isAvailable, let locale = await SpeechTranscriber.supportedLocale(equivalentTo: asked) {
      let new = SpeechTranscriber(locale: locale, transcriptionOptions: [], reportingOptions: [.volatileResults], attributeOptions: [])
      module = new
      reading = Task { [weak self] in
        do { for try await r in new.results { self?.heard(String(r.text.characters), r.isFinal) } } catch { self?.failed() }
      }
    } else if let locale = await DictationTranscriber.supportedLocale(equivalentTo: asked) {
      let old = DictationTranscriber(locale: locale, contentHints: [], transcriptionOptions: [.punctuation], reportingOptions: [.volatileResults], attributeOptions: [])
      module = old
      reading = Task { [weak self] in
        do { for try await r in old.results { self?.heard(String(r.text.characters), r.isFinal) } } catch { self?.failed() }
      }
    } else {
      throw NoEars("This iPhone can't write down speech in your language.")
    }

    if let get = try await AssetInventory.assetInstallationRequest(supporting: [module]) {
      say("getting", [:])
      do { try await get.downloadAndInstall() } catch { throw NoEars("Your iPhone couldn't fetch what it needs to understand speech. Try again on Wi-Fi.") }
    }
    guard let format = await SpeechAnalyzer.bestAvailableAudioFormat(compatibleWith: [module]) else { throw NoEars("Speech isn't ready on this iPhone yet. Try again in a minute.") }
    if stopped { return }
    wanted = format

    let (sound, input) = AsyncStream.makeStream(of: AnalyzerInput.self)
    self.input = input
    let analyzer = SpeechAnalyzer(modules: [module])
    self.analyzer = analyzer
    try await analyzer.prepareToAnalyze(in: format)
    try await analyzer.start(inputSequence: sound)
    if stopped { await analyzer.cancelAndFinishNow(); return }

    let session = AVAudioSession.sharedInstance()
    try session.setCategory(.playAndRecord, mode: .default, options: [.defaultToSpeaker, .allowBluetoothHFP])
    try session.setActive(true)
    try listen()

    let center = NotificationCenter.default
    // Other headphones, for example. The microphone can have another format then.
    watching.append(center.addObserver(forName: .AVAudioEngineConfigurationChange, object: engine, queue: .main) { [weak self] _ in
      MainActor.assumeIsolated {
        guard let self, !self.stopped else { return }
        do { try self.listen() } catch { self.failed() }
      }
    })
    watching.append(center.addObserver(forName: AVAudioSession.interruptionNotification, object: session, queue: .main) { [weak self] note in
      let kind = note.userInfo?[AVAudioSessionInterruptionTypeKey] as? UInt
      if kind == AVAudioSession.InterruptionType.began.rawValue { MainActor.assumeIsolated { self?.say("ended", [:]) } }
    })
  }

  private func listen() throws {
    let microphone = engine.inputNode
    if tapped { microphone.removeTap(onBus: 0); tapped = false }
    let format = microphone.outputFormat(forBus: 0)
    guard let wanted, let input, AVAudioSession.sharedInstance().isInputAvailable, format.sampleRate > 0, format.channelCount > 0, let change = AVAudioConverter(from: format, to: wanted) else {
      throw NoEars("The microphone isn't free. Another app or a call may be using it.")
    }
    change.primeMethod = .none
    // Runs on the sound's own thread, so it takes along what it needs and nothing of this object.
    microphone.installTap(onBus: 0, bufferSize: 4096, format: format, block: Self.tap(change, wanted, input, say))
    tapped = true
    engine.prepare()
    try engine.start()
  }

  private nonisolated static func tap(_ change: AVAudioConverter, _ wanted: AVAudioFormat, _ input: AsyncStream<AnalyzerInput>.Continuation, _ say: @escaping (String, [String: Any]) -> Void) -> AVAudioNodeTapBlock {
    { sound, _ in
      let room = AVAudioFrameCount((Double(sound.frameLength) * wanted.sampleRate / sound.format.sampleRate).rounded(.up)) + 16
      guard sound.frameLength > 0, let out = AVAudioPCMBuffer(pcmFormat: wanted, frameCapacity: room) else { return }
      var given = false
      change.convert(to: out, error: nil) { _, status in
        status.pointee = given ? .noDataNow : .haveData
        defer { given = true }
        return given ? nil : sound
      }
      if out.frameLength > 0 { input.yield(AnalyzerInput(buffer: out)) }
      if let all = sound.floatChannelData {
        var sum: Float = 0
        for i in 0..<Int(sound.frameLength) { sum += all[0][i] * all[0][i] }
        say("loud", ["loud": min(1, Double((sum / Float(sound.frameLength)).squareRoot()) * 8)])
      }
    }
  }

  private func heard(_ text: String, _ sure: Bool) { if !stopped { say("words", ["text": text, "sure": sure]) } }
  private func failed() { if !stopped { say("ended", ["problem": "Your iPhone stopped listening. Try again."]) } }

  func settle() async { try? await analyzer?.finalize(through: nil) }

  func stop() {
    if stopped { return }
    stopped = true
    watching.forEach(NotificationCenter.default.removeObserver)
    watching = []
    if tapped { engine.inputNode.removeTap(onBus: 0) }
    engine.stop()
    input?.finish()
    reading?.cancel()
    if let analyzer { Task { await analyzer.cancelAndFinishNow() } }
    try? AVAudioSession.sharedInstance().setActive(false, options: .notifyOthersOnDeactivation)
  }
}
