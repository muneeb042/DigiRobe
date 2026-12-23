import SwiftUI
import Observation

/// Everything the screens read, and the one place that changes it.
@MainActor @Observable
final class AppModel {
    enum Phase { case opening, signedOut, ready }
    enum Tab: Hashable { case today, closet, studio, stylist, calendar }
    struct Toast: Equatable { var id = UUID(); var text: String; var bad = false }

    var phase: Phase = .opening
    var state: AppState? { didSet { if let state { last = state }; index = Dictionary((state?.items ?? []).map { ($0.id, $0) }, uniquingKeysWith: { a, _ in a }) } }
    var insights: Insights?
    var offline = false
    var toast: Toast?
    var tab: Tab = .today
    /// A question another screen hands to the stylist.
    var ask: String?
    private(set) var index: [String: Garment] = [:]
    @ObservationIgnored private var last: AppState?
    @ObservationIgnored let api = API()
    @ObservationIgnored private var loading: Task<Void, Never>?

    // MARK: Reading
    var items: [Garment] { state?.items ?? [] }
    var looks: [Look] { state?.looks ?? [] }
    var entries: [Entry] { state?.entries ?? [] }
    var today: String { state?.today ?? Days.today }
    /// Screens still fading out after a sign-out read these once more, when `state` is already gone.
    var profile: Profile { (state ?? last)!.profile }
    var words: Vocabulary { (state ?? last)!.vocabulary }
    var currency: String { state?.profile.currency ?? "INR" }
    var isDemo: Bool { state?.user.isDemo ?? false }
    /// The AI model is on for DigiRobe, and this person has not yet said whether it may see their clothes.
    var mustAskConsent: Bool { state?.services.model == true && consent == nil }
    var usesModel: Bool { state?.services.model == true && consent == true }
    /// Kept on this phone, and forgotten on sign-out.
    private(set) var consent = UserDefaults.standard.object(forKey: "ai-consent") as? Bool
    func allowModel(_ yes: Bool?) { consent = yes; api.consent = yes == true; UserDefaults.standard.set(yes, forKey: "ai-consent") }
    func slot(_ subtype: String) -> String { state?.vocabulary.subtype(subtype)?.slot ?? "accessory" }
    func garments(_ ids: [String]) -> [Garment] { ids.compactMap { index[$0] } }
    func arrange(_ ids: [String]) -> [Placed] { FlatLayout.arrange(garments(ids).map { ($0.id, $0.subtype) }, slot: slot) }
    func look(_ id: String?) -> Look? { id.flatMap { i in looks.first { $0.id == i } } }
    func temperature(_ c: Double) -> String { "\(Int((state?.profile.units == "F" ? c * 1.8 + 32 : c).rounded()))°" }
    /// Notes when an outfit, or most of it, is already on nearby days.
    func repeatNote(_ ids: [String], on day: String, skip: String? = nil) -> String? { RepeatCheck.note(entries: entries, ids: ids, day: day, within: state?.profile.repeatDays ?? 0, skip: skip) }

    // MARK: Session
    private struct Token: Decodable { var token: String }
    func open() async {
        await Pictures.shared.use(api)
        api.consent = consent == true
        #if DEBUG
        if UserDefaults.standard.bool(forKey: "fresh-start") { Keychain.write(nil); Store.wipe(); await Pictures.shared.wipe() }
        #endif
        guard let token = Keychain.read() else { phase = .signedOut; return }
        api.token = token
        if let saved = Store.read() { state = saved.state; insights = saved.insights; phase = .ready }
        await reload()
        if state == nil && phase == .opening { phase = .signedOut; say("DigiRobe could not be reached. Check your connection and sign in again.", bad: true) }
    }
    /// Signs in. A sheet passes `closing`, which runs once the answer is in and before the screen under it is replaced.
    func start(_ json: JSON, closing: (() -> Void)? = nil) async throws {
        let t: Token = try await api.call("app/session", json: json)
        api.token = t.token
        let s: AppState = try await api.call("app/state")
        Keychain.write(t.token)
        if let closing { closing(); try? await Task.sleep(for: .milliseconds(450)) }
        tab = .today
        insights = nil
        state = s
        offline = false
        phase = .ready
        Task { await loadInsights() }
    }
    func signOut(remote: Bool = true) async {
        if remote { _ = try? await api.send("auth/signout", method: "POST") }
        loading?.cancel()
        api.token = nil
        Keychain.write(nil)
        Store.wipe()
        Reminders.off()
        UserDefaults.standard.set(false, forKey: Reminders.onKey)
        await Pictures.shared.wipe()
        allowModel(nil)
        phase = .signedOut
        state = nil
        insights = nil
        ask = nil
    }

