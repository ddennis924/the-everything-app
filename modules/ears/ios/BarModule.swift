import ExpoModulesCore
import UIKit

/// A microphone above the keyboard, in every text box of every app here. It only shows things and types: `src/kit/dictate.ts` decides and listens.
public final class BarModule: Module {
  private let keeper = Keeper()

  public func definition() -> ModuleDefinition {
    Name("EarBar")
    // what: talk, done and cancel are taps. left means you stopped typing there.
    Events("bar")

    AsyncFunction("watch") { [weak self] () in
      guard let self else { return }
      if #available(iOS 26.0, *) { self.keeper.watch { [weak self] what in self?.sendEvent("bar", ["what": what]) } }
    }.runOnQueue(.main)
    AsyncFunction("show") { [weak self] (on: String, text: String) in self?.keeper.show(on, text) }.runOnQueue(.main)
    AsyncFunction("loud") { [weak self] (loud: Double) in self?.keeper.bar?.loud(loud) }.runOnQueue(.main)
    // Puts words where the cursor is, as if you had typed them. False when there is nowhere to put them.
    AsyncFunction("type") { [weak self] (text: String) -> Bool in self?.keeper.type(text) ?? false }.runOnQueue(.main)
  }
}

/// Knows the text box you are in. Everything here runs on the main thread.
private final class Keeper {
  private(set) var bar: EarBar?
  private weak var box: UIView?
  private var watching: [NSObjectProtocol] = []

  func watch(_ say: @escaping (String) -> Void) {
    watching.forEach(NotificationCenter.default.removeObserver)
    watching = []
    for name in [UITextField.textDidBeginEditingNotification, UITextView.textDidBeginEditingNotification] {
      watching.append(NotificationCenter.default.addObserver(forName: name, object: nil, queue: .main) { [weak self] note in
        guard let self, let box = note.object as? UIView, self.fits(box) else { return }
        self.box = box
        let bar = self.bar ?? EarBar(say)
        self.bar = bar
        self.put(bar, on: box)
      })
    }
    for name in [UITextField.textDidEndEditingNotification, UITextView.textDidEndEditingNotification] {
      watching.append(NotificationCenter.default.addObserver(forName: name, object: nil, queue: .main) { [weak self] note in
        guard let self, let box = note.object as? UIView, box === self.box else { return }
        say("left")
      })
    }
  }

  /// Not for passwords and numbers, and not where the screen has a microphone of its own. Those say so with the test ID `own-ear`.
  private func fits(_ box: UIView) -> Bool {
    guard let typed = box as? UITextInputTraits, typed.isSecureTextEntry != true else { return false }
    let plain: [UIKeyboardType] = [.default, .asciiCapable, .webSearch, .twitter, .namePhonePad]
    guard plain.contains(typed.keyboardType ?? .default) else { return false }
    var at: UIView? = box
    for _ in 0..<4 {
      if at?.accessibilityIdentifier == "own-ear" { return false }
      at = at?.superview
    }
    return true
  }

  private func put(_ bar: EarBar, on box: UIView) {
    if let field = box as? UITextField, field.inputAccessoryView == nil { field.inputAccessoryView = bar; field.reloadInputViews() }
    if let view = box as? UITextView, view.inputAccessoryView == nil { view.inputAccessoryView = bar; view.reloadInputViews() }
  }

  func show(_ on: String, _ text: String) { bar?.show(on, text) }

  func type(_ text: String) -> Bool {
    guard let box, box.window != nil, let input = box as? UITextInput else { return false }
    var words = text.trimmingCharacters(in: .whitespacesAndNewlines)
    // A name or something to search for isn't a sentence.
    if box is UITextField, words.hasSuffix("."), !words.dropLast().contains(where: { ".?!".contains($0) }) { words.removeLast() }
    guard !words.isEmpty else { return true }
    if let at = input.selectedTextRange?.start, let before = input.position(from: at, offset: -1), let range = input.textRange(from: before, to: at),
      let last = input.text(in: range)?.last, !last.isWhitespace { words = " " + words }
    input.insertText(words)
    return true
  }
}

/// A small piece of glass at the right, above the keyboard. While it listens it grows and shows your words.
private final class EarBar: UIView {
  private let say: (String) -> Void
  private let glass = UIVisualEffectView()
  private let row = UIStackView()
  private let cancel = UIButton(type: .system), talk = UIButton(type: .system), done = UIButton(type: .system)
  private let ear = UIImageView(), words = UILabel(), wait = UIActivityIndicatorView(style: .medium)
  private var wide: NSLayoutConstraint?

