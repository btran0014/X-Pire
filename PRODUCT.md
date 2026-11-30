# Product

<!-- impeccable:product-schema 1 -->

## Platform

adaptive

## Users

A public app for anyone who buys groceries and wants to waste less food. Today the only user is the
developer; the intended audience is the general public, so first-run understanding and trust matter
from the start.

Typical moments of use: unpacking after a grocery run (adding what was bought), glancing at what needs
using before cooking or shopping, and acting on a reminder that something is about to expire.

## Product Purpose

X-Pire helps people waste less food: it tracks what they have and when each item expires, and reminds
them in time to use it. Getting groceries in quickly (receipt photo, barcode, or typing) exists to serve
that goal, not as an end in itself.

Success means items get used up rather than thrown out. The app already records whether an item was
"used up" or "thrown out", so that outcome is measurable later; no figures exist yet.

## Positioning

Expiry first, not inventory first. One receipt photo becomes a reviewed list of items with expiry
estimates, each labelled with where it came from (AI estimate, USDA FoodKeeper, or the user), followed
by reminders before each item expires. Where no honest estimate exists (for example milk, where USDA
says to use the package date), the app asks for the date rather than inventing one.

## Operating Context

- Used on a phone, mostly in the kitchen or right after shopping.
- Inputs: grocery receipts (including receipts that print each item's UPC, such as Walmart's), product
  barcodes, and manual entry with USDA shelf-life suggestions.
- Storage locations: Fridge, Freezer, Pantry.
- Reminders: local notifications at a time the user chooses, a heads-up some days before expiry and
  again on the day.
- Accounts: everyone starts on a private guest account; saving to an email (8-digit emailed code)
  keeps data across phones.

## Capabilities and Constraints

Capabilities today:

- Fridge list of rows sorted soonest-first, each with a shelf tag showing days left; storage filter;
  quantity edited on the item screen; "Used it up" and "Threw out" keep history; delete.
- Receipt scanning: the photo is read by Google Gemini on the server, missing or low-confidence shelf
  lives are filled from USDA FoodKeeper, and the user reviews every item before anything is saved.
- Exact products and photos from Open Food Facts via barcode scan or an explicit search; every other
  item shows a food emoji.
- Reminders, CSV export, delete-my-data, guest-to-email account linking.

Technical constraints:

- Expo (React Native, TypeScript) on iOS and Android, backed by Supabase (Postgres with row-level
  security, Auth, Edge Functions). Currently run through Expo Go, so only Expo Go–compatible native
  modules can be used until real builds exist.
- Receipt photos are never stored; they go to Gemini only to be read.
- Open Food Facts limits: about 15 product reads and 10 searches per minute per user, called from the
  phone; searches run only when the user asks. Its photos are CC BY-SA and must stay credited.
- USDA FoodKeeper data (public domain) is the shelf-life reference.
- Email sign-in codes go through custom SMTP (Resend); until a sending domain is verified they only
  reach the developer's own address.

Terminology: items, Fridge (the main tab), storage locations, expiry status (Expired / Expiring soon /
Fresh), "Used it up", "Threw out", receipt review.

Open decisions (not yet made):

- Store distribution: Android build first is free; iPhone needs the Apple Developer account. Not decided.
- Public-launch requirements: verified email domain, CAPTCHA on guest sign-in, paid Gemini tier (so
  receipt photos aren't used for Google's training). Not done.
- Household sharing (several people on one fridge) is not a goal right now.

## Brand Commitments

- Name: X-Pire.
- App icon: the user's chosen design (a cloche on a dark charcoal background), in
  `assets/images/icon.png` with Android adaptive and monochrome variants.
- One shared look on iPhone and Android rather than each OS's native styling (user decision); the
  operating system's guarantees still apply on each phone: safe areas, system back gestures, touch-target
  sizes, Reduce Motion, and system date/time pickers.
- Voice and personality: not defined yet.

## Evidence on Hand

- Data sources: USDA FSIS FoodKeeper (1,070 shelf-life rows across 661 products, in
  `supabase/migrations/20261128000002_seed_foodkeeper_shelf_life.sql`) and Open Food Facts products and
  photos.
- No users, testimonials, reviews, press, or usage/waste-reduction figures exist. Future work must not
  invent any of them.

## Product Principles

1. **Expiry first.** Every feature earns its place by helping someone use food before it goes bad.
2. **Fast in, always confirmed.** Scanning removes typing, but nothing is saved until the person has
   reviewed it.
3. **Honest estimates.** Always show where a date came from, and ask instead of guessing when there is
   no reliable estimate.
4. **Private by default.** Receipt photos aren't kept, accounts start as guests, and data can be
   exported or deleted at any time.
5. **Clear to a stranger.** It's a public app: no setup knowledge assumed, and errors say what happened
   and what to do.
