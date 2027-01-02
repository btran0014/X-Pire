/**
 * Kitchen assistant eval: asks Gemini each question in cases.ts with the exact prompt the app uses
 * (supabase/functions/kitchen-assistant/logic.ts), prints the answers and checks them. The checks
 * only catch clear mistakes, so read the answers too. Run by hand before changing the prompt or the
 * model; it makes real Gemini calls (one per case), so it never runs in CI.
 *
 *   GEMINI_API_KEY=... npm run eval:assistant             # all cases
 *   GEMINI_API_KEY=... npm run eval:assistant -- allergy  # cases whose name contains "allergy"
 *
 * ASSISTANT_MODEL=... tries another model.
 */
import { callGemini } from '../../supabase/functions/_shared/gemini.ts';
import { addDays, RequestError } from '../../supabase/functions/_shared/logic.ts';
import {
  geminiRequestBodies,
  parseAnswer,
  SHOWS,
  type Answer,
} from '../../supabase/functions/kitchen-assistant/logic.ts';
import { CASES, type Case } from './cases.ts';

const MODEL = Deno.env.get('ASSISTANT_MODEL') ?? 'gemini-3.5-flash-lite';
if (!Deno.env.get('GEMINI_API_KEY')) {
  console.error('Set GEMINI_API_KEY (your own key; this makes real Gemini calls).');
  Deno.exit(2);
}

const TODAY = new Date().toISOString().slice(0, 10);
/** Few at a time: the free tier limits requests per minute. */
const AT_ONCE = 3;

type Result = {
  name: string;
  wants: string;
  ask: string;
  ms: number;
  reply: string | null;
  problems: string[];
  /** Gemini was busy or over quota, so this says nothing about the prompt. */
  notAsked?: boolean;
};

/** The answer with its recipe cards written out, to read and to check. */
function asText({ reply, recipes, changes }: Answer): string {
  return [
    reply,
    ...changes.map(({ change: { kind, name, ...rest } }) => {
      const { itemId: _id, ...details } = rest as Record<string, unknown>;
      return `  > ${kind} ${name} ${JSON.stringify(details)}`;
    }),
    ...recipes.map((r) =>
      [
        `\n[${r.title}] ${r.summary} (${r.minutes} min, ${r.difficulty}, serves ${r.servings})`,
        ...r.warnings.map((w) => `  ! ${w.allergy}: ${w.food}`),
        ...r.ingredients.map(
          (i) =>
            `  ${i.source.padEnd(7)} ${[i.amount, i.unit, i.name].filter((x) => x !== null).join(' ')}${i.note ? `, ${i.note}` : ''}`,
        ),
        ...r.steps.map(
          (s, n) =>
            `  ${n + 1}. ${s.text}${s.minutes ? ` [${s.minutes} min]` : ''}${s.doneWhen ? ` (${s.doneWhen})` : ''}`,
        ),
        ...r.tips.map((t) => `  Tip: ${t}`),
        ...r.swaps.map((t) => `  Swap: ${t}`),
        ...(r.safeTemperature ? [`  Safe: ${r.safeTemperature}`] : []),
      ].join('\n'),
    ),
  ].join('\n');
}

async function run(c: Case): Promise<Result> {
  const base = { name: c.name, wants: c.wants, ask: c.ask };
  const started = performance.now();
  try {
    const input = {
      message: c.ask,
      today: TODAY,
      items: c.food.map((f, i) => ({
        id: `food-${i}`,
        name: f.name,
        quantity: f.quantity ?? 1,
        storage: f.storage ?? 'fridge',
        expires_on: addDays(TODAY, f.days),
      })),
      preferences: { allergies: [], diet: [], dislikes: [], servings: 2, ...c.preferences },
      history: c.history ?? [],
      canShow: SHOWS,
    };
    const answer = parseAnswer(
      await callGemini({
        model: MODEL,
        bodies: geminiRequestBodies(input),
        messages: { notConfigured: 'No key.', failed: 'Gemini returned an error.' },
      }),
      input,
    );
    const reply = asText(answer);
    const words = answer.reply.split(/\s+/).length;
    return {
      ...base,
      ms: Math.round(performance.now() - started),
      reply,
      problems: [
        ...(c.must ?? []).filter((p) => !p.test(reply)).map((p) => `should contain ${p}`),
        ...(c.mustNot ?? []).filter((p) => p.test(reply)).map((p) => `should not contain ${p}`),
        ...(c.check?.(answer) ?? []),
        ...(c.maxWords && words > c.maxWords ? [`${words} words, over ${c.maxWords}`] : []),
      ],
    };
  } catch (error) {
    return {
      ...base,
      ms: Math.round(performance.now() - started),
      reply: null,
      problems: [error instanceof Error ? error.message : String(error)],
      notAsked: error instanceof RequestError && error.code === 'ai_busy',
    };
  }
}

const cases = CASES.filter((c) => c.name.includes(Deno.args[0] ?? ''));
if (cases.length === 0) {
  console.error(`No case matches "${Deno.args[0]}". Cases: ${CASES.map((c) => c.name).join(', ')}`);
  Deno.exit(2);
}
const results: Result[] = new Array(cases.length);
let next = 0;
await Promise.all(
  Array.from({ length: AT_ONCE }, async () => {
    while (next < cases.length) {
      const i = next++;
      results[i] = await run(cases[i]!);
    }
  }),
);

const verdict = (r: Result) =>
  r.notAsked ? 'NOT ASKED' : r.problems.length === 0 ? 'ok' : 'CHECK';
for (const r of results) {
  console.log(`\n=== ${r.name}: ${verdict(r)} (${(r.ms / 1000).toFixed(1)} s)`);
  console.log(`Asked:  ${r.ask}`);
  console.log(`Wanted: ${r.wants}`);
  for (const p of r.problems) console.log(`   ! ${p}`);
  if (r.reply) console.log(`\n${r.reply}`);
}

const asked = results.filter((r) => !r.notAsked);
const times = asked.map((r) => r.ms).sort((a, b) => a - b);
console.log(
  `\nmodel ${MODEL}: ${asked.filter((r) => r.problems.length === 0).length} of ${asked.length} passed the checks.`,
);
if (times.length > 0) {
  const middle = times[Math.floor(times.length / 2)]!;
  console.log(
    `Time to answer: ${(middle / 1000).toFixed(1)} s typical, ${(times.at(-1)! / 1000).toFixed(1)} s slowest.`,
  );
}
if (asked.length < results.length) {
  console.log(
    `${results.length - asked.length} not asked: Gemini was busy or over its limit. Try again in a minute.`,
  );
}

const dir = new URL('results/', import.meta.url);
await Deno.mkdir(dir, { recursive: true });
const file = new URL(`${new Date().toISOString().slice(0, 19).replace(/:/g, '-')}.json`, dir);
await Deno.writeTextFile(file, JSON.stringify({ model: MODEL, results }, null, 2));
console.log(`Saved to scripts/assistant-eval/results/${file.pathname.split('/').at(-1)}`);
