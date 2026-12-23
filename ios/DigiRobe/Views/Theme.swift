import SwiftUI

/// The website's palette: gallery wall, paper, ink, and tailor's chalk for whatever is active.
enum Ink {
    static let wall = Color(hex: "#eaedee"), tile = Color(hex: "#f4f6f6"), paper = Color(hex: "#fdfdfd"), ink = Color(hex: "#14161b"), soft = Color(hex: "#565c68"), faint = Color(hex: "#6b717d"), line = Color(hex: "#d5dadd")
    static let chalk = Color(hex: "#2b3fd0"), chalkSoft = Color(hex: "#e2e6fb"), good = Color(hex: "#20704a"), warn = Color(hex: "#7d5200"), warnSoft = Color(hex: "#fbf0d9"), bad = Color(hex: "#b3261e")
}
extension Color {
    init(hex: String) {
        let v = UInt64(hex.dropFirst(hex.hasPrefix("#") ? 1 : 0), radix: 16) ?? 0x94979c
        self.init(.sRGB, red: Double((v >> 16) & 255) / 255, green: Double((v >> 8) & 255) / 255, blue: Double(v & 255) / 255)
    }
}
extension Font {
    static func display(_ size: CGFloat, _ style: Font.TextStyle = .largeTitle) -> Font { .custom("DRDisplay-Regular", size: size, relativeTo: style) }
    static func text(_ size: CGFloat = 16, _ weight: Font.Weight = .regular, _ style: Font.TextStyle = .body) -> Font {
        .custom(weight == .semibold || weight == .bold ? "DRText-SemiBold" : weight == .medium ? "DRText-Medium" : "DRText-Regular", size: size, relativeTo: style)
    }
    static let note = text(13.5, .regular, .footnote)
    static let head = text(17, .semibold, .headline)
}

struct InkButton: ButtonStyle {
    enum Look { case solid, line, quiet, danger }
    var look: Look = .solid
    var wide = false
    @Environment(\.isEnabled) private var on
    func makeBody(configuration c: Configuration) -> some View {
        c.label.font(.text(15.5, .medium, .callout)).lineLimit(1).minimumScaleFactor(0.8)
            .frame(maxWidth: wide ? .infinity : nil, minHeight: 28)
            .padding(.horizontal, look == .quiet ? 6 : 16).padding(.vertical, 8)
            .foregroundStyle(look == .solid ? Ink.paper : look == .danger ? Ink.bad : Ink.ink)
            .background(look == .solid ? Ink.ink : look == .quiet ? .clear : Ink.paper, in: .rect(cornerRadius: 5))
            .overlay { if look == .line || look == .danger { RoundedRectangle(cornerRadius: 5).strokeBorder(look == .danger ? Ink.bad.opacity(0.4) : Ink.ink.opacity(0.22)) } }
            .opacity(on ? (c.isPressed ? 0.7 : 1) : 0.4)
            .contentShape(.rect)
    }
}
extension ButtonStyle where Self == InkButton {
    static var ink: InkButton { InkButton() }
    static var line: InkButton { InkButton(look: .line) }
    static var quiet: InkButton { InkButton(look: .quiet) }
    static var danger: InkButton { InkButton(look: .danger) }
    static func ink(wide: Bool) -> InkButton { InkButton(wide: wide) }
    static func line(wide: Bool) -> InkButton { InkButton(look: .line, wide: wide) }
}

