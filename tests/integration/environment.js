// The React Native test environment, but keeping Node's real fetch: the RN setup swaps it
// for a stub, and these tests talk to a real local Supabase over HTTP.
const NativeEnvironment = require('jest-expo/src/preset/nativeEnvironment');

module.exports = class IntegrationEnvironment extends NativeEnvironment {
  constructor(config, context) {
    super(config, context);
    const { fetch, Headers, Request, Response, FormData, Blob } = this.global;
    this.global.__realHttp = { fetch, Headers, Request, Response, FormData, Blob };
  }
};
