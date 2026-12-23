import Charts
import PhotosUI
import SwiftUI

struct MoreView: View {
    @Environment(AppModel.self) private var app
    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 10) {
                BigTitle(text: app.state?.user.name ?? "You", sub: app.isDemo ? "A sample wardrobe" : app.state?.user.email).padding(.bottom, 10)
                link("Numbers", "What earns its hanger", "chart.bar") { AnalyticsView() }
                link("Wishlist", "Would you really wear it?", "heart") { WishlistView() }
                link("My style", "Colours, fits and inspiration boards", "paintpalette") { StyleView() }
                link("Account", "Privacy, reminders, your data", "gearshape") { AccountView() }
            }.padding(20)
        }.page().toolbarTitleDisplayMode(.inline)
    }
    private func link<V: View>(_ t: String, _ s: String, _ icon: String, @ViewBuilder _ to: @escaping () -> V) -> some View {
        NavigationLink { to() } label: { HStack(spacing: 16) { Image(systemName: icon).font(.system(size: 19, weight: .light)).frame(width: 28); VStack(alignment: .leading, spacing: 2) { Text(t).font(.text(17, .medium)); Text(s).font(.note).foregroundStyle(Ink.faint) }; Spacer(); Image(systemName: "chevron.right").imageScale(.small).foregroundStyle(Ink.faint) }.card() }.buttonStyle(.plain)
    }
}

