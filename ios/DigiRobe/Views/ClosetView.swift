import SwiftUI

struct GarmentTile: View {
    var g: Garment
    var body: some View {
        VStack(alignment: .leading, spacing: 7) {
            Color.clear.aspectRatio(0.86, contentMode: .fit).overlay { RemotePicture(path: g.image).padding(12) }.background(Ink.tile, in: .rect(cornerRadius: 6))
                .overlay(alignment: .topTrailing) { if g.favourite { Image(systemName: "heart.fill").font(.system(size: 13)).foregroundStyle(Ink.chalk).padding(9) } }
                .overlay(alignment: .bottomLeading) { if g.status != "available" { Text(g.status == "laundry" ? "In the laundry" : "Archived").font(.text(11.5, .medium, .caption2)).padding(.horizontal, 7).padding(.vertical, 3).background(Ink.paper, in: .capsule).padding(7) } }
            VStack(alignment: .leading, spacing: 1) { Text(g.name).font(.text(14.5, .medium, .subheadline)).lineLimit(1); Text(g.brand.isEmpty ? g.subtype : g.brand).font(.note).foregroundStyle(Ink.faint).lineLimit(1) }
        }.contentShape(.rect).accessibilityElement(children: .ignore).accessibilityLabel("\(g.name)\(g.brand.isEmpty ? "" : ", \(g.brand)")\(g.favourite ? ", favourite" : "")").accessibilityAddTraits(.isButton)
    }
}
struct ClosetFilter: Equatable {
    enum Sort: String, CaseIterable, Identifiable { case newest = "Newest", name = "Name", most = "Most worn", least = "Least worn", cost = "Cost per wear", price = "Price"; var id: String { rawValue } }
    var text = "", category = "All", colour = "", season = "", favourites = false, status = "", sort = Sort.newest
    var narrowed: Bool { !colour.isEmpty || !season.isEmpty || favourites || !status.isEmpty }
    func apply(_ all: [Garment]) -> [Garment] {
        let words = text.lowercased().split(separator: " ")
        let hits = all.filter { g in
            (category == "All" || g.category == category) && (colour.isEmpty || g.colorName == colour) && (season.isEmpty || g.seasons.contains(season)) && (!favourites || g.favourite)
                && (status.isEmpty ? g.status != "archived" : g.status == status)
                && words.allSatisfy { "\(g.name) \(g.brand) \(g.subtype) \(g.category) \(g.colorName) \(g.material) \(g.pattern) \(g.notes)".lowercased().contains($0) }
        }
        func perWear(_ g: Garment) -> Double { g.price.map { Double($0) / Double(max(1, g.wears)) } ?? .infinity }
        switch sort {
        case .newest: return hits
        case .name: return hits.sorted { $0.name.localizedCaseInsensitiveCompare($1.name) == .orderedAscending }
        case .most: return hits.sorted { $0.wears > $1.wears }
        case .least: return hits.sorted { $0.wears < $1.wears }
        case .cost: return hits.sorted { perWear($0) < perWear($1) }
        case .price: return hits.sorted { ($0.price ?? -1) > ($1.price ?? -1) }
        }
    }
}
struct ClosetView: View {
    @Environment(AppModel.self) private var app
    @State private var f = ClosetFilter()
    @State private var add = false
    @State private var open: Garment?
    var body: some View {
        let shown = f.apply(app.items)
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: 16) {
                    ScrollView(.horizontal, showsIndicators: false) { HStack { ForEach(["All"] + app.words.categories.filter { c in app.items.contains { $0.category == c } }, id: \.self) { c in Chip(text: c, on: f.category == c) { withAnimation { f.category = c } } } }.padding(.horizontal, 20) }.padding(.horizontal, -20)
                    if app.items.isEmpty { Blank(title: "An empty rail", text: "Photograph a few pieces you wear often. The background comes off on your phone.") { Button("Add pieces") { add = true }.buttonStyle(.ink) } }
                    else if shown.isEmpty { Blank(icon: "magnifyingglass", title: "Nothing matches", text: "Try fewer words or clear the filters.") { Button("Clear filters") { f = ClosetFilter() }.buttonStyle(.line) } }
                    else {
                        Text("\(shown.count) piece\(shown.count == 1 ? "" : "s")").font(.note).foregroundStyle(Ink.faint)
                        LazyVGrid(columns: [.init(.adaptive(minimum: 150), spacing: 14)], spacing: 20) {
                            ForEach(shown) { g in
                                Button { open = g } label: { GarmentTile(g: g) }.buttonStyle(.plain)
                                    .contextMenu {
                                        Button(g.favourite ? "Remove from favourites" : "Favourite", systemImage: g.favourite ? "heart.slash" : "heart") { Task { await app.patch("items/\(g.id)", ["favourite": .bool(!g.favourite)]) } }
                                        Button("Style it", systemImage: "sparkles") { app.ask = "Style my \(g.name.lowercased()) three ways"; app.tab = .stylist }
                                        Button(g.status == "laundry" ? "Back from the laundry" : "In the laundry", systemImage: "washer") { Task { await app.patch("items/\(g.id)", ["status": g.status == "laundry" ? "available" : "laundry"]) } }
                                    }
                            }
                        }
                    }
                }.padding(.horizontal, 20).padding(.bottom, 30)
            }
            .refreshable { await app.reload() }
            .page()
            .navigationTitle("My closet")
            .searchable(text: $f.text, placement: .navigationBarDrawer(displayMode: .always), prompt: "Name, colour, brand or fabric")
            .toolbar {
                ToolbarItem(placement: .topBarTrailing) {
                    Menu {
                        Picker("Sort by", selection: $f.sort) { ForEach(ClosetFilter.Sort.allCases) { Text($0.rawValue).tag($0) } }.pickerStyle(.menu)
                        Picker("Colour", selection: $f.colour) { Text("Any colour").tag(""); ForEach(app.words.colors.filter { c in app.items.contains { $0.colorName == c.name } }, id: \.name) { Text($0.name).tag($0.name) } }.pickerStyle(.menu)
                        Picker("Season", selection: $f.season) { Text("Any season").tag(""); ForEach(app.words.seasons, id: \.self) { Text($0).tag($0) } }.pickerStyle(.menu)
                        Picker("Show", selection: $f.status) { Text("Everything in use").tag(""); Text("Ready to wear").tag("available"); Text("In the laundry").tag("laundry"); Text("Archived").tag("archived") }.pickerStyle(.menu)
                        Toggle("Favourites only", isOn: $f.favourites)
                        if f.narrowed { Button("Clear filters", role: .destructive) { f = ClosetFilter(text: f.text, category: f.category, sort: f.sort) } }
                    } label: { Image(systemName: f.narrowed ? "line.3.horizontal.decrease.circle.fill" : "line.3.horizontal.decrease") }.accessibilityLabel("Sort and filter")
                }
                ToolbarItem(placement: .topBarTrailing) { Button { add = true } label: { Image(systemName: "plus") }.accessibilityLabel("Add pieces").accessibilityIdentifier("add-pieces") }
            }
        }
        .sheet(item: $open) { ItemSheet(id: $0.id) }
        .fullScreenCover(isPresented: $add) { AddPieces() }
    }
}

