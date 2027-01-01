import XCTest

/// Adds a widget to the Home Screen the way you do by hand, chooses what it shows, and taps it.
/// The tapping tool of the tour can't do this: whatever it opens on the Home Screen closes again when it looks.
final class WidgetTests: XCTestCase {
  let home = XCUIApplication(bundleIdentifier: "com.apple.springboard")
  let app = XCUIApplication(bundleIdentifier: "app.everything.q7m4x2")
  let out = ProcessInfo.processInfo.environment["OUT"] ?? NSTemporaryDirectory()

  func picture(_ name: String) {
    sleep(2)
    try? XCUIScreen.main.screenshot().pngRepresentation.write(to: URL(fileURLWithPath: "\(out)/\(name).png"))
  }

  /// What fits, can be touched, and is last in front.
  func find(_ rule: String, _ seconds: TimeInterval = 30) throws -> XCUIElement {
    let all = home.descendants(matching: .any).matching(NSPredicate(format: rule)), end = Date() + seconds
    repeat {
      if let it = all.allElementsBoundByIndex.last(where: { $0.exists && $0.isHittable }) { return it }
      usleep(500_000)
    } while Date() < end
    picture("C-stopped")
    try? home.debugDescription.write(toFile: "\(out)/home-screen.txt", atomically: true, encoding: .utf8)
    throw XCTSkip("Nothing on the Home Screen fits: \(rule)")
  }

  func testWidget() throws {
    do { try tryWidget() } catch let e as XCTSkip { XCTFail(e.message ?? "It stopped") }
  }

  func tryWidget() throws {
    XCUIDevice.shared.press(.home)
    sleep(2)
    // The first page is full of Apple's own widgets.
    home.swipeLeft()
    sleep(2)
    picture("C0-home")
    try find("label == 'Fitness'").press(forDuration: 1.5)
    picture("C1-menu-of-an-app")
    try find("label == 'Edit Home Screen'").tap()
    try find("label == 'Edit' AND elementType == \(XCUIElement.ElementType.button.rawValue)").tap()
    try find("label == 'Add Widget'").tap()
    let search = try find("elementType == \(XCUIElement.ElementType.searchField.rawValue)")
    picture("C2-gallery")
    search.tap()
    search.typeText("Everything")
    picture("C3-search")
    try find("label BEGINSWITH 'Everything' AND elementType != \(XCUIElement.ElementType.searchField.rawValue) AND elementType != \(XCUIElement.ElementType.icon.rawValue)").tap()
    picture("C4-sizes")
    try find("label CONTAINS 'Add Widget' AND elementType == \(XCUIElement.ElementType.button.rawValue)").tap()
    sleep(3)
    if let done = try? find("label == 'Done'", 5) { done.tap() }
    sleep(5)
    picture("C5-there")
    let widget = "label == 'Everything' AND value == 'Widget'"
    try find(widget).press(forDuration: 1.5)
    picture("C6-menu")
    try find("label == 'Edit Widget'").tap()
    picture("C7-choose")
    try find("label CONTAINS 'Choose' OR value CONTAINS 'Choose'").tap()
    picture("C8-list")
    try find("label CONTAINS 'unfinished'").tap()
    picture("C8-picked")
    XCUIDevice.shared.press(.home)
    sleep(6)
    picture("C9-chosen")
    try find(widget).tap()
    let heard = app.descendants(matching: .any).matching(NSPredicate(format: "label == 'You tapped water'")).firstMatch.waitForExistence(timeout: 60)
    picture("C10-tapped")
    XCTAssert(heard, "The app didn't hear what was tapped")
  }
}