struct AnalyticsView: View {
    @Environment(AppModel.self) private var app
    @State private var open: Garment?
    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 30) {
                BigTitle(text: "Numbers")
                if app.items.isEmpty { Blank(icon: "chart.bar", title: "Nothing to count yet", text: "Add a few pieces with their prices and log what you wear.") { EmptyView() } }
                else if let s = app.insights?.stats { content(s) } else { ProgressView().frame(maxWidth: .infinity).padding(60) }
            }.padding(20)
        }.page().toolbarTitleDisplayMode(.inline).refreshable { await app.reload() }.sheet(item: $open) { ItemSheet(id: $0.id) }
    }
    @ViewBuilder private func content(_ s: Stats) -> some View {
        LazyVGrid(columns: [.init(.flexible()), .init(.flexible())], spacing: 20) {
            Figure(value: "\(s.total)", label: "Pieces")
            Figure(value: "\(Int((s.active * 100).rounded()))%", label: "Worn in the last 90 days")
            Figure(value: Money.text(s.paid, app.currency), label: "Paid in total")
            Figure(value: Money.text(s.value, app.currency), label: "Worth now, estimated")
            Figure(value: Money.text(s.average, app.currency), label: "Average per wear")
        }
        Text("The estimate takes 35% off by the end of a piece’s first year, then 15% a year.\(s.unpriced > 0 ? " \(s.unpriced) piece\(s.unpriced == 1 ? " has" : "s have") no price and \(s.unpriced == 1 ? "is" : "are") left out." : "")").font(.note).foregroundStyle(Ink.faint)
        VStack(alignment: .leading, spacing: 12) {
            SectionHead(title: "Pieces worn each week")
            Chart(s.weekly, id: \.from) { w in BarMark(x: .value("Week", Days.format(w.from, "dMMM")), y: .value("Pieces", w.n)).foregroundStyle(w.to >= app.today ? Ink.chalk : Ink.ink).cornerRadius(2) }
                .chartXAxis { AxisMarks(values: s.weekly.enumerated().filter { $0.offset % 3 == 2 }.map { Days.format($0.element.from, "dMMM") }) { AxisValueLabel().font(.text(11.5, .regular, .caption2)) } }
                .chartYAxis { AxisMarks(values: .automatic(desiredCount: 3)) { AxisGridLine().foregroundStyle(Ink.line); AxisValueLabel().font(.text(11.5, .regular, .caption2)) } }.frame(height: 170)
        }
        VStack(alignment: .leading, spacing: 12) {
            SectionHead(title: "What it is made of")
            let most = Double(s.categories.map(\.n).max() ?? 1)
            ForEach(s.categories, id: \.name) { c in HStack { Text(c.name).font(.text(15)).frame(width: 100, alignment: .leading); GeometryReader { g in RoundedRectangle(cornerRadius: 2).fill(Ink.ink).frame(width: max(3, g.size.width * Double(c.n) / most)) }.frame(height: 10); Text("\(c.n)").font(.text(15)).monospacedDigit().frame(width: 28, alignment: .trailing) }.accessibilityElement(children: .combine) }
        }
        VStack(alignment: .leading, spacing: 12) {
            SectionHead(title: "Colours on the rail")
            GeometryReader { g in HStack(spacing: 0) { ForEach(s.colors, id: \.name) { c in Rectangle().fill(Color(hex: c.hex ?? "#94979c")).frame(width: g.size.width * Double(c.n) / Double(max(1, s.total))) } } }.frame(height: 64).clipShape(.rect(cornerRadius: 6)).accessibilityHidden(true)
            Flow { ForEach(s.colors, id: \.name) { c in HStack(spacing: 6) { Circle().fill(Color(hex: c.hex ?? "#94979c")).overlay { Circle().strokeBorder(.black.opacity(0.12)) }.frame(width: 12, height: 12); Text("\(c.name) \(c.n)").font(.note) }.padding(.trailing, 6) } }
        }
        list("Most worn", s.most.map { ($0, "\(app.index[$0]?.wears ?? 0) wears") })
        list("Best value per wear", s.perWear.map { ($0.itemId, Money.text($0.cost, app.currency)) })
        list("Most costly per wear", s.costly.map { ($0.itemId, Money.text($0.cost, app.currency)) })
        list("Resting", s.resting.map { ($0, app.index[$0]?.lastWorn.map { Days.ago($0, app.today) } ?? "not yet") })
        let loved = app.looks.filter { $0.favourite || $0.wornCount > 0 }.sorted { $0.wornCount > $1.wornCount }.prefix(6)
        if !loved.isEmpty { VStack(alignment: .leading, spacing: 12) { SectionHead(title: "Outfits you return to"); ScrollView(.horizontal, showsIndicators: false) { HStack(spacing: 12) { ForEach(loved) { l in VStack(alignment: .leading, spacing: 4) { Flatlay(pieces: l.pieces, ground: l.background, label: l.name); Text(l.name).font(.note).lineLimit(1); Text("\(l.wornCount) wear\(l.wornCount == 1 ? "" : "s")").font(.note).foregroundStyle(Ink.faint) }.frame(width: 126) } } } } }
    }
    @ViewBuilder private func list(_ title: String, _ rows: [(String, String)]) -> some View {
        let known = rows.compactMap { r in app.index[r.0].map { ($0, r.1) } }
        if !known.isEmpty {
            VStack(alignment: .leading, spacing: 4) { SectionHead(title: title); ForEach(known, id: \.0.id) { g, t in Button { open = g } label: { HStack(spacing: 14) { Thumb(path: g.image, size: 46); Text(g.name).font(.text(15.5)).lineLimit(1); Spacer(); Text(t).font(.text(14.5)).foregroundStyle(Ink.soft).monospacedDigit() }.padding(.vertical, 5).contentShape(.rect) }.buttonStyle(.plain); Divider() } }
        }
    }
}

