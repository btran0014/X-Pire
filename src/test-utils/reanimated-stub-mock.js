/* global jest */
// What 'react-native-reanimated/mock' resolves to in tests. expo-router's testing library mocks
// Reanimated with this module, so it hands back the real stand-in rather than the mocked path.
module.exports = jest.requireActual('./reanimated-stub');