  init(_ say: @escaping (String) -> Void) {
    self.say = say
    super.init(frame: CGRect(x: 0, y: 0, width: 320, height: 56))
    autoresizingMask = .flexibleWidth
    backgroundColor = .clear
    if #available(iOS 26.0, *) {
      let effect = UIGlassEffect()
      effect.isInteractive = true
      glass.effect = effect
      glass.cornerConfiguration = .capsule()
    }
    button(talk, "waveform", "Talk instead of typing", "talk")
    button(cancel, "xmark", "Stop listening", "cancel")
    button(done, "checkmark", "Use these words", "done")
    words.font = .preferredFont(forTextStyle: .body)
    words.textColor = .label
    words.numberOfLines = 1
    // The newest words matter most.
    words.lineBreakMode = .byTruncatingHead
    words.setContentCompressionResistancePriority(.defaultLow, for: .horizontal)
    words.setContentHuggingPriority(.defaultLow, for: .horizontal)
    ear.contentMode = .center
    ear.setContentHuggingPriority(.required, for: .horizontal)
    row.axis = .horizontal
    row.alignment = .center
    row.spacing = 4
    [cancel, ear, words, wait, done, talk].forEach(row.addArrangedSubview)
    glass.translatesAutoresizingMaskIntoConstraints = false
    row.translatesAutoresizingMaskIntoConstraints = false
    addSubview(glass)
    glass.contentView.addSubview(row)
    wide = glass.leadingAnchor.constraint(equalTo: leadingAnchor, constant: 12)
    NSLayoutConstraint.activate([
      glass.trailingAnchor.constraint(equalTo: trailingAnchor, constant: -12),
      glass.centerYAnchor.constraint(equalTo: centerYAnchor),
      glass.heightAnchor.constraint(equalToConstant: 44),
      row.leadingAnchor.constraint(equalTo: glass.contentView.leadingAnchor),
      row.trailingAnchor.constraint(equalTo: glass.contentView.trailingAnchor),
      row.topAnchor.constraint(equalTo: glass.contentView.topAnchor),
      row.bottomAnchor.constraint(equalTo: glass.contentView.bottomAnchor),
    ])
    show("off", "")
  }
  required init?(coder: NSCoder) { nil }

  private func button(_ b: UIButton, _ icon: String, _ label: String, _ what: String) {
    b.setImage(UIImage(systemName: icon, withConfiguration: UIImage.SymbolConfiguration(pointSize: 17, weight: .medium)), for: .normal)
    b.tintColor = .label
    b.accessibilityLabel = label
    b.addAction(UIAction { [weak self] _ in self?.say(what) }, for: .touchUpInside)
    b.widthAnchor.constraint(equalToConstant: 52).isActive = true
    b.heightAnchor.constraint(equalToConstant: 44).isActive = true
  }

  /// `on` is off, starting, getting, on, sending or problem.
  func show(_ on: String, _ text: String) {
    let off = on == "off"
    talk.isHidden = !off
    cancel.isHidden = off
    words.isHidden = off
    ear.isHidden = off || on == "problem" || on == "sending"
    done.isHidden = off || on == "problem" || on == "sending" || text.isEmpty
    wait.isHidden = on != "sending"
    if on == "sending" { wait.startAnimating() } else { wait.stopAnimating() }
    words.text = !text.isEmpty ? text : ["starting": "One moment", "getting": "Getting ready, only this once"][on] ?? "Listening"
    words.textColor = text.isEmpty ? .secondaryLabel : .label
    words.adjustsFontSizeToFitWidth = on == "problem"
    words.minimumScaleFactor = 0.6
    wide?.isActive = !off
    if off { loud(0) }
  }
  func loud(_ n: Double) {
    ear.image = UIImage(systemName: "waveform", variableValue: max(0.15, min(1, n)), configuration: UIImage.SymbolConfiguration(pointSize: 17, weight: .medium))
  }

  /// Only the glass takes taps. What is beside it stays yours to touch.
  override func point(inside point: CGPoint, with event: UIEvent?) -> Bool { glass.frame.insetBy(dx: -4, dy: -6).contains(point) }
}