struct WishlistView: View {
    @Environment(AppModel.self) private var app
    @State private var add = false
    @State private var open: Wish?
    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 26) {
                BigTitle(text: "Wishlist", sub: "Every wish is checked against what you already own.")
                if let i = app.insights {
                    let wanted = i.wishes.filter { $0.status == "wanted" }, bought = i.wishes.filter { $0.status != "wanted" }
                    if wanted.isEmpty { Blank(icon: "heart", title: "Nothing on the list", text: "Add something you are tempted by and see how many outfits it would open up.") { Button("Add a wish") { add = true }.buttonStyle(.ink) } }
                    ForEach(wanted) { w in Button { open = w } label: { WishRow(w: w) }.buttonStyle(.plain) }
                    if !i.gaps.isEmpty { VStack(alignment: .leading, spacing: 12) { SectionHead(title: "What your closet is missing"); ForEach(i.gaps, id: \.key) { g in VStack(alignment: .leading, spacing: 4) { Text(g.title).font(.text(16, .medium)); Text(g.why).font(.text(14.5)).foregroundStyle(Ink.soft); Text("For example, \(g.suggestion.name.prefix(1).lowercased() + g.suggestion.name.dropFirst()).").font(.note).foregroundStyle(Ink.faint) }.card() } } }
                    if !i.duplicates.isEmpty { VStack(alignment: .leading, spacing: 12) { SectionHead(title: "Nearly the same"); ForEach(i.duplicates, id: \.self) { ids in HStack { ForEach(app.garments(ids)) { Thumb(path: $0.image) }; Text(app.garments(ids).map(\.name).joined(separator: ", ")).font(.text(14.5)).foregroundStyle(Ink.soft) }.card(10) } } }
                    if !bought.isEmpty { VStack(alignment: .leading, spacing: 8) { SectionHead(title: "Bought"); ForEach(bought) { w in HStack { Thumb(path: w.image, size: 44); Text(w.name).font(.text(15)); Spacer(); Text(Money.text(w.price, app.currency)).font(.text(14.5)).foregroundStyle(Ink.soft) } } } }
                } else { ProgressView().frame(maxWidth: .infinity).padding(60) }
            }.padding(20)
        }.page().toolbarTitleDisplayMode(.inline).refreshable { await app.reload() }
            .toolbar { ToolbarItem(placement: .primaryAction) { Button { add = true } label: { Image(systemName: "plus") }.accessibilityLabel("Add a wish") } }
            .sheet(isPresented: $add) { AddWish() }.sheet(item: $open) { WishSheet(id: $0.id) }
    }
}
struct VerdictTag: View { var v: Verdict; var body: some View { Text(v.verdict).font(.text(13, .semibold, .footnote)).padding(.horizontal, 9).padding(.vertical, 4).foregroundStyle(v.verdict == "Worth it" ? Ink.good : v.verdict == "Skip it" ? Ink.bad : Ink.warn).background((v.verdict == "Worth it" ? Ink.good : v.verdict == "Skip it" ? Ink.bad : Ink.warn).opacity(0.1), in: .capsule) } }
struct WishRow: View {
    @Environment(AppModel.self) private var app
    var w: Wish
    var body: some View { HStack(spacing: 16) { Thumb(path: w.image, size: 92); VStack(alignment: .leading, spacing: 5) { Text(w.name).font(.text(16.5, .medium)); Text([w.brand, w.price == nil ? "" : Money.text(w.price, app.currency)].filter { !$0.isEmpty }.joined(separator: " · ")).font(.note).foregroundStyle(Ink.faint); VerdictTag(v: w.result); Text("\(w.result.newOutfits) outfit\(w.result.newOutfits == 1 ? "" : "s") with what you own").font(.note).foregroundStyle(Ink.soft) }; Spacer(minLength: 0) }.card(10) }
}
struct WishSheet: View {
    @Environment(AppModel.self) private var app
    @Environment(\.dismiss) private var dismiss
    var id: String
    @State private var buying = false
    @State private var paid = ""
    var body: some View {
        NavigationStack {
            if let w = app.insights?.wishes.first(where: { $0.id == id }) {
                ScrollView {
                    VStack(alignment: .leading, spacing: 20) {
                        Color.clear.aspectRatio(1.2, contentMode: .fit).overlay { RemotePicture(path: w.image, pixels: 900).padding(20) }.background(Ink.tile, in: .rect(cornerRadius: 8))
                        BigTitle(text: w.name, sub: [w.brand, w.price == nil ? "" : Money.text(w.price, app.currency)].filter { !$0.isEmpty }.joined(separator: " · "))
                        VerdictTag(v: w.result)
                        ForEach(w.result.reasons, id: \.self) { r in Label { Text(r.text).font(.text(15.5)) } icon: { Image(systemName: r.good ? "checkmark" : "exclamationmark").foregroundStyle(r.good ? Ink.good : Ink.warn) } }
                        if let c = w.result.costPerWear { Text("Worn as often as similar pieces, about \(c.wears) times, it comes to \(Money.text(c.amount, app.currency)) a wear.").font(.text(15)).foregroundStyle(Ink.soft) }
                        if !w.result.combos.isEmpty { SectionHead(title: "How you could wear it"); ForEach(w.result.combos, id: \.self) { c in VStack(alignment: .leading, spacing: 8) { Text(c.title).font(.text(15, .medium)); ScrollView(.horizontal, showsIndicators: false) { HStack { ForEach(c.itemIds, id: \.self) { i in if i == w.id { Thumb(path: w.image, size: 64).overlay { RoundedRectangle(cornerRadius: 5).strokeBorder(Ink.chalk, style: .init(lineWidth: 1.5, dash: [5, 4])) } } else if let g = app.index[i] { Thumb(path: g.image, size: 64) } } } } }.card(12) } }
                        if !w.notes.isEmpty { Text(w.notes).font(.text(15)).foregroundStyle(Ink.soft) }
                        HStack(spacing: 8) {
                            Button("I bought it") { paid = Money.plain(w.price, app.currency); buying = true }.buttonStyle(.ink)
                            if let u = URL(string: w.url), ["http", "https"].contains(u.scheme ?? "") { Link("Open link", destination: u).buttonStyle(.line) }
                            WorkButton("Remove") { if await app.delete("wishlist/\(w.id)", "Removed") { dismiss() } }.buttonStyle(.danger)
                        }
                    }.padding(20)
                }.page().toolbarTitleDisplayMode(.inline).toolbar { ToolbarItem(placement: .cancellationAction) { Button("Close") { dismiss() } } }
                    .alert("What did you pay?", isPresented: $buying) { TextField("Price", text: $paid).keyboardType(.decimalPad); Button("Move to my closet") { Task { if await app.act("It is in your closet now", { try await app.api.send("wishlist/\(w.id)/buy", json: ["price": .i(Money.parse(paid, app.currency)), "day": .string(app.today)]) }) != nil { dismiss() } } }; Button("Cancel", role: .cancel) {} }
            } else { ProgressView().page() }
        }
    }
}
struct AddWish: View {
    @Environment(AppModel.self) private var app
    @Environment(\.dismiss) private var dismiss
    @State private var v = GarmentDraft()
    @State private var picked: PhotosPickerItem?
    @State private var picture: UIImage?
    @State private var lifted = false
    @State private var errors: [String: String] = [:]
    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: 20) {
                    if let picture { Color.clear.aspectRatio(1.3, contentMode: .fit).overlay { Image(uiImage: picture).resizable().scaledToFit().padding(12) }.background(Ink.tile, in: .rect(cornerRadius: 8)) }
                    PhotosPicker(selection: $picked, matching: .images) { Label(picture == nil ? "Add a picture or screenshot" : "Change the picture", systemImage: "photo") }.buttonStyle(.line(wide: true))
                    GarmentForm(v: $v, wish: true, errors: errors)
                }.padding(20)
            }
            .footer { WorkButton("Check it against my closet") { await save() }.buttonStyle(.ink(wide: true)).disabled(v.subtype.isEmpty) }
            .page().navigationTitle("New wish").toolbarTitleDisplayMode(.inline).toolbar { ToolbarItem(placement: .cancellationAction) { Button("Cancel") { dismiss() } } }
        }.onChange(of: picked) { _, p in Task { if let d = try? await p?.loadTransferable(type: Data.self), let i = Cutout.prepare(d) { let r = await Cutout.lift(i); picture = r.image; lifted = r.lifted } } }
    }
    private func save() async {
        do {
            var j = v.json(currency: app.currency, wish: true)
            if let picture, let d = lifted ? picture.fitted(1200).pngData() : picture.fitted(1200).jpegData(compressionQuality: 0.9) { j["imageId"] = .string(try await app.api.upload(d, png: lifted)) }
            try await app.api.send("wishlist", json: .object(j))
            await app.act("Added to your wishlist") {}
            await app.reload()
            dismiss()
        } catch let e as APIError { errors = e.fields; app.say(e.message, bad: true) } catch {}
    }
}

