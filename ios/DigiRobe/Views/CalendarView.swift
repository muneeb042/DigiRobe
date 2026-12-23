import SwiftUI

struct CalendarView: View {
    enum Mode: String, CaseIterable { case day = "Day", week = "Week", month = "Month", history = "History" }
    @Environment(AppModel.self) private var app
    @State private var mode = Mode.month
    @State private var at = Days.today
    @State private var plan: PlanSheet.Start?
    private var byDay: [String: [Entry]] { Dictionary(grouping: app.entries, by: \.day) }
    private var title: String {
        switch mode {
        case .month: return Days.format(at, "MMMMyyyy")
        case .week: let w = Days.week(at); return "\(Days.format(w[0], "dMMM")) – \(Days.format(w[6], "dMMM"))"
        default: return Days.format(at, "EEEEdMMMM")
        }
    }
    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: 18) {
                    Picker("View", selection: $mode) { ForEach(Mode.allCases, id: \.self) { Text($0.rawValue).tag($0) } }.pickerStyle(.segmented)
                    if mode != .history {
                        HStack {
                            Text(title).font(.display(28, .title)).lineLimit(1).minimumScaleFactor(0.7).accessibilityAddTraits(.isHeader)
                            Spacer()
                            if at != app.today { Button("Today") { withAnimation { at = app.today } }.buttonStyle(.quiet) }
                            Button { step(-1) } label: { Image(systemName: "chevron.left").frame(width: 38, height: 38) }.accessibilityLabel("Earlier")
                            Button { step(1) } label: { Image(systemName: "chevron.right").frame(width: 38, height: 38) }.accessibilityLabel("Later")
                        }.foregroundStyle(Ink.ink)
                    }
                    switch mode {
                    case .month: month; Divider(); dayView(at)
                    case .week: ForEach(Days.week(at), id: \.self) { weekRow($0) }
                    case .day: dayView(at)
                    case .history: history
                    }
                }.padding(.horizontal, 20).padding(.bottom, 30)
            }
            .refreshable { await app.reload() }
            .page().navigationTitle("Calendar").toolbarTitleDisplayMode(.inline)
            .toolbar { ToolbarItem(placement: .topBarTrailing) { Button { plan = .init(day: max(at, app.today)) } label: { Image(systemName: "plus") }.accessibilityLabel("Plan an outfit").accessibilityIdentifier("plan-outfit") } }
        }.sheet(item: $plan) { PlanSheet(start: $0) }
    }
    private func step(_ n: Int) { withAnimation { at = mode == .month ? (n > 0 ? Days.addMonths(at, 1) : Days.addMonths(at, -1)) : Days.add(at, mode == .week ? n * 7 : n) } }
    private func entries(_ d: String) -> [Entry] { (byDay[d] ?? []).filter { $0.status != "skipped" } }
    private var month: some View {
        let all = byDay
        return LazyVGrid(columns: Array(repeating: .init(.flexible(), spacing: 4), count: 7), spacing: 4) {
            ForEach(0..<7, id: \.self) { Text(Days.format(Days.add("2026-12-21", $0), "EEEEE")).font(.note).foregroundStyle(Ink.faint).accessibilityHidden(true) }
            ForEach(Days.monthGrid(at), id: \.self) { d in
                let e = all[d]?.first { $0.status != "skipped" }, here = d.prefix(7) == at.prefix(7)
                Button { withAnimation { at = d } } label: {
                    VStack(spacing: 2) {
                        Text(String(Int(d.suffix(2)) ?? 0)).font(.text(12.5, d == app.today ? .semibold : .regular, .caption)).foregroundStyle(d == app.today ? Ink.chalk : Ink.ink)
                        if let e { EntryArt(entry: e).opacity(e.status == "worn" ? 1 : 0.75) } else { RoundedRectangle(cornerRadius: 4).fill(Ink.tile.opacity(0.7)).aspectRatio(0.8, contentMode: .fit) }
                    }.padding(3).background(d == at ? Ink.chalkSoft : .clear, in: .rect(cornerRadius: 6)).opacity(here ? 1 : 0.35)
                }.buttonStyle(.plain).accessibilityLabel("\(Days.format(d, "EEEEdMMMM"))\(e.map { ", \($0.outfitName)" } ?? "")").accessibilityAddTraits(d == at ? .isSelected : [])
            }
        }
    }
    @ViewBuilder private func dayView(_ d: String) -> some View {
        VStack(alignment: .leading, spacing: 14) {
            HStack { if mode == .month { Text(Days.format(d, "EEEEdMMMM")).font(.head) }; Spacer(); if let w = app.state?.weather[d] ?? byDay[d]?.first(where: { $0.weather != nil })?.weather { WeatherLine(w: w, words: true).font(.text(14.5)) } }
            let list = entries(d)
            if list.isEmpty { Button { plan = .init(day: d) } label: { VStack(spacing: 8) { Image(systemName: "plus"); Text(d < app.today ? "Log what you wore" : "Plan an outfit").font(.text(15)) }.foregroundStyle(Ink.soft).frame(maxWidth: .infinity, minHeight: 120).overlay { DashedBox() }.contentShape(.rect) }.buttonStyle(.plain) }
            ForEach(list) { EntryCard(e: $0) { plan = .init(day: $0.day, outfitId: $0.outfitId, occasion: $0.occasion, notes: $0.notes, entry: $0) } }
        }
    }
    private func weekRow(_ d: String) -> some View {
        HStack(alignment: .top, spacing: 14) {
            VStack(alignment: .leading, spacing: 3) { Text(Days.format(d, "EEE")).font(.text(14.5, .medium)).foregroundStyle(d == app.today ? Ink.chalk : Ink.ink); Text(Days.format(d, "dMMM")).font(.note).foregroundStyle(Ink.faint) }.frame(width: 52, alignment: .leading)
            if let e = entries(d).first {
                Button { at = d; withAnimation { mode = .day } } label: { HStack(alignment: .top, spacing: 12) { EntryArt(entry: e).frame(width: 70); VStack(alignment: .leading, spacing: 3) { Text(e.outfitName).font(.text(15.5, .medium)); Text(e.occasion).font(.note).foregroundStyle(Ink.faint); if e.status == "worn" { Label("Worn", systemImage: "checkmark").font(.note).foregroundStyle(Ink.good) } }; Spacer(minLength: 0) }.contentShape(.rect) }.buttonStyle(.plain)
            } else { Button { plan = .init(day: d) } label: { HStack { Image(systemName: "plus"); Text(d < app.today ? "Nothing logged" : "Plan") }.font(.text(14.5)).foregroundStyle(Ink.soft).frame(maxWidth: .infinity, minHeight: 48).overlay { DashedBox() }.contentShape(.rect) }.buttonStyle(.plain) }
            if let w = app.state?.weather[d] { WeatherLine(w: w).font(.text(12, .regular, .caption)).fixedSize() }
        }.padding(.vertical, 4)
    }
    @ViewBuilder private var history: some View {
        let worn = app.entries.filter { $0.status == "worn" }
        if worn.isEmpty { Blank(icon: "calendar", title: "No history yet", text: "Mark an outfit as worn and it is remembered here, so you do not repeat it too soon.") { EmptyView() } }
        LazyVStack(spacing: 0) {
            ForEach(worn.prefix(200)) { e in
                Button { at = e.day; withAnimation { mode = .day } } label: { HStack(spacing: 14) { EntryArt(entry: e).frame(width: 54); VStack(alignment: .leading, spacing: 2) { Text(e.outfitName).font(.text(15.5, .medium)); Text("\(Days.format(e.day, "EEEdMMMyyyy")) · \(e.occasion)").font(.note).foregroundStyle(Ink.faint) }; Spacer() }.padding(.vertical, 8).contentShape(.rect) }.buttonStyle(.plain)
                Divider()
            }
        }
    }
}
struct EntryCard: View {
    @Environment(AppModel.self) private var app
    var e: Entry
    var change: (Entry) -> Void
    @State private var leaving = false
    var body: some View {
        VStack(alignment: .leading, spacing: 12) {
            HStack(alignment: .top, spacing: 14) {
                EntryArt(entry: e).frame(width: 128)
                VStack(alignment: .leading, spacing: 6) {
                    Text(e.outfitName).font(.display(22, .title3)); Text(e.occasion).font(.text(14.5)).foregroundStyle(Ink.soft)
                    if !e.notes.isEmpty { Text(e.notes).font(.text(14.5)) }
                    if e.status == "worn" { Label("Worn", systemImage: "checkmark").font(.text(14.5, .medium)).foregroundStyle(Ink.good) }
                }
                Spacer(minLength: 0)
            }
            HStack(spacing: 8) {
                if e.status == "planned", e.day <= app.today { WorkButton("I wore it") { await app.patch("calendar/\(e.id)", ["status": "worn"], "Logged as worn") }.buttonStyle(.ink) }
                if e.status == "worn" { WorkButton("Not worn after all") { await app.patch("calendar/\(e.id)", ["status": "planned"], "Back to planned") }.buttonStyle(.line) } else { Button("Change") { change(e) }.buttonStyle(.line) }
                Spacer()
                Button { leaving = true } label: { Image(systemName: "trash").frame(width: 40, height: 40) }.foregroundStyle(Ink.soft).accessibilityLabel("Remove from calendar")
            }
        }.card(12)
            .confirmationDialog("Remove \(e.outfitName) from this day?", isPresented: $leaving, titleVisibility: .visible) { Button("Remove", role: .destructive) { Task { _ = await app.delete("calendar/\(e.id)", "Removed from calendar") } } } message: { Text("The outfit itself stays in your studio.") }
    }
}
struct PlanSheet: View {
    struct Start: Identifiable { var id = UUID(); var day: String; var outfitId: String?; var occasion = "Everyday"; var notes = ""; var entry: Entry? }
    @Environment(AppModel.self) private var app
    @Environment(\.dismiss) private var dismiss
    var start: Start
    @State private var day = Days.today
    @State private var outfit: String?
    @State private var occasion = "Everyday"
    @State private var notes = ""
    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: 20) {
                    DayField(label: "Day", day: $day, earliest: Days.add(app.today, -700), latest: Days.add(app.today, 700))
                    if let w = app.state?.weather[day] { WeatherLine(w: w, words: true).font(.text(15)) }
                    Labeled(label: "Occasion") { Picker("Occasion", selection: $occasion) { ForEach(app.words.occasions + (app.words.occasions.contains(occasion) ? [] : [occasion]), id: \.self) { Text($0) } }.pickerStyle(.menu).frame(maxWidth: .infinity, alignment: .leading).boxed() }
                    if let l = app.look(outfit), let n = app.repeatNote(l.pieces.map(\.itemId), on: day, skip: start.entry?.id) { Notice(text: n, warn: true) }
                    Labeled(label: "Outfit") {
                        if app.looks.isEmpty { Notice(text: "Save an outfit in the studio, or from one of the stylist’s ideas, and you can plan it here.") }
                        LazyVGrid(columns: [.init(.adaptive(minimum: 100), spacing: 12)], spacing: 14) {
                            ForEach(app.looks.sorted { ($0.id == start.outfitId ? 1 : 0, $0.favourite ? 1 : 0) > ($1.id == start.outfitId ? 1 : 0, $1.favourite ? 1 : 0) }) { l in
                                Button { outfit = l.id } label: { VStack(alignment: .leading, spacing: 5) { Flatlay(pieces: l.pieces, ground: l.background, label: l.name).overlay { if outfit == l.id { RoundedRectangle(cornerRadius: 6).strokeBorder(Ink.chalk, lineWidth: 2.5) } }; Text(l.name).font(.note).lineLimit(1) } }.buttonStyle(.plain).accessibilityAddTraits(outfit == l.id ? .isSelected : []).accessibilityIdentifier("pick-outfit")
                            }
                        }
                    }
                    Labeled(label: "Notes") { TextField("Optional", text: $notes, axis: .vertical).lineLimit(1...4).padding(.vertical, 10).boxed() }
                }.padding(20)
            }
            .footer { HStack {
                if day <= app.today, start.entry?.status != "worn" { WorkButton(day == app.today ? "Wearing it now" : "I wore this") { await save(worn: true) }.buttonStyle(.line(wide: true)) }
                if day >= app.today || start.entry != nil { WorkButton(start.entry == nil ? "Add to calendar" : "Save") { await save(worn: false) }.buttonStyle(.ink(wide: true)).accessibilityIdentifier("save-plan") }
            }.disabled(outfit == nil && start.entry == nil) }
            .page().navigationTitle(start.entry == nil ? "Plan an outfit" : "Change plan").toolbarTitleDisplayMode(.inline).toolbar { ToolbarItem(placement: .cancellationAction) { Button("Close") { dismiss() } } }
        }.onAppear { day = start.day; outfit = start.outfitId; occasion = start.occasion; notes = start.notes }
    }
    private func save(worn: Bool) async {
        var j: [String: JSON] = ["day": .string(day), "occasion": .string(occasion), "notes": .string(notes)]
        if let outfit { j["outfitId"] = .string(outfit) }
        let done = worn ? "Logged as worn" : start.entry == nil ? "Planned for \(Days.format(day, "EEEEdMMMM"))" : "Plan updated"
        let r = await app.act(done) {
            if let e = start.entry { if worn { j["status"] = "worn" }; return try await app.api.send("calendar/\(e.id)", method: "PATCH", json: .object(j)) }
            j["worn"] = .bool(worn)
            return try await app.api.send("calendar", json: .object(j))
        }
        if r != nil { dismiss() }
    }
}
