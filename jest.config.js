/**
 * Unit and screen tests (npm test). Runs in jest-expo's React Native environment.
 * Backend integration tests have their own config: jest.integration.config.js.
 * @type {import('jest').Config}
 */
module.exports = {
  preset: 'jest-expo',
  setupFilesAfterEnv: ['<rootDir>/src/test-utils/setup.ts'],
  moduleNameMapper: {
    '^@/assets/(.*)$': '<rootDir>/assets/$1',
    '\\.css$': '<rootDir>/src/test-utils/style-stub.js',
    // Reanimated's Jest mock can't start its native worklets runtime here, so screens (and
    // expo-router's testing library, which mocks it with 'react-native-reanimated/mock') get a
    // plain stand-in: animated components render as their React Native originals.
    '^react-native-reanimated$': '<rootDir>/src/test-utils/reanimated-stub.ts',
    '^react-native-reanimated/mock$': '<rootDir>/src/test-utils/reanimated-stub-mock.js',
  },
  testPathIgnorePatterns: ['/node_modules/', '<rootDir>/tests/', '<rootDir>/e2e/'],
  collectCoverageFrom: [
    'src/**/*.{ts,tsx}',
    'supabase/functions/parse-receipt/logic.ts',
    '!src/types/**',
    '!src/test-utils/**',
    '!**/*.web.{ts,tsx}',
  ],
};
