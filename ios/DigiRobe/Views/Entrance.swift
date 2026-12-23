import SwiftUI

struct Landing: View {
    @Environment(AppModel.self) private var app
    @State private var form: AuthForm.Mode?
    private let rail = ["shirt-blue", "blazer-navy", "coat-camel", "cable-cream", "dress-teal"]
    var body: some View {
        ScrollView {
            VStack(spacing: 0) {
                Text("DigiRobe").font(.display(30, .title)).padding(.top, 20)
                VStack(spacing: 0) {
                    Rectangle().fill(Ink.ink).frame(height: 2.5)
                    Color.clear.aspectRatio(1.32, contentMode: .fit).overlay(alignment: .top) { GeometryReader { g in
                        // Five pieces share the rail, overlapping a little, and always fit its width.
                        let w = g.size.width * 0.29, gap = (g.size.width - w) / 4
                        ForEach(Array(rail.enumerated()), id: \.element) { i, n in
                            if let u = Bundle.main.url(forResource: n, withExtension: "webp"), let img = UIImage(contentsOfFile: u.path) {
                                Image(uiImage: img).resizable().scaledToFit().frame(width: w).shadow(color: .black.opacity(0.16), radius: 10, y: 10).offset(x: gap * CGFloat(i)).zIndex(2 - abs(2 - Double(i)))
                            }
                        }
                    }.padding(.horizontal, 8) }.padding(.top, 12)
                }.padding(.top, 34).accessibilityHidden(true)
                Text("Everything you own, ready to wear").font(.display(43)).tracking(-1).multilineTextAlignment(.center).padding(.top, 8).padding(.horizontal, 12).accessibilityAddTraits(.isHeader)
                Text("Photograph your clothes, build outfits, plan your week, and get ideas made only from your own closet.").font(.text(16.5)).foregroundStyle(Ink.soft).multilineTextAlignment(.center).padding(.top, 14).padding(.horizontal, 28)
            }.padding(.bottom, 20)
        }
        .scrollBounceBehavior(.basedOnSize)
        .footer {
            VStack(spacing: 8) {
                Button("Create an account") { form = .signup }.buttonStyle(.ink(wide: true)).accessibilityIdentifier("create-account")
                Button("Sign in") { form = .signin }.buttonStyle(.line(wide: true)).accessibilityIdentifier("sign-in")
                WorkButton("Look around a sample wardrobe") { do { try await app.start(["mode": "demo"]) } catch { app.say(error.localizedDescription, bad: true) } }.buttonStyle(.quiet).accessibilityIdentifier("sample")
            }
        }
        .page()
        .sheet(item: $form) { AuthForm(mode: $0).environment(app) }
    }
}
struct AuthForm: View {
    enum Mode: String, Identifiable { case signin, signup; var id: String { rawValue } }
    @Environment(AppModel.self) private var app
    @Environment(\.dismiss) private var dismiss
    @State var mode: Mode
    @State private var name = ""
    @State private var email = ""
    @State private var password = ""
    @State private var error: APIError?
    private var ready: Bool { !email.isEmpty && !password.isEmpty && (mode == .signin || !name.isEmpty) }
    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(spacing: 20) {
                    BigTitle(text: mode == .signup ? "Start your wardrobe" : "Welcome back")
                    if let error, error.fields.isEmpty { Text(error.message).font(.text(15)).foregroundStyle(Ink.bad).frame(maxWidth: .infinity, alignment: .leading) }
                    if mode == .signup { Labeled(label: "Name", error: error?.fields["name"]) { TextField("What to call you", text: $name).textContentType(.givenName).boxed(bad: error?.fields["name"] != nil) } }
                    Labeled(label: "Email", error: error?.fields["email"]) { TextField("you@example.com", text: $email).textContentType(.username).keyboardType(.emailAddress).textInputAutocapitalization(.never).autocorrectionDisabled().boxed(bad: error?.fields["email"] != nil).accessibilityIdentifier("email") }
                    Labeled(label: "Password", hint: mode == .signup ? "At least 10 characters. A few unrelated words work well." : nil, error: error?.fields["password"]) {
                        SecureField("Password", text: $password).textContentType(API.scripted ? nil : mode == .signup ? .newPassword : .password).submitLabel(.go).onSubmit { if ready { Task { await go() } } }.boxed(bad: error?.fields["password"] != nil).accessibilityIdentifier("password")
                    }
                    WorkButton(action: go) { Text(mode == .signup ? "Create account" : "Sign in") }.buttonStyle(.ink(wide: true)).disabled(!ready).accessibilityIdentifier("submit")
                    Button(mode == .signup ? "I already have an account" : "I need an account") { mode = mode == .signup ? .signin : .signup; error = nil }.buttonStyle(.quiet)
                    if mode == .signin { Link("Forgot your password?", destination: API.live.appending(path: "support")).font(.note).foregroundStyle(Ink.soft) }
                    Link(destination: API.live.appending(path: "privacy")) { Text("Your clothes stay private to you. ").foregroundStyle(Ink.faint) + Text("Privacy policy").foregroundStyle(Ink.ink).underline() }.font(.note).multilineTextAlignment(.center)
                }.padding(20)
            }.page().toolbar { ToolbarItem(placement: .cancellationAction) { Button("Close") { dismiss() } } }
        }
    }
    private func go() async {
        error = nil
        do {
            try await app.start(mode == .signup ? ["mode": "signup", "name": .string(name), "email": .string(email), "password": .string(password)] : ["mode": "signin", "email": .string(email), "password": .string(password)], closing: { dismiss() })
        } catch { self.error = error as? APIError ?? .offline }
    }
}

