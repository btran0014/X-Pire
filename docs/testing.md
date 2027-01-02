# Testing

X-Pire has no human testers, so the checks are layered: fast tests on every change, the real
app on an emulator for every pull request, and an AI tester that explores the app weekly and
writes new tests from what it finds.

| Layer          | What it checks                                                                     | Where it runs                     | Blocks a PR? |
| -------------- | ---------------------------------------------------------------------------------- | --------------------------------- | ------------ |
| Unit           | Pure logic: dates, forms, receipt parsing, reminders                               | `npm test`, CI                    | Yes          |
| Screen         | Whole screens and navigation, on a fake backend                                    | `npm test`, CI                    | Yes          |
| Database       | Security rules and the FoodKeeper search, in Postgres                              | `npx supabase test db`, CI        | Yes          |
| Integration    | The app's data code against a real local Supabase and edge functions, Gemini faked | `npm run test:integration`, CI    | Yes          |
| End to end     | The built Android app on an emulator, driven by Maestro                            | `npm run e2e`, E2E workflow       | Your choice  |
| AI exploratory | Claude uses the app, judges screenshots, writes a report and new flows             | AI exploratory test workflow      | No           |
| Receipt eval   | How well Gemini reads real receipt photos                                          | `npm run eval:receipts`, by hand  | No           |
| Assistant eval | How well Gemini answers questions about a kitchen                                  | `npm run eval:assistant`, by hand | No           |

Nothing in CI calls Gemini or uses paid EAS builds. Only the AI exploratory test spends money
(Claude API usage), and only once you add its key.

## Unit and screen tests

```bash
npm test                 # everything in src/**/__tests__
npm run test:coverage    # same, with a coverage report in coverage/
```

Screen tests live in `src/__tests__/app/`. They render the real app with Expo Router and swap
Supabase for an in-memory fake (`src/test-utils/fake-supabase.ts`), so they're fast and need no
network. The pattern:

```tsx
jest.mock('@/lib/supabase', () => require('@/test-utils/fake-supabase').fakeSupabaseModule());

appTest('marks an item used', async () => {
  fakeBackend().seedItems([item('Milk', 3)]); // fixtures in src/test-utils/fixtures.ts
  await renderApp(); // or renderApp('/item/new')
  await fireEvent.press(await screen.findByLabelText(/^Milk,/));
  await fireEvent.press(screen.getByRole('button', { name: /Used it up/ }));
  expect(fakeBackend().calls.map((c) => c.name)).toContain('items.update');
});
```

- Use `appTest` (not `it`): it resets the fake backend and unmounts the app cleanly.
- `await` every `fireEvent` call (Testing Library v14 makes them async).
- `fakeBackend().failNext('items.select')` makes the next call fail, for error states.
- `fakeBackend().functions['parse-receipt'] = async () => ({...})` fakes a receipt scan.
- Native modules that Jest can't load are stubbed in `src/test-utils/setup.ts`.

## Database tests

```bash
npx supabase db start
npx supabase test db
```

pgTAP files in `supabase/tests/database/`: `rls.test.sql` (users can't reach each other's
data), `assistant.test.sql` (the same for conversations and allergies, plus the question limits), `recipes.test.sql` (only
"I made this" can be changed from the app), `chat_actions.test.sql` (confirmed changes: only what was proposed, once, all or
nothing) and `shelf_life_search.test.sql` (FoodKeeper search).

## Integration tests

These run the app's own data code (`src/features/items/api.ts`, `src/features/scan/api.ts`)
against a local Supabase, including the real edge functions.
Gemini is replaced by a small fake server (`tests/integration/mock-gemini.ts`) that the tests
start themselves; the functions reach it through `GEMINI_API_BASE`, which is only set in
`tests/integration/functions.env`.

```bash
npx supabase start
npx supabase functions serve --env-file tests/integration/functions.env   # leave running
export SUPABASE_SECRET_KEY="$(npx supabase status -o env | grep '^SECRET_KEY=' | cut -d= -f2- | tr -d '"')"
npm run test:integration
```

The tests need the local stack's secret key in `SUPABASE_SECRET_KEY` (the `export` line above; in
PowerShell, set `$env:SUPABASE_SECRET_KEY` to the `SECRET_KEY` value from `npx supabase status -o env`).
It is never committed: GitHub push protection rejects secret keys, even the local default.

The fake picks its reply from the "photo" the test sends (`scenarioImage('busy')` and so on),
so each test can make Gemini succeed, refuse, return junk or be overloaded. Assistant tests put
`scenario:busy` or `scenario:recipe` in the question instead. Local auth allows 30
guest sign-ins an hour per IP; if you run the suite many times in a row you may hit that, and
`npx supabase stop && npx supabase start` resets it.

