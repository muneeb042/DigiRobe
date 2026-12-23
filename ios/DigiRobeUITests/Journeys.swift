import XCTest

/// Walks through the app against a real server on the same machine.
final class Journeys: XCTestCase {
    var app: XCUIApplication!
    override func setUp() {
        continueAfterFailure = false
        app = XCUIApplication()
        app.launchArguments = ["-api-base", ProcessInfo.processInfo.environment["API_BASE"] ?? "http://localhost:3000", "-fresh-start", "YES", "-AppleLocale", "en_IN", "-AppleLanguages", "(en)"]
        app.launch()
    }
    override func tearDown() { if (testRun?.failureCount ?? 0) > 0 { shot("99-failed-\(name.filter(\.isNumber))") } }
    private func shot(_ name: String) {
        Thread.sleep(forTimeInterval: 1.6)
        let a = XCTAttachment(screenshot: XCUIScreen.main.screenshot())
        a.name = name; a.lifetime = .keepAlways
        add(a)
    }
    private func tap(_ e: XCUIElement, _ wait: TimeInterval = 15, file: StaticString = #filePath, line: UInt = #line) { XCTAssertTrue(e.waitForExistence(timeout: wait), "\(e) is missing", file: file, line: line); if !e.isHittable { app.swipeUp() }; e.tap() }
    private func seen(_ text: String, _ wait: TimeInterval = 15, file: StaticString = #filePath, line: UInt = #line) { XCTAssertTrue(app.descendants(matching: .any).matching(NSPredicate(format: "label CONTAINS %@", text)).firstMatch.waitForExistence(timeout: wait), "\(text) is missing", file: file, line: line) }
    /// Pressed again if the press fell in the fade between two screens.
    private func tab(_ n: String) { let b = app.tabBars.buttons[n]; for _ in 0..<3 { tap(b); Thread.sleep(forTimeInterval: 0.6); if b.isSelected { return } } }
    private func sample() { tap(app.buttons["sample"]); XCTAssertTrue(app.tabBars.buttons["Closet"].waitForExistence(timeout: 40)) }
    private func type(_ e: XCUIElement, _ text: String) {
        // A field can sit under the bar at the foot of a sheet, where a press would reach the bar.
        if e.waitForExistence(timeout: 15), app.keyboards.count == 0, e.frame.maxY > app.frame.height - 130 { app.swipeUp() }
        tap(e); e.typeText(text)
    }
    /// iOS offers to save a new password, over whatever is on screen.
    private func declineSaving() {
        let board = XCUIApplication(bundleIdentifier: "com.apple.springboard")
        for _ in 0..<10 { for b in [app.buttons["Not Now"].firstMatch, board.buttons["Not Now"].firstMatch] where b.exists { b.tap(); Thread.sleep(forTimeInterval: 1); return }; Thread.sleep(forTimeInterval: 0.5) }
    }
    private func closeSheet() { app.buttons["Close"].firstMatch.tap() }

    func test1_ScreensOfTheSampleWardrobe() {
        shot("00-start")
        sample()
        seen("Today’s idea"); shot("01-today")
        app.swipeUp(); shot("02-today-lower")
        tab("Closet"); seen("54 pieces"); shot("03-closet")
        app.scrollViews.buttons["Camel overcoat, Maison Iris, favourite"].firstMatch.tap(); seen("Per wear"); shot("04-piece"); closeSheet()
        tab("Studio"); seen("Airport uniform"); shot("05-studio")
        tab("Stylist"); shot("06-stylist")
        tap(app.buttons.matching(NSPredicate(format: "label CONTAINS 'five smart-casual'")).firstMatch)
        seen("outfits from your closet", 40); shot("07-stylist-answer")
        tab("Calendar"); shot("08-calendar")
        app.buttons["Week"].firstMatch.tap(); shot("09-week")
        app.buttons["History"].firstMatch.tap(); shot("10-history")
        tab("Today"); app.swipeDown(); app.swipeDown(); tap(app.buttons["you"]); shot("11-you")
        for (n, t) in [("Numbers", "Paid in total"), ("Wishlist", "What your closet is missing"), ("My style", "How you like to dress"), ("Account", "Privacy policy")] {
            tap(app.buttons.matching(NSPredicate(format: "label BEGINSWITH %@", n)).firstMatch); seen(t); shot("12-\(n)"); app.navigationBars.buttons.element(boundBy: 0).tap()
        }
        tap(app.buttons.matching(NSPredicate(format: "label BEGINSWITH 'Account'")).firstMatch); app.swipeUp(); app.swipeUp(); tap(app.buttons["sign-out"])
        XCTAssertTrue(app.buttons["create-account"].waitForExistence(timeout: 20), "signing out returns to the start")
    }
    func test2_ComposeAndPlanAnOutfit() {
        sample(); tab("Studio"); tap(app.buttons["new-outfit"])
        for n in ["Add Camel overcoat", "Add Tan Chelsea boots", "Add Indigo straight jeans"] {
            let b = app.buttons[n]
            var tries = 0
            while !(b.exists && b.isHittable) && tries < 12 { app.scrollViews.element(boundBy: 1).swipeLeft(); tries += 1 }
            tap(b)
        }
        let coat = app.buttons["Camel overcoat"].firstMatch
        XCTAssertTrue(coat.waitForExistence(timeout: 8))
        print("COATS", coat.frame, coat.value ?? "")
        shot("19-before-drag")
        let from = coat.value as? String
        // Some systems report the whole canvas as the piece's frame, so aim by its place.
        let wide = coat.frame.width > 350, start = coat.coordinate(withNormalizedOffset: wide ? .init(dx: 0.29, dy: 0.29) : .init(dx: 0.5, dy: 0.5))
        start.press(forDuration: 0.1, thenDragTo: start.withOffset(.init(dx: 70, dy: 60)))
        Thread.sleep(forTimeInterval: 0.5)
        XCTAssertNotEqual(from, coat.value as? String, "dragging moves the piece")
        app.buttons["Undo"].tap(); Thread.sleep(forTimeInterval: 0.6)
        XCTAssertEqual(from, coat.value as? String, "undo puts it back")
        app.buttons["Auto-arrange"].tap(); shot("20-canvas")
        tap(app.buttons["canvas-next"]); type(app.textFields["outfit-name"], "Test outfit"); shot("21-name")
        tap(app.buttons["save-outfit"]); seen("Test outfit"); 
        tap(app.buttons.matching(NSPredicate(format: "label CONTAINS 'Test outfit'")).firstMatch); shot("22-outfit")
        tap(app.buttons["Plan"].firstMatch); shot("23-plan"); tap(app.buttons["save-plan"]); Thread.sleep(forTimeInterval: 2)
        closeSheet(); tab("Calendar"); seen("Test outfit"); shot("24-planned")
        tap(app.buttons["I wore it"].firstMatch); seen("Worn"); shot("25-worn")
    }
    /// Needs a picture in the simulator's photo library.
    func test3_AddAPieceFromAPhoto() throws {
        sample(); tab("Closet"); tap(app.buttons["add-pieces"]); shot("30-add")
        tap(app.buttons["choose-photos"])
        let first = app.images.matching(NSPredicate(format: "identifier == 'PXGGridLayout-Info'")).firstMatch
        XCTAssertTrue(first.waitForExistence(timeout: 30), "the photo picker opens")
        // The picker is another program, so its pictures are pressed by place.
        Thread.sleep(forTimeInterval: 1.5); first.coordinate(withNormalizedOffset: .init(dx: 0.5, dy: 0.5)).tap(); Thread.sleep(forTimeInterval: 1); shot("31-picker")
        if app.buttons["Add"].firstMatch.exists { app.buttons["Add"].firstMatch.coordinate(withNormalizedOffset: .init(dx: 0.5, dy: 0.5)).tap() } else { app.coordinate(withNormalizedOffset: .init(dx: 0.904, dy: 0.155)).tap() }
        XCTAssertTrue(app.buttons["save-piece"].waitForExistence(timeout: 40))
        let ready = NSPredicate(format: "isEnabled == true")
        expectation(for: ready, evaluatedWith: app.buttons["save-piece"]); waitForExpectations(timeout: 60)
        shot("32-read")
        chooseType("Outerwear", "Bomber")
        type(app.textFields["name"], "Test bomber"); app.swipeUp()
        tap(app.buttons["save-piece"]); seen("55 pieces", 30); seen("Test bomber"); shot("33-saved")
    }
    private func chooseType(_ group: String, _ kind: String) {
        let menu = app.buttons["type"].firstMatch
        if !menu.isHittable { app.swipeUp() }
        tap(menu); tap(app.buttons[group].firstMatch); tap(app.buttons[kind].firstMatch)
    }
    func test4_RegisterUseAndDeleteAnAccount() {
        let email = "ios-\(Int(Date().timeIntervalSince1970))@example.com"
        tap(app.buttons["create-account"]); type(app.textFields["What to call you"], "Asha"); type(app.textFields["email"], email)
        type(app.secureTextFields["password"], "short"); tap(app.buttons["submit"]); seen("Use at least 10 characters"); shot("40-signup")
        type(app.secureTextFields["password"], String(repeating: XCUIKeyboardKey.delete.rawValue, count: 5) + "maple river lantern"); tap(app.buttons["submit"])
        declineSaving(); seen("How do you like to dress?", 30); shot("41-onboarding")
        // The question can come at any moment in the first seconds, so press until the choice has taken.
        let minimal = app.buttons.matching(NSPredicate(format: "label BEGINSWITH 'Minimal'")).firstMatch
        for _ in 0..<12 where !minimal.isSelected { if minimal.isHittable { minimal.tap(); Thread.sleep(forTimeInterval: 0.5) } else { declineSaving() } }
        XCTAssertTrue(minimal.isSelected, "a style can be chosen"); Thread.sleep(forTimeInterval: 6)
        if !app.buttons["Continue"].isHittable { declineSaving() }
        tap(app.buttons["Continue"]); tap(app.buttons["Navy"]); shot("42-colours"); tap(app.buttons["Continue"]); shot("43-place"); tap(app.buttons["Open my wardrobe"])
        seen("Let’s fill the rail", 30); shot("44-empty")
        tap(app.buttons["Add your first pieces"]); tap(app.buttons["no-photo"]); chooseType("Tops", "Shirt"); type(app.textFields["name"], "White shirt"); type(app.textFields["price"], "1500"); app.swipeUp(); tap(app.buttons["save-piece"])
        XCTAssertTrue(app.tabBars.buttons["Closet"].waitForExistence(timeout: 20)); tab("Closet"); seen("1 piece")
        // Signed in again after the app is closed and opened.
        app.launchArguments.removeAll { $0 == "-fresh-start" || $0 == "YES" }
        app.terminate(); app.launch(); tab("Closet"); seen("White shirt")
        tab("Today"); tap(app.buttons["you"]); tap(app.buttons.matching(NSPredicate(format: "label BEGINSWITH 'Account'")).firstMatch)
        app.swipeUp(); app.swipeUp(); tap(app.buttons["delete-account"]); shot("45-delete")
        type(app.secureTextFields["Password"], "wrong password"); tap(app.buttons["delete-everything"]); seen("Your password is not right")
        app.secureTextFields["Password"].tap(); app.secureTextFields["Password"].typeText("maple river lantern"); tap(app.buttons["delete-everything"])
        XCTAssertTrue(app.buttons["create-account"].waitForExistence(timeout: 30))
        tap(app.buttons["sign-in"]); type(app.textFields["email"], email); type(app.secureTextFields["password"], "maple river lantern"); tap(app.buttons["submit"]); seen("do not match an account")
    }
    /// Port 3001 has an AI key set, with nothing behind it, so an attempt to use the model shows in the answer.
    func test5_TheModelNeedsAYes() {
        app.terminate()
        app.launchArguments[1] = "http://localhost:3001"
        app.launch(); sample(); tab("Stylist"); seen("May the stylist use Claude?"); shot("50-consent")
        tap(app.buttons["Do not allow"]); type(app.textFields["ask"].exists ? app.textFields["ask"] : app.textViews["ask"], "Something for dinner"); tap(app.buttons["send"]); seen("from your closet", 40)
        XCTAssertFalse(app.staticTexts["Claude could not answer just now, so the built-in styling rules did."].exists, "nothing is tried without a yes")
        tab("Today"); tap(app.buttons["you"]); tap(app.buttons.matching(NSPredicate(format: "label BEGINSWITH 'Account'")).firstMatch)
        let toggle = app.switches["Let the stylist use Claude"].firstMatch
        if !toggle.isHittable { app.swipeUp() }
        toggle.coordinate(withNormalizedOffset: .init(dx: 0.93, dy: 0.5)).tap(); shot("51-allowed")
        tab("Stylist"); tap(app.buttons["New conversation"]); type(app.textFields["ask"].exists ? app.textFields["ask"] : app.textViews["ask"], "Something for dinner"); tap(app.buttons["send"]); seen("Claude could not answer just now", 60)
    }
}
