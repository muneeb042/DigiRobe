import SwiftUI

struct StudioView: View {
    @Environment(AppModel.self) private var app
    @State private var text = ""
    @State private var group = "All"
    @State private var canvas: CanvasStart?
    @State private var open: Look?
    @State private var naming = false
    @State private var newName = ""
    private var shown: [Look] {
        app.looks.filter { l in
            (group == "All" || (group == "Favourites" && l.favourite) || app.state?.collections.first { $0.name == group }.map { l.collectionIds.contains($0.id) } == true)
                && (text.isEmpty || "\(l.name) \(l.tags.joined(separator: " ")) \(l.occasions.joined(separator: " "))".localizedCaseInsensitiveContains(text))
        }
    }
    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: 16) {
                    ScrollView(.horizontal, showsIndicators: false) {
                        HStack {
                            ForEach(["All", "Favourites"] + (app.state?.collections.map(\.name) ?? []), id: \.self) { g in
                                Chip(text: g, on: group == g) { withAnimation { group = g } }.contextMenu { if let c = app.state?.collections.first(where: { $0.name == g }) { Button("Delete collection", systemImage: "trash", role: .destructive) { group = "All"; Task { _ = await app.delete("collections/\(c.id)", "Collection deleted. Its outfits stay.") } } } }
                            }
                            Button { newName = ""; naming = true } label: { Image(systemName: "plus").frame(width: 36, height: 36) }.foregroundStyle(Ink.soft).accessibilityLabel("New collection")
                        }.padding(.horizontal, 20)
                    }.padding(.horizontal, -20)
                    if app.looks.isEmpty { Blank(icon: "square.on.square.dashed", title: "Nothing on the canvas yet", text: "Put a shirt next to a jacket, layer it, keep it. Saved outfits appear here.") { Button("New outfit") { canvas = .init() }.buttonStyle(.ink).disabled(app.items.isEmpty) } }
                    else if shown.isEmpty { Blank(icon: "magnifyingglass", title: "No outfits here", text: "Nothing matches this collection or search.") { EmptyView() } }
                    LazyVGrid(columns: [.init(.adaptive(minimum: 150), spacing: 14)], spacing: 20) {
                        ForEach(shown) { l in
                            Button { open = l } label: {
                                VStack(alignment: .leading, spacing: 7) {
                                    Flatlay(pieces: l.pieces, ground: l.background, label: l.name).overlay(alignment: .topTrailing) { if l.favourite { Image(systemName: "heart.fill").font(.system(size: 13)).foregroundStyle(Ink.chalk).padding(9) } }
                                    Text(l.name).font(.text(14.5, .medium, .subheadline)).lineLimit(1)
                                    Text(l.wornCount > 0 ? "Worn \(l.wornCount) time\(l.wornCount == 1 ? "" : "s")" : l.occasions.first ?? "Not worn yet").font(.note).foregroundStyle(Ink.faint)
                                }
                            }.buttonStyle(.plain)
                        }
                    }
                }.padding(.horizontal, 20).padding(.bottom, 30)
            }
            .refreshable { await app.reload() }
            .page().navigationTitle("Outfit studio")
            .searchable(text: $text, placement: .navigationBarDrawer(displayMode: .always), prompt: "Name, occasion or tag")
            .toolbar { ToolbarItem(placement: .topBarTrailing) { Button { canvas = .init() } label: { Image(systemName: "plus") }.accessibilityLabel("New outfit").accessibilityIdentifier("new-outfit").disabled(app.items.isEmpty) } }
            .alert("New collection", isPresented: $naming) { TextField("Winter weekends", text: $newName); Button("Create") { Task { let n = newName; await app.act("Collection created") { try await app.api.send("collections", json: ["name": .string(n)]) } } }; Button("Cancel", role: .cancel) {} }
        }
        .fullScreenCover(item: $canvas) { CanvasView(start: $0) }
        .sheet(item: $open) { LookSheet(id: $0.id) }
    }
}
struct LookSheet: View {
    @Environment(AppModel.self) private var app
    @Environment(\.dismiss) private var dismiss
    var id: String
    @State private var canvas: CanvasStart?
    @State private var plan: PlanSheet.Start?
    @State private var item: Garment?
    @State private var leaving = false
    @State private var picture: SharePicture?
    var body: some View {
        NavigationStack {
            if let l = app.look(id) {
                ScrollView {
                    VStack(alignment: .leading, spacing: 18) {
                        Flatlay(pieces: l.pieces, ground: l.background, label: l.name, pixels: 900)
                        BigTitle(text: l.name, sub: (l.occasions + [l.wornCount > 0 ? "worn \(l.wornCount) time\(l.wornCount == 1 ? "" : "s"), last \(Days.ago(l.lastWorn, app.today))" : "not worn yet"]).joined(separator: " · "))
                        HStack(spacing: 8) {
                            Button { plan = .init(day: app.today, outfitId: l.id, occasion: l.occasions.first ?? "Everyday") } label: { Label("Plan", systemImage: "calendar.badge.plus") }.buttonStyle(.ink)
                            Button { canvas = .init(look: l) } label: { Label("Edit", systemImage: "square.on.square.dashed") }.buttonStyle(.line).accessibilityIdentifier("edit-outfit")
                            WorkButton(action: { await app.patch("outfits/\(l.id)", ["favourite": .bool(!l.favourite)]) }) { Image(systemName: l.favourite ? "heart.fill" : "heart") }.buttonStyle(.line).accessibilityLabel(l.favourite ? "Remove from favourites" : "Favourite")
                            if let picture { ShareLink(item: picture, preview: .init(l.name, image: picture.image)) { Image(systemName: "square.and.arrow.up") }.buttonStyle(.line).accessibilityLabel("Share a picture") }
                        }
                        if !l.notes.isEmpty { Text(l.notes).font(.text()).foregroundStyle(Ink.soft) }
                        if !l.tags.isEmpty { Text(l.tags.map { "#\($0)" }.joined(separator: "  ")).font(.note).foregroundStyle(Ink.soft) }
                        VStack(spacing: 0) { ForEach(app.garments(l.pieces.map(\.itemId))) { g in Button { item = g } label: { HStack(spacing: 14) { Thumb(path: g.image); VStack(alignment: .leading) { Text(g.name).font(.text(15.5)); Text(g.brand.isEmpty ? g.subtype : g.brand).font(.note).foregroundStyle(Ink.faint) }; Spacer(); Image(systemName: "chevron.right").imageScale(.small).foregroundStyle(Ink.faint) }.padding(.vertical, 6).contentShape(.rect) }.buttonStyle(.plain); Divider() } }
                        if let cs = app.state?.collections, !cs.isEmpty { Labeled(label: "Collections") { Flow { ForEach(cs) { c in Chip(text: c.name, on: l.collectionIds.contains(c.id)) { var ids = l.collectionIds; ids.toggle(c.id); Task { await app.patch("outfits/\(l.id)", ["collectionIds": .list(ids)]) } } } } } }
                        HStack { WorkButton("Duplicate") { if await app.act("Copied", { try await app.api.send("outfits/\(l.id)/duplicate", method: "POST") }) != nil { dismiss() } }.buttonStyle(.line); Button("Delete", role: .destructive) { leaving = true }.buttonStyle(.danger) }
                    }.padding(20)
                }
                .page().toolbarTitleDisplayMode(.inline).toolbar { ToolbarItem(placement: .cancellationAction) { Button("Close") { dismiss() } } }
                .confirmationDialog("Delete \(l.name)?", isPresented: $leaving, titleVisibility: .visible) { Button("Delete", role: .destructive) { Task { if await app.delete("outfits/\(l.id)", "Outfit deleted") { dismiss() } } } } message: { Text("Plans for it are removed. Days you already wore it stay in your history.") }
                .task(id: l) { picture = await SharePicture.make(l, app: app) }
            } else { ProgressView().page() }
        }
        .fullScreenCover(item: $canvas) { CanvasView(start: $0) }
        .sheet(item: $plan) { PlanSheet(start: $0) }
        .sheet(item: $item) { ItemSheet(id: $0.id) }
    }
}
/// The outfit as one picture, for sharing or saving to photos.
struct SharePicture: Transferable {
    var ui: UIImage
    var image: Image { Image(uiImage: ui) }
    static var transferRepresentation: some TransferRepresentation { DataRepresentation(exportedContentType: .png) { $0.ui.pngData() ?? Data() } }
    @MainActor static func make(_ l: Look, app: AppModel) async -> SharePicture? {
        let size = CGSize(width: 1080, height: 1350)
        var pics: [(Placed, UIImage)] = []
        for p in l.pieces.sorted(by: { $0.z < $1.z }) { if let g = app.index[p.itemId], let i = try? await Pictures.shared.image(g.image, pixels: 1000) { pics.append((p, i)) } }
        guard !pics.isEmpty else { return nil }
        let f = UIGraphicsImageRendererFormat(); f.scale = 1; f.opaque = true
        return SharePicture(ui: UIGraphicsImageRenderer(size: size, format: f).image { c in
            UIColor(Ground.color(l.background)).setFill(); c.fill(.init(origin: .zero, size: size))
            for (p, i) in pics {
                let w = p.w * size.width, h = w * i.size.height / i.size.width
                c.cgContext.saveGState(); c.cgContext.translateBy(x: p.x * size.width, y: p.y * size.height); c.cgContext.rotate(by: p.rotation * .pi / 180)
                c.cgContext.setShadow(offset: .init(width: 0, height: 8), blur: 14, color: UIColor.black.withAlphaComponent(0.18).cgColor)
                i.draw(in: .init(x: -w / 2, y: -h / 2, width: w, height: h)); c.cgContext.restoreGState()
            }
        })
    }
}

