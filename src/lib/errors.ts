/**
 * Turns low-level errors into something a person can act on. The free Supabase project pauses
 * after about a week without use; while paused (or offline) requests fail at the network level.
 */
export function describeError(error: unknown, fallback = 'Something went wrong.'): string {
  // Database errors from Supabase are plain objects with a message, not Error instances.
  const detail =
    typeof error === 'object' && error !== null ? (error as { message?: unknown }).message : error;
  const message = typeof detail === 'string' ? detail : '';
  if (
    /network request failed|failed to fetch|fetch failed|networkerror|load failed|timed? ?out/i.test(
      message,
    )
  ) {
    return "Can't reach the server. Check your internet connection. If X-Pire hasn't been used for a while, the free server may be asleep: restore the project in the Supabase dashboard.";
  }
  if (/jwt|token.*expired|not authorized|\b401\b/i.test(message)) {
    return 'Your session expired. Close and reopen the app.';
  }
  if (/\b5\d\d\b|service unavailable|bad gateway/i.test(message)) {
    return 'The server is having trouble right now. Try again in a minute.';
  }
  return fallback;
}
