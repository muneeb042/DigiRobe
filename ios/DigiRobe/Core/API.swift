import Foundation

struct APIError: LocalizedError {
    var status: Int
    var message: String
    var fields: [String: String] = [:]
    var errorDescription: String? { message }
    static let offline = APIError(status: 0, message: "You seem to be offline. Check your connection and try again.")
}
/// Any JSON value, for request bodies built in place.
enum JSON: Encodable, ExpressibleByStringLiteral, ExpressibleByBooleanLiteral, ExpressibleByIntegerLiteral, ExpressibleByFloatLiteral, ExpressibleByNilLiteral, ExpressibleByArrayLiteral, ExpressibleByDictionaryLiteral {
    case string(String), bool(Bool), int(Int), double(Double), null, array([JSON]), object([String: JSON])
    init(stringLiteral v: String) { self = .string(v) }
    init(booleanLiteral v: Bool) { self = .bool(v) }
    init(integerLiteral v: Int) { self = .int(v) }
    init(floatLiteral v: Double) { self = .double(v) }
    init(nilLiteral: ()) { self = .null }
    init(arrayLiteral v: JSON...) { self = .array(v) }
    init(dictionaryLiteral v: (String, JSON)...) { self = .object(Dictionary(v, uniquingKeysWith: { $1 })) }
    static func s(_ v: String?) -> JSON { v.map(JSON.string) ?? .null }
    static func i(_ v: Int?) -> JSON { v.map(JSON.int) ?? .null }
    static func d(_ v: Double?) -> JSON { v.map(JSON.double) ?? .null }
    static func list(_ v: [String]) -> JSON { .array(v.map(JSON.string)) }
    func encode(to encoder: Encoder) throws {
        var c = encoder.singleValueContainer()
        switch self {
        case .string(let v): try c.encode(v)
        case .bool(let v): try c.encode(v)
        case .int(let v): try c.encode(v)
        case .double(let v): try c.encode(v)
        case .null: try c.encodeNil()
        case .array(let v): try c.encode(v)
        case .object(let v): try c.encode(v)
        }
    }
}

/// Talks to the DigiRobe service. The session travels as a bearer token; cookies are switched off.
final class API: @unchecked Sendable {
    static let live = URL(string: "https://digirobe-six.vercel.app")!
    static var base: URL {
        #if DEBUG
        // Tests point the app at a server on the same machine.
        if let s = UserDefaults.standard.string(forKey: "api-base"), let u = URL(string: s) { return u }
        #endif
        return live
    }
    /// True only while the journeys drive the app: the simulator's strong-password cover hides what they type.
    static var scripted: Bool {
        #if DEBUG
        return UserDefaults.standard.string(forKey: "api-base") != nil
        #else
        return false
        #endif
    }
    let session: URLSession
    private let lock = NSLock()
    private var _token: String?
    private var _consent = false
    /// The owner's yes to the AI model. It goes with every request, and the server sends nothing to the model without it.
    var consent: Bool {
        get { lock.withLock { _consent } }
        set { lock.withLock { _consent = newValue } }
    }
    var token: String? {
        get { lock.withLock { _token } }
        set { lock.withLock { _token = newValue } }
    }

    init() {
        let c = URLSessionConfiguration.default
        c.httpShouldSetCookies = false
        c.httpCookieAcceptPolicy = .never
        c.httpCookieStorage = nil
        c.urlCache = nil
        c.timeoutIntervalForRequest = 95
        c.waitsForConnectivity = false
        session = URLSession(configuration: c)
    }

    func request(_ path: String, method: String = "GET", json: JSON? = nil) throws -> URLRequest {
        guard let url = URL(string: path, relativeTo: Self.base) else { throw APIError(status: 0, message: "That address does not work.") }
        var r = URLRequest(url: url)
        r.httpMethod = method
        if let token { r.setValue("Bearer \(token)", forHTTPHeaderField: "Authorization") }
        r.setValue(TimeZone.current.identifier, forHTTPHeaderField: "X-Timezone")
        if consent { r.setValue("yes", forHTTPHeaderField: "X-AI-Consent") }
        r.setValue("application/json", forHTTPHeaderField: "Accept")
        if let json {
            r.httpBody = try JSONEncoder().encode(json)
            r.setValue("application/json", forHTTPHeaderField: "Content-Type")
        }
        return r
    }
    func data(for r: URLRequest) async throws -> Data {
        let data: Data, response: URLResponse
        do { (data, response) = try await session.data(for: r) }
        catch let e as URLError where e.code == .cancelled { throw CancellationError() }
        catch is CancellationError { throw CancellationError() }
        catch { throw APIError.offline }
        let status = (response as? HTTPURLResponse)?.statusCode ?? 0
        guard (200..<300).contains(status) else {
            struct Problem: Decodable { var error: String?; var fields: [String: String]? }
            let p = try? JSONDecoder().decode(Problem.self, from: data)
            throw APIError(status: status, message: p?.error ?? (status == 413 ? "That photo is too large." : "DigiRobe could not answer just now. Please try again."), fields: p?.fields ?? [:])
        }
        return data
    }
    func call<T: Decodable>(_ path: String, method: String? = nil, json: JSON? = nil, as: T.Type = T.self) async throws -> T {
        let d = try await data(for: request("/api/" + path, method: method ?? (json == nil ? "GET" : "POST"), json: json))
        do { return try JSONDecoder().decode(T.self, from: d) }
        catch { throw APIError(status: 200, message: "This version of DigiRobe could not read the answer. Please update the app.") }
    }
    @discardableResult
    func send(_ path: String, method: String? = nil, json: JSON? = nil) async throws -> Data {
        try await data(for: request("/api/" + path, method: method ?? (json == nil ? "GET" : "POST"), json: json))
    }
    /// Uploads a picture and returns the id it is stored under.
    func upload(_ picture: Data, png: Bool) async throws -> String {
        let mark = "digirobe-\(UUID().uuidString)"
        var body = Data()
        body.append(Data("--\(mark)\r\nContent-Disposition: form-data; name=\"file\"; filename=\"photo.\(png ? "png" : "jpg")\"\r\nContent-Type: image/\(png ? "png" : "jpeg")\r\n\r\n".utf8))
        body.append(picture)
        body.append(Data("\r\n--\(mark)--\r\n".utf8))
        var r = try request("/api/images" + (png ? "?trim=1" : ""), method: "POST")
        r.setValue("multipart/form-data; boundary=\(mark)", forHTTPHeaderField: "Content-Type")
        r.httpBody = body
        return try JSONDecoder().decode(Created.self, from: await data(for: r)).id
    }
}

/// Keeps the session token in the keychain, readable only on this phone while it is unlocked.
enum Keychain {
    private static let base: [String: Any] = [kSecClass as String: kSecClassGenericPassword, kSecAttrService as String: "app.digirobe.session", kSecAttrAccount as String: "token"]
    static func read() -> String? {
        var q = base
        q[kSecReturnData as String] = true
        q[kSecMatchLimit as String] = kSecMatchLimitOne
        var out: CFTypeRef?
        guard SecItemCopyMatching(q as CFDictionary, &out) == errSecSuccess, let d = out as? Data else { return nil }
        return String(data: d, encoding: .utf8)
    }
    static func write(_ token: String?) {
        SecItemDelete(base as CFDictionary)
        guard let token else { return }
        var q = base
        q[kSecValueData as String] = Data(token.utf8)
        q[kSecAttrAccessible as String] = kSecAttrAccessibleWhenUnlockedThisDeviceOnly
        SecItemAdd(q as CFDictionary, nil)
    }
}
