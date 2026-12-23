# DigiRobe for iPhone

A native SwiftUI app for iOS 17 and later. It has no third-party code. It uses the same accounts and data as the website.

- `DigiRobe/Core` models, networking, layout, pictures, on-device cut-outs, reminders
- `DigiRobe/App` the one model the screens read, and the tabs
- `DigiRobe/Views` the screens
- `Config` property lists, one for debug and one for release
- `DigiRobeTests`, `DigiRobeUITests` unit tests, and journeys against a real server
- `store` the App Store listing, screenshots and how to submit

Folders are synchronised with the Xcode project, so a new file needs no project change.

**The phone does:** background removal and garment guessing (Vision), the offline copy, reminders, sharing. **The server does:** accounts, storage, styling, weather, statistics. Its app endpoints are in `src/app/api/app`.

**Run it:** open `DigiRobe.xcodeproj` in Xcode 26 or later. To use a server on your own machine, add the launch argument `-api-base http://localhost:3000` (debug builds only).

**Without a Mac:** every push to `ios/` builds and tests it on GitHub's Macs, in `.github/workflows/ios.yml`, and keeps the screenshots as an artifact.

**The AI model:** the app sends nothing to it until the person has said yes on its own screen (`ConsentSheet`), and the server refuses without that yes.