struct StyleView: View {
    @Environment(AppModel.self) private var app
    @State private var p = StyleDraft()
    @State private var fits: [String] = []
    @State private var about = ""
    @State private var gap = 10
    @State private var ready = false
    @State private var naming = false
    @State private var newName = ""
    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 30) {
                BigTitle(text: "My style", sub: "The stylist starts from here and learns from your thumbs, favourites and wears.")
                Labeled(label: "How you like to dress") { AestheticPicker(chosen: $p.aesthetics) }
                Labeled(label: "Your colours", hint: "Tap once for a colour you love, twice for one you avoid.") { ColourPicker(loved: $p.loved, avoided: $p.avoided) }
                Labeled(label: "Fits") { ChipPicker(all: app.words.fits, chosen: $fits) }
                Labeled(label: "Usual occasions", hint: "The first one you pick shapes the daily idea.") { ChipPicker(all: app.words.occasions, chosen: $p.occasions) }
                Labeled(label: "In your words") { TextField("I walk a lot and feel the cold.", text: $about, axis: .vertical).lineLimit(2...6).padding(.vertical, 10).boxed() }
                Stepper("Avoid repeats within \(gap) day\(gap == 1 ? "" : "s")", value: $gap, in: 0...60).font(.text(15.5)).boxed()
                PlacePicker(place: $p.place)
                WorkButton("Save my style") { await save() }.buttonStyle(.ink(wide: true))
                boards
                learned
            }.padding(20)
        }.page().toolbarTitleDisplayMode(.inline).scrollDismissesKeyboard(.interactively)
            .onAppear { guard !ready, let s = app.state?.profile else { return }; ready = true; p = .init(aesthetics: s.aesthetics, loved: s.lovedColors, avoided: s.avoidedColors, occasions: s.occasions, currency: s.currency, place: s.place.flatMap { n in s.latitude.map { Place(label: n, latitude: $0, longitude: s.longitude ?? 0) } }); fits = s.fits; about = s.about; gap = s.repeatDays }
            .alert("New board", isPresented: $naming) { TextField("Quiet winter", text: $newName); Button("Create") { Task { let n = newName; await app.act("Board created") { try await app.api.send("boards", json: ["name": .string(n)]) }; await app.reload() } }; Button("Cancel", role: .cancel) {} }
    }
    private func save() async {
        var j: [String: JSON] = ["aesthetics": .list(p.aesthetics), "lovedColors": .list(p.loved), "avoidedColors": .list(p.avoided), "fits": .list(fits), "occasions": .list(p.occasions), "about": .string(String(about.prefix(600))), "repeatDays": .int(gap)]
        if let l = p.place { j["place"] = .string(l.label); j["latitude"] = .double(l.latitude); j["longitude"] = .double(l.longitude) }
        await app.patch("profile", .object(j), "Saved")
    }
    @ViewBuilder private var boards: some View {
        VStack(alignment: .leading, spacing: 14) {
            SectionHead(title: "Inspiration boards", link: "New board") { newName = ""; naming = true }
            ForEach(app.insights?.boards ?? []) { b in BoardView(b: b) }
            if app.insights?.boards.isEmpty == true { Text("Collect pictures, colours and notes that feel like you.").font(.text(15)).foregroundStyle(Ink.soft) }
        }
    }
    @ViewBuilder private var learned: some View {
        if let l = app.insights?.learned {
            VStack(alignment: .leading, spacing: 10) {
                SectionHead(title: "What the stylist has learned")
                if l.likes + l.dislikes == 0 && l.colors.isEmpty { Text("Nothing yet. Give a few outfits a thumbs up or down.").font(.text(15)).foregroundStyle(Ink.soft) }
                else {
                    Text("From \(l.likes) thumb\(l.likes == 1 ? "" : "s") up and \(l.dislikes) down, plus what you wear.").font(.text(15)).foregroundStyle(Ink.soft)
                    if !l.colors.isEmpty { Text("**Leans towards** \((l.colors + l.types).joined(separator: ", ").lowercased())").font(.text(15)) }
                    if !(l.notColors + l.notTypes).isEmpty { Text("**Leans away from** \((l.notColors + l.notTypes).joined(separator: ", ").lowercased())").font(.text(15)) }
                    if l.likes + l.dislikes > 0 { WorkButton("Forget my thumbs") { _ = await app.delete("stylist/feedback", "Forgotten"); await app.reload() }.buttonStyle(.line) }
                }
            }
        }
    }
}
struct BoardView: View {
    @Environment(AppModel.self) private var app
    var b: Board
    @State private var picked: PhotosPickerItem?
    @State private var note = ""
    @State private var writing = false
    @State private var leaving = false
    var body: some View {
        VStack(alignment: .leading, spacing: 10) {
            HStack { Text(b.name).font(.display(22, .title3)); Spacer()
                PhotosPicker(selection: $picked, matching: .images) { Image(systemName: "photo.badge.plus").frame(width: 38, height: 38) }.accessibilityLabel("Add a picture")
                Menu { Button("Add a note", systemImage: "text.badge.plus") { note = ""; writing = true }; Menu("Add a colour") { ForEach(app.words.colors, id: \.name) { c in Button(c.name) { pin(["colorHex": .string(c.hex), "note": .string(c.name)]) } } }; Button("Delete board", systemImage: "trash", role: .destructive) { leaving = true } } label: { Image(systemName: "ellipsis").frame(width: 38, height: 38) }.accessibilityLabel("Board options")
            }.foregroundStyle(Ink.ink)
            LazyVGrid(columns: [.init(.adaptive(minimum: 92), spacing: 8)], spacing: 8) {
                ForEach(b.pins) { p in
                    ZStack(alignment: .bottomLeading) {
                        p.colorHex.map { Color(hex: $0) } ?? Ink.tile
                        if let i = p.image { RemotePicture(path: i).padding(6) }
                        if !p.note.isEmpty { Text(p.note).font(.note).padding(8).foregroundStyle(p.colorHex == nil ? Ink.ink : .white).shadow(color: p.colorHex == nil ? .clear : .black.opacity(0.5), radius: 2) }
                    }.aspectRatio(1, contentMode: .fit).clipShape(.rect(cornerRadius: 6)).contextMenu { Button("Remove", systemImage: "trash", role: .destructive) { Task { _ = await app.delete("pins/\(p.id)", "Removed"); await app.reload() } } }
                }
            }
        }.card(12)
            .onChange(of: picked) { _, p in guard let p else { return }; picked = nil; Task { if let d = try? await p.loadTransferable(type: Data.self), let i = Cutout.prepare(d), let j = i.fitted(1200).jpegData(compressionQuality: 0.88) { await app.act("Pinned") { let id = try await app.api.upload(j, png: false); try await app.api.send("boards/\(b.id)", json: ["imageId": .string(id)]) }; await app.reload() } } }
            .alert("Add a note", isPresented: $writing) { TextField("Texture first", text: $note); Button("Pin") { pin(["note": .string(note)]) }; Button("Cancel", role: .cancel) {} }
            .confirmationDialog("Delete \(b.name)?", isPresented: $leaving, titleVisibility: .visible) { Button("Delete", role: .destructive) { Task { _ = await app.delete("boards/\(b.id)", "Board deleted"); await app.reload() } } }
    }
    private func pin(_ j: JSON) { Task { await app.act("Pinned") { try await app.api.send("boards/\(b.id)", json: j) }; await app.reload() } }
}
