# DigiRobe

A digital wardrobe and personal stylist. Photograph what you own, compose outfits on a canvas, ask for ideas that use only your own clothes, plan your week, and see what earns its place.

![Next.js 16](https://img.shields.io/badge/Next.js-16-111) ![Postgres](https://img.shields.io/badge/Postgres-RLS-111) ![TypeScript](https://img.shields.io/badge/TypeScript-strict-111)

## Run it

```bash
npm install
npm run dev        # http://localhost:3000
```

Nothing else is needed. With no settings, the app uses a local Postgres (PGlite) and stores images on disk, both in `.data/`. Choose **Try the demo** for a full wardrobe with ten weeks of history. Each demo is its own throwaway account, deleted after two days.

## What is in it

| Area | What it does |
| --- | --- |
| **My Closet** | Upload several photos at once, remove backgrounds, read colours, tag, search, filter, sort, edit, favourite, archive |
| **Outfit Studio** | Drag, scale, turn and layer pieces on a canvas; undo; auto-arrange; collections, tags, notes, duplicates |
| **AI Stylist** | Plain-language requests, reasons for each outfit, swaps for any piece, thumbs up and down that shape later answers |
| **Calendar** | Day, week, month and history; forecast per day; warns when an outfit repeats too soon; marking an outfit worn updates every count |
| **Analytics** | Totals, categories, colours, wears per week, most and least worn, cost per wear, estimated value |
| **Wishlist** | A verdict on each prospective piece: new outfits it opens up, near duplicates, gaps it fills, how you could wear it |
| **My Style** | Aesthetics, colours, fits, occasions, inspiration boards, and what the stylist has learned |

## iPhone app

A native app is in [`ios`](ios/README.md). [`ios/store/SUBMIT.md`](ios/store/SUBMIT.md) covers getting it onto the App Store.

## Settings

Copy `.env.example` to `.env.local`. Everything is optional on your own machine.

| Variable | Purpose | Without it |
| --- | --- | --- |
| `DATABASE_URL` | Postgres connection string | Local PGlite database |
| `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` | Private image storage on Supabase | Files on disk |
| `STORAGE_GATEWAY_URL`, `STORAGE_GATEWAY_SECRET` | The same storage through an edge function, so the web server holds no service key | Files on disk |
| `ANTHROPIC_API_KEY` | Claude: the stylist conversation and photo tagging | Built-in styling rules; photos are read for colour only |
| `ANTHROPIC_MODEL` | Which Claude model | `claude-opus-5-6` |
| `REMOVE_BG_API_KEY` | remove.bg cut-outs | A small network in the browser, so photos stay on the device for this step |
| `WEATHER=off` | Stop calling Open-Meteo | Seasonal estimates, marked `~` |
| `SUPPORT_EMAIL` | Contact shown on `/support` and `/privacy` | A link to this repository's issues |
| `DEMO=off` | Hide the demo, which App Review also uses | |

The interface always says which engine produced a result, so an answer from the built-in rules is never presented as AI.

## Put it online

The live copy runs on Supabase (database and images) and Vercel.

1. Create a Supabase project. Run `DATABASE_URL=... npm run db:migrate` with the owner connection string, then `supabase/setup.sql`, which adds a private bucket and a login limited to DigiRobe's tables. Give that login a password.
2. For images, either set the two `SUPABASE_*` variables, or deploy `supabase/functions/wardrobe-storage` (see `config.example.ts`) and set the two `STORAGE_GATEWAY_*` variables.
3. Import the repository in Vercel, add the variables, and deploy. Use Supabase's **transaction pooler** string for `DATABASE_URL`.
4. Add `ANTHROPIC_API_KEY` to switch on the AI model, then redeploy.

## How it is built

```
src/lib/styling   the styling engine: colour, formality, warmth, repetition, taste, request parsing, shopping advice
src/lib           dates, money, colour naming, statistics, canvas layout, background removal
src/server        data access, accounts, images, weather, Claude, demo data (never sent to the browser)
src/app/api       thin routes: check the request, call src/server
src/components    interface
drizzle           SQL migrations
```

- **Privacy.** Every query is scoped to the signed-in user. Foreign keys include the owner, so the database itself refuses a row that mixes two people's data. Row level security is on for every table and closed to Supabase's public API. Images are served only after an owner check.
- **Only your clothes.** The model sees short codes for pieces you own. Any outfit with an unknown code is dropped, and every piece is checked against the database again before an answer is saved. Purchases are suggested only when you ask.
- **Accounts.** Passwords are hashed with scrypt and sessions are stored hashed. Sign-in, sign-up, uploads and AI calls are rate limited. There is no password reset by email yet, because that needs a mail service.
- **Uploads.** Every photo is decoded and written again, which drops location data and rejects anything that is not an image.

## Tests

```bash
npm run typecheck
npm test                              # styling, parsing, data access and isolation between accounts
DATABASE_URL=postgres://... npm test  # the same against a real Postgres (use an empty one)
node tests/browser/journeys.mjs phone # registration to account deletion in a browser; see the top of the file
node tests/browser/fit.mjs             # checks every page at ten widths for pictures cut off at the edges
```

## Credits

Demo garments are drawn by `scripts/art`. Background removal uses U²-Netp (Apache-2.0) with ONNX Runtime. Type is Bodoni Moda and Hanken Grotesk (OFL). Weather is from [Open-Meteo](https://open-meteo.com/) (CC BY 4.0), whose free service is for non-commercial use.
