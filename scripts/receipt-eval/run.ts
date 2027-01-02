/**
 * Receipt eval: sends each photo in images/ to Gemini with the exact prompt and parsing the
 * app uses (supabase/functions/parse-receipt/logic.ts), then scores the answer against
 * cases/*.json. Run by hand before changing the prompt or the model; it makes real, paid
 * Gemini calls (one or two per photo), so it never runs in CI.
 *
 *   GEMINI_API_KEY=... npm run eval:receipts            # all cases
 *   GEMINI_API_KEY=... npm run eval:receipts -- grocery  # cases whose name contains "grocery"
 *
 * A case: { image, purchasedOn, isReceipt, items: [{ match: ["regex"], storage?, shelfLifeDays?: [min, max], quantity? }], notFood?: ["regex"] }
 * Every `match` pattern must be found in the returned name (case-insensitive) for a line to count.
 */
import { geminiText } from '../../supabase/functions/_shared/logic.ts';
import {
  geminiRequestBody,
  parseModelOutput,
  type ParsedLine,
} from '../../supabase/functions/parse-receipt/logic.ts';

type Expected = {
  match: string[];
  storage?: string;
  shelfLifeDays?: [number, number];
  quantity?: number;
};
type Case = {
  image: string;
  purchasedOn: string;
  isReceipt: boolean;
  items: Expected[];
  notFood?: string[];
};

const MODEL = Deno.env.get('GEMINI_MODEL') ?? 'gemini-3.5-flash-lite';
const KEY = Deno.env.get('GEMINI_API_KEY');
if (!KEY) {
  console.error('Set GEMINI_API_KEY (your own key; this makes real Gemini calls).');
  Deno.exit(2);
}

const here = new URL('.', import.meta.url);
const filter = Deno.args[0] ?? '';

async function ask(image: string, mimeType: 'image/jpeg' | 'image/png', purchasedOn: string) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`;
  for (const mode of ['schema', 'json', 'text'] as const) {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': KEY! },
      body: JSON.stringify(geminiRequestBody({ image, mimeType, purchasedOn }, mode)),
    });
    if (res.status === 400 && mode !== 'text') continue;
    if (!res.ok) throw new Error(`Gemini ${res.status}: ${(await res.text()).slice(0, 300)}`);
    return parseModelOutput(geminiText(await res.json()));
  }
  throw new Error('unreachable');
}

const found = (name: string, patterns: string[]) =>
  patterns.every((p) => new RegExp(p, 'i').test(name));

function score(c: Case, got: { isReceipt: boolean; items: ParsedLine[] }) {
  const used = new Set<number>();
  const problems: string[] = [];
  let matched = 0;
  let detailsRight = 0;
  let detailsChecked = 0;
  for (const want of c.items) {
    const i = got.items.findIndex((line, idx) => !used.has(idx) && found(line.name, want.match));
    if (i < 0) {
      problems.push(`missed ${want.match.join(' + ')}`);
      continue;
    }
    used.add(i);
    matched++;
    const line = got.items[i];
    if (want.storage) {
      detailsChecked++;
      if (line.storage === want.storage) detailsRight++;
      else problems.push(`${line.name}: storage ${line.storage}, expected ${want.storage}`);
    }
    if (want.shelfLifeDays) {
      detailsChecked++;
      const [lo, hi] = want.shelfLifeDays;
      if (line.shelfLifeDays !== null && line.shelfLifeDays >= lo && line.shelfLifeDays <= hi)
        detailsRight++;
      else problems.push(`${line.name}: ${line.shelfLifeDays ?? 'no'} days, expected ${lo}-${hi}`);
    }
  }
  const extras = got.items.filter((_, idx) => !used.has(idx));
  for (const extra of extras) {
    const notFood = (c.notFood ?? []).some((p) => new RegExp(p, 'i').test(extra.name));
    problems.push(notFood ? `included non-food "${extra.name}"` : `extra line "${extra.name}"`);
  }
  if (got.isReceipt !== c.isReceipt)
    problems.push(`is_receipt ${got.isReceipt}, expected ${c.isReceipt}`);
  return {
    receiptRight: got.isReceipt === c.isReceipt,
    recall: c.items.length ? matched / c.items.length : 1,
    precision: got.items.length ? matched / got.items.length : c.items.length ? 0 : 1,
    details: detailsChecked ? detailsRight / detailsChecked : 1,
    problems,
  };
}

type Result = ReturnType<typeof score> & {
  case: string;
  ms?: number;
  error?: string;
  got?: unknown;
};
const results: Result[] = [];
for await (const entry of Deno.readDir(new URL('cases/', here))) {
  if (!entry.name.endsWith('.json') || !entry.name.includes(filter)) continue;
  const c: Case = JSON.parse(await Deno.readTextFile(new URL(`cases/${entry.name}`, here)));
  const bytes = await Deno.readFile(new URL(`images/${c.image}`, here));
  const image = btoa(Array.from(bytes, (b) => String.fromCharCode(b)).join(''));
  const mimeType = c.image.endsWith('.png') ? 'image/png' : 'image/jpeg';
  const started = performance.now();
  try {
    const got = await ask(image, mimeType, c.purchasedOn);
    results.push({
      case: entry.name.replace('.json', ''),
      ms: Math.round(performance.now() - started),
      ...score(c, got),
      got,
    });
  } catch (error) {
    results.push({
      case: entry.name.replace('.json', ''),
      error: String(error),
      receiptRight: false,
      recall: 0,
      precision: 0,
      details: 0,
      problems: [String(error)],
    });
  }
}

results.sort((a, b) => a.case.localeCompare(b.case));
const pct = (n: number) => `${Math.round(n * 100)}%`.padStart(5);
console.log(`model ${MODEL}\n`);
console.log('case'.padEnd(24), 'receipt', 'found', 'exact', 'details');
for (const r of results) {
  console.log(
    r.case.padEnd(24),
    (r.receiptRight ? 'ok' : 'WRONG').padStart(7),
    pct(r.recall),
    pct(r.precision),
    pct(r.details),
  );
  for (const p of r.problems) console.log('   -', p);
}
const avg = (k: 'recall' | 'precision' | 'details') =>
  results.reduce((s, r) => s + r[k], 0) / Math.max(results.length, 1);
console.log(
  `\noverall: found ${pct(avg('recall'))}, exact ${pct(avg('precision'))}, details ${pct(avg('details'))}`,
);

const out = new URL(
  `results/${new Date().toISOString().slice(0, 19).replace(/:/g, '-')}.json`,
  here,
);
await Deno.mkdir(new URL('results/', here), { recursive: true });
await Deno.writeTextFile(out, JSON.stringify({ model: MODEL, results }, null, 2));
console.log(`saved ${out.pathname}`);
