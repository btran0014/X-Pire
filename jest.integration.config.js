/**
 * Backend integration tests: the app's real data code against a local Supabase stack
 * (database, auth, REST and edge functions), with Gemini replaced by a fake server.
 * Start the stack first; see docs/testing.md. Run with `npm run test:integration`.
 */
module.exports = {
  preset: 'jest-expo',
  testMatch: ['<rootDir>/tests/integration/**/*.test.ts'],
  testEnvironment: '<rootDir>/tests/integration/environment.js',
  setupFiles: ['<rootDir>/tests/integration/env.ts'],
  setupFilesAfterEnv: ['<rootDir>/src/test-utils/setup.ts'],
  // One file at a time: they share one local stack and its rate limits.
  maxWorkers: 1,
  testTimeout: 30_000,
};
