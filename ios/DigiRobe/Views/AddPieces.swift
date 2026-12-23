import PhotosUI
import SwiftUI

struct PieceDraft: Identifiable {
    enum Step: Equatable { case cutting, uploading, ready, saving, saved, failed(String) }
    let id = UUID()
    var step = Step.cutting
    var photo: UIImage?
    var cut: UIImage?
    var useCut = true
    var tags: Tags?
    var guessed = false
    var imageId: String?
    var v = GarmentDraft()
    var errors: [String: String] = [:]
    var shown: UIImage? { useCut ? cut ?? photo : photo }
    var working: String? { switch step { case .cutting: "Removing the background"; case .uploading: "Reading the colours"; case .saving: "Saving"; default: nil } }
}

struct AddPieces: View {
    @Environment(AppModel.self) private var app
    @Environment(\.dismiss) private var dismiss
    @State private var drafts: [PieceDraft] = []
    @State private var current: UUID?
    @State private var picked: [PhotosPickerItem] = []
    @State private var camera = false
    @State private var leaving = false
    @State private var consent = false
    @State private var queue: Task<Void, Never>?
    private var at: Int? { drafts.firstIndex { $0.id == current } }
    private var left: [PieceDraft] { drafts.filter { $0.step != .saved } }
    var body: some View {
        NavigationStack {
            Group { if drafts.isEmpty { start } else { work } }
                .page()
                .navigationTitle(drafts.isEmpty ? "" : left.count > 1 ? "\(left.count) pieces" : "New piece").toolbarTitleDisplayMode(.inline)
                .toolbar {
                    ToolbarItem(placement: .cancellationAction) { Button("Close") { if left.isEmpty { dismiss() } else { leaving = true } } }
                    if left.count > 1 { ToolbarItem(placement: .primaryAction) { WorkButton("Save all") { await saveAll() }.disabled(!left.allSatisfy { $0.step == .ready }) } }
                }
                .confirmationDialog("Leave without saving?", isPresented: $leaving, titleVisibility: .visible) { Button("Discard \(left.count) piece\(left.count == 1 ? "" : "s")", role: .destructive) { queue?.cancel(); dismiss() } }
        }
        .onChange(of: picked) { _, now in guard !now.isEmpty else { return }; take(now); picked = [] }
        .fullScreenCover(isPresented: $camera) { Camera { img in add([{ img.jpegData(compressionQuality: 0.95) }]) }.ignoresSafeArea() }
        .sheet(isPresented: $consent) { ConsentSheet() }
        .onAppear { if app.mustAskConsent { consent = true } }
    }
    private var start: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 22) {
                BigTitle(text: "Add pieces", sub: app.usesModel ? "Claude fills in the details from each photo. You check them and save." : "The background comes off on your phone and the colour is read for you. Pick the type, and the rest is optional.")
                VStack(spacing: 12) {
                    Image(systemName: "hanger").font(.system(size: 40, weight: .ultraLight)).foregroundStyle(Ink.soft)
                    if Camera.available { Button { camera = true } label: { Label("Take a photo", systemImage: "camera") }.buttonStyle(.ink(wide: true)) }
                    PhotosPicker(selection: $picked, maxSelectionCount: 20, matching: .images) { Label("Choose photos", systemImage: "photo.on.rectangle") }.buttonStyle(InkButton(look: Camera.available ? .line : .solid, wide: true)).accessibilityIdentifier("choose-photos")
                }.padding(26).overlay { DashedBox().allowsHitTesting(false) }
                Button("Add a piece without a photo") { var d = PieceDraft(); d.step = .ready; drafts.append(d); current = d.id }.buttonStyle(.quiet).frame(maxWidth: .infinity).accessibilityIdentifier("no-photo")
                Notice(text: "Lay each piece flat or hang it against a plain surface of another colour, in daylight, with the whole garment in the picture.")
            }.padding(20)
        }
    }
    private var work: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 18) {
                ScrollView(.horizontal, showsIndicators: false) {
                    HStack(spacing: 8) {
                        ForEach(drafts) { d in
                            Button { current = d.id } label: {
                                ZStack { Ink.tile; if let i = d.shown { Image(uiImage: i).resizable().scaledToFit().padding(5) } else { Image(systemName: "hanger").foregroundStyle(Ink.faint) }
                                    if d.step == .saved { Ink.ink.opacity(0.55); Image(systemName: "checkmark").foregroundStyle(.white) } else if case .failed = d.step { Ink.bad.opacity(0.7); Image(systemName: "xmark").foregroundStyle(.white) } else if d.working != nil { ProgressView() }
                                }.frame(width: 58, height: 58).clipShape(.rect(cornerRadius: 6)).overlay { if d.id == current { RoundedRectangle(cornerRadius: 6).strokeBorder(Ink.chalk, lineWidth: 2) } }
                            }.buttonStyle(.plain).accessibilityLabel("Piece \((drafts.firstIndex { $0.id == d.id } ?? 0) + 1)")
                        }
                        PhotosPicker(selection: $picked, maxSelectionCount: 20, matching: .images) { DashedBox().frame(width: 58, height: 58).overlay { Image(systemName: "plus").foregroundStyle(Ink.soft) }.contentShape(.rect) }.accessibilityLabel("Add more photos")
                    }.padding(.horizontal, 20)
                }.padding(.horizontal, -20)
                if let i = at { editor($drafts[i]) } else { Blank(icon: "checkmark", title: "All saved", text: "Your new pieces are on the rail.") { Button("See my closet") { app.tab = .closet; dismiss() }.buttonStyle(.ink) } }
            }.padding(20)
        }
        .scrollDismissesKeyboard(.interactively)
        .footer { if let i = at, drafts[i].step != .saved { WorkButton(left.count > 1 ? "Save and next" : "Save to closet") { await saveOne(drafts[i].id) }.buttonStyle(.ink(wide: true)).disabled(drafts[i].step != .ready).accessibilityIdentifier("save-piece") } }
    }
    @ViewBuilder private func editor(_ d: Binding<PieceDraft>) -> some View {
        let x = d.wrappedValue
        if let img = x.shown {
            Color.clear.aspectRatio(1, contentMode: .fit).overlay { Image(uiImage: img).resizable().scaledToFit().padding(x.useCut && x.cut != nil ? 18 : 0) }.background(Ink.tile).clipShape(.rect(cornerRadius: 8))
                .overlay(alignment: .bottom) { if let w = x.working { HStack { ProgressView(); Text(w).font(.text(15)) }.frame(maxWidth: .infinity).padding(12).background(Ink.paper.opacity(0.92)) } }.clipShape(.rect(cornerRadius: 8))
        }
        if case .failed(let why) = x.step {
            VStack(alignment: .leading, spacing: 10) { Text("This photo did not work").font(.head).foregroundStyle(Ink.bad); Text(why).font(.text(15)); HStack { Button("Try again") { run(x.id) }.buttonStyle(.ink); Button("Remove") { remove(x.id) }.buttonStyle(.line) } }.card()
        } else if x.step == .saved { Notice(text: "Saved to your closet.") }
        else {
            if x.cut != nil { Toggle("Remove background", isOn: Binding(get: { x.useCut }, set: { v in d.wrappedValue.useCut = v; run(x.id, again: true) })).font(.text(15)).disabled(x.step != .ready) }
            else if x.photo != nil, x.step == .ready { Text("No clear outline was found, so the whole photo is kept. A plain surface helps.").font(.note).foregroundStyle(Ink.faint) }
            if let t = x.tags { Notice(text: t.note ?? (t.by == "claude" ? "Claude filled this in from the photo. Change anything that is off." : x.guessed ? "Your phone guessed the type and the colour was read from the photo. Change anything that is off." : "The colour was read from the photo. Choose the type and add what you like."), warn: t.note != nil) }
            GarmentForm(v: d.v, errors: x.errors)
            if drafts.count > 1 { Button("Discard this piece", role: .destructive) { remove(x.id) }.buttonStyle(.danger) }
        }
    }

    // MARK: Work
    private func take(_ list: [PhotosPickerItem]) { add(list.map { p in { try? await p.loadTransferable(type: Data.self) } }) }
    private func add(_ sources: [() async -> Data?]) {
        for s in sources {
            let d = PieceDraft()
            drafts.append(d)
            if current == nil || drafts.count == 1 { current = d.id }
            let before = queue
            // One at a time, so the phone does not run out of memory.
            queue = Task { @MainActor in
                await before?.value
                guard !Task.isCancelled else { return }
                if let data = await s(), let img = Cutout.prepare(data) { set(d.id) { $0.photo = img }; await process(d.id) } else { set(d.id) { $0.step = .failed("The picture could not be opened.") } }
            }
        }
    }
    private func set(_ id: UUID, _ change: (inout PieceDraft) -> Void) { if let i = drafts.firstIndex(where: { $0.id == id }) { change(&drafts[i]) } }
    private func run(_ id: UUID, again: Bool = false) { let before = queue; queue = Task { @MainActor in await before?.value; await process(id, keepCut: again) } }
    /// Cuts out and reads the photo. Nothing is uploaded here but the picture that will be kept.
    private func process(_ id: UUID, keepCut: Bool = false) async {
        guard let start = drafts.first(where: { $0.id == id }), let photo = start.photo else { return }
        if !keepCut {
            set(id) { $0.step = .cutting }
            let r = await Cutout.lift(photo)
            let kind = await Cutout.guess(photo)
            set(id) { d in
                d.cut = r.lifted ? r.image : nil
                d.useCut = r.lifted
                if d.v.subtype.isEmpty, let kind, let s = app.words.subtype(kind) { d.v.choose(s); d.guessed = true }
            }
        }
        set(id) { $0.step = .uploading }
        do {
            let imageId = try await upload(id)
            let tags: Tags = try await app.api.call("images/\(imageId)/tags", method: "POST")
            set(id) { d in d.tags = tags; d.imageId = imageId; d.v.fill(tags, words: app.words); d.step = .ready }
        } catch is CancellationError {} catch { set(id) { $0.step = .failed(error.localizedDescription) } }
    }
    private func upload(_ id: UUID) async throws -> String {
        guard let d = drafts.first(where: { $0.id == id }), let photo = d.photo else { throw APIError(status: 0, message: "The picture is missing.") }
        let cut = d.useCut ? d.cut : nil
        let bytes = await Task.detached { cut?.fitted(1200).pngData() ?? photo.fitted(1200).jpegData(compressionQuality: 0.9) }.value
        guard let bytes else { throw APIError(status: 0, message: "The picture could not be prepared.") }
        return try await app.api.upload(bytes, png: cut != nil)
    }
    private func remove(_ id: UUID) { drafts.removeAll { $0.id == id }; current = left.first?.id ?? drafts.first?.id }
    private func save(_ id: UUID) async -> Bool {
        guard let d = drafts.first(where: { $0.id == id }) else { return false }
        guard !d.v.subtype.isEmpty else { set(id) { $0.errors = ["subtype": "Choose what kind of piece this is"] }; current = id; return false }
        set(id) { $0.step = .saving; $0.errors = [:] }
        do {
            var j = d.v.json(currency: app.currency)
            j["imageId"] = .s(d.imageId)
            j["taggedBy"] = .string(d.tags?.by ?? "you")
            let _: Created = try await app.api.call("items", json: .object(j))
            set(id) { $0.step = .saved }
            return true
        } catch { let e = error as? APIError; set(id) { $0.step = .ready; $0.errors = e?.fields ?? [:] }; app.say(error.localizedDescription, bad: true); return false }
    }
    private func saveOne(_ id: UUID) async {
        guard await save(id) else { return }
        if let next = left.first { current = next.id; await app.act {} } else { await app.act("Added to your closet") {}; dismiss() }
    }
    private func saveAll() async {
        for d in left where d.step == .ready { if !(await save(d.id)) { break } }
        if left.isEmpty { await app.act("Added to your closet") {}; dismiss() } else { await app.act {} }
    }
}
extension UIImage {
    func fitted(_ longest: CGFloat) -> UIImage {
        let w = size.width * scale, h = size.height * scale, k = min(1, longest / max(w, h))
        let f = UIGraphicsImageRendererFormat(); f.scale = 1; f.opaque = false
        return UIGraphicsImageRenderer(size: .init(width: (w * k).rounded(), height: (h * k).rounded()), format: f).image { _ in draw(in: .init(x: 0, y: 0, width: (w * k).rounded(), height: (h * k).rounded())) }
    }
}
struct Camera: UIViewControllerRepresentable {
    static var available: Bool { UIImagePickerController.isSourceTypeAvailable(.camera) }
    var done: (UIImage) -> Void
    @Environment(\.dismiss) private var dismiss
    func makeCoordinator() -> Coordinator { Coordinator(self) }
    func makeUIViewController(context: Context) -> UIImagePickerController { let p = UIImagePickerController(); p.sourceType = .camera; p.delegate = context.coordinator; return p }
    func updateUIViewController(_ c: UIImagePickerController, context: Context) {}
    final class Coordinator: NSObject, UIImagePickerControllerDelegate, UINavigationControllerDelegate {
        let parent: Camera
        init(_ p: Camera) { parent = p }
        func imagePickerController(_ p: UIImagePickerController, didFinishPickingMediaWithInfo info: [UIImagePickerController.InfoKey: Any]) { if let i = info[.originalImage] as? UIImage { parent.done(i) }; parent.dismiss() }
        func imagePickerControllerDidCancel(_ p: UIImagePickerController) { parent.dismiss() }
    }
}
