# From this repository to the App Store

In the order it has to happen. No Mac is needed, but steps 1 and 6 need an iPhone or iPad. Facts and prices are from Apple's own pages, read on 23 December 2026.

## Only you can do these

1. **Join the Apple Developer Program: 99 USD a year,** shown in local currency when you pay. In India, Apple takes enrolment [only through the Apple Developer app](https://developer.apple.com/help/account/membership/program-enrollment/), which runs on an iPhone, an iPad, or a Mac with a T2 chip or Apple silicon. Start and finish on the same device. You need an Apple Account with two-factor authentication, and you have to be of legal age where you live. Enrol as an individual with your legal name. Apple shows that name as the seller, checks your identity and may ask for photo ID. The membership renews by itself each year until you cancel it.
2. **Accept Apple's agreements** when [App Store Connect](https://appstoreconnect.apple.com) asks. The free apps agreement is enough, because DigiRobe sells nothing.
3. **Say whether you are a trader in the EU,** in App Store Connect under Business. Apple says [you have to judge this yourself](https://developer.apple.com/help/app-store-connect/manage-compliance-information/manage-european-union-digital-services-act-trader-requirements/). A trader's address, phone number and email are shown on the app's page in the EU.
4. **Choose a support email that may be public.** Apple wants real contact details on the support page. Add it in Vercel as the environment variable `SUPPORT_EMAIL` and redeploy. The privacy policy then shows it as well. Read the policy at `/privacy` too, since it is published as yours.
5. **Make an account for Apple's reviewer** on the website, with an email and password you use nowhere else, and add a few pieces. It must keep working after the release.
6. **Try the app on a real iPhone** through TestFlight, above all the camera and the background removal, which a simulator cannot run.
7. **Press Submit for Review.** Apple's answer goes to your email.

## Sending the build

1. In App Store Connect, open Apps, press +, New App: iOS, name and SKU from [LISTING.md](LISTING.md), bundle ID `app.digirobe.ios`. If the bundle ID is not in the list, register it first at developer.apple.com under Identifiers, with no extra capabilities.
2. Still in App Store Connect: Users and Access, Integrations, App Store Connect API, Team Keys, +. Give it the **Admin** role, because signing in the cloud fails with a lesser one. Download the key. Apple lets you do that once.
3. In this repository on GitHub: Settings, Secrets and variables, Actions, New repository secret. Add these four there and nowhere else. Never paste them into a chat or a file.

   | Secret | Where it is |
   | --- | --- |
   | `APPLE_TEAM_ID` | developer.apple.com, Account, Membership details |
   | `ASC_KEY_ID` | beside the key |
   | `ASC_ISSUER_ID` | above the list of keys |
   | `ASC_KEY_P8` | the whole text of the downloaded file |

4. In the Actions tab, open **Send the iPhone app to App Store Connect** and press Run workflow. It builds, signs and uploads. It cannot submit or release anything. The build appears in TestFlight after Apple has processed it.
5. Fill in the listing from [LISTING.md](LISTING.md), attach the build, and submit.

The upload workflow has not been run yet, because it needs the account. Everything before signing has: the same archive is built on every push.
