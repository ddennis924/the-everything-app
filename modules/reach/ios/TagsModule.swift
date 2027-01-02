import CoreNFC
import ExpoModulesCore

/// NFC stickers and cards with a text or a link on them. iOS shows its own sheet each time.
public final class TagsModule: Module {
  private var now: Tap?

  public func definition() -> ModuleDefinition {
    Name("ReachTags")

    Function("has") { () -> Bool in NFCNDEFReaderSession.readingAvailable }
    // Gives what is on it. With `write`, that goes on it instead. Null when you closed the sheet.
    AsyncFunction("tap") { (why: String, write: String?, promise: Promise) in
      guard NFCNDEFReaderSession.readingAvailable else { return promise.reject(Trouble("This iPhone can't read tags.")) }
      self.now = Tap(why, write) { [weak self] result in
        self?.now = nil
        switch result {
        case let .success(texts): promise.resolve(texts)
        case let .failure(error): if (error as? NFCReaderError)?.code == .readerSessionInvalidationErrorUserCanceled { promise.resolve(nil) } else { promise.reject(Trouble(error.localizedDescription)) }
        }
      }
    }.runOnQueue(.main)
  }
}

private final class Tap: NSObject, NFCNDEFReaderSessionDelegate {
  private let write: String?
  private var done: ((Result<[String], Error>) -> Void)?
  private var session: NFCNDEFReaderSession?

  init(_ why: String, _ write: String?, _ done: @escaping (Result<[String], Error>) -> Void) {
    self.write = write
    self.done = done
    super.init()
    session = NFCNDEFReaderSession(delegate: self, queue: .main, invalidateAfterFirstRead: false)
    session?.alertMessage = why
    session?.begin()
  }
  private func end(_ result: Result<[String], Error>, _ session: NFCNDEFReaderSession, _ problem: String? = nil) {
    let tell = done
    done = nil
    if let problem { session.invalidate(errorMessage: problem) } else { session.invalidate() }
    tell?(result)
  }
  func readerSessionDidBecomeActive(_ session: NFCNDEFReaderSession) {}
  func readerSession(_ session: NFCNDEFReaderSession, didInvalidateWithError error: Error) {
    let tell = done
    done = nil
    tell?(.failure(error))
  }
  func readerSession(_ session: NFCNDEFReaderSession, didDetectNDEFs messages: [NFCNDEFMessage]) { end(.success(messages.flatMap(Self.texts)), session) }
  func readerSession(_ session: NFCNDEFReaderSession, didDetect tags: [any NFCNDEFTag]) {
    guard let tag = tags.first else { return }
    session.connect(to: tag) { error in
      if let error { return self.end(.failure(error), session, "Try again.") }
      guard let write = self.write else {
        return tag.readNDEF { message, error in
          // An empty tag is no mistake.
          if let error, (error as? NFCReaderError)?.code != .ndefReaderSessionErrorZeroLengthMessage { return self.end(.failure(error), session, "It couldn't be read.") }
          self.end(.success(message.map(Self.texts) ?? []), session)
        }
      }
      let link = write.range(of: "^[a-z]+:", options: .regularExpression) != nil ? NFCNDEFPayload.wellKnownTypeURIPayload(string: write) : nil
      guard let what = link ?? NFCNDEFPayload.wellKnownTypeTextPayload(string: write, locale: .current) else { return self.end(.failure(Trouble("That can't go on a tag.")), session, "That can't go on a tag.") }
      tag.writeNDEF(NFCNDEFMessage(records: [what])) { error in
        if let error { return self.end(.failure(error), session, "It couldn't be written.") }
        self.end(.success([write]), session)
      }
    }
  }
  private static func texts(_ m: NFCNDEFMessage) -> [String] {
    m.records.compactMap { $0.wellKnownTypeURIPayload()?.absoluteString ?? $0.wellKnownTypeTextPayload().0 ?? String(data: $0.payload, encoding: .utf8) }
  }
}
