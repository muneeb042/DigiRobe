import CoreLocation
import Foundation
import UserNotifications

/// A morning nudge with the planned outfit, set on the phone. Nothing is sent to a server.
enum Reminders {
    static let onKey = "reminder-on", hourKey = "reminder-hour", minuteKey = "reminder-minute"
    static var isOn: Bool { UserDefaults.standard.bool(forKey: onKey) }
    static func ask() async -> Bool { (try? await UNUserNotificationCenter.current().requestAuthorization(options: [.alert, .sound])) ?? false }
    static func off() { UNUserNotificationCenter.current().removeAllPendingNotificationRequests() }

    static func text(for day: String, entries: [Entry]) -> String {
        guard let e = entries.first(where: { $0.day == day && $0.status == "planned" }) else { return "Nothing is planned yet. Open DigiRobe for an idea that suits the weather." }
        return "You planned \(e.outfitName)\(e.occasion == "Everyday" ? "" : " for \(e.occasion.lowercased())")."
    }
    /// Rewrites the next two weeks, so each morning names that day's plan.
    static func reschedule(entries: [Entry]) {
        let center = UNUserNotificationCenter.current(), d = UserDefaults.standard
        center.removeAllPendingNotificationRequests()
        guard isOn else { return }
        let hour = d.object(forKey: hourKey) as? Int ?? 7, minute = d.object(forKey: minuteKey) as? Int ?? 30
        for n in 0..<14 {
            let day = Days.add(Days.today, n), p = day.split(separator: "-").compactMap { Int($0) }
            let when = DateComponents(year: p[0], month: p[1], day: p[2], hour: hour, minute: minute)
            guard let at = Calendar(identifier: .gregorian).date(from: when), at > Date() else { continue }
            let c = UNMutableNotificationContent()
            c.title = "What to wear today"
            c.body = text(for: day, entries: entries)
            c.sound = .default
            center.add(UNNotificationRequest(identifier: "wear-\(day)", content: c, trigger: UNCalendarNotificationTrigger(dateMatching: when, repeats: false)))
        }
    }
}

/// Reads the location once, when asked, and blurs it to about a kilometre.
@MainActor
final class OneFix: NSObject, CLLocationManagerDelegate {
    private let manager = CLLocationManager()
    private var waiting: CheckedContinuation<CLLocation, Error>?
    struct Refused: LocalizedError { var errorDescription: String? { "Your location is not shared with DigiRobe. Type your city instead, or allow it in Settings." } }
    struct Lost: LocalizedError { var errorDescription: String? { "Your location could not be found just now. Type your city instead." } }

    func place() async throws -> Place {
        manager.delegate = self
        manager.desiredAccuracy = kCLLocationAccuracyKilometer
        let l: CLLocation = try await withCheckedThrowingContinuation { c in
            waiting?.resume(throwing: CancellationError())
            waiting = c
            switch manager.authorizationStatus {
            case .notDetermined: manager.requestWhenInUseAuthorization()
            case .authorizedWhenInUse, .authorizedAlways: manager.requestLocation()
            default: finish(.failure(Refused()))
            }
        }
        let lat = Self.blur(l.coordinate.latitude), lon = Self.blur(l.coordinate.longitude)
        let mark = try? await CLGeocoder().reverseGeocodeLocation(CLLocation(latitude: lat, longitude: lon)).first
        let name = [mark?.locality, mark?.administrativeArea, mark?.country].compactMap { $0 }.joined(separator: ", ")
        return Place(label: name.isEmpty ? "Current location" : name, latitude: lat, longitude: lon)
    }
    nonisolated static func blur(_ v: Double) -> Double { (v * 100).rounded() / 100 }
    private func finish(_ r: Swift.Result<CLLocation, Error>) { waiting?.resume(with: r); waiting = nil }

    nonisolated func locationManagerDidChangeAuthorization(_ m: CLLocationManager) {
        let s = m.authorizationStatus
        Task { @MainActor in
            guard waiting != nil else { return }
            if s == .authorizedWhenInUse || s == .authorizedAlways { manager.requestLocation() } else if s != .notDetermined { finish(.failure(Refused())) }
        }
    }
    nonisolated func locationManager(_ m: CLLocationManager, didUpdateLocations l: [CLLocation]) {
        guard let last = l.last else { return }
        Task { @MainActor in finish(.success(last)) }
    }
    nonisolated func locationManager(_ m: CLLocationManager, didFailWithError error: Error) { Task { @MainActor in finish(.failure(Lost())) } }
}
