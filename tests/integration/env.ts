// Points the app's Supabase client at the local stack. The URL and publishable key are the fixed
// values every `supabase start` uses.
process.env.EXPO_PUBLIC_SUPABASE_URL ??= 'http://127.0.0.1:54321';
process.env.EXPO_PUBLIC_SUPABASE_KEY ??= 'sb_publishable_ACJWlzQHlZjBrEguHvfOxg_3BJgxAaH';
// The secret key is read from the environment, never written here: GitHub push protection rejects
// commits that contain one, even the local default. CI loads it from `supabase status`.
if (!process.env.SUPABASE_SECRET_KEY) {
  throw new Error(
    'SUPABASE_SECRET_KEY is not set. Start the local stack, then copy SECRET_KEY from ' +
      '`npx supabase status -o env` into SUPABASE_SECRET_KEY (see docs/testing.md).',
  );
}

// Put back the real HTTP classes saved by tests/integration/environment.js.
Object.assign(globalThis, (globalThis as unknown as { __realHttp: object }).__realHttp);
