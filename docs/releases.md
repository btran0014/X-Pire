# Releases and versions

Every push to `main` (a merged PR) runs CI. When the checks pass, the `release` job:

1. works out the next version (`scripts/release-version.js`),
2. publishes an **EAS Update** to the `main` channel with that version,
3. tags the commit `v<version>` and creates a GitHub release with generated notes.

No commit is made on `main` for the version: the tag is the record. The app shows its version under
Settings.

## How the version goes up

| What lands on `main`                                       | Version                |
| ---------------------------------------------------------- | ---------------------- |
| First release (no `v*` tag yet)                            | package.json's (3.0.0) |
| Any push                                                   | patch: 3.0.1 → 3.0.2   |
| `#minor` in the PR title or any commit message             | 3.0.2 → 3.1.0          |
| `#major` in the PR title or any commit message             | 3.1.0 → 4.0.0          |
| package.json `version` raised above the last tag in the PR | that version           |

Re-running the job for a commit that is already tagged publishes the same version again.

## Who gets the update

- **Android**: the installed X-Pire app (an internal `.apk` from EAS Build). It downloads the update
  when it opens and uses it the next time it starts.
- **iPhone**: Expo Go, at `exp://u.expo.dev/<project-id>?runtime-version=exposdk:58.0.0&channel-name=main`
  (or scan the QR code on the update's page on expo.dev). Sign in to Expo Go with the project's Expo
  account if it asks.

The Android app's runtime is a fingerprint of its native code. An update made after native code changed
(a new library with native code, an Expo SDK upgrade, most app.json changes) has a different fingerprint,
so the installed app ignores it instead of crashing. Rebuild the app then: **Actions → Build Android app
→ Run workflow**, and install the new `.apk` from expo.dev.

After an Expo SDK upgrade, iPhone users also need the matching Expo Go from the App Store, and the
link's `exposdk:` number changes.

## One-time setup

1. Expo account: `npx eas-cli@latest login`, then `npx eas-cli@latest init` to create the EAS project and
   put its ID in `app.json` (`expo.extra.eas.projectId`, plus `expo.owner`).
2. EAS environment variables (environment **production**, visibility plain text, both are public values):
   `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_KEY` (the publishable key), for example
   `npx eas-cli@latest env:create --environment production --name EXPO_PUBLIC_SUPABASE_URL --value <url> --visibility plaintext`.
3. GitHub secret `EXPO_TOKEN`: create an access token at expo.dev → Account settings → Access tokens;
   a repository admin adds it under Settings → Secrets and variables → Actions. Until it exists, the
   release job only prints a warning.
4. First Android install: run the **Build Android app** workflow, open the build on expo.dev on the
   phone, and install the `.apk`.