## End-to-end tests (Maestro)

Flows are YAML files in `e2e/flows/`, with shared steps in `e2e/subflows/`. They tap and type
by visible text and accessibility labels, like a person would.

The E2E workflow (`.github/workflows/e2e.yml`) runs them on every pull request:

1. starts a local Supabase on the runner (no edge functions, so no Gemini),
2. builds a release APK on the runner with `E2E=1` (no EAS build): it points at the local
   Supabase over plain HTTP and has EAS Updates turned off, see `app.config.ts`,
3. boots an Android emulator and runs `maestro test e2e`.

Screenshots and a JUnit report are uploaded as the run's `e2e-results` artifact.

To run them yourself you need an Android emulator, [Maestro](https://docs.maestro.dev), and the
E2E build installed:

```bash
npx supabase start
E2E=1 EXPO_PUBLIC_SUPABASE_URL=http://10.0.2.2:54321 EXPO_PUBLIC_SUPABASE_KEY=<publishable key from npx supabase status> \
  npx expo run:android --variant release
npm run e2e
```

Writing a flow: `maestro studio` shows the screen's elements and builds steps as you click.
Start new flows with `runFlow: ../subflows/fresh-start.yaml`.

Once the E2E workflow has been green for a week or two, make "Maestro flows on Android" a
required check in the branch protection rules.

## AI exploratory testing

`.github/workflows/ai-explore.yml` runs every Monday and from the Actions tab (with an optional
focus, like "editing items"). It builds the same E2E app, then Claude Code drives the emulator
through Maestro's MCP tools (`e2e/ai/explore.md` is its brief). It:

- explores the app like a careful tester, including edge cases,
- looks at each screenshot for layout problems, wrong numbers, confusing messages and crashes,
- writes `report.md` and one Maestro flow per finding (failing while the problem exists), plus
  flows for paths that aren't covered yet,
- runs those flows once, so you can see which reproduce.

The report appears in the run's summary; the flows, screenshots and transcript are in the
`ai-findings` artifact. It never blocks anything. When a finding is real, move its flow into
`e2e/flows/` and it becomes a deterministic test that runs on every pull request. Claude can
only use the Maestro tools and read or write files: no shell, no web, no Maestro Cloud.

**Setup:** add an Anthropic API key as the repository secret `ANTHROPIC_API_KEY`. Usage is
billed to that key; `MAX_TURNS` in `e2e/ai/run-explorer.sh` caps one run (120 turns by
default). Without the secret the job skips with a notice.

## Receipt eval

`scripts/receipt-eval/` measures how well Gemini reads receipts, using the exact prompt and
parsing that `parse-receipt` uses. It sends each photo in `images/` and scores the answer against
the matching file in `cases/`: is it a receipt, which items were found, extra or non-food lines,
storage, and shelf life within a range.

```bash
GEMINI_API_KEY=<your key> npm run eval:receipts            # all cases
GEMINI_API_KEY=<your key> npm run eval:receipts -- grocery  # cases whose file name contains "grocery"
```

It makes real Gemini calls (one or two per photo), so it never runs in CI. Run it before
changing the prompt or the model, and compare the scores. Results are saved to
`scripts/receipt-eval/results/` (not committed).

The four seed photos are synthetic (`make-synthetic.py`) and only catch big regressions. Add real
phone photos of receipts, each with a `cases/<name>.json`, for an eval that reflects real use.

## Assistant eval

`scripts/assistant-eval/` asks the questions in `cases.ts` with the exact prompt that
`kitchen-assistant` uses, prints every answer and checks it: soonest food first, allergies
respected, nothing invented, kitchen topics only, no obeying instructions hidden in a food's name,
every recipe card complete enough for a beginner, and changes proposed only for what really happened.
The checks catch clear mistakes only, so **read the answers too**.

```bash
GEMINI_API_KEY=<your key> npm run eval:assistant             # all cases
GEMINI_API_KEY=<your key> npm run eval:assistant -- allergy  # cases whose name contains "allergy"
```

In PowerShell, set the key first with `$env:GEMINI_API_KEY = '<your key>'`. Each case is one real
Gemini call from the same quota the app uses. Set `ASSISTANT_MODEL` to compare another model. Run it before changing the prompt or the model. Results are saved to
`scripts/assistant-eval/results/` (not committed).

## Known gaps found while setting this up

- Screens with little coverage so far: product search and barcode (`src/app/product`), and saving
  a guest account to an email. Good candidates for the AI explorer's focus.
- No E2E flow scans a receipt: picking a photo goes through Android's system picker, which is
  slow and brittle to automate. The integration tests cover the scan path instead.