struct ItemSheet: View {
    @Environment(AppModel.self) private var app
    @Environment(\.dismiss) private var dismiss
    var id: String
    @State private var edit = false
    @State private var leaving = false
    @State private var logging = false
    @State private var wornOn = Date()
    var body: some View {
        NavigationStack {
            if let g = app.index[id] { page(g) } else { ProgressView().page() }
        }
        .sheet(isPresented: $edit) { if let g = app.index[id] { EditItem(item: g) } }
        .sheet(isPresented: $logging) { LogWear(id: id) }
    }
    private func page(_ g: Garment) -> some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 20) {
                Color.clear.aspectRatio(1, contentMode: .fit).overlay { RemotePicture(path: g.image, pixels: 1200).padding(20) }.background(Ink.tile, in: .rect(cornerRadius: 8)).accessibilityLabel(g.name)
                BigTitle(text: g.name, sub: [g.brand, g.subtype, g.size.isEmpty ? "" : "Size \(g.size)"].filter { !$0.isEmpty }.joined(separator: " · "))
                HStack {
                    Figure(value: "\(g.wears)", label: g.wears == 1 ? "Wear" : "Wears")
                    Figure(value: g.price == nil ? "–" : Money.text(g.price! / max(1, g.wears), app.currency), label: "Per wear")
                    Figure(value: g.lastWorn.map { Days.format($0, "dMMM") } ?? "–", label: "Last worn")
                }
                HStack(spacing: 8) {
                    Button { dismiss(); app.ask = "Style my \(g.name.lowercased()) three ways"; app.tab = .stylist } label: { Label("Style it", systemImage: "sparkles") }.buttonStyle(.ink)
                    Button { logging = true } label: { Label("I wore it", systemImage: "checkmark") }.buttonStyle(.line)
                    WorkButton(action: { await app.patch("items/\(g.id)", ["favourite": .bool(!g.favourite)]) }) { Image(systemName: g.favourite ? "heart.fill" : "heart") }.buttonStyle(.line).accessibilityLabel(g.favourite ? "Remove from favourites" : "Favourite")
                }
                Labeled(label: "Where it is") {
                    Picker("Where it is", selection: Binding(get: { g.status }, set: { v in Task { await app.patch("items/\(g.id)", ["status": .string(v)]) } })) { Text("Ready").tag("available"); Text("Laundry").tag("laundry"); Text("Archived").tag("archived") }.pickerStyle(.segmented)
                }
                VStack(spacing: 0) {
                    row("Colour") { HStack { Circle().fill(Color(hex: g.colorHex)).overlay { Circle().strokeBorder(.black.opacity(0.12)) }.frame(width: 16, height: 16); Text(g.colorName) } }
                    if !g.material.isEmpty { row("Fabric") { Text(g.material) } }
                    row("Pattern") { Text(g.pattern) }
                    row("Fit") { Text(g.fit) }
                    if !g.seasons.isEmpty { row("Seasons") { Text(g.seasons.count == 4 ? "All year" : g.seasons.joined(separator: ", ")) } }
                    if let p = g.price { row("Paid") { Text(Money.text(p, app.currency)) } }
                    if let d = g.purchasedOn { row("Bought") { Text(Days.format(d, "dMMMyyyy")) } }
                }.card(4)
                if !g.notes.isEmpty { Text(g.notes).font(.text()).foregroundStyle(Ink.soft) }
                let used = app.looks.filter { $0.pieces.contains { $0.itemId == g.id } }
                if !used.isEmpty {
                    SectionHead(title: "In \(used.count) outfit\(used.count == 1 ? "" : "s")")
                    ScrollView(.horizontal, showsIndicators: false) { HStack(spacing: 12) { ForEach(used) { l in VStack(alignment: .leading) { Flatlay(pieces: l.pieces, ground: l.background, label: l.name).frame(width: 120); Text(l.name).font(.note).lineLimit(1).frame(width: 120, alignment: .leading) } } } }
                }
                Button("Delete this piece", role: .destructive) { leaving = true }.buttonStyle(.danger)
            }.padding(20)
        }
        .page()
        .toolbar { ToolbarItem(placement: .cancellationAction) { Button("Close") { dismiss() } }; ToolbarItem(placement: .primaryAction) { Button("Edit") { edit = true } } }
        .toolbarTitleDisplayMode(.inline)
        .confirmationDialog("Delete \(g.name)?", isPresented: $leaving, titleVisibility: .visible) { Button("Delete", role: .destructive) { Task { if await app.delete("items/\(g.id)", "Deleted") { dismiss() } } } } message: { Text("It also leaves your outfits and its wear history goes with it. To keep the history, archive it instead.") }
    }
    private func row<V: View>(_ k: String, @ViewBuilder _ v: () -> V) -> some View { HStack { Text(k).foregroundStyle(Ink.faint); Spacer(); v() }.font(.text(15)).padding(.horizontal, 12).padding(.vertical, 10) }
}
struct LogWear: View {
    @Environment(AppModel.self) private var app
    @Environment(\.dismiss) private var dismiss
    var id: String
    @State private var day = Days.today
    var body: some View {
        NavigationStack {
            VStack(spacing: 16) { DayField(label: "When did you wear it?", day: $day, latest: app.today); WorkButton("Log this wear") { if await app.act("Logged as worn", { try await app.api.send("items/\(id)/wear", json: ["day": .string(day), "on": true]) }) != nil { dismiss() } }.buttonStyle(.ink(wide: true)); Spacer() }.padding(20).page()
                .toolbar { ToolbarItem(placement: .cancellationAction) { Button("Close") { dismiss() } } }
        }.presentationDetents([.height(260)])
    }
}
struct DayField: View {
    var label: String
    @Binding var day: String
    var earliest: String = "2000-01-01"
    var latest: String = "2100-01-01"
    var body: some View {
        HStack { Text(label).font(.text(15, .medium)); Spacer(); DatePicker(label, selection: Binding(get: { Days.date(day) }, set: { day = Days.string($0) }), in: Days.date(earliest)...Days.date(latest), displayedComponents: .date).labelsHidden().environment(\.timeZone, Days.calendar.timeZone) }.boxed()
    }
}