    // MARK: Loading
    func reload() async {
        loading?.cancel()
        let t = Task { @MainActor in
            do {
                let s: AppState = try await api.call("app/state")
                try Task.checkCancellation()
                state = s
                offline = false
                phase = .ready
                Reminders.reschedule(entries: s.entries)
                await loadInsights()
            } catch is CancellationError {
            } catch let e as APIError where e.status == 401 {
                await signOut(remote: false)
                say("You have been signed out. Please sign in again.", bad: true)
            } catch { offline = (error as? APIError)?.status == 0; if !offline { say(error.localizedDescription, bad: true) } }
        }
        loading = t
        await t.value
    }
    private func loadInsights() async {
        if let i: Insights = try? await api.call("app/insights"), !Task.isCancelled { insights = i }
        if let state, !Task.isCancelled { Store.write(.init(state: state, insights: insights)) }
    }

    // MARK: Changing
    func say(_ text: String, bad: Bool = false) {
        toast = Toast(text: text, bad: bad)
        UIAccessibility.post(notification: .announcement, argument: text)
    }
    /// Runs a change, refreshes what is on screen and says what happened. Returns nil when it did not work.
    @discardableResult
    func act<T>(_ done: String? = nil, _ run: () async throws -> T) async -> T? {
        do {
            let r = try await run()
            await reloadQuietly()
            if let done { say(done); UINotificationFeedbackGenerator().notificationOccurred(.success) }
            return r
        } catch is CancellationError { return nil } catch {
            say(error.localizedDescription, bad: true)
            UINotificationFeedbackGenerator().notificationOccurred(.error)
            return nil
        }
    }
    /// The state now, the slower parts in the background.
    private func reloadQuietly() async {
        loading?.cancel()
        guard let s: AppState = try? await api.call("app/state") else { return }
        state = s
        Reminders.reschedule(entries: s.entries)
        loading = Task { @MainActor in await loadInsights() }
    }
    func patch(_ path: String, _ json: JSON, _ done: String? = nil) async { await act(done) { try await api.send(path, method: "PATCH", json: json) } }
    func delete(_ path: String, _ done: String) async -> Bool { await act(done) { try await api.send(path, method: "DELETE") } != nil }

    func save(_ idea: Idea, name: String? = nil, quiet: Bool = false) async -> String? {
        let pieces = arrange(idea.itemIds)
        let r: Created? = await act(quiet ? nil : "Saved to your outfits") {
            try await api.call("outfits", json: ["name": .string(name ?? idea.title), "occasions": .list([idea.occasion]), "source": "stylist", "pieces": .array(pieces.map(\.json))])
        }
        return r?.id
    }
    func react(_ ids: [String], _ verdict: Int, reason: String = "") async {
        await act(verdict == 0 ? nil : verdict > 0 ? "Noted. More like this." : "Noted. Less like this.") { try await api.send("stylist/feedback", json: ["itemIds": .list(ids), "verdict": .int(verdict), "reason": .string(reason)]) }
    }
    func verdict(_ ids: [String]) -> Int { insights?.reactions.first { $0.signature == ids.sorted().joined(separator: "+") }?.verdict ?? 0 }
}
extension Placed {
    var json: JSON { ["itemId": .string(itemId), "x": .double(x), "y": .double(y), "w": .double(w), "rotation": .double(rotation), "z": .int(z)] }
}

enum RepeatCheck {
    static func note(entries: [Entry], ids: [String], day: String, within: Int, skip: String? = nil) -> String? {
        guard within > 0, !ids.isEmpty else { return nil }
        var best: (e: Entry, gap: Int, same: Bool)?
        for e in entries where e.id != skip && e.status != "skipped" {
            let gap = abs(Days.between(e.day, day))
            guard gap <= within else { continue }
            let shared = e.itemIds.filter(ids.contains).count
            let same = shared == ids.count && shared == e.itemIds.count
            if same || Double(shared) / Double(ids.count) >= 0.7, best == nil || gap < best!.gap { best = (e, gap, same) }
        }
        guard let best else { return nil }
        return "\(best.same ? "The same outfit" : "Mostly the same pieces") \(best.e.status == "worn" ? "worn" : "planned") on \(Days.format(best.e.day, "EEEdMMM"))\(best.gap > 0 ? ", \(best.gap) day\(best.gap > 1 ? "s" : "") apart" : "")."
    }
}

/// The last answer from the service, kept so the closet opens without a connection.
enum Store {
    struct Saved: Codable { var state: AppState; var insights: Insights? }
    private static let file = URL.applicationSupportDirectory.appendingPathComponent("wardrobe.json")
    static func read() -> Saved? { (try? Data(contentsOf: file)).flatMap { try? JSONDecoder().decode(Saved.self, from: $0) } }
    static func write(_ s: Saved) {
        try? FileManager.default.createDirectory(at: .applicationSupportDirectory, withIntermediateDirectories: true)
        guard let d = try? JSONEncoder().encode(s) else { return }
        try? d.write(to: file, options: [.atomic, .completeFileProtection])
        var u = file, v = URLResourceValues()
        v.isExcludedFromBackup = true
        try? u.setResourceValues(v)
    }
    static func wipe() { try? FileManager.default.removeItem(at: file) }
}
