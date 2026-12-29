import ExpoModulesCore

public final class MovingModule: Module {
  public func definition() -> ModuleDefinition {
    Name("Moving")

    View(MovingView.self) {
      Prop("steps") { (view: MovingView, steps: [[Double]]?) in view.steps = steps ?? [] }
      Prop("ms") { (view: MovingView, ms: Double?) in view.ms = ms ?? 0 }
      Prop("wait") { (view: MovingView, wait: Double?) in view.wait = wait ?? 0 }
      Prop("ease") { (view: MovingView, ease: String?) in view.ease = ease ?? "linear" }
      Prop("hinge") { (view: MovingView, hinge: Double?) in view.hinge = hinge ?? 0 }

      OnViewDidUpdateProps { (view: MovingView) in view.start() }
    }
  }
}

/// Hands a repeating movement to iOS, which then draws it by itself. The app does nothing while it runs.
public final class MovingView: ExpoView {
  /// Each step: when it is reached (0 to 1), its opacity, and its place as a, b, c, d, tx, ty.
  var steps: [[Double]] = []
  var ms = 0.0
  var wait = 0.0
  var ease = "linear"
  /// The height it turns around: 0 is the middle, 1 the bottom edge, -1 the top edge.
  var hinge = 0.0
  private var height: CGFloat = 0

  public override func didMoveToWindow() {
    super.didMoveToWindow()
    start()
  }

  public override func layoutSubviews() {
    super.layoutSubviews()
    if hinge != 0 && bounds.height != height { start() }
  }

  func start() {
    height = bounds.height
    layer.removeAnimation(forKey: "moving")
    guard window != nil, ms > 0, steps.count > 1, steps.allSatisfy({ $0.count == 8 }) else { return }

    let turn = CGFloat(hinge) * height / 2
    let up = CATransform3DMakeTranslation(0, -turn, 0), down = CATransform3DMakeTranslation(0, turn, 0)
    let move = CAKeyframeAnimation(keyPath: "transform")
    move.values = steps.map { s in
      let place = CATransform3DMakeAffineTransform(CGAffineTransform(a: s[2], b: s[3], c: s[4], d: s[5], tx: s[6], ty: s[7]))
      return NSValue(caTransform3D: CATransform3DConcat(CATransform3DConcat(up, place), down))
    }
    var parts = [move]
    if steps.contains(where: { $0[1] != 1 }) {
      let fade = CAKeyframeAnimation(keyPath: "opacity")
      fade.values = steps.map { NSNumber(value: $0[1]) }
      parts.append(fade)
    }

    let seconds = ms / 1000
    let curve: CAMediaTimingFunctionName = ease == "ease-in" ? .easeIn : ease == "ease-in-out" ? .easeInEaseOut : .linear
    for part in parts {
      part.keyTimes = steps.map { NSNumber(value: $0[0]) }
      part.timingFunctions = Array(repeating: CAMediaTimingFunction(name: curve), count: steps.count - 1)
      part.duration = seconds
    }

    let all = CAAnimationGroup()
    all.animations = parts
    all.duration = seconds
    all.repeatCount = .infinity
    all.isRemovedOnCompletion = false
    // Counted from the phone's own clock, so starting again never makes it jump.
    let now = layer.convertTime(CACurrentMediaTime(), from: nil)
    all.beginTime = now - now.truncatingRemainder(dividingBy: seconds) - seconds + (wait / 1000).truncatingRemainder(dividingBy: seconds)
    // Slow, small movements look the same at half the frames, for half the work.
    all.preferredFrameRateRange = CAFrameRateRange(minimum: 15, maximum: 30, preferred: 30)
    layer.add(all, forKey: "moving")
  }
}