/// What a form holds while someone is typing.
struct GarmentDraft: Equatable {
    var name = "", subtype = "", colorName = "Grey", colorHex = "#94979c", accents: [String] = [], brand = "", size = "", material = "", pattern = "Solid", fit = "Regular", formality = 3, warmth = 1, seasons: [String] = [], price = "", bought: String?, notes = "", priorWears = 0, url = ""
    init() {}
    init(_ g: Garment, currency: String) {
        name = g.name; subtype = g.subtype; colorName = g.colorName; colorHex = g.colorHex; accents = g.accents; brand = g.brand; size = g.size; material = g.material; pattern = g.pattern; fit = g.fit
        formality = g.formality; warmth = g.warmth; seasons = g.seasons; price = Money.plain(g.price, currency); bought = g.purchasedOn; notes = g.notes; priorWears = g.priorWears
    }
    mutating func choose(_ s: Vocabulary.Subtype) { subtype = s.name; formality = s.formality; warmth = s.warmth }
    mutating func fill(_ t: Tags, words: Vocabulary) {
        colorName = t.colorName; colorHex = t.colorHex; accents = t.accents
        if let s = (t.subtype ?? subtype).nonEmpty, let k = words.subtype(s) { choose(k) }
        if name.isEmpty { name = t.name ?? "" }
        if brand.isEmpty { brand = t.brand ?? "" }
        pattern = t.pattern ?? pattern; material = t.material ?? material; fit = t.fit ?? fit; formality = t.formality ?? formality; warmth = t.warmth ?? warmth; seasons = t.seasons ?? seasons
    }
    var title: String { name.trimmingCharacters(in: .whitespaces).nonEmpty ?? "\(colorName) \(subtype.lowercased())" }
    func json(currency: String, wish: Bool = false) -> [String: JSON] {
        var j: [String: JSON] = ["name": .string(title), "subtype": .string(subtype), "colorName": .string(colorName), "colorHex": .string(colorHex), "accents": .list(accents), "brand": .string(brand), "material": .string(material), "pattern": .string(pattern), "fit": .string(fit),
                                 "formality": .int(formality), "warmth": .int(warmth), "seasons": .list(seasons), "notes": .string(notes), "price": .i(Money.parse(price, currency))]
        if wish { j["url"] = .string(url.trimmingCharacters(in: .whitespaces)) } else { j["size"] = .string(size); j["purchasedOn"] = .s(bought); j["priorWears"] = .int(priorWears) }
        return j
    }
}
extension String { var nonEmpty: String? { isEmpty ? nil : self } }