struct CanvasStart: Identifiable { var id = UUID(); var look: Look?; var ids: [String] = []; var title = ""; var occasion = "" }
/// The outfit editor: drag to move, pinch to size, twist to turn.
struct CanvasView: View {
    @Environment(AppModel.self) private var app
    @Environment(\.dismiss) private var dismiss
    var start: CanvasStart
    @State private var pieces: [Placed] = []
    @State private var past: [[Placed]] = []
    @State private var future: [[Placed]] = []
    @State private var picked: String?
    @State private var category = "All"
    @State private var ground = "wall"
    @State private var dirty = false
    @State private var details = false
    @State private var leaving = false
    @State private var before: [Placed]?
    @State private var grab: Placed?
    @State private var side = CGSize.zero
    var body: some View {
        NavigationStack {
            VStack(spacing: 0) {
                board.padding(.horizontal, 20).padding(.top, 6)
                tools.padding(.horizontal, 12).padding(.vertical, 6)
                tray
            }
            .page().toolbarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) { Button("Close") { if dirty { leaving = true } else { dismiss() } } }
                ToolbarItemGroup(placement: .topBarTrailing) {
                    Button { step(&past, &future) } label: { Image(systemName: "arrow.uturn.backward") }.disabled(past.isEmpty).accessibilityLabel("Undo")
                    Button { step(&future, &past) } label: { Image(systemName: "arrow.uturn.forward") }.disabled(future.isEmpty).accessibilityLabel("Redo")
                }
                ToolbarItem(placement: .confirmationAction) { Button("Next") { details = true }.disabled(pieces.isEmpty).accessibilityIdentifier("canvas-next") }
            }
            .confirmationDialog("Leave without saving?", isPresented: $leaving, titleVisibility: .visible) { Button("Discard changes", role: .destructive) { dismiss() } }
        }
        .onAppear { guard pieces.isEmpty else { return }; if let l = start.look { pieces = l.pieces.filter { app.index[$0.itemId] != nil }; ground = l.background } else { pieces = app.arrange(start.ids); dirty = !pieces.isEmpty } }
        .sheet(isPresented: $details) { LookDetails(start: start, pieces: pieces, ground: ground) { dismiss() } }
    }
    private var board: some View {
        GroundView(key: ground).aspectRatio(0.8, contentMode: .fit)
            .overlay { surface }
            .clipShape(.rect(cornerRadius: 8))
            .contentShape(.rect)
            .onTapGesture { picked = nil }
            .dropDestination(for: String.self) { ids, at in
                guard let id = ids.first, app.index[id] != nil, side.width > 0 else { return false }
                add(id, at: .init(x: at.x / side.width, y: at.y / side.height))
                return true
            }
            .onGeometryChange(for: CGSize.self) { $0.size } action: { side = $0 }
    }
    private var surface: some View {
        GeometryReader { g in
            ZStack {
                Color.clear
                ForEach(pieces) { p in piece(p, g.size) }
                if pieces.isEmpty { VStack(spacing: 8) { Image(systemName: "hand.tap").font(.system(size: 26, weight: .light)); Text("Tap a piece below, or drag it here").font(.text(15)) }.foregroundStyle(Ink.soft) }
            }.frame(width: g.size.width, height: g.size.height).contentShape(.rect).simultaneousGesture(resize)
        }.coordinateSpace(.named("board"))
    }
    @ViewBuilder private func piece(_ p: Placed, _ size: CGSize) -> some View {
        if let item = app.index[p.itemId] {
            let id = p.itemId, on = picked == id
            BoardPiece(item: item, width: p.w * size.width, chosen: on, place: "\(Int((p.x * 100).rounded())) percent across, \(Int((p.y * 100).rounded())) percent down", nudge: { nudge(id, $0, $1) }, remove: { remove(id) })
                .onTapGesture { picked = on ? nil : id }
                .gesture(move(id, size))
                .rotationEffect(.degrees(p.rotation))
                .offset(x: (p.x - 0.5) * size.width, y: (p.y - 0.5) * size.height)
                .zIndex(Double(p.z))
        }
    }
    private func move(_ id: String, _ size: CGSize) -> some Gesture {
        DragGesture(minimumDistance: 3, coordinateSpace: .named("board"))
            .onChanged { v in
                if before == nil { before = pieces; grab = pieces.first { $0.itemId == id }; picked = id }
                guard let grab, grab.itemId == id else { return }
                edit(id) { $0.x = min(1.05, max(-0.05, grab.x + v.translation.width / size.width)); $0.y = min(1.05, max(-0.05, grab.y + v.translation.height / size.height)) }
            }.onEnded { _ in commit() }
    }
    /// Pinch and twist act on the chosen piece, wherever the fingers are, so small pieces are easy to change.
    private var resize: some Gesture {
        MagnifyGesture().simultaneously(with: RotateGesture())
            .onChanged { v in
                guard let id = picked else { return }
                if before == nil { before = pieces; grab = pieces.first { $0.itemId == id } }
                guard let grab, grab.itemId == id else { return }
                edit(id) {
                    if let m = v.first?.magnification { $0.w = min(1.2, max(0.05, grab.w * m)) }
                    if let r = v.second?.rotation.degrees { let t = (grab.rotation + r).truncatingRemainder(dividingBy: 360); $0.rotation = abs(t) < 4 ? 0 : t }
                }
            }.onEnded { _ in commit() }
    }
    private var tools: some View {
        HStack(spacing: 0) {
            tool("Auto-arrange", "wand.and.stars", on: pieces.count > 1) { change { $0 = app.arrange($0.sorted { $0.z < $1.z }.map(\.itemId)) } }
            tool("Smaller", "minus.magnifyingglass", on: picked != nil) { change(picked) { $0.w = max(0.05, $0.w / 1.12) } }
            tool("Larger", "plus.magnifyingglass", on: picked != nil) { change(picked) { $0.w = min(1.2, $0.w * 1.12) } }
            tool("Turn", "rotate.right", on: picked != nil) { change(picked) { $0.rotation = ($0.rotation + 15).truncatingRemainder(dividingBy: 360) } }
            tool("Bring to front", "square.3.layers.3d.top.filled", on: picked != nil) { let t = (pieces.map(\.z).max() ?? 0) + 1; change(picked) { $0.z = t } }
            tool("Send to back", "square.3.layers.3d.bottom.filled", on: picked != nil) { let p = picked; change { l in l = l.map { var x = $0; x.z = x.itemId == p ? 0 : min(500, x.z + 1); return x } } }
            tool("Remove", "trash", on: picked != nil) { if let picked { remove(picked) } }
            Menu { Picker("Background", selection: Binding(get: { ground }, set: { ground = $0; dirty = true })) { ForEach(Ground.all, id: \.key) { Text($0.name).tag($0.key) } } } label: { Image(systemName: "paintpalette").frame(maxWidth: .infinity, minHeight: 44) }.foregroundStyle(Ink.ink).accessibilityLabel("Background")
        }
    }
    private func tool(_ name: String, _ icon: String, on: Bool, _ run: @escaping () -> Void) -> some View { Button(action: run) { Image(systemName: icon).frame(maxWidth: .infinity, minHeight: 44) }.foregroundStyle(on ? Ink.ink : Ink.faint.opacity(0.5)).disabled(!on).accessibilityLabel(name) }
    private var tray: some View {
        VStack(spacing: 10) {
            ScrollView(.horizontal, showsIndicators: false) { HStack { ForEach(["All"] + app.words.categories.filter { c in app.items.contains { $0.category == c && $0.status != "archived" } }, id: \.self) { c in Chip(text: c, on: category == c) { category = c } } }.padding(.horizontal, 20) }
            ScrollView(.horizontal, showsIndicators: false) {
                LazyHStack(spacing: 10) {
                    ForEach(app.items.filter { $0.status != "archived" && (category == "All" || $0.category == category) }) { g in
                        let on = pieces.contains { $0.itemId == g.id }
                        Button { if on { picked = g.id } else { add(g.id) } } label: { Thumb(path: g.image, size: 84).overlay { if on { RoundedRectangle(cornerRadius: 5).strokeBorder(Ink.chalk, lineWidth: 2) } } }.buttonStyle(.plain).draggable(g.id) { Thumb(path: g.image, size: 110) }
                            .accessibilityLabel(on ? "\(g.name), on the canvas" : "Add \(g.name)")
                    }
                }.padding(.horizontal, 20)
            }.frame(height: 88)
        }.padding(.vertical, 12).background(Ink.paper.ignoresSafeArea(edges: .bottom))
    }

    // MARK: Changes
    private func edit(_ id: String, _ f: (inout Placed) -> Void) { if let i = pieces.firstIndex(where: { $0.itemId == id }) { f(&pieces[i]) } }
    private func commit() { if let before, before != pieces { past.append(before); if past.count > 60 { past.removeFirst() }; future = []; dirty = true }; before = nil; grab = nil }
    private func change(_ f: (inout [Placed]) -> Void) { before = pieces; withAnimation(.snappy(duration: 0.25)) { f(&pieces) }; commit(); UISelectionFeedbackGenerator().selectionChanged() }
    private func change(_ id: String?, _ f: (inout Placed) -> Void) { guard let id else { return }; change { l in if let i = l.firstIndex(where: { $0.itemId == id }) { f(&l[i]) } } }
    private func nudge(_ id: String, _ x: Double, _ y: Double) { change(id) { $0.x = min(1.05, max(-0.05, $0.x + x)); $0.y = min(1.05, max(-0.05, $0.y + y)) } }
    private func remove(_ id: String) { change { $0.removeAll { $0.itemId == id } }; picked = nil }
    private func add(_ id: String, at: CGPoint? = nil) {
        guard !pieces.contains(where: { $0.itemId == id }), let g = app.index[id] else { return }
        guard pieces.count < 24 else { app.say("An outfit holds up to 24 pieces.", bad: true); return }
        let s = FlatLayout.landing(slot: app.slot(g.subtype), taken: pieces.count), top = (pieces.map(\.z).max() ?? -1) + 1
        change { $0.append(Placed(itemId: id, x: at.map { Double($0.x) } ?? s.x, y: at.map { Double($0.y) } ?? s.y, w: s.w, rotation: 0, z: top)) }
        picked = id
    }
    private func step(_ from: inout [[Placed]], _ to: inout [[Placed]]) { guard let p = from.popLast() else { return }; to.append(pieces); withAnimation(.snappy(duration: 0.2)) { pieces = p }; dirty = true; if let picked, !p.contains(where: { $0.itemId == picked }) { self.picked = nil } }
}
private struct BoardPiece: View {
    var item: Garment
    var width: CGFloat
    var chosen: Bool
    var place: String
    var nudge: (Double, Double) -> Void
    var remove: () -> Void
    var body: some View {
        RemotePicture(path: item.image, pixels: 700).frame(width: width).fixedSize(horizontal: false, vertical: true)
            .shadow(color: .black.opacity(0.14), radius: 5, y: 4)
            .overlay { if chosen { Rectangle().strokeBorder(Ink.chalk, style: StrokeStyle(lineWidth: 1.5, dash: [5, 4])).padding(-5) } }
            .contentShape(.rect)
            .accessibilityElement(children: .ignore)
            .accessibilityLabel(item.name)
            .accessibilityValue(place)
            .accessibilityAddTraits(chosen ? [.isButton, .isSelected] : .isButton)
            .accessibilityAction(named: "Move up") { nudge(0, -0.05) }
            .accessibilityAction(named: "Move down") { nudge(0, 0.05) }
            .accessibilityAction(named: "Move left") { nudge(-0.05, 0) }
            .accessibilityAction(named: "Move right") { nudge(0.05, 0) }
            .accessibilityAction(named: "Remove", remove)
    }
}
struct LookDetails: View {
    @Environment(AppModel.self) private var app
    @Environment(\.dismiss) private var dismiss
    var start: CanvasStart
    var pieces: [Placed]
    var ground: String
    var done: () -> Void
    @State private var name = ""
    @State private var notes = ""
    @State private var tags = ""
    @State private var occasions: [String] = []
    @State private var groups: [String] = []
    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: 20) {
                    Flatlay(pieces: pieces, ground: ground, label: "Your outfit").frame(width: 150).frame(maxWidth: .infinity)
                    Labeled(label: "Name") { TextField("Monday, sorted", text: $name).boxed().accessibilityIdentifier("outfit-name") }
                    Labeled(label: "Good for") { ChipPicker(all: app.words.occasions, chosen: $occasions) }
                    if let cs = app.state?.collections, !cs.isEmpty { Labeled(label: "Collections") { Flow { ForEach(cs) { c in Chip(text: c.name, on: groups.contains(c.id)) { groups.toggle(c.id) } } } } }
                    Labeled(label: "Tags", hint: "Separate them with commas.") { TextField("layers, easy", text: $tags).textInputAutocapitalization(.never).boxed() }
                    Labeled(label: "Notes") { TextField("Optional", text: $notes, axis: .vertical).lineLimit(2...5).padding(.vertical, 10).boxed() }
                }.padding(20)
            }
            .footer { WorkButton("Save outfit") { await save() }.buttonStyle(.ink(wide: true)).disabled(name.trimmingCharacters(in: .whitespaces).isEmpty).accessibilityIdentifier("save-outfit") }
            .page().navigationTitle("Name this outfit").toolbarTitleDisplayMode(.inline).toolbar { ToolbarItem(placement: .cancellationAction) { Button("Back") { dismiss() } } }
        }.onAppear { if let l = start.look { name = l.name; notes = l.notes; tags = l.tags.joined(separator: ", "); occasions = l.occasions; groups = l.collectionIds } else { name = start.title; occasions = start.occasion.isEmpty ? [] : [start.occasion] } }
    }
    private func save() async {
        let list = tags.split(separator: ",").map { $0.trimmingCharacters(in: .whitespaces) }.filter { !$0.isEmpty }.map { String($0.prefix(24)) }
        let body: JSON = ["name": .string(name), "notes": .string(notes), "tags": .list(Array(list.prefix(12))), "occasions": .list(Array(occasions.prefix(8))), "collectionIds": .list(groups), "background": .string(ground), "favourite": .bool(start.look?.favourite ?? false), "source": .string(start.look?.source ?? "studio"), "pieces": .array(pieces.map(\.json))]
        let r = await app.act("Outfit saved") { if let l = start.look { try await app.api.send("outfits/\(l.id)", method: "PUT", json: body) } else { try await app.api.send("outfits", json: body) } }
        if r != nil { dismiss(); done() }
    }
}
