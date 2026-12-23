import Foundation

/// The server's answers. Field names match the JSON, so there is no mapping to keep in step.
struct Garment: Codable, Identifiable, Hashable {
    var id: String
    var name: String
    var category: String
    var subtype: String
    var colorName: String
    var colorHex: String
    var accents: [String]
    var brand: String
    var material: String
    var pattern: String
    var fit: String
    var formality: Int
    var warmth: Int
    var seasons: [String]
    var notes: String
    var imageId: String?
    var size: String
    var price: Int?
    var purchasedOn: String?
    var priorWears: Int
    var favourite: Bool
    var status: String
    var createdAt: String
    var wears: Int
    var lastWorn: String?
    var image: String
}
struct Placed: Codable, Hashable, Identifiable {
    var itemId: String
    /// Centre and width as a share of the canvas, so a layout fits any size.
    var x: Double
    var y: Double
    var w: Double
    var rotation: Double
    var z: Int
    var id: String { itemId }
}
struct Look: Codable, Identifiable, Hashable {
    var id: String
    var name: String
    var notes: String
    var occasions: [String]
    var tags: [String]
    var background: String
    var favourite: Bool
    var source: String
    var createdAt: String
    var collectionIds: [String]
    var wornCount: Int
    var lastWorn: String?
    var pieces: [Placed]
}
struct DayWeather: Codable, Hashable {
    var high: Double
    var low: Double
    var code: Int
    var rain: Double
    var source: String
    var isEstimate: Bool { source == "estimate" }
}
struct Entry: Codable, Identifiable, Hashable {
    var id: String
    var day: String
    var outfitId: String?
    var outfitName: String
    var itemIds: [String]
    var occasion: String
    var notes: String
    var status: String
    var weather: DayWeather?
}
struct NamedThing: Codable, Identifiable, Hashable { var id: String; var name: String }
struct Profile: Codable, Hashable {
    var aesthetics: [String]
    var lovedColors: [String]
    var avoidedColors: [String]
    var fits: [String]
    var occasions: [String]
    var about: String
    var repeatDays: Int
    var currency: String
    var units: String
    var place: String?
    var latitude: Double?
    var longitude: Double?
    var aiConsent: Bool?
    var onboarded: Bool
}
struct Account: Codable, Hashable { var name: String; var email: String; var isDemo: Bool }
struct Services: Codable, Hashable { var model: Bool }
struct Vocabulary: Codable, Hashable {
    struct Subtype: Codable, Hashable { var name: String; var category: String; var slot: String; var formality: Int; var warmth: Int }
    struct Swatch: Codable, Hashable { var name: String; var hex: String }
    struct Aesthetic: Codable, Hashable { var name: String; var line: String }
    var categories: [String]
    var subtypes: [Subtype]
    var colors: [Swatch]
    var seasons: [String]
    var patterns: [String]
    var fits: [String]
    var materials: [String]
    var occasions: [String]
    var aesthetics: [Aesthetic]
    var currencies: [String]
    func subtype(_ name: String) -> Subtype? { subtypes.first { $0.name == name } }
}
struct AppState: Codable {
    var user: Account
    var today: String
    var items: [Garment]
    var looks: [Look]
    var collections: [NamedThing]
    var entries: [Entry]
    var profile: Profile
    var weather: [String: DayWeather]
    var services: Services
    var vocabulary: Vocabulary
}

struct Idea: Codable, Hashable, Identifiable {
    var title: String
    var itemIds: [String]
    var why: [String]
    var occasion: String
    var id: String { itemIds.sorted().joined(separator: "+") }
}
struct Verdict: Codable, Hashable {
    struct Near: Codable, Hashable { var id: String; var name: String; var close: Bool }
    struct Combo: Codable, Hashable { var title: String; var itemIds: [String] }
    struct Reason: Codable, Hashable { var good: Bool; var text: String }
    struct PerWear: Codable, Hashable { var wears: Int; var amount: Int }
    var verdict: String
    var score: Int
    var newOutfits: Int
    var duplicates: [Near]
    var combos: [Combo]
    var fillsGap: String?
    var costPerWear: PerWear?
    var reasons: [Reason]
}
struct Wish: Codable, Hashable, Identifiable {
    var id: String
    var name: String
    var category: String
    var subtype: String
    var colorName: String
    var colorHex: String
    var accents: [String]
    var brand: String
    var material: String
    var pattern: String
    var fit: String
    var formality: Int
    var warmth: Int
    var seasons: [String]
    var notes: String
    var price: Int?
    var url: String
    var status: String
    var image: String
    var result: Verdict
}
struct Gap: Codable, Hashable { struct Hint: Codable, Hashable { var name: String; var subtype: String; var color: String }; var key: String; var title: String; var why: String; var suggestion: Hint }
struct Pin: Codable, Hashable, Identifiable { var id: String; var image: String?; var colorHex: String?; var note: String }
struct Board: Codable, Hashable, Identifiable { var id: String; var name: String; var pins: [Pin] }
struct ChatHead: Codable, Hashable, Identifiable { var id: String; var title: String }
struct Learned: Codable, Hashable { var likes: Int; var dislikes: Int; var colors: [String]; var notColors: [String]; var types: [String]; var notTypes: [String] }
struct Stats: Codable, Hashable {
    struct Share: Codable, Hashable { var name: String; var n: Int; var hex: String? }
    struct Cost: Codable, Hashable { var itemId: String; var cost: Int }
    struct Week: Codable, Hashable { var from: String; var to: String; var n: Int }
    var total: Int
    var unpriced: Int
    var paid: Int
    var value: Int
    var average: Int?
    var active: Double
    var categories: [Share]
    var colors: [Share]
    var perWear: [Cost]
    var costly: [Cost]
    var most: [String]
    var resting: [String]
    var weekly: [Week]
}
struct Insights: Codable {
    struct Reaction: Codable, Hashable { var signature: String; var verdict: Int }
    var ideas: [Idea]
    var wishes: [Wish]
    var gaps: [Gap]
    var duplicates: [[String]]
    var boards: [Board]
    var chats: [ChatHead]
    var reactions: [Reaction]
    var learned: Learned
    var stats: Stats
}

struct ChatMessage: Codable, Hashable, Identifiable {
    struct Payload: Codable, Hashable {
        struct Purchase: Codable, Hashable { var name: String; var subtype: String; var color: String; var why: String }
        var engine: String
        var note: String?
        var outfits: [Idea]
        var purchases: [Purchase]
    }
    var id: String
    var role: String
    var content: String
    var payload: Payload?
}
struct ChatAnswer: Codable { var chatId: String; var message: ChatMessage }
struct Tags: Codable {
    var by: String
    var note: String?
    var name: String?
    var subtype: String?
    var colorName: String
    var colorHex: String
    var accents: [String]
    var pattern: String?
    var material: String?
    var fit: String?
    var brand: String?
    var formality: Int?
    var warmth: Int?
    var seasons: [String]?
}
struct Place: Codable, Hashable, Identifiable { var label: String; var latitude: Double; var longitude: Double; var id: String { "\(latitude),\(longitude)" } }
struct Created: Codable { var id: String }