/// The running stitch that marks what is active.
struct Stitch: View {
    var body: some View { Rectangle().fill(.clear).frame(height: 1.5).overlay { GeometryReader { g in Path { p in p.move(to: .init(x: 0, y: 0.75)); p.addLine(to: .init(x: g.size.width, y: 0.75)) }.stroke(Ink.chalk, style: .init(lineWidth: 1.5, dash: [5.4, 3.6])) } }.accessibilityHidden(true) }
}
struct Chip: View {
    var text: String
    var on: Bool
    var action: () -> Void
    var body: some View {
        Button { action(); UISelectionFeedbackGenerator().selectionChanged() } label: {
            Text(text).font(.text(14.5, on ? .medium : .regular, .subheadline)).lineLimit(1).padding(.horizontal, 14).frame(minHeight: 36)
                .foregroundStyle(on ? Ink.paper : Ink.ink).background(on ? Ink.ink : Ink.paper, in: .capsule).overlay { if !on { Capsule().strokeBorder(Ink.line) } }
        }.buttonStyle(.plain).accessibilityAddTraits(on ? .isSelected : [])
    }
}
/// Chips that wrap onto as many rows as they need.
struct Flow: Layout {
    var spacing: CGFloat = 8
    private func rows(_ width: CGFloat, _ subviews: Subviews) -> (points: [CGPoint], size: CGSize) {
        var x: CGFloat = 0, y: CGFloat = 0, row: CGFloat = 0, widest: CGFloat = 0, out: [CGPoint] = []
        for s in subviews {
            let z = s.sizeThatFits(.init(width: width, height: nil))
            if x > 0, x + z.width > width { x = 0; y += row + spacing; row = 0 }
            out.append(.init(x: x, y: y))
            x += z.width + spacing; row = max(row, z.height); widest = max(widest, x - spacing)
        }
        return (out, .init(width: widest, height: y + row))
    }
    func sizeThatFits(proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) -> CGSize { let r = rows(proposal.width ?? 340, subviews).size; return .init(width: proposal.width ?? r.width, height: r.height) }
    func placeSubviews(in b: CGRect, proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) {
        for (s, p) in zip(subviews, rows(b.width, subviews).points) { s.place(at: .init(x: b.minX + p.x, y: b.minY + p.y), proposal: .init(width: b.width, height: nil)) }
    }
}
struct ChipPicker: View {
    var all: [String]
    @Binding var chosen: [String]
    var body: some View { Flow { ForEach(all, id: \.self) { v in Chip(text: v, on: chosen.contains(v)) { chosen.toggle(v) } } } }
}
extension Array where Element: Equatable {
    mutating func toggle(_ v: Element) { if let i = firstIndex(of: v) { remove(at: i) } else { append(v) } }
}
struct SectionHead: View {
    var title: String
    var link: String? = nil
    var action: (() -> Void)? = nil
    var body: some View {
        HStack(alignment: .firstTextBaseline) {
            Text(title).font(.head).accessibilityAddTraits(.isHeader)
            Spacer()
            if let link, let action { Button(link, action: action).font(.text(14.5, .regular, .subheadline)).foregroundStyle(Ink.soft).frame(minHeight: 32) }
        }
    }
}
struct BigTitle: View {
    var text: String
    var sub: String? = nil
    var body: some View {
        VStack(alignment: .leading, spacing: 6) {
            Text(text).font(.display(40)).tracking(-0.8).fixedSize(horizontal: false, vertical: true).accessibilityAddTraits(.isHeader)
            if let sub { Text(sub).font(.text()).foregroundStyle(Ink.soft) }
        }.frame(maxWidth: .infinity, alignment: .leading)
    }
}
struct Blank<Action: View>: View {
    var icon = "hanger"
    var title: String
    var text: String
    @ViewBuilder var action: Action
    var body: some View {
        VStack(spacing: 12) {
            Image(systemName: icon).font(.system(size: 34, weight: .ultraLight)).foregroundStyle(Ink.soft).accessibilityHidden(true)
            Text(title).font(.display(26, .title)).multilineTextAlignment(.center)
            Text(text).font(.text()).foregroundStyle(Ink.soft).multilineTextAlignment(.center).fixedSize(horizontal: false, vertical: true)
            action.padding(.top, 6)
        }.padding(26).frame(maxWidth: .infinity).background(Ink.tile, in: .rect(cornerRadius: 8))
    }
}
struct Notice: View {
    var text: String
    var warn = false
    var body: some View { Text(text).font(.text(14.5, .regular, .subheadline)).foregroundStyle(warn ? Ink.warn : Ink.soft).fixedSize(horizontal: false, vertical: true).frame(maxWidth: .infinity, alignment: .leading).padding(14).background(warn ? Ink.warnSoft : Ink.tile, in: .rect(cornerRadius: 6)) }
}
struct Labeled<C: View>: View {
    var label: String
    var hint: String? = nil
    var error: String? = nil
    @ViewBuilder var content: C
    var body: some View {
        VStack(alignment: .leading, spacing: 7) {
            Text(label).font(.text(14, .medium, .subheadline))
            content
            if let t = error ?? hint { Text(t).font(.note).foregroundStyle(error == nil ? Ink.faint : Ink.bad).fixedSize(horizontal: false, vertical: true) }
        }.frame(maxWidth: .infinity, alignment: .leading)
    }
}
struct BoxField: ViewModifier {
    var bad = false
    func body(content: Content) -> some View { content.font(.text()).padding(.horizontal, 12).frame(minHeight: 46).background(Ink.paper, in: .rect(cornerRadius: 5)).overlay { RoundedRectangle(cornerRadius: 5).strokeBorder(bad ? Ink.bad : Ink.line) } }
}
extension View {
    func boxed(bad: Bool = false) -> some View { modifier(BoxField(bad: bad)) }
    func page() -> some View { frame(maxWidth: .infinity, maxHeight: .infinity).background(Ink.wall.ignoresSafeArea()).foregroundStyle(Ink.ink).toolbarBackground(Ink.wall, for: .navigationBar).toolbarColorScheme(.light, for: .navigationBar) }
    func card(_ pad: CGFloat = 16) -> some View { padding(pad).frame(maxWidth: .infinity, alignment: .leading).background(Ink.paper, in: .rect(cornerRadius: 8)) }
    /// A bar at the foot of a sheet that holds its main action.
    func footer<F: View>(@ViewBuilder _ f: () -> F) -> some View { let bar = f(); return safeAreaInset(edge: .bottom) { bar.padding(.horizontal, 20).padding(.vertical, 12).frame(maxWidth: .infinity).background(Ink.wall.shadow(.drop(color: .black.opacity(0.06), radius: 8, y: -2))) } }
}

