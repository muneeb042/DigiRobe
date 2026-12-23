import Vision
import XCTest
@testable import DigiRobe

final class CoreTests: XCTestCase {
    private func fixture<T: Decodable>(_ name: String, _ type: T.Type) throws -> T {
        let u = try XCTUnwrap(Bundle(for: CoreTests.self).url(forResource: name, withExtension: "json"))
        return try JSONDecoder().decode(T.self, from: Data(contentsOf: u))
    }
    func testReadsTheServersAnswers() throws {
        let s = try fixture("state", AppState.self), i = try fixture("insights", Insights.self), own = Set(s.items.map(\.id))
        XCTAssertEqual(s.items.count, 54)
        XCTAssertTrue(i.ideas.flatMap(\.itemIds).allSatisfy(own.contains))
        XCTAssertEqual(s.profile.place, "Srinagar, Jammu and Kashmir, India")
        let again = try JSONDecoder().decode(AppState.self, from: JSONEncoder().encode(s))
        XCTAssertEqual(again.items, s.items)
    }
    func testDays() {
        XCTAssertEqual(Days.add("2026-12-30", 3), "2027-01-02")
        XCTAssertEqual(Days.between("2026-12-23", "2027-01-02"), 10)
        XCTAssertEqual(Days.weekStart("2026-12-23"), "2026-12-21")
        XCTAssertEqual(Days.weekStart("2026-12-27"), "2026-12-21")
        XCTAssertEqual(Days.addMonths("2026-12-31", 1), "2027-01-01")
        let g = Days.monthGrid("2026-12-23")
        XCTAssertEqual(g.first, "2026-11-30"); XCTAssertEqual(g.count % 7, 0); XCTAssertTrue(g.contains("2026-12-31"))
        XCTAssertEqual(Days.ago("2026-12-22", "2026-12-23"), "yesterday"); XCTAssertEqual(Days.ago(nil, "2026-12-23"), "never worn")
    }
    func testMoney() {
        XCTAssertEqual(Money.parse("1,899.50", "INR"), 189950); XCTAssertEqual(Money.parse("19,99", "EUR"), 1999); XCTAssertEqual(Money.parse("1,899", "INR"), 189900)
        XCTAssertEqual(Money.parse("4500", "JPY"), 4500); XCTAssertNil(Money.parse("", "INR"))
        XCTAssertEqual(Money.plain(189900, "INR"), "1899"); XCTAssertTrue(Money.text(189900, "INR").contains("1,899"))
    }
    func testLayoutMatchesTheWebsite() throws {
        let s = try fixture("state", AppState.self), slot = { (n: String) in s.vocabulary.subtype(n)!.slot }
        let look = try XCTUnwrap(s.looks.first { $0.name == "Airport uniform" }), by = Dictionary(uniqueKeysWithValues: s.items.map { ($0.id, $0) })
        let mine = FlatLayout.arrange(look.pieces.map { ($0.itemId, by[$0.itemId]!.subtype) }, slot: slot)
        for (a, b) in zip(mine, look.pieces) { XCTAssertEqual(a.x, b.x, accuracy: 0.001); XCTAssertEqual(a.y, b.y, accuracy: 0.001); XCTAssertEqual(a.w, b.w, accuracy: 0.001) }
    }
    func testRepeats() {
        let e = Entry(id: "e", day: "2026-12-20", outfitId: nil, outfitName: "One", itemIds: ["a", "b", "c"], occasion: "Work", notes: "", status: "worn")
        XCTAssertTrue(RepeatCheck.note(entries: [e], ids: ["a", "b", "c"], day: "2026-12-23", within: 10)!.hasPrefix("The same outfit worn"))
        XCTAssertNil(RepeatCheck.note(entries: [e], ids: ["a", "x", "y"], day: "2026-12-23", within: 10))
        XCTAssertNil(RepeatCheck.note(entries: [e], ids: ["a", "b", "c"], day: "2026-12-23", within: 2))
        XCTAssertNil(RepeatCheck.note(entries: [e], ids: ["a", "b", "c"], day: "2026-12-23", within: 10, skip: "e"))
    }
    func testClosetFilter() throws {
        let all = try fixture("state", AppState.self).items
        var f = ClosetFilter(); f.text = "navy blazer"
        XCTAssertEqual(f.apply(all).map(\.name), ["Navy hopsack blazer"])
        f = ClosetFilter(category: "Footwear", sort: .most); let shoes = f.apply(all)
        XCTAssertEqual(shoes.count, 7); XCTAssertGreaterThanOrEqual(shoes[0].wears, shoes[1].wears)
    }
    func testReminderNamesThePlan() {
        let e = Entry(id: "e", day: "2026-12-24", outfitId: nil, outfitName: "First snow", itemIds: [], occasion: "Work", notes: "", status: "planned")
        XCTAssertEqual(Reminders.text(for: "2026-12-24", entries: [e]), "You planned First snow for work.")
        XCTAssertTrue(Reminders.text(for: "2026-12-25", entries: [e]).hasPrefix("Nothing is planned"))
    }
    func testSlowPhotoReadingGivesUp() async {
        let slow = await Cutout.within(0.2, else: "gave up") { Thread.sleep(forTimeInterval: 3); return "late" }
        let quick = await Cutout.within(3, else: "gave up") { "in time" }
        XCTAssertEqual(slow, "gave up"); XCTAssertEqual(quick, "in time")
    }
    func testLocationIsBlurred() { XCTAssertEqual(OneFix.blur(34.083656), 34.08) }
    func testGuessPrefersTheExactLabel() throws {
        XCTAssertEqual(Cutout.pick([("clothing", 0.99), ("shoes", 0.9), ("sandal", 0.4)]), "Sandals")
        XCTAssertNil(Cutout.pick([("tree", 0.9)]))
        let words = try fixture("state", AppState.self).vocabulary
        for v in Cutout.kinds.values { XCTAssertNotNil(words.subtype(v), v) }
        // Shows which of our labels this system knows, for the log.
        if let known = try? VNClassifyImageRequest().supportedIdentifiers() { print("KNOWN LABELS:", Cutout.kinds.keys.filter(known.contains).sorted().joined(separator: ",")); print("CLOTHES:", known.filter { n in ["shirt", "shoe", "coat", "dress", "bag", "cloth", "hat", "jacket", "pants", "wear", "boot", "sock", "glove", "watch", "suit"].contains { n.contains($0) } }.joined(separator: ",")) }
        XCTAssertGreaterThan(Cutout.kinds.count, 20)
    }
    func testPictureIsShrunk() throws {
        let f = UIGraphicsImageRendererFormat(); f.scale = 1
        let big = UIGraphicsImageRenderer(size: .init(width: 3000, height: 1000), format: f).image { c in UIColor.red.setFill(); c.fill(.init(x: 0, y: 0, width: 3000, height: 1000)) }
        let small = try XCTUnwrap(Cutout.prepare(big.jpegData(compressionQuality: 0.8)!))
        XCTAssertEqual(small.size.width, 1600); XCTAssertEqual(big.fitted(1200).size.width, 1200)
    }
    func testBodyEncoding() throws {
        let j: JSON = ["a": .s(nil), "b": .list(["x"]), "c": true]
        let o = try JSONSerialization.jsonObject(with: JSONEncoder().encode(j)) as! [String: Any]
        XCTAssertTrue(o["a"] is NSNull); XCTAssertEqual(o["b"] as? [String], ["x"]); XCTAssertEqual(o["c"] as? Bool, true)
    }
    func testFontsAreInTheApp() { for n in ["DRDisplay-Regular", "DRText-Regular", "DRText-Medium", "DRText-SemiBold"] { XCTAssertNotNil(UIFont(name: n, size: 12), n) } }
}
