import CoreImage
import UIKit
import Vision

/// Works on photos on the phone itself: lifts the garment off its background and guesses what kind it is.
enum Cutout {
    struct Result: @unchecked Sendable { var image: UIImage; var lifted: Bool }

    /// Shrinks a photo and turns it upright.
    static func prepare(_ data: Data, longest: Int = 1600) -> UIImage? { Pictures.shrink(data, to: longest) }

    /// Vision cannot be interrupted, so when it takes too long the app goes on without it.
    static func within<T: Sendable>(_ seconds: Double, else other: T, _ work: @escaping @Sendable () async -> T) async -> T {
        let (answers, box) = AsyncStream.makeStream(of: T.self)
        Task.detached(priority: .userInitiated) { box.yield(await work()) }
        Task.detached { try? await Task.sleep(for: .seconds(seconds)); box.yield(other) }
        for await a in answers { return a }
        return other
    }
    static func lift(_ photo: UIImage) async -> Result {
        await within(20, else: Result(image: photo, lifted: false)) { await cut(photo) }
    }
    /// The kind of garment in the photo, when the phone is fairly sure.
    static func guess(_ photo: UIImage) async -> String? { await within(8, else: nil) { await classify(photo) } }

    private static func cut(_ photo: UIImage) async -> Result {
        await Task.detached(priority: .userInitiated) {
            guard let cg = photo.cgImage else { return Result(image: photo, lifted: false) }
            let request = VNGenerateForegroundInstanceMaskRequest()
            let handler = VNImageRequestHandler(cgImage: cg)
            do {
                try handler.perform([request])
                guard let r = request.results?.first, !r.allInstances.isEmpty else { return Result(image: photo, lifted: false) }
                let buffer = try r.generateMaskedImage(ofInstances: r.allInstances, from: handler, croppedToInstancesExtent: true)
                let ci = CIImage(cvPixelBuffer: buffer)
                // A sliver is a mistake, not a garment.
                guard ci.extent.width > 60, ci.extent.height > 60, let out = CIContext().createCGImage(ci, from: ci.extent) else { return Result(image: photo, lifted: false) }
                return Result(image: UIImage(cgImage: out), lifted: true)
            } catch { return Result(image: photo, lifted: false) }
        }.value
    }

    private static func classify(_ photo: UIImage) async -> String? {
        await Task.detached(priority: .userInitiated) {
            guard let cg = photo.cgImage else { return nil }
            let request = VNClassifyImageRequest()
            try? VNImageRequestHandler(cgImage: cg).perform([request])
            return pick((request.results ?? []).filter { $0.confidence > 0.25 }.map { ($0.identifier, Double($0.confidence)) })
        }.value
    }
    static let kinds: [String: String] = [
        "jeans": "Jeans", "pants": "Trousers", "trousers": "Trousers", "shorts": "Shorts", "skirt": "Skirt", "dress": "Dress", "gown": "Dress", "sari": "Saree", "suit": "Suit", "tuxedo": "Suit",
        "jacket": "Bomber", "denim_jacket": "Denim jacket", "leather_jacket": "Leather jacket", "coat": "Overcoat", "raincoat": "Raincoat", "blazer": "Blazer", "cardigan": "Cardigan", "sweater": "Sweater", "sweatshirt": "Sweatshirt", "hoodie": "Hoodie",
        "shirt": "Shirt", "tshirt": "T-shirt", "t_shirt": "T-shirt", "polo_shirt": "Polo shirt", "blouse": "Blouse", "tank_top": "Tank top",
        "sneaker": "Sneakers", "sneakers": "Sneakers", "boot": "Boots", "boots": "Boots", "sandal": "Sandals", "sandals": "Sandals", "high_heel": "Heels", "high_heels": "Heels", "loafer": "Loafers", "flipflops": "Sandals", "flip_flop": "Sandals", "shoes": "Sneakers",
        "backpack": "Backpack", "handbag": "Crossbody", "purse": "Crossbody", "tote_bag": "Tote", "briefcase": "Briefcase", "belt": "Belt", "scarf": "Scarf", "shawl": "Shawl", "beanie": "Beanie", "hat": "Hat", "cap": "Hat", "baseball_hat": "Hat", "sunhat": "Hat", "fedora": "Hat", "cowboy_hat": "Hat",
        "sunglasses": "Sunglasses", "necktie": "Tie", "jewelry": "Jewellery", "necklace": "Jewellery", "ring": "Jewellery", "earring": "Jewellery", "bracelet": "Jewellery", "watch": "Watch", "wristwatch": "Watch",
    ]
    /// General labels, used only when nothing more exact was seen.
    private static let vague: Set<String> = ["shoes", "hat", "jacket", "shirt", "pants", "jewelry", "handbag"]
    static func pick(_ seen: [(String, Double)]) -> String? {
        let hits = seen.filter { kinds[$0.0] != nil }
        let best = hits.filter { !vague.contains($0.0) }.max { $0.1 < $1.1 } ?? hits.max { $0.1 < $1.1 }
        return best.flatMap { kinds[$0.0] }
    }
}
