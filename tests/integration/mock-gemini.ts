/// <reference types="node" />
/**
 * A tiny stand-in for Google's Gemini API, used by the integration tests so the edge functions
 * run for real without paid calls. They reach it through GEMINI_API_BASE.
 *
 * Which reply it gives is picked by the "photo": tests send base64 of a scenario name
 * (see `scenarioImage`), and the server decodes it from the request's inline_data. A request with
 * no photo is a question for the kitchen assistant: "scenario:busy" in the question picks a reply,
 * and anything else gets `CHAT_REPLY`. Without a scenario it ignores that JSON was asked for, which
 * the function must cope with.
 */
import { createServer, type Server } from 'node:http';

export type Scenario =
  'receipt' | 'long-names' | 'not-receipt' | 'garbage' | 'busy' | 'json-mode-rejected';

export const scenarioImage = (scenario: Scenario) =>
  Buffer.from(`scenario:${scenario}`).toString('base64');

const RECEIPT_JSON = {
  is_receipt: true,
  items: [
    {
      name: '2% milk, 1 gallon',
      brand: 'Great Value',
      size: '1 gal',
      upc: null,
      emoji: '🥛',
      quantity: 1,
      storage: 'fridge',
      shelf_life_days: 7,
      confidence: 0.95,
    },
    // No shelf life and low confidence, so the function falls back to USDA FoodKeeper.
    {
      name: 'Spinach',
      brand: null,
      size: '5 oz',
      upc: null,
      emoji: '🥬',
      quantity: 2,
      storage: 'fridge',
      shelf_life_days: null,
      confidence: 0.4,
    },
    // Not food: the model is told to leave these out, but a sloppy reply shouldn't break things.
    { name: '', quantity: 1 },
  ],
};

// Names written the way the prompt asks ("plain product name a shopper would recognise").
const LONG_NAMES_JSON = {
  is_receipt: true,
  items: [
    {
      name: 'Baby spinach',
      quantity: 1,
      storage: 'fridge',
      shelf_life_days: null,
      confidence: 0.4,
    },
  ],
};

/** What the fake AI says, in the Markdown it was told not to use. */
export const CHAT_REPLY = '**Use the spinach first.** It has the least time left.';

/** An answer with one recipe card. Its first ingredient uses the food with ref i1. */
const RECIPE_ANSWER = {
  reply: 'Your spinach goes first.',
  recipes: [
    {
      title: 'Spinach omelette',
      summary: 'Soft and quick.',
      servings: 2,
      minutes: 15,
      difficulty: 'easy',
      ingredients: [
        { name: 'Spinach', ref: 'i1', amount: 2, unit: 'cup', note: null },
        { name: 'Eggs', ref: 'i99', amount: 4, unit: null, note: null },
      ],
      steps: [{ text: 'Cook it all.', minutes: 5, done_when: 'the eggs are set' }],
      tips: [],
      swaps: [],
      safe_temperature: null,
    },
    { title: 'Half a recipe' },
  ],
};

/** Proposed changes: the food with ref i1, new food FoodKeeper knows, and a ref that isn't there. */
const CHANGES_ANSWER = {
  reply: 'Milk finished and spinach added. Confirm it below.',
  changes: [
    { type: 'used_up', ref: 'i1' },
    { type: 'add', name: 'Spinach', quantity: 2, storage: 'fridge', shelf_life_days: 300 },
    { type: 'thrown_out', ref: 'i99' },
  ],
};

const reply = (text: string) => ({ candidates: [{ content: { parts: [{ text }] } }] });

export type MockGemini = {
  url: string;
  requests: { path: string; apiKey: string | undefined; body: any }[];
  close: () => Promise<void>;
};

export async function startMockGemini(
  port = Number(process.env.MOCK_GEMINI_PORT ?? 54399),
): Promise<MockGemini> {
  const requests: MockGemini['requests'] = [];
  const server: Server = createServer((req, res) => {
    let raw = '';
    req.on('data', (chunk) => (raw += chunk));
    req.on('end', () => {
      const body = raw ? JSON.parse(raw) : null;
      requests.push({
        path: req.url ?? '',
        apiKey: req.headers['x-goog-api-key'] as string | undefined,
        body,
      });
      const data: string =
        body?.contents?.[0]?.parts?.find((p: any) => p.inline_data)?.inline_data?.data ?? '';
      const question: string = body?.contents?.at(-1)?.parts?.[0]?.text ?? '';
      const scenario = (
        data
          ? Buffer.from(data, 'base64')
              .toString()
              .replace(/^scenario:/, '')
          : (/scenario:([\w-]+)/.exec(question)?.[1] ?? 'chat')
      ) as
        Scenario | 'chat' | 'refused' | 'recipe' | 'recipe-without-schema' | 'changes' | 'cut-off';
      const send = (status: number, payload: unknown) => {
        res.writeHead(status, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify(payload));
      };
      const jsonMode = Boolean(body?.generationConfig?.responseMimeType ?? body?.generation_config);
      switch (scenario) {
        case 'long-names':
          return send(200, reply(JSON.stringify(LONG_NAMES_JSON)));
        case 'not-receipt':
          return send(200, reply('{"is_receipt": false, "items": []}'));
        case 'garbage':
          return send(200, reply('Sorry, I cannot help with that.'));
        case 'busy':
          return send(503, { error: { code: 503, message: 'The model is overloaded.' } });
        case 'json-mode-rejected':
          return jsonMode
            ? send(400, {
                error: { code: 400, message: 'JSON mode is not enabled for this model.' },
              })
            : send(200, reply('```json\n' + JSON.stringify(RECEIPT_JSON) + '\n```'));
        case 'chat':
          return send(200, reply(CHAT_REPLY));
        case 'recipe-without-schema':
          if (body?.generationConfig?.responseJsonSchema) {
            return send(400, { error: { code: 400, message: 'Schema is not supported.' } });
          }
          return send(200, reply(JSON.stringify(RECIPE_ANSWER)));
        case 'recipe':
          return send(200, reply(JSON.stringify(RECIPE_ANSWER)));
        case 'changes':
          return send(200, reply(JSON.stringify(CHANGES_ANSWER)));
        case 'cut-off':
          return send(200, reply(JSON.stringify(RECIPE_ANSWER).slice(0, 200)));
        case 'refused':
          return send(200, { promptFeedback: { blockReason: 'SAFETY' } });
        default:
          return send(200, reply(JSON.stringify(RECEIPT_JSON)));
      }
    });
  });
  await new Promise<void>((resolve) => server.listen(port, '0.0.0.0', resolve));
  return {
    url: `http://127.0.0.1:${port}`,
    requests,
    close: () => new Promise((resolve) => server.close(() => resolve())),
  };
}