/// A button that shows it is working and cannot be pressed twice.
struct WorkButton<L: View>: View {
    var action: () async -> Void
    @ViewBuilder var label: L
    @State private var busy = false
    var body: some View {
        Button { guard !busy else { return }; busy = true; Task { await action(); busy = false } } label: { ZStack { label.opacity(busy ? 0 : 1); if busy { ProgressView().controlSize(.small) } } }.disabled(busy)
    }
}
extension WorkButton where L == Text { init(_ title: String, action: @escaping () async -> Void) { self.init(action: action) { Text(title) } } }

enum Ground {
    static let all: [(key: String, name: String, hex: String)] = [("wall", "Gallery", "#f4f6f6"), ("white", "White", "#ffffff"), ("sand", "Sand", "#e9e1d3"), ("blush", "Blush", "#efdcd9"), ("sage", "Sage", "#d9e0d3"), ("sky", "Sky", "#d7e2ec"), ("slate", "Slate", "#8b939d"), ("ink", "Ink", "#23262e"), ("grid", "Cutting mat", "#e7eded")]
    static func color(_ key: String) -> Color { Color(hex: all.first { $0.key == key }?.hex ?? "#f4f6f6") }
}
struct GroundView: View {
    var key: String
    var body: some View {
        Ground.color(key).overlay {
            if key == "grid" { Canvas { c, s in
                var p = Path()
                for i in 1..<12 { let x = s.width * CGFloat(i) / 12; p.move(to: .init(x: x, y: 0)); p.addLine(to: .init(x: x, y: s.height)) }
                for i in 1..<15 { let y = s.height * CGFloat(i) / 15; p.move(to: .init(x: 0, y: y)); p.addLine(to: .init(x: s.width, y: y)) }
                c.stroke(p, with: .color(Color(hex: "#cfd8da")), lineWidth: 0.7)
            } }
        }
    }
}
/// An outfit drawn from its layout on a 4:5 ground.
struct Flatlay: View {
    @Environment(AppModel.self) private var app
    var pieces: [Placed]
    var ground = "wall"
    var label: String
    var pixels = 420
    var body: some View {
        GroundView(key: ground).aspectRatio(0.8, contentMode: .fit)
            .overlay { GeometryReader { g in
                ForEach(pieces.filter { app.index[$0.itemId] != nil }) { p in
                    if let item = app.index[p.itemId] {
                        RemotePicture(path: item.image, pixels: pixels)
                            .frame(width: p.w * g.size.width).frame(maxHeight: g.size.height)
                            .fixedSize(horizontal: false, vertical: true)
                            .shadow(color: .black.opacity(0.13), radius: 4, y: 3)
                            .rotationEffect(.degrees(p.rotation)).position(x: p.x * g.size.width, y: p.y * g.size.height).zIndex(Double(p.z))
                    }
                }
            } }
            .clipShape(.rect(cornerRadius: 6)).accessibilityElement(children: .ignore).accessibilityLabel(label).accessibilityAddTraits(.isImage)
    }
}
struct EntryArt: View {
    @Environment(AppModel.self) private var app
    var entry: Entry
    var body: some View {
        // A day already worn shows what was worn, even if the outfit has changed since.
        if let l = app.look(entry.outfitId), Set(l.pieces.map(\.itemId)) == Set(entry.itemIds) { Flatlay(pieces: l.pieces, ground: l.background, label: entry.outfitName) }
        else { Flatlay(pieces: app.arrange(entry.itemIds), label: entry.outfitName) }
    }
}
struct Thumb: View {
    var path: String
    var size: CGFloat = 52
    var body: some View { RemotePicture(path: path, pixels: Int(size * 3)).padding(size * 0.08).frame(width: size, height: size).background(Ink.tile, in: .rect(cornerRadius: 5)) }
}
struct WeatherLine: View {
    @Environment(AppModel.self) private var app
    var w: DayWeather
    var words = false
    static func describe(_ code: Int) -> (icon: String, text: String) {
        switch code {
        case 0: ("sun.max", "Clear")
        case 1, 2: ("cloud.sun", "Partly cloudy")
        case 3: ("cloud", "Overcast")
        case 4...48: ("cloud.fog", "Fog")
        case 71...77, 85, 86: ("cloud.snow", "Snow")
        case 95...: ("cloud.bolt.rain", "Storms")
        case 49..<60: ("cloud.drizzle", "Drizzle")
        default: ("cloud.rain", "Rain")
        }
    }
    var body: some View {
        let d = Self.describe(w.code)
        HStack(spacing: 5) {
            Image(systemName: d.icon).imageScale(.small)
            Text("\(w.isEstimate ? "~" : "")\(app.temperature(w.high)) / \(app.temperature(w.low))").monospacedDigit()
            if words { Text(d.text).foregroundStyle(Ink.ink) }
        }.foregroundStyle(Ink.soft).lineLimit(1).accessibilityElement(children: .ignore)
            .accessibilityLabel("\(w.isEstimate ? "Seasonal estimate" : "Forecast"): \(d.text), \(app.temperature(w.high)) to \(app.temperature(w.low))")
    }
}
