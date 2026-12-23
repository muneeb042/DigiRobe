import SwiftUI

struct StylistView: View {
    @Environment(AppModel.self) private var app
    @State private var messages: [ChatMessage] = []
    @State private var chatId: String?
    @State private var text = ""
    @State private var waiting = false
    @State private var consent = false
    @State private var running: Task<Void, Never>?
    @FocusState private var typing: Bool
    private let starters = ["What should I wear today?", "Suggest five smart-casual outfits using my existing clothes", "Something warm for dinner", "Wedding guest, no black", "What is my closet missing?"]
    var body: some View {
        NavigationStack {
            ScrollViewReader { reader in
                ScrollView {
                    LazyVStack(alignment: .leading, spacing: 18) {
                        if messages.isEmpty { opening }
                        ForEach(messages) { m in MessageView(m: m).id(m.id) }
                        if waiting { HStack(spacing: 10) { ProgressView(); Text("Looking through your closet").font(.text(15)).foregroundStyle(Ink.soft) }.id("waiting") }
                    }.padding(20)
                }
                .scrollDismissesKeyboard(.interactively)
                .onChange(of: messages.last?.id) { _, id in if let id { withAnimation { reader.scrollTo(id, anchor: .top) } } }
                .onChange(of: waiting) { _, w in if w { withAnimation { reader.scrollTo("waiting", anchor: .bottom) } } }
            }
            .safeAreaInset(edge: .bottom) { composer }
            .page().navigationTitle("Stylist").toolbarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .topBarLeading) {
                    Menu {
                        ForEach(app.insights?.chats ?? []) { c in Button(c.title) { load(c.id) } }
                        if let chatId { Divider(); Button("Delete this conversation", systemImage: "trash", role: .destructive) { Task { if await app.delete("stylist/\(chatId)", "Conversation deleted") { reset() } } } }
                    } label: { Image(systemName: "clock.arrow.circlepath") }.disabled(app.insights?.chats.isEmpty != false && chatId == nil).accessibilityLabel("Earlier conversations")
                }
                ToolbarItem(placement: .topBarTrailing) { Button { reset() } label: { Image(systemName: "square.and.pencil") }.disabled(messages.isEmpty).accessibilityLabel("New conversation") }
            }
        }
        .sheet(isPresented: $consent, onDismiss: takeAsk) { ConsentSheet() }
        .onAppear { if app.mustAskConsent { consent = true } else { takeAsk() } }
        .onChange(of: app.ask) { takeAsk() }
        .onChange(of: app.state?.user.email) { reset() }
    }
    private var opening: some View {
        VStack(alignment: .leading, spacing: 18) {
            BigTitle(text: "What are you dressing for?", sub: "Every outfit here uses only clothes you own. Things to buy come up only when you ask.")
            ForEach(starters, id: \.self) { s in Button { send(s) } label: { HStack { Text(s).font(.text(15.5)).multilineTextAlignment(.leading); Spacer(); Image(systemName: "arrow.up.right").imageScale(.small).foregroundStyle(Ink.faint) }.card(14) }.buttonStyle(.plain) }
            Text(app.usesModel ? "Answered by Claude, an AI model. It can be wrong, so trust your mirror." : "Answered by DigiRobe’s own styling rules.").font(.note).foregroundStyle(Ink.faint)
        }
    }
    private var composer: some View {
        HStack(alignment: .bottom, spacing: 8) {
            TextField("Ask your stylist", text: $text, axis: .vertical).lineLimit(1...4).focused($typing).padding(.vertical, 11).boxed().accessibilityIdentifier("ask")
            Button { send(text) } label: { Image(systemName: "arrow.up").font(.system(size: 17, weight: .semibold)).foregroundStyle(Ink.paper).frame(width: 46, height: 46).background(Ink.ink, in: .rect(cornerRadius: 5)) }.disabled(waiting || text.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty).opacity(waiting || text.isEmpty ? 0.4 : 1).accessibilityLabel("Send").accessibilityIdentifier("send")
        }.padding(.horizontal, 20).padding(.vertical, 10).background(Ink.wall)
    }
    private func takeAsk() { guard let q = app.ask, !waiting, !app.mustAskConsent else { return }; app.ask = nil; reset(); send(q) }
    private func reset() { running?.cancel(); messages = []; chatId = nil; waiting = false }
    private func load(_ id: String) {
        reset(); chatId = id; waiting = true
        running = Task { do { messages = try await app.api.call("stylist/\(id)") } catch is CancellationError { return } catch { app.say(error.localizedDescription, bad: true); chatId = nil }; waiting = false }
    }
    private func send(_ q: String) {
        let q = q.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !q.isEmpty, !waiting else { return }
        text = ""; typing = false; waiting = true
        let mine = ChatMessage(id: UUID().uuidString, role: "user", content: q)
        messages.append(mine)
        running = Task {
            do {
                var j: [String: JSON] = ["text": .string(q)]
                if let chatId { j["chatId"] = .string(chatId) }
                let a: ChatAnswer = try await app.api.call("stylist", json: .object(j))
                try Task.checkCancellation()
                chatId = a.chatId
                messages.append(a.message)
                UIAccessibility.post(notification: .announcement, argument: a.message.content)
            } catch is CancellationError { return } catch { messages.removeAll { $0.id == mine.id }; text = q; app.say(error.localizedDescription, bad: true) }
            waiting = false
        }
    }
}
struct MessageView: View {
    @Environment(AppModel.self) private var app
    var m: ChatMessage
    var body: some View {
        if m.role == "user" { Text(m.content).font(.text(16)).padding(.horizontal, 14).padding(.vertical, 10).background(Ink.ink, in: .rect(cornerRadius: 10)).foregroundStyle(Ink.paper).frame(maxWidth: .infinity, alignment: .trailing).padding(.leading, 40) }
        else {
            VStack(alignment: .leading, spacing: 14) {
                Text(m.content).font(.text(16.5)).fixedSize(horizontal: false, vertical: true)
                if let p = m.payload {
                    if let n = p.note { Text(n).font(.note).foregroundStyle(Ink.faint) }
                    ForEach(p.outfits) { o in if !app.garments(o.itemIds).isEmpty { IdeaCard(idea: o) } }
                    if !p.purchases.isEmpty {
                        VStack(alignment: .leading, spacing: 12) {
                            Text("You do not own these").font(.head)
                            ForEach(p.purchases, id: \.self) { b in
                                HStack(alignment: .top, spacing: 12) {
                                    Circle().fill(Color(hex: app.words.colors.first { $0.name == b.color }?.hex ?? "#94979c")).frame(width: 18, height: 18).overlay { Circle().strokeBorder(.black.opacity(0.12)) }
                                    VStack(alignment: .leading, spacing: 2) { Text(b.name).font(.text(15.5, .medium)); Text(b.why).font(.note).foregroundStyle(Ink.soft) }
                                    Spacer(minLength: 0)
                                    WorkButton(action: { await wish(b) }) { Image(systemName: "heart") }.accessibilityLabel("Add \(b.name) to your wishlist")
                                }
                            }
                        }.padding(16).overlay { DashedBox().allowsHitTesting(false) }
                    }
                }
            }
        }
    }
    private func wish(_ b: ChatMessage.Payload.Purchase) async {
        var v = GarmentDraft()
        if let s = app.words.subtype(b.subtype) { v.choose(s) }
        v.name = b.name; v.colorName = b.color; v.colorHex = app.words.colors.first { $0.name == b.color }?.hex ?? "#94979c"; v.notes = b.why
        await app.act("Added to your wishlist") { try await app.api.send("wishlist", json: .object(v.json(currency: app.currency, wish: true))) }
    }
}
