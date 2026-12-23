import SwiftUI
import ImageIO

/// Loads, shrinks and keeps pictures. Copies live in the app's cache folder and are wiped on sign-out.
actor Pictures {
    static let shared = Pictures()
    private let memory: NSCache<NSString, UIImage> = { let c = NSCache<NSString, UIImage>(); c.totalCostLimit = 120 << 20; return c }()
    private var running: [String: Task<Data, Error>] = [:]
    private var api: API?
    private let folder: URL = {
        let u = FileManager.default.urls(for: .cachesDirectory, in: .userDomainMask)[0].appendingPathComponent("pictures", isDirectory: true)
        try? FileManager.default.createDirectory(at: u, withIntermediateDirectories: true)
        return u
    }()
    func use(_ api: API) { self.api = api }
    private func file(_ path: String) -> URL { folder.appendingPathComponent(path.map { $0.isLetter || $0.isNumber ? String($0) : "_" }.joined()) }

    private func bytes(_ path: String) async throws -> Data {
        let f = file(path)
        if let d = try? Data(contentsOf: f) { return d }
        if let t = running[path] { return try await t.value }
        guard let api else { throw APIError.offline }
        let t = Task { try await api.data(for: api.request(path)) }
        running[path] = t
        defer { running[path] = nil }
        let d = try await t.value
        try? d.write(to: f, options: [.atomic, .completeFileProtectionUnlessOpen])
        return d
    }
    func image(_ path: String, pixels: Int) async throws -> UIImage {
        let key = "\(path)@\(pixels)" as NSString
        if let hit = memory.object(forKey: key) { return hit }
        let d = try await bytes(path)
        guard let img = Self.shrink(d, to: pixels) else { throw APIError(status: 0, message: "That picture could not be read.") }
        memory.setObject(img, forKey: key, cost: Int(img.size.width * img.size.height * img.scale * img.scale) * 4)
        return img
    }
    func wipe() {
        memory.removeAllObjects()
        running.values.forEach { $0.cancel() }
        running = [:]
        try? FileManager.default.removeItem(at: folder)
        try? FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
    }
    static func shrink(_ data: Data, to pixels: Int) -> UIImage? {
        guard let src = CGImageSourceCreateWithData(data as CFData, [kCGImageSourceShouldCache: false] as CFDictionary) else { return nil }
        let o: [CFString: Any] = [kCGImageSourceCreateThumbnailFromImageAlways: true, kCGImageSourceCreateThumbnailWithTransform: true, kCGImageSourceShouldCacheImmediately: true, kCGImageSourceThumbnailMaxPixelSize: pixels]
        return CGImageSourceCreateThumbnailAtIndex(src, 0, o as CFDictionary).map { UIImage(cgImage: $0) }
    }
}

/// A picture from the service, fitted into whatever space it is given.
struct RemotePicture: View {
    let path: String
    var pixels = 480
    @State private var image: UIImage?
    @State private var failed = false
    var body: some View {
        ZStack {
            if let image { Image(uiImage: image).resizable().scaledToFit().transition(.opacity) }
            else if failed || path.hasSuffix(".svg") { Image(systemName: "hanger").font(.system(size: 22, weight: .light)).foregroundStyle(Ink.faint) }
            else { Color.clear }
        }
        .task(id: path) {
            guard !path.hasSuffix(".svg") else { return }
            failed = false
            do {
                let img = try await Pictures.shared.image(path, pixels: pixels)
                withAnimation(.easeOut(duration: 0.2)) { image = img }
            } catch is CancellationError {} catch { failed = true }
        }
    }
}
