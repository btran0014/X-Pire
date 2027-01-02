# UI guide

How X-Pire's interface is built, and how to add to it without it drifting apart.

## The idea

An enamel kitchen: a jade fridge **door** at the top of every screen, a white **sheet** inside,
and food in round enamel **dishes**. The colour of a dish's rim says how soon to eat it, and the
**day word** beside it ("Today", "5 days") says the same thing in words.

Everything comes from three layers. A layer only uses the ones above it.

1. **Tokens** in `src/constants/theme.ts`: colours, type, spacing, corner sizes, motion.
2. **Components** in `src/components/`: no data, no app logic.
3. **Screens** in `src/app/`, with feature pieces in `src/features/`. Screens arrange components.
   They don't pick colours or font sizes.

Changing a token changes the whole app, in light and dark.

## Rules

- **Colour is never the only sign.** A rim always has its day word nearby.
- **On the Kitchen screen a food is its picture, its name and its day word.** Nothing else. Any other
  fact about it goes behind its "i", in `ItemInfo`.
- **A date is never unexplained.** `ItemInfo` and receipt review say where it came from (USDA, AI, you).
- **One primary button per screen or step.** Everything else is `secondary`. The Edit screen's Save turns
  primary once something has changed.
- **The display typeface** (Caprasimo) is for titles, section headings and day words only. Never
  add `fontWeight` to it: the font has one weight, and Android swaps the typeface if you ask.
- **Text on the door uses `onDoor`**, text on the sheet uses `text` or `textSecondary`.
- **Touch targets are at least 48 high** (`Size.touch`).
- **Screens with text boxes** sit in `KeyboardArea` (`SheetScreen` does it for you), so the keyboard never
  covers the pinned button.
- **Text can grow.** Don't fix the height of anything that holds words, and don't turn off font
  scaling. `Row` and `Segments` restack by themselves at very large sizes.
- **Motion** comes from `useSettleMotion()`, which is off when the phone asks for less motion.
- **Separate with space**, or a hairline inside lists. No cards, no boxes in boxes.

## Which component?

| I need                            | Use                                                                                       |
| --------------------------------- | ----------------------------------------------------------------------------------------- |
| Any text                          | `AppText` with a `variant` and `color`                                                    |
| A screen that scrolls             | `SheetScreen` (`door`, `footer` and `header` are optional)                                |
| A screen that is a long list      | `DoorBackdrop` + `FlatList` with `SheetTop` and `SheetRow`                                |
| The title of a tab screen         | `DoorHeader`                                                                              |
| A titled group                    | `Section`                                                                                 |
| The main action, always in reach  | `Button` inside `BottomBar`                                                               |
| An action known by its icon       | `IconButton` (its `label` is required)                                                    |
| A list row or a settings action   | `Row`                                                                                     |
| A food's picture                  | `Dish`                                                                                    |
| A chat question and its answer    | `TurnView` in `src/features/assistant/`                                                   |
| Recipes under an answer           | `RecipeRows` in `src/features/assistant/`                                                 |
| Changes to confirm in a chat      | `ProposedChanges` in `src/features/assistant/`                                            |
| A cooking step                    | `AppText variant="step"`, with `StepTimer` for its time                                   |
| A quick look without leaving      | `BottomSheet`                                                                             |
| Pick one of a few                 | `Segments` (`kind="tabs"` to filter, `"choice"` in forms)                                 |
| Pick several                      | `TickMark` inside a pressable with the `checkbox` role; `PickMany` when more can be typed |
| Form fields                       | `Field` + `Input`, `FieldRow`, `DateField`, `TimeField`, `Stepper`                        |
| Loading, empty, error, permission | `Message` (whole screen) or `Notice` (one line)                                           |

## Add a screen

1. Create the file in `src/app/`. For a pushed screen, add its title to the `Stack` in
   `src/app/_layout.tsx`. For a tab, add a line to `TABS` in `src/components/app-tabs.tsx`.
2. Start from this:

   ```tsx
   export default function RecipesScreen() {
     return (
       <SheetScreen
         footer={
           <BottomBar>
             <Button label="Save recipe" onPress={save} />
           </BottomBar>
         }>
         <Section title="Ingredients">
           <Row title="Spinach" detail="Fridge" leading={<Dish name="Spinach" />} onPress={open} />
         </Section>
       </SheetScreen>
     );
   }
   ```

3. Cover loading, empty and error with `Message` or `Notice`.
4. Add a test in `src/__tests__/app/` that finds things by their words or labels, and extend the
   Maestro flows in `e2e/flows/` if it is a main path.

## Add a component

Add one only when a second screen needs it, or an existing component can't do the job with a small
new prop. Keep it in `src/components/`, take colours from `useTheme()` and sizes from the tokens,
give it an accessibility role and label, and add it to the table above.

A new colour goes in `Colors.light` **and** `Colors.dark`, named for its job (`wordSoon`), not its
look (`orange`). Text needs a contrast of at least 4.5:1 with what is behind it.

## Before you finish

Look at the screen in light and dark, at 360 and 430 wide, and with the phone's largest text size.
Then run `npm run check`.

## Logo

Two bowls foot to foot: an X, and an hourglass with food in the top half. The sources are in
`assets/logo/`; the PNGs in `assets/images/` are rendered from them. Inside the app use `Mark`. The
app icon, splash and favicon are set in `app.json`; changing them needs a new build, not just an
over-the-air update.

## Typeface

Caprasimo is in `assets/fonts/` with its licence (SIL Open Font License). Everything else uses the
phone's own typeface.
