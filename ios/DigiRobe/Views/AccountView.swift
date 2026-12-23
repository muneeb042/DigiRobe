import SwiftUI

struct AccountView: View {
    @Environment(AppModel.self) private var app
    @AppStorage(Reminders.onKey) private var remind = false
    @AppStorage(Reminders.hourKey) private var hour = 7
    @AppStorage(Reminders.minuteKey) private var minute = 30
    @State private var name = ""
    @State private var password = false
    @State private var leaving = false
    @State private var export: ExportFile?
    @State private var refused = false
    var body: some View {
        Form {
            Section("You") {
                HStack { TextField("Name", text: $name).onSubmit(rename); if name != app.state?.user.name, !name.isEmpty { Button("Save", action: rename) } }
                if !app.isDemo { LabeledContent("Email", value: app.state?.user.email ?? ""); Button("Change password") { password = true } }
            }
            Section { 
                Picker("Currency", selection: Binding(get: { app.currency }, set: { v in Task { await app.patch("profile", ["currency": .string(v)]) } })) { ForEach(app.state?.vocabulary.currencies ?? [], id: \.self) { Text($0) } }
                Picker("Temperature", selection: Binding(get: { app.state?.profile.units ?? "C" }, set: { v in Task { await app.patch("profile", ["units": .string(v)]) } })) { Text("°C").tag("C"); Text("°F").tag("F") }
            } footer: { Text("Changing the currency changes the symbol. It does not convert prices.") }
            Section {
                Toggle("Morning reminder", isOn: Binding(get: { remind }, set: { on in Task { await setReminder(on) } }))
                if remind { DatePicker("Time", selection: Binding(get: { Calendar.current.date(bySettingHour: hour, minute: minute, second: 0, of: Date()) ?? Date() }, set: { d in let c = Calendar.current.dateComponents([.hour, .minute], from: d); hour = c.hour ?? 7; minute = c.minute ?? 30; Reminders.reschedule(entries: app.entries) }), displayedComponents: .hourAndMinute) }
            } footer: { Text("Names the outfit you planned for the day. It is set on this phone.") }
            Section {
                if app.state?.services.model == true { Toggle("Let the stylist use Claude", isOn: Binding(get: { app.state?.profile.aiConsent == true }, set: { v in Task { await app.patch("profile", ["aiConsent": .bool(v)]) } })) }
                else { LabeledContent("Stylist", value: "DigiRobe’s own rules") }
            } header: { Text("AI stylist") } footer: { Text(app.state?.services.model == true ? "When this is on, your messages, your clothes list, your style preferences and photos of new pieces are sent to Anthropic, which makes Claude. Your name and email are not." : "No AI model is connected, so nothing about your clothes is sent to one.") }
            Section("About") {
                Link("Privacy policy", destination: API.live.appending(path: "privacy")).accessibilityIdentifier("privacy")
                Link("Help and support", destination: API.live.appending(path: "support"))
                Link("Weather from Open-Meteo", destination: URL(string: "https://open-meteo.com/")!)
                LabeledContent("Version", value: Bundle.main.infoDictionary?["CFBundleShortVersionString"] as? String ?? "")
            }
            Section {
                WorkButton("Take a copy of my data") { do { export = ExportFile(data: try await app.api.data(for: app.api.request("/api/account/export"))) } catch { app.say(error.localizedDescription, bad: true) } }
                if let export { ShareLink(item: export, preview: .init("DigiRobe export")) { Label("Save or send the copy", systemImage: "square.and.arrow.up") } }
                WorkButton("Sign out") { await app.signOut() }.accessibilityIdentifier("sign-out")
                Button(app.isDemo ? "Delete this sample wardrobe" : "Delete account", role: .destructive) { leaving = true }.accessibilityIdentifier("delete-account")
            } header: { Text("Your data") } footer: { Text("Deleting removes your closet, photos, outfits, calendar and conversations for good.") }
        }
        .font(.text()).scrollContentBackground(.hidden).background(Ink.wall).navigationTitle("Account").toolbarTitleDisplayMode(.inline)
        .onAppear { name = app.state?.user.name ?? "" }
        .sheet(isPresented: $password) { ChangePassword() }
        .sheet(isPresented: $leaving) { DeleteAccount() }
        .alert("Notifications are off", isPresented: $refused) { Button("Open Settings") { if let u = URL(string: UIApplication.openSettingsURLString) { UIApplication.shared.open(u) } }; Button("Not now", role: .cancel) {} } message: { Text("Allow notifications for DigiRobe in Settings to get a morning reminder.") }
    }
    private func rename() { let n = name.trimmingCharacters(in: .whitespaces); guard !n.isEmpty else { return }; Task { await app.patch("account", ["name": .string(n)], "Saved") } }
    private func setReminder(_ on: Bool) async {
        if on, !(await Reminders.ask()) { refused = true; return }
        remind = on
        Reminders.reschedule(entries: app.entries)
    }
}
struct ExportFile: Transferable { var data: Data; static var transferRepresentation: some TransferRepresentation { DataRepresentation(exportedContentType: .json) { $0.data }.suggestedFileName("digirobe-export.json") } }
struct ChangePassword: View {
    @Environment(AppModel.self) private var app
    @Environment(\.dismiss) private var dismiss
    @State private var current = ""
    @State private var next = ""
    @State private var errors: [String: String] = [:]
    var body: some View {
        NavigationStack {
            ScrollView { VStack(spacing: 20) {
                Labeled(label: "Current password", error: errors["current"]) { SecureField("Current password", text: $current).textContentType(.password).boxed(bad: errors["current"] != nil) }
                Labeled(label: "New password", hint: "At least 10 characters. Your other devices are signed out.") { SecureField("New password", text: $next).textContentType(.newPassword).boxed() }
                WorkButton("Change password") { do { try await app.api.send("account", method: "PATCH", json: ["current": .string(current), "next": .string(next)]); app.say("Password changed"); dismiss() } catch { let e = error as? APIError; errors = e?.fields ?? [:]; app.say(error.localizedDescription, bad: true) } }.buttonStyle(.ink(wide: true)).disabled(current.isEmpty || next.count < 10)
            }.padding(20) }.page().navigationTitle("Password").toolbarTitleDisplayMode(.inline).toolbar { ToolbarItem(placement: .cancellationAction) { Button("Cancel") { dismiss() } } }
        }
    }
}
struct DeleteAccount: View {
    @Environment(AppModel.self) private var app
    @Environment(\.dismiss) private var dismiss
    @State private var password = ""
    @State private var problem: String?
    var body: some View {
        NavigationStack {
            ScrollView { VStack(alignment: .leading, spacing: 20) {
                BigTitle(text: app.isDemo ? "Delete this sample?" : "Delete your account?", sub: "Your closet, photos, outfits, calendar and conversations are deleted for good, right away. There is no way to bring them back.")
                if !app.isDemo { Labeled(label: "Your password", error: problem) { SecureField("Password", text: $password).textContentType(.password).boxed(bad: problem != nil) } } else if let problem { Text(problem).foregroundStyle(Ink.bad) }
                WorkButton("Delete everything") { do { try await app.api.send("account", method: "DELETE", json: ["password": app.isDemo ? nil : .string(password)]); dismiss(); await app.signOut(remote: false); app.say("Everything has been deleted.") } catch { problem = error.localizedDescription } }.buttonStyle(InkButton(look: .danger, wide: true)).disabled(!app.isDemo && password.isEmpty).accessibilityIdentifier("delete-everything")
                Button("Keep it") { dismiss() }.buttonStyle(.line(wide: true))
            }.padding(20) }.page()
        }
    }
}
