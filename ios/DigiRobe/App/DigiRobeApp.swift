import SwiftUI

@main
struct DigiRobeApp: App {
    @State private var app = AppModel()
    @Environment(\.scenePhase) private var scene
    init() {
        let bar = UINavigationBar.appearance()
        if let f = UIFont(name: "DRDisplay-Regular", size: 38) { bar.largeTitleTextAttributes = [.font: UIFontMetrics(forTextStyle: .largeTitle).scaledFont(for: f), .foregroundColor: UIColor(Ink.ink)] }
        if let f = UIFont(name: "DRText-SemiBold", size: 17) { bar.titleTextAttributes = [.font: UIFontMetrics(forTextStyle: .headline).scaledFont(for: f), .foregroundColor: UIColor(Ink.ink)] }
    }
    var body: some Scene {
        WindowGroup {
            Root().environment(app).tint(Ink.chalk).preferredColorScheme(.light)
                .task { await app.open() }
                .onChange(of: scene) { old, now in if now == .active, old != .active, app.phase == .ready { Task { await app.reload() } } }
        }
    }
}
struct Root: View {
    @Environment(AppModel.self) private var app
    var body: some View {
        ZStack {
            switch app.phase {
            case .opening: Text("DigiRobe").font(.display(38)).page()
            case .signedOut: Landing()
            case .ready: if app.profile.onboarded { Tabs() } else { Onboarding() }
            }
        }
        .overlay(alignment: .top) { ToastView() }
        .animation(.easeInOut(duration: 0.25), value: app.phase)
    }
}
struct ToastView: View {
    @Environment(AppModel.self) private var app
    var body: some View {
        if let t = app.toast {
            Text(t.text).font(.text(15, .medium, .subheadline)).foregroundStyle(.white).multilineTextAlignment(.center).padding(.horizontal, 18).padding(.vertical, 12)
                .background(t.bad ? Ink.bad : Ink.ink, in: .rect(cornerRadius: 8)).padding(.horizontal, 20).padding(.top, 6)
                .shadow(color: .black.opacity(0.2), radius: 12, y: 6).transition(.move(edge: .top).combined(with: .opacity)).accessibilityHidden(true)
                .onTapGesture { app.toast = nil }
                .task(id: t.id) { try? await Task.sleep(for: .seconds(t.bad ? 4.5 : 2.4)); if !Task.isCancelled, app.toast?.id == t.id { withAnimation { app.toast = nil } } }
        }
    }
}
struct Tabs: View {
    @Environment(AppModel.self) private var app
    var body: some View {
        @Bindable var app = app
        TabView(selection: $app.tab) {
            TodayView().tabItem { Label("Today", systemImage: "sun.horizon") }.tag(AppModel.Tab.today)
            ClosetView().tabItem { Label("Closet", systemImage: "hanger") }.tag(AppModel.Tab.closet)
            StudioView().tabItem { Label("Studio", systemImage: "square.on.square.dashed") }.tag(AppModel.Tab.studio)
            StylistView().tabItem { Label("Stylist", systemImage: "sparkles") }.tag(AppModel.Tab.stylist)
            CalendarView().tabItem { Label("Calendar", systemImage: "calendar") }.tag(AppModel.Tab.calendar)
        }
    }
}