struct Onboarding: View {
    @Environment(AppModel.self) private var app
    @State private var step = 0
    @State private var p = StyleDraft()
    var body: some View {
        VStack(spacing: 0) {
            HStack { Text("DigiRobe").font(.display(26, .title2)); Spacer(); WorkButton("Skip for now", action: finish).buttonStyle(.quiet) }.padding(.horizontal, 20).padding(.top, 8)
            GeometryReader { g in ZStack(alignment: .leading) { Rectangle().fill(Ink.line).frame(height: 1); Stitch().frame(width: g.size.width * Double(step + 1) / 3) } }.frame(height: 2).padding(20).accessibilityLabel("Step \(step + 1) of 3")
            ScrollView {
                VStack(alignment: .leading, spacing: 24) {
                    switch step {
                    case 0:
                        BigTitle(text: "Hello, \(app.state?.user.name.split(separator: " ").first.map(String.init) ?? "there"). How do you like to dress?", sub: "Pick as many as feel like you. It gives the stylist a starting point.")
                        AestheticPicker(chosen: $p.aesthetics)
                    case 1:
                        BigTitle(text: "Which colours are yours?", sub: "Tap once for a colour you love, twice for one you avoid.")
                        ColourPicker(loved: $p.loved, avoided: $p.avoided)
                    default:
                        BigTitle(text: "Where and what do you dress for?", sub: "Your city brings in the weather.")
                        PlacePicker(place: $p.place)
                        Labeled(label: "Usual occasions") { ChipPicker(all: app.words.occasions, chosen: $p.occasions) }
                        Labeled(label: "Currency for prices") { Picker("Currency", selection: $p.currency) { ForEach(app.words.currencies, id: \.self) { Text($0) } }.pickerStyle(.menu).boxed() }
                    }
                }.padding(.horizontal, 20).padding(.bottom, 24)
            }.id(step)
        }
        .footer { HStack { if step > 0 { Button("Back") { step -= 1 }.buttonStyle(.quiet) }; Spacer(); if step < 2 { Button("Continue") { withAnimation { step += 1 } }.buttonStyle(.ink) } else { WorkButton("Open my wardrobe", action: finish).buttonStyle(.ink) } } }
        .page()
    }
    private func finish() async {
        var j: [String: JSON] = ["aesthetics": .list(p.aesthetics), "lovedColors": .list(p.loved), "avoidedColors": .list(p.avoided), "occasions": .list(p.occasions), "currency": .string(p.currency), "onboarded": true]
        if let l = p.place { j["place"] = .string(l.label); j["latitude"] = .double(l.latitude); j["longitude"] = .double(l.longitude) }
        await app.patch("profile", .object(j))
    }
}
struct StyleDraft { var aesthetics: [String] = [], loved: [String] = [], avoided: [String] = [], occasions: [String] = [], currency = Locale.current.currency.map(\.identifier).flatMap { ["INR", "USD", "EUR", "GBP", "AED", "CAD", "AUD", "SGD", "JPY"].contains($0) ? $0 : nil } ?? "INR", place: Place? }

