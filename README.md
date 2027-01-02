# X-Pire

Kitchen inventory app: scan a grocery receipt, get suggested expiry dates, see each product's photo, and get
reminded before food goes bad.

Built with Expo (React Native + TypeScript) and Supabase. The previous Flutter + Firebase app is preserved at
the git tag [`flutter-final`](../../tree/flutter-final). Design notes and history: [docs/redesign-plan.md](docs/redesign-plan.md).
How the interface is built and how to add to it: [docs/ui-guide.md](docs/ui-guide.md).

## Authors: Ali, Tim, Brian, Sharav

## Features

- **Kitchen list** grouped into Expired / Expiring soon / Fresh, with storage filters. Select several items
  to use up, throw out or delete them together.
- **Receipt scanning:** photo → Google Gemini reads the items, brands, sizes and printed barcodes → USDA
  FoodKeeper fills in shelf life when the AI isn't sure → review and add everything in one tap.
- **Exact products and photos** from Open Food Facts: scan a product barcode, or search by name; every other
  item gets a food emoji.
- **Expiry reminders** as local notifications (a heads-up N days before and on the day, at a time you choose).
- **Accounts:** starts as a private guest account; save it to your email with an emailed code and sign in on
  other phones. Export to CSV, or delete everything.

## Stack

| Part                | Choice                                                                                       |
| ------------------- | -------------------------------------------------------------------------------------------- |
| App                 | Expo SDK 58, TypeScript, Expo Router, TanStack Query, react-hook-form + zod                  |
| Backend             | Supabase: Postgres with Row Level Security, Auth (anonymous + email code), Edge Functions    |
| Receipt reading     | Gemini `gemini-3.5-flash-lite` in the `parse-receipt` edge function                          |
| Kitchen assistant   | Gemini `gemini-3.5-flash-lite` in the `kitchen-assistant` edge function, on the Julienne tab |
| Shelf life          | USDA FSIS FoodKeeper (public domain), seeded into `shelf_life`                               |
| Products and photos | Open Food Facts (ODbL / CC BY-SA), called from the phone                                     |
| Reminders           | expo-notifications (local, scheduled on the device)                                          |

## Run it

Requires Node 20+ and the **Expo Go** app on your phone.

```bash
npm install
cp .env.example .env   # then fill in the two values (see below)
npm start              # scan the QR code with Expo Go (phone and PC on the same Wi-Fi)
```

If your phone can't reach the PC, use `npx expo start --tunnel`. `npm run web` previews in a browser
(scanning, barcodes and reminders only work on a phone).

## Set up your own Supabase project

1. Create a project at [supabase.com](https://supabase.com), then in this folder:
   ```bash
   npx supabase login
   npx supabase link --project-ref <your-project-ref>
   npm run db:push            # tables, security rules, FoodKeeper data
   ```
2. Copy the project URL and the **publishable** key (Project Settings → API Keys) into `.env`.
3. Dashboard → **Authentication → Sign In / Providers**: turn on **Allow anonymous sign-ins**.
4. Email codes (the app asks for an emailed code; links are fragile in Expo Go). Supabase only allows
   template changes with custom SMTP, so:
   - Dashboard → **Authentication → Emails → SMTP Settings**: enable custom SMTP. For example Resend:
     host `smtp.resend.com`, port `465`, user `resend`, password = your Resend API key, sender
     `onboarding@resend.dev`. Without your own verified domain, Resend only delivers to your own Resend email.
   - Push the code templates in `supabase/templates/` (check that only template changes are pending first):
     ```bash
     npx supabase config diff
     npx supabase config push
     ```
5. Receipt scanning and the kitchen assistant: create a Gemini API key in [Google AI Studio](https://aistudio.google.com), then
   ```bash
   npx supabase secrets set GEMINI_API_KEY=your-key
   npm run functions:deploy
   ```
   Optional secrets, all with working defaults: `GEMINI_MODEL`, `SCAN_LIMIT_PER_USER_HOUR` (20) and
   `SCAN_LIMIT_GLOBAL_DAY` (200) for scanning; `ASSISTANT_MODEL`, `ASSISTANT_LIMIT_PER_USER_HOUR` (30) and
   `ASSISTANT_LIMIT_GLOBAL_DAY` (100) for the assistant. Both share one Gemini quota.

`supabase/config.jsonc` mirrors the hosted project's settings, so `config push` only sends intended changes.
Always run `npx supabase config diff` first. SMTP settings live only in the dashboard (the API key never goes
through the repo), and pushes leave them untouched.

## Develop

```bash
npm run check            # typecheck, Deno check + lint of edge functions, lint, format, tests
npm test                 # unit and screen tests
npm run test:integration # app data code against a local Supabase (see docs/testing.md)
npm run e2e              # Maestro flows on an Android emulator
npm run db:push          # apply new migrations to the linked project
npm run db:types         # regenerate src/types/database.ts after schema changes
npm run functions:deploy # deploy every edge function
```

CI (GitHub Actions) runs on every push and pull request:

- **CI:** `npm run check` steps; backend integration tests; Expo bundle for Android, iOS and web plus `expo-doctor`; database migrations
  with pgTAP security tests (`supabase/tests`) and a check that `src/types/database.ts` matches the migrations.
- **E2E:** the Android app on an emulator, driven by the Maestro flows in `e2e/`. An AI exploratory test runs
  weekly. How each test layer works: [docs/testing.md](docs/testing.md).
- **Security:** gitleaks secret scan (also weekly) and CodeQL code scanning.
- **Dependabot** keeps GitHub Actions versions current (npm packages follow the Expo SDK: `npx expo install --fix`).

## Project layout

```
src/app/                 screens (Expo Router)
src/features/items/      food items: data, form, list rows
src/features/scan/       receipt photo, upload, review
src/features/products/   Open Food Facts, barcodes, emoji, product picker
src/features/reminders/  notification planning and scheduling
src/features/assistant/  Julienne: chat, past chats, recipes, cooking timers, allergies and diet
src/features/account/    email account, export, delete
supabase/migrations/     database schema, security rules, FoodKeeper data
supabase/functions/      parse-receipt, kitchen-assistant, delete-account; shared code in _shared/
scripts/                 FoodKeeper → migration converter, receipt and assistant evals
tests/integration/       app data code against a local Supabase
e2e/                     Maestro end-to-end flows and the AI tester's brief
```

## Data sources and privacy

- Receipt photos are sent to the `parse-receipt` function and Google Gemini to be read, and are never stored.
- Questions to the kitchen assistant go to Google Gemini with your food list, allergies, diet and the last few
  messages. Conversations are saved in your account until you delete them or your data.
- On Gemini's free tier, Google may use inputs to improve its products, and people may review them.
- Shelf-life data: USDA FSIS FoodKeeper (public domain).
- Product data and photos: [Open Food Facts](https://world.openfoodfacts.org), Open Database License; photos
  CC BY-SA.