struct GarmentForm: View {
    @Environment(AppModel.self) private var app
    @Binding var v: GarmentDraft
    var wish = false
    var errors: [String: String] = [:]
    @State private var more = false
    private let formality = ["", "Lounge", "Casual", "Smart casual", "Business", "Formal"], warmth = ["Airy", "Light", "Warm", "Winter"]
    var body: some View {
        VStack(alignment: .leading, spacing: 20) {
            Labeled(label: "Type", error: errors["subtype"]) {
                Menu {
                    ForEach(app.words.categories, id: \.self) { c in Menu(c) { ForEach(app.words.subtypes.filter { $0.category == c }, id: \.name) { s in Button(s.name) { v.choose(s) } } } }
                } label: { HStack { Text(v.subtype.isEmpty ? "Choose what it is" : v.subtype).foregroundStyle(v.subtype.isEmpty ? Ink.faint : Ink.ink); Spacer(); Image(systemName: "chevron.up.chevron.down").imageScale(.small).foregroundStyle(Ink.faint) }.boxed(bad: errors["subtype"] != nil) }.accessibilityIdentifier("type")
            }
            Labeled(label: "Name", hint: v.name.isEmpty && !v.subtype.isEmpty ? "Left empty, it is called \(v.title)." : nil, error: errors["name"]) { TextField("Navy linen shirt", text: $v.name).boxed(bad: errors["name"] != nil).accessibilityIdentifier("name") }
            Labeled(label: "Colour") {
                ScrollView(.horizontal, showsIndicators: false) { HStack(spacing: 6) { ForEach(app.words.colors, id: \.name) { c in
                    Button { v.colorName = c.name; v.colorHex = c.hex } label: { VStack(spacing: 3) { Circle().fill(Color(hex: v.colorName == c.name ? v.colorHex : c.hex)).overlay { Circle().strokeBorder(.black.opacity(0.12)) }.frame(width: 32, height: 32).padding(4).overlay { if v.colorName == c.name { Circle().strokeBorder(Ink.chalk, lineWidth: 2) } }; Text(c.name).font(.text(11.5, .regular, .caption2)).foregroundStyle(Ink.soft) }.frame(minWidth: 52) }.buttonStyle(.plain).accessibilityAddTraits(v.colorName == c.name ? .isSelected : [])
                } } }
            }
            Labeled(label: "Brand") { TextField("Optional", text: $v.brand).boxed() }
            HStack(alignment: .top, spacing: 12) {
                if !wish { Labeled(label: "Size") { TextField("M", text: $v.size).boxed() } }
                Labeled(label: "Price (\(app.currency))", error: errors["price"]) { TextField("0", text: $v.price).keyboardType(.decimalPad).boxed(bad: errors["price"] != nil).accessibilityIdentifier("price") }
            }
            if wish { Labeled(label: "Link", error: errors["url"]) { TextField("https://", text: $v.url).keyboardType(.URL).textInputAutocapitalization(.never).autocorrectionDisabled().boxed(bad: errors["url"] != nil) } }
            Labeled(label: "Seasons") { ChipPicker(all: app.words.seasons, chosen: $v.seasons) }
            Button { withAnimation { more.toggle() } } label: { HStack { Text(more ? "Fewer details" : "More details"); Image(systemName: more ? "chevron.up" : "chevron.down").imageScale(.small) } }.buttonStyle(.quiet)
            if more {
                HStack(spacing: 12) { choice("Fabric", [""] + app.words.materials, $v.material); choice("Pattern", app.words.patterns, $v.pattern) }
                choice("Fit", app.words.fits, $v.fit)
                Labeled(label: "How dressy") { Picker("How dressy", selection: $v.formality) { ForEach(1..<6) { Text(formality[$0]).tag($0) } }.pickerStyle(.menu).frame(maxWidth: .infinity, alignment: .leading).boxed() }
                Labeled(label: "How warm") { Picker("How warm", selection: $v.warmth) { ForEach(0..<4) { Text(warmth[$0]).tag($0) } }.pickerStyle(.segmented) }
                if !wish {
                    if let b = v.bought { HStack { DayField(label: "Bought on", day: Binding(get: { b }, set: { v.bought = $0 }), latest: app.today); Button("Clear") { v.bought = nil }.buttonStyle(.quiet) } } else { Button("Add the date you bought it") { v.bought = app.today }.buttonStyle(.line) }
                    Stepper("Worn before today: \(v.priorWears)", value: $v.priorWears, in: 0...5000).font(.text(15)).boxed()
                }
                Labeled(label: "Notes") { TextField("Anything worth remembering", text: $v.notes, axis: .vertical).lineLimit(2...6).padding(.vertical, 10).boxed() }
            }
        }
    }
    private func choice(_ label: String, _ all: [String], _ value: Binding<String>) -> some View {
        Labeled(label: label) { Picker(label, selection: value) { ForEach(all, id: \.self) { Text($0.isEmpty ? "Not set" : $0).tag($0) } }.pickerStyle(.menu).frame(maxWidth: .infinity, alignment: .leading).boxed() }
    }
}
struct EditItem: View {
    @Environment(AppModel.self) private var app
    @Environment(\.dismiss) private var dismiss
    var item: Garment
    @State private var v = GarmentDraft()
    @State private var errors: [String: String] = [:]
    var body: some View {
        NavigationStack {
            ScrollView { GarmentForm(v: $v, errors: errors).padding(20) }
                .footer { WorkButton("Save changes") { await save() }.buttonStyle(.ink(wide: true)) }
                .page().navigationTitle("Edit").toolbarTitleDisplayMode(.inline).toolbar { ToolbarItem(placement: .cancellationAction) { Button("Cancel") { dismiss() } } }
        }.onAppear { v = GarmentDraft(item, currency: app.currency) }
    }
    private func save() async {
        do { try await app.api.send("items/\(item.id)", method: "PATCH", json: .object(v.json(currency: app.currency))); await app.act("Saved") {}; dismiss() }
        catch let e as APIError { errors = e.fields; app.say(e.message, bad: true) } catch {}
    }
}
