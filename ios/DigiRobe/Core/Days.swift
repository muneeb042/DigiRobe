import Foundation

/// Calendar days are plain "YYYY-MM-DD" strings in the wearer's own time zone, never timestamps, the same as on the server.
enum Days {
    static let calendar: Calendar = {
        var c = Calendar(identifier: .gregorian)
        c.timeZone = TimeZone(identifier: "UTC")!
        c.firstWeekday = 2
        return c
    }()
    static func date(_ day: String) -> Date {
        let p = day.split(separator: "-").compactMap { Int($0) }
        guard p.count == 3 else { return Date(timeIntervalSince1970: 0) }
        return calendar.date(from: DateComponents(year: p[0], month: p[1], day: p[2])) ?? Date(timeIntervalSince1970: 0)
    }
    static func string(_ date: Date, in c: Calendar = calendar) -> String {
        let p = c.dateComponents([.year, .month, .day], from: date)
        return String(format: "%04d-%02d-%02d", p.year ?? 1970, p.month ?? 1, p.day ?? 1)
    }
    static var today: String {
        var c = Calendar(identifier: .gregorian)
        c.timeZone = .current
        return string(Date(), in: c)
    }
    static func add(_ day: String, _ n: Int) -> String { string(calendar.date(byAdding: .day, value: n, to: date(day))!) }
    static func addMonths(_ day: String, _ n: Int) -> String { string(calendar.date(byAdding: .month, value: n, to: date(String(day.prefix(8)) + "01"))!) }
    static func between(_ a: String, _ b: String) -> Int { calendar.dateComponents([.day], from: date(a), to: date(b)).day ?? 0 }
    /// Weeks start on Monday.
    static func weekStart(_ day: String) -> String { add(day, -((calendar.component(.weekday, from: date(day)) + 5) % 7)) }
    static func week(_ day: String) -> [String] { let s = weekStart(day); return (0..<7).map { add(s, $0) } }
    static func monthGrid(_ day: String) -> [String] {
        let first = String(day.prefix(8)) + "01", start = weekStart(first), last = add(addMonths(day, 1), -1)
        let weeks = Int((Double(between(start, last) + 1) / 7).rounded(.up))
        return (0..<(weeks * 7)).map { add(start, $0) }
    }
    static func format(_ day: String, _ template: String) -> String {
        let f = DateFormatter()
        f.timeZone = calendar.timeZone
        f.locale = .current
        f.setLocalizedDateFormatFromTemplate(template)
        return f.string(from: date(day))
    }
    static func ago(_ day: String?, _ today: String) -> String {
        guard let day else { return "never worn" }
        let n = between(day, today)
        return n <= 0 ? "today" : n == 1 ? "yesterday" : n < 14 ? "\(n) days ago" : n < 60 ? "\(Int((Double(n) / 7).rounded())) weeks ago" : "\(Int((Double(n) / 30).rounded())) months ago"
    }
}

/// Prices are whole numbers of the currency's smallest unit (paise, cents).
enum Money {
    static func digits(_ currency: String) -> Int { currency == "JPY" ? 0 : 2 }
    static func scale(_ currency: String) -> Double { pow(10, Double(digits(currency))) }
    static func text(_ amount: Int?, _ currency: String) -> String {
        guard let amount else { return "–" }
        let v = Double(amount) / scale(currency)
        let f = NumberFormatter()
        f.numberStyle = .currency
        f.currencyCode = currency
        f.locale = Locale(identifier: currency == "INR" ? "en_IN" : "en_US")
        f.minimumFractionDigits = 0
        f.maximumFractionDigits = v == v.rounded() || v >= 100 ? 0 : digits(currency)
        return f.string(from: NSNumber(value: v)) ?? "\(v)"
    }
    static func parse(_ text: String, _ currency: String) -> Int? {
        var t = text.filter { $0.isNumber || $0 == "." || $0 == "," }
        // A comma is a decimal point only when it is the last separator with one or two digits after it.
        if !t.contains("."), let i = t.lastIndex(of: ","), t.distance(from: i, to: t.endIndex) <= 3 { t.replaceSubrange(i...i, with: ".") }
        t.removeAll { $0 == "," }
        guard !t.isEmpty, let v = Double(t) else { return nil }
        return Int((v * scale(currency)).rounded())
    }
    static func plain(_ amount: Int?, _ currency: String) -> String {
        guard let amount else { return "" }
        let v = Double(amount) / scale(currency)
        return v == v.rounded() ? String(Int(v)) : String(format: "%.2f", v)
    }
}
