import SwiftUI

struct TodayView: View {
    @Environment(AppModel.self) private var app
    @State private var pick = 0
    @State private var plan: PlanSheet.Start?
    @State private var add = false
    @State private var open: Garment?
    private var hello: String { let h = Calendar.current.component(.hour, from: Date()); return h < 5 ? "Still up" : h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening" }
    private var unanswered: [Entry] { app.entries.filter { $0.status == "planned" && $0.day < app.today && $0.day >= Days.add(app.today, -7) }.prefix(2).map { $0 } }
    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: 30) {
                    header
                    ForEach(unanswered) { e in asked(e) }
                    if app.items.isEmpty { Blank(title: "Let’s fill the rail", text: "Start with what you wear most. With a top, a bottom and shoes in here, this page begins suggesting what to put on.") { Button("Add your first pieces") { add = true }.buttonStyle(.ink) } }
                    else { outfit; week; numbers; resting }
                }.padding(.horizontal, 20).padding(.bottom, 30)
            }
            .refreshable { await app.reload() }
            .page()
            .toolbar {
                ToolbarItem(placement: .topBarLeading) { Text("DigiRobe").font(.display(24, .title2)).fixedSize() }.plainBar()
                ToolbarItem(placement: .topBarTrailing) { NavigationLink { MoreView() } label: { Image(systemName: "person.crop.circle") }.accessibilityLabel("You: numbers, wishlist, style and account").accessibilityIdentifier("you") }
            }
            .toolbarTitleDisplayMode(.inline)
        }
        .sheet(item: $plan) { PlanSheet(start: $0) }
        .sheet(item: $open) { ItemSheet(id: $0.id) }
        .fullScreenCover(isPresented: $add) { AddPieces() }
    }
    private var header: some View {
        VStack(alignment: .leading, spacing: 10) {
            if app.offline { Notice(text: "You are offline. This is your wardrobe as it was last loaded.", warn: true) }
            else if app.isDemo { HStack { Text("A sample wardrobe, erased after two days.").font(.note); Spacer(); WorkButton("Make my own") { await app.signOut() }.font(.text(13.5, .medium, .footnote)).foregroundStyle(Ink.chalk) }.padding(12).background(Ink.chalkSoft, in: .rect(cornerRadius: 6)) }
            Text(Days.format(app.today, "EEEEdMMMM")).font(.text()).foregroundStyle(Ink.soft).padding(.top, 6)
            Text("\(hello), \(app.state?.user.name.split(separator: " ").first.map(String.init) ?? "")").font(.display(42)).tracking(-0.9).accessibilityAddTraits(.isHeader)
            if let w = app.state?.weather[app.today] {
                VStack(alignment: .leading, spacing: 4) { WeatherLine(w: w, words: true).font(.text(16.5)); Text(app.state?.profile.place?.components(separatedBy: ",").first.map { $0 + (w.isEstimate ? ", seasonal estimate" : "") } ?? "Set your city in My style").font(.note).foregroundStyle(Ink.faint).lineLimit(1) }
            }
        }
    }
    private func asked(_ e: Entry) -> some View {
        HStack(spacing: 12) {
            EntryArt(entry: e).frame(width: 50)
            Text("Did you wear **\(e.outfitName)** on \(Days.format(e.day, "EEEE"))?").font(.text(15))
            Spacer(minLength: 0)
            WorkButton("Yes") { await app.patch("calendar/\(e.id)", ["status": "worn"], "Logged as worn") }.buttonStyle(.ink)
            WorkButton("No") { await app.patch("calendar/\(e.id)", ["status": "skipped"]) }.buttonStyle(.line)
        }.card(10)
    }
    @ViewBuilder private var outfit: some View {
        let planned = app.entries.filter { $0.day == app.today && $0.status != "skipped" }
        VStack(alignment: .leading, spacing: 12) {
            SectionHead(title: planned.isEmpty ? "Today’s idea" : "Today’s outfit")
            if let e = planned.first {
                VStack(alignment: .leading, spacing: 12) {
                    EntryArt(entry: e)
                    Text(e.outfitName).font(.display(27, .title))
                    Text([e.occasion, e.notes].filter { !$0.isEmpty }.joined(separator: " · ")).font(.text(15)).foregroundStyle(Ink.soft)
                    if e.status == "worn" { Label("Worn today", systemImage: "checkmark").font(.text(15, .medium)).foregroundStyle(Ink.good) }
                    else { WorkButton(action: { await app.patch("calendar/\(e.id)", ["status": "worn"], "Logged as worn") }) { Label("Wearing it", systemImage: "checkmark") }.buttonStyle(.ink) }
                }.card(12)
            } else if let ideas = app.insights?.ideas, !ideas.isEmpty {
                IdeaCard(idea: ideas[pick % ideas.count]).id(ideas[pick % ideas.count].id)
                HStack { if ideas.count > 1 { Button("Show me another") { withAnimation { pick += 1 } }.buttonStyle(.quiet).underline() }; Spacer(); Text("From DigiRobe’s styling rules").font(.note).foregroundStyle(Ink.faint) }
            } else if app.insights == nil { RoundedRectangle(cornerRadius: 8).fill(Ink.tile).aspectRatio(0.8, contentMode: .fit).overlay { ProgressView() } }
            else { Blank(title: "Almost enough for an outfit", text: "A full look needs a top, a bottom and shoes that are ready to wear.") { Button("Add more pieces") { add = true }.buttonStyle(.line) } }
        }
    }
    private var week: some View {
        VStack(alignment: .leading, spacing: 12) {
            SectionHead(title: "The week ahead", link: "Calendar") { app.tab = .calendar }
            ScrollView(.horizontal, showsIndicators: false) {
                HStack(alignment: .top, spacing: 12) {
                    ForEach(0..<7, id: \.self) { n in
                        let d = Days.add(app.today, n), e = app.entries.first { $0.day == d && $0.status != "skipped" }
                        VStack(alignment: .leading, spacing: 6) {
                            Text(n == 0 ? "Today" : Days.format(d, "EEEd")).font(.text(14, n == 0 ? .medium : .regular, .subheadline))
                            if let w = app.state?.weather[d] { WeatherLine(w: w).font(.text(12, .regular, .caption)) }
                            if let e { Button { app.tab = .calendar } label: { EntryArt(entry: e) }.buttonStyle(.plain); Text(e.outfitName).font(.note).lineLimit(1) }
                            else { Button { plan = .init(day: d) } label: { DashedBox().aspectRatio(0.8, contentMode: .fit).overlay { Image(systemName: "plus").foregroundStyle(Ink.soft) }.contentShape(.rect) }.buttonStyle(.plain).accessibilityLabel("Plan \(Days.format(d, "EEEE"))") }
                        }.frame(width: 126)
                    }
                }.padding(.horizontal, 20)
            }.padding(.horizontal, -20)
        }
    }
    @ViewBuilder private var numbers: some View {
        VStack(alignment: .leading, spacing: 10) {
            SectionHead(title: "In numbers")
            HStack {
                Figure(value: "\(app.items.filter { $0.status != "archived" }.count)", label: "Pieces")
                Figure(value: "\(app.looks.count)", label: "Outfits")
                Figure(value: Money.text(app.insights?.stats.average, app.currency), label: "Per wear")
            }
        }
    }
    @ViewBuilder private var resting: some View {
        if let ids = app.insights?.stats.resting.prefix(4), !ids.isEmpty {
            VStack(alignment: .leading, spacing: 4) {
                SectionHead(title: "Worth another outing")
                ForEach(app.garments(Array(ids))) { g in
                    HStack(spacing: 14) {
                        Button { open = g } label: { HStack(spacing: 14) { Thumb(path: g.image); VStack(alignment: .leading) { Text(g.name).font(.text()).lineLimit(1); Text(g.lastWorn == nil ? (g.wears > 0 ? "Not since you added it" : "Never worn") : "Worn \(Days.ago(g.lastWorn, app.today))").font(.note).foregroundStyle(Ink.faint) }; Spacer() } }.buttonStyle(.plain)
                        Button("Style it") { app.ask = "Style my \(g.name.lowercased()) three ways"; app.tab = .stylist }.buttonStyle(.quiet)
                    }.padding(.vertical, 5)
                    Divider()
                }
            }
        }
    }
}
struct DashedBox: View { var body: some View { RoundedRectangle(cornerRadius: 6).strokeBorder(Ink.chalk.opacity(0.55), style: .init(lineWidth: 1.4, dash: [5, 4])) } }
struct Figure: View {
    var value: String
    var label: String
    var body: some View { VStack(alignment: .leading, spacing: 0) { Text(value).font(.display(32, .title)).lineLimit(1).minimumScaleFactor(0.6).monospacedDigit(); Text(label).font(.note).foregroundStyle(Ink.faint) }.frame(maxWidth: .infinity, alignment: .leading).accessibilityElement(children: .combine) }
}
extension ToolbarContent {
    /// Keeps the wordmark off the glass that iOS 26 puts behind bar buttons.
    @ToolbarContentBuilder func plainBar() -> some ToolbarContent { if #available(iOS 26.0, *) { self.sharedBackgroundVisibility(.hidden) } else { self } }
}

/// A suggested outfit with its reasons, swaps, and what to do with it.
struct IdeaCard: View {
    @Environment(AppModel.self) private var app
    @State var idea: Idea
    @State private var swapping: Garment?
    @State private var saved: String?
    @State private var plan: PlanSheet.Start?
    @State private var why = false
    var body: some View {
        let mood = app.verdict(idea.itemIds)
        VStack(alignment: .leading, spacing: 12) {
            Flatlay(pieces: app.arrange(idea.itemIds), label: idea.title)
            Text(idea.title).font(.display(26, .title)).fixedSize(horizontal: false, vertical: true)
            ForEach(idea.why, id: \.self) { Text($0).font(.text(15)).foregroundStyle(Ink.soft).fixedSize(horizontal: false, vertical: true) }
            Text("Tap a piece to change it").font(.note).foregroundStyle(Ink.faint)
            ScrollView(.horizontal, showsIndicators: false) { HStack(spacing: 8) { ForEach(app.garments(idea.itemIds)) { g in Button { swapping = g } label: { Thumb(path: g.image) }.buttonStyle(.plain).accessibilityLabel("Change \(g.name)") } } }
            HStack(spacing: 8) {
                WorkButton(action: { if saved == nil { saved = await app.save(idea) } }) { Label(saved == nil ? "Save" : "Saved", systemImage: saved == nil ? "bookmark" : "bookmark.fill") }.buttonStyle(.ink).disabled(saved != nil)
                WorkButton(action: { if saved == nil { saved = await app.save(idea, quiet: true) }; if let saved { plan = .init(day: app.today, outfitId: saved, occasion: idea.occasion) } }) { Label("Plan", systemImage: "calendar.badge.plus") }.buttonStyle(.line)
                Spacer()
                Button { Task { await app.react(idea.itemIds, mood > 0 ? 0 : 1) } } label: { Image(systemName: mood > 0 ? "hand.thumbsup.fill" : "hand.thumbsup").frame(width: 40, height: 40) }.accessibilityLabel("More like this")
                Button { if mood < 0 { Task { await app.react(idea.itemIds, 0) } } else { why = true } } label: { Image(systemName: mood < 0 ? "hand.thumbsdown.fill" : "hand.thumbsdown").frame(width: 40, height: 40) }.accessibilityLabel("Less like this")
            }.foregroundStyle(Ink.ink)
        }.card(12)
            .confirmationDialog("What was off?", isPresented: $why, titleVisibility: .visible) {
                ForEach([("The colours", "colours"), ("The shapes", "shapes"), ("Wrong for the occasion", "occasion"), ("I wear this too often", "repeat"), ("Just not for me", "")], id: \.0) { t, r in Button(t) { Task { await app.react(idea.itemIds, -1, reason: r) } } }
            }
            .sheet(item: $swapping) { g in SwapSheet(idea: idea, piece: g) { new in idea.itemIds = idea.itemIds.map { $0 == g.id ? new : $0 }; idea.why = ["You swapped in the \(app.index[new]?.name.lowercased() ?? "new piece")."]; saved = nil } }
            .sheet(item: $plan) { PlanSheet(start: $0) }
    }
}
struct SwapSheet: View {
    @Environment(AppModel.self) private var app
    @Environment(\.dismiss) private var dismiss
    var idea: Idea
    var piece: Garment
    var done: (String) -> Void
    @State private var options: [String]?
    var body: some View {
        NavigationStack {
            ScrollView {
                if let options {
                    if options.isEmpty { Blank(title: "Nothing else fits", text: "No other piece in your closet works in this spot with the rest.") { EmptyView() }.padding(20) }
                    LazyVGrid(columns: [.init(.adaptive(minimum: 104), spacing: 12)], spacing: 16) { ForEach(app.garments(options)) { g in Button { done(g.id); dismiss() } label: { GarmentTile(g: g) }.buttonStyle(.plain) } }.padding(20)
                } else { ProgressView().padding(60) }
            }.page().navigationTitle("Instead of the \(piece.name.lowercased())").toolbarTitleDisplayMode(.inline).toolbar { ToolbarItem(placement: .cancellationAction) { Button("Close") { dismiss() } } }
        }.presentationDetents([.medium, .large])
            .task {
                struct R: Decodable { var options: [String] }
                do { let r: R = try await app.api.call("stylist/swap", json: ["itemIds": .list(idea.itemIds), "replaceId": .string(piece.id)]); options = r.options } catch { app.say(error.localizedDescription, bad: true); dismiss() }
            }
    }
}
