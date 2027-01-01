// Calls Gemini with retries. Shared by the edge functions and the eval scripts.
import { geminiText, RequestError } from './logic.ts';

type GeminiCall = {
  model: string;
  /**
   * generateContent request bodies, strictest first. If this endpoint/model rejects one with a
   * 400 (e.g. it doesn't support the response schema), the next is tried.
   */
  bodies: readonly [unknown, ...unknown[]];
  /** What to tell the person when the key is missing or the AI fails. */
  messages: { notConfigured: string; failed: string };
};

/** Sends the request and returns the model's text. */
export async function callGemini({ model, bodies, messages }: GeminiCall): Promise<string> {
  const apiKey = Deno.env.get('GEMINI_API_KEY');
  if (!apiKey) throw new RequestError(500, 'not_configured', messages.notConfigured);

  // GEMINI_API_BASE is only set by the local integration tests, which point it at a fake
  // Gemini server so no real (paid) calls are made. Production uses Google's endpoint.
  const base = Deno.env.get('GEMINI_API_BASE') ?? 'https://generativelanguage.googleapis.com';
  const url = `${base}/v1beta/models/${model}:generateContent`;
  const send = (body: unknown) =>
    fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(45_000),
    });

  let body = bodies[0];
  let res = await send(body);
  for (const [i, next] of bodies.slice(1).entries()) {
    if (res.status !== 400) break;
    const detail = await res.text();
    console.warn(`Gemini 400 for request form ${i + 1}, trying the next:`, detail.slice(0, 500));
    body = next;
    res = await send(body);
  }
  // Temporary overload ("model is experiencing high demand", 503) or server errors:
  // retry twice with a short backoff before giving up.
  for (const delayMs of [800, 2000]) {
    if (![500, 502, 503, 504].includes(res.status)) break;
    console.warn('Gemini', res.status, 'retrying in', delayMs, 'ms');
    await res.body?.cancel();
    await new Promise((resolve) => setTimeout(resolve, delayMs));
    res = await send(body);
  }
  if (res.status === 429 || res.status === 503) {
    throw new RequestError(429, 'ai_busy', 'The AI service is busy. Try again in a minute.');
  }
  if (!res.ok) {
    console.error('Gemini error', res.status, (await res.text()).slice(0, 1000));
    throw new RequestError(502, 'ai_error', messages.failed);
  }
  return geminiText(await res.json());
}
