import Foundation

/// Lays an outfit out like a flat-lay photo on a 4:5 canvas. The same plan as the website's, so an outfit looks the same in both.
enum FlatLayout {
    private typealias Spot = (x: Double, y: Double, w: Double)
    private static let base: [String: [String: Spot]] = [
        "onepiece": ["onepiece": (0.37, 0.38, 0.46), "outer": (0.72, 0.3, 0.42), "mid": (0.72, 0.3, 0.4), "bottom": (0.77, 0.6, 0.2), "shoes": (0.31, 0.86, 0.3), "bag": (0.78, 0.76, 0.24), "watch": (0.9, 0.5, 0.07)],
        "two": ["top": (0.33, 0.3, 0.52), "mid": (0.33, 0.3, 0.52), "bottom": (0.71, 0.45, 0.31), "shoes": (0.3, 0.77, 0.36), "bag": (0.72, 0.85, 0.22), "watch": (0.92, 0.72, 0.07)],
        "three": ["outer": (0.29, 0.29, 0.5), "mid": (0.29, 0.29, 0.48), "top": (0.72, 0.21, 0.37), "bottom": (0.72, 0.62, 0.26), "shoes": (0.27, 0.8, 0.34), "bag": (0.47, 0.6, 0.17), "watch": (0.92, 0.5, 0.06)],
        "four": ["outer": (0.27, 0.27, 0.47), "mid": (0.72, 0.19, 0.36), "top": (0.4, 0.61, 0.28), "bottom": (0.75, 0.61, 0.24), "shoes": (0.24, 0.86, 0.32), "bag": (0.12, 0.62, 0.17), "watch": (0.93, 0.5, 0.06)],
    ]
    private static let extras: [String: [Spot]] = [
        "onepiece": [(0.63, 0.88, 0.2), (0.88, 0.92, 0.16), (0.12, 0.7, 0.15)],
        "two": [(0.55, 0.9, 0.19), (0.1, 0.92, 0.15), (0.55, 0.62, 0.13)],
        "three": [(0.52, 0.86, 0.17), (0.5, 0.42, 0.13), (0.9, 0.92, 0.14)],
        "four": [(0.5, 0.88, 0.17), (0.9, 0.92, 0.14), (0.54, 0.4, 0.12)],
    ]
    static func arrange(_ pieces: [(id: String, subtype: String)], slot: (String) -> String) -> [Placed] {
        let slots = pieces.map { slot($0.subtype) }
        let layers = slots.filter { ["top", "mid", "outer"].contains($0) }.count
        let plan = slots.contains("onepiece") ? "onepiece" : layers >= 3 ? "four" : layers == 2 || slots.contains("outer") ? "three" : "two"
        var used = Set<String>(), extra = 0, out: [Placed] = []
        for (i, p) in pieces.enumerated() {
            let s = slots[i]
            let spot: Spot
            if !used.contains(s), let b = base[plan]?[s] { spot = b } else { spot = extras[plan]![extra % 3]; extra += 1 }
            used.insert(s)
            let k = p.subtype == "Tie" ? 0.45 : ["Backpack", "Nehru jacket"].contains(p.subtype) ? 0.76 : ["Scarf", "Boots"].contains(p.subtype) ? 0.85 : 1
            out.append(Placed(itemId: p.id, x: spot.x, y: spot.y, w: spot.w * k, rotation: 0, z: i))
        }
        return out
    }
    /// Where a newly added piece should land on a canvas that already has some.
    static func landing(slot: String, taken: Int) -> (x: Double, y: Double, w: Double) {
        let s = slot == "outer" ? base["three"]!["outer"]! : base["two"]![slot] ?? extras["two"]![taken % 3], j = Double(taken % 4) * 0.012
        return (s.x + j, s.y + j, s.w)
    }
}