struct AestheticPicker: View {
    @Environment(AppModel.self) private var app
    @Binding var chosen: [String]
    var body: some View {
        LazyVGrid(columns: [.init(.flexible(), spacing: 10), .init(.flexible())], spacing: 10) {
            ForEach(app.words.aesthetics, id: \.name) { a in
                let on = chosen.contains(a.name)
                Button { chosen.toggle(a.name); UISelectionFeedbackGenerator().selectionChanged() } label: {
                    VStack(alignment: .leading, spacing: 5) { Text(a.name).font(.display(20, .title3)); Text(a.line).font(.note).foregroundStyle(on ? Ink.paper.opacity(0.8) : Ink.faint).multilineTextAlignment(.leading); Spacer(minLength: 0) }
                        .frame(maxWidth: .infinity, minHeight: 74, alignment: .topLeading).padding(14).foregroundStyle(on ? Ink.paper : Ink.ink).background(on ? Ink.ink : Ink.paper, in: .rect(cornerRadius: 6)).overlay { RoundedRectangle(cornerRadius: 6).strokeBorder(on ? .clear : Ink.line) }
                }.buttonStyle(.plain).accessibilityAddTraits(on ? .isSelected : [])
            }
        }
    }
}
/// One palette for both lists: a first tap loves a colour, a second avoids it, a third clears it.
struct ColourPicker: View {
    @Environment(AppModel.self) private var app
    @Binding var loved: [String]
    @Binding var avoided: [String]
    var body: some View {
        LazyVGrid(columns: [.init(.adaptive(minimum: 62), spacing: 6)], spacing: 14) {
            ForEach(app.words.colors, id: \.name) { c in
                let l = loved.contains(c.name), a = avoided.contains(c.name)
                Button {
                    if l { loved.toggle(c.name); avoided.append(c.name) } else if a { avoided.toggle(c.name) } else { loved.append(c.name) }
                    UISelectionFeedbackGenerator().selectionChanged()
                } label: {
                    VStack(spacing: 4) {
                        Circle().fill(Color(hex: c.hex)).overlay { Circle().strokeBorder(.black.opacity(0.12)) }.opacity(a ? 0.4 : 1).frame(width: 40, height: 40).padding(4).overlay { if l { Circle().strokeBorder(Ink.chalk, lineWidth: 2) } }.overlay { if a { Rectangle().fill(Ink.bad).frame(width: 46, height: 2).rotationEffect(.degrees(-45)) } }
                        Text(c.name).font(.text(12, l ? .medium : .regular, .caption)).foregroundStyle(l ? Ink.ink : a ? Ink.bad : Ink.faint).strikethrough(a).lineLimit(1).minimumScaleFactor(0.8)
                    }
                }.buttonStyle(.plain).accessibilityLabel(c.name).accessibilityValue(l ? "loved" : a ? "avoided" : "neutral")
            }
        }
    }
}
struct PlacePicker: View {
    @Environment(AppModel.self) private var app
    @Binding var place: Place?
    @State private var text = ""
    @State private var found: [Place] = []
    @State private var note: String?
    @State private var locating = false
    @State private var fix = OneFix()
    var body: some View {
        Labeled(label: "City", hint: note ?? "Used only for the weather.") {
            VStack(spacing: 6) {
                TextField("Search for your city", text: $text).textInputAutocapitalization(.words).autocorrectionDisabled().boxed().accessibilityIdentifier("city")
                ForEach(found) { f in Button { choose(f) } label: { Label(f.label, systemImage: "mappin").font(.text(15)).frame(maxWidth: .infinity, minHeight: 40, alignment: .leading) }.buttonStyle(.plain).padding(.horizontal, 12).background(Ink.paper) }
                Button { locate() } label: { if locating { ProgressView() } else { Label("Use my location", systemImage: "location") } }.buttonStyle(.line(wide: true)).disabled(locating)
            }
        }
        .onAppear { if text.isEmpty { text = place?.label ?? "" } }
        .task(id: text) {
            guard text.count >= 2, text != place?.label else { found = []; return }
            try? await Task.sleep(for: .milliseconds(350))
            guard !Task.isCancelled else { return }
            do {
                let r: [Place] = try await app.api.call("places?q=" + (text.addingPercentEncoding(withAllowedCharacters: .alphanumerics) ?? ""))
                found = r
                note = r.isEmpty ? "No match. Try the nearest larger city." : nil
            } catch is CancellationError {} catch { note = error.localizedDescription }
        }
    }
    private func choose(_ p: Place) { place = p; text = p.label; found = []; note = nil }
    private func locate() {
        locating = true
        Task { do { choose(try await fix.place()) } catch is CancellationError {} catch { note = error.localizedDescription }; locating = false }
    }
}
/// Asked once before anything goes to the AI model, and changeable in Account.
struct ConsentSheet: View {
    @Environment(AppModel.self) private var app
    @Environment(\.dismiss) private var dismiss
    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 18) {
                BigTitle(text: "May the stylist use Claude?", sub: "Claude is an AI model made by Anthropic, a separate company.")
                VStack(alignment: .leading, spacing: 12) {
                    Text("If you allow it, DigiRobe sends Anthropic:").font(.text(16, .medium))
                    Label("What you write to the stylist", systemImage: "text.bubble")
                    Label("The list of your clothes, your style preferences and recent outfits", systemImage: "hanger")
                    Label("Photos of new pieces, to fill in their details", systemImage: "photo")
                }.font(.text(15.5)).card()
                Text("Your name and email are not sent. If you say no, everything still works: DigiRobe’s own styling rules answer you. You can change this any time in Account.").font(.text(15)).foregroundStyle(Ink.soft)
                Link("Privacy policy", destination: API.live.appending(path: "privacy")).font(.text(15))
            }.padding(20).padding(.top, 12)
        }
        .footer { VStack(spacing: 8) { Button("Allow") { app.allowModel(true); dismiss() }.buttonStyle(.ink(wide: true)); Button("Do not allow") { app.allowModel(false); dismiss() }.buttonStyle(.line(wide: true)) } }
        .page().interactiveDismissDisabled()
    }
}
