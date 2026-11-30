---
name: X-Pire
description: Expiry-first grocery tracker; every item wears a shelf tag with its days left.
colors:
  tint: '#1E7A49'
  on-tint: '#FFFFFF'
  tag-soon: '#FFD23F'
  on-tag-soon: '#111412'
  tag-fresh: '#E4F1E8'
  on-tag-fresh: '#17603A'
  tag-expired: '#D62F2F'
  on-tag-expired: '#FFFFFF'
  danger: '#C42B2B'
  background: '#EFF2F2'
  label-stock: '#FFFFFF'
  background-selected: '#F4F5F2'
  text: '#111412'
  text-secondary: '#555C58'
  line: '#E1E4DF'
  dark-background: '#0E1110'
  dark-label-stock: '#191D1B'
  dark-background-selected: '#232825'
  dark-text: '#EDEFEB'
  dark-text-secondary: '#A2AAA5'
  dark-line: '#2B312E'
  dark-tint: '#43B472'
  dark-on-tint: '#07140C'
  dark-tag-soon: '#F2C230'
  dark-tag-fresh: '#1B3826'
  dark-on-tag-fresh: '#8FDDAD'
  dark-tag-expired: '#D9372F'
  dark-danger: '#F0675C'
typography:
  display:
    fontFamily: 'Barlow Condensed, sans-serif'
    fontSize: '36px'
    fontWeight: 700
    lineHeight: '40px'
    letterSpacing: '0.2px'
  title:
    fontFamily: 'Barlow Condensed, sans-serif'
    fontSize: '24px'
    fontWeight: 700
    lineHeight: '28px'
    letterSpacing: '0.2px'
  numeral:
    fontFamily: 'Barlow Condensed, sans-serif'
    fontSize: '32px'
    fontWeight: 800
    lineHeight: '32px'
    fontFeature: 'tnum'
  body:
    fontFamily: 'system-ui, sans-serif'
    fontSize: '16px'
    fontWeight: 500
    lineHeight: '22px'
  body-small:
    fontFamily: 'system-ui, sans-serif'
    fontSize: '14px'
    fontWeight: 500
    lineHeight: '19px'
  body-small-bold:
    fontFamily: 'system-ui, sans-serif'
    fontSize: '14px'
    fontWeight: 700
    lineHeight: '19px'
  label:
    fontFamily: 'system-ui, sans-serif'
    fontSize: '12px'
    fontWeight: 700
    lineHeight: '16px'
    letterSpacing: '0.8px'
rounded:
  tag: '6px'
  label: '10px'
  panel: '14px'
spacing:
  half: '2px'
  one: '4px'
  two: '8px'
  three: '16px'
  four: '24px'
  five: '32px'
  six: '64px'
components:
  button-primary:
    backgroundColor: '{colors.tint}'
    textColor: '{colors.on-tint}'
    typography: '{typography.body-small-bold}'
    rounded: '{rounded.label}'
    padding: '0 24px'
    height: '52px'
  button-secondary:
    backgroundColor: '{colors.label-stock}'
    textColor: '{colors.text}'
    rounded: '{rounded.label}'
    padding: '0 24px'
    height: '52px'
  button-danger:
    backgroundColor: '{colors.label-stock}'
    textColor: '{colors.danger}'
    rounded: '{rounded.label}'
    padding: '0 24px'
    height: '52px'
  scan-bar:
    backgroundColor: '{colors.tint}'
    textColor: '{colors.on-tint}'
    height: '56px'
  chip:
    backgroundColor: '{colors.label-stock}'
    textColor: '{colors.text}'
    typography: '{typography.body-small-bold}'
    rounded: '{rounded.tag}'
    padding: '0 16px'
    height: '40px'
  chip-selected:
    backgroundColor: '{colors.tint}'
    textColor: '{colors.on-tint}'
    rounded: '{rounded.tag}'
  shelf-tag-soon:
    backgroundColor: '{colors.tag-soon}'
    textColor: '{colors.on-tag-soon}'
    typography: '{typography.numeral}'
    rounded: '{rounded.label}'
    width: '84px'
    height: '72px'
  shelf-tag-fresh:
    backgroundColor: '{colors.tag-fresh}'
    textColor: '{colors.on-tag-fresh}'
    typography: '{typography.numeral}'
    rounded: '{rounded.label}'
  shelf-tag-expired:
    backgroundColor: '{colors.tag-expired}'
    textColor: '{colors.on-tag-expired}'
    typography: '{typography.numeral}'
    rounded: '{rounded.label}'
  shelf-tag-unset:
    backgroundColor: '{colors.background-selected}'
    textColor: '{colors.text-secondary}'
    typography: '{typography.numeral}'
    rounded: '{rounded.label}'
  item-row:
    backgroundColor: '{colors.label-stock}'
    textColor: '{colors.text}'
    rounded: '{rounded.label}'
    height: '72px'
  panel:
    backgroundColor: '{colors.label-stock}'
    rounded: '{rounded.panel}'
    padding: '16px'
  input:
    backgroundColor: '{colors.label-stock}'
    textColor: '{colors.text}'
    rounded: '{rounded.tag}'
    padding: '0 16px'
  tab-bar:
    backgroundColor: '{colors.label-stock}'
    textColor: '{colors.text-secondary}'
    height: '64px'
---

# Design System: X-Pire

## Overview

**Creative North Star: "The Shelf Tag"**

Days left read like a supermarket shelf price: one big condensed numeral per item on a notched tag, scannable from arm's length. Every item is a white shelf label on a pale cool ground, with ink-black type and the tag at its right edge. The tag's fill says the state (shelf-edge yellow for use soon, pale green for fresh, solid red for expired) and the word under the figure says it again, so colour is never the only signal. The system refuses the category default of soft cards with small coloured badge pills.

The shell is quiet and brand green: green is reserved for actions and selection (the full-width Scan a receipt bar, selected chips, the active aisle rule and tab). Density is calm, one item per label, rows sorted soonest-first so the first rows are always what to use next. The app is honest about dates: where no reliable date exists the tag shows a question mark and asks, and every item names where its date came from before anything else.

One shared look on iPhone and Android: a JS bottom tab bar, Material Community Icons as the single icon set, Barlow Condensed for the label voice and the system sans for reading. Each OS's guarantees stay native: safe areas, back gestures, 48dp touch targets, Reduce Motion, native switches and system date/time pickers.

**Key Characteristics:**

- Notched shelf tags carry days left as the dominant numeral, with a state word underneath.
- White label stock on a pale cool ground; flat, hairline-bordered, no shadows.
- Rectangular forms with small radii (6 / 10 / 14); nothing is pill-shaped.
- Brand green for actions and selection only; expiry state lives in the tag fills.
- Condensed display face for titles and numerals; system sans for everything read.
- Every item's date source shown first; missing dates are asked for, never invented.

## Colors

Shelf-label stock and ink, one brand green, and three tag fills that belong to expiry state alone. Light and dark themes are both shipped; dark keys are prefixed `dark-` in the frontmatter.

### Primary

- **Grocer Green** (tint): the brand. The primary action bar, selected chips, the active aisle underline and count, the active tab icon and label, switch on-track, date-picker accent, spinners. Text on it is white in light, near-black (dark-on-tint) in dark.

### Secondary (expiry state)

- **Shelf-Edge Yellow** (tag-soon): the "use soon" and "today" tag fill, with ink-black figures.
- **Clearance Red** (tag-expired): the expired tag, solid, with white figures.
- **Fresh Mint** (tag-fresh): the fresh tag, pale green with deep green figures (on-tag-fresh).
- **Unset** (background-selected with text-secondary): the "?" tag when no date exists.

### Neutral

- **Cool Shelf Ground** (background): the page behind labels.
- **Label Stock** (label-stock): rows, panels, header band, tab bar, inputs, secondary buttons.
- **Pressed Stock** (background-selected): pressed rows, emoji tiles, and the unset ("?") tag.
- **Shelf Ink** (text): primary type.
- **Faded Ink** (text-secondary): meta lines, inactive tabs, placeholders, and the switch off-track.
- **Hairline** (line): label borders, header and tab-bar dividers, chip and input strokes.
- **Danger** (danger): destructive buttons (outlined) and field errors.

### Named Rules

**The Tag Owns State Rule.** Yellow, red and pale green fills belong to the shelf tag. The shell never uses them for decoration, and green buttons never signal "fresh".

**The Word-Too Rule.** Every tag colour is paired with a word (Today, Day/Days, Wks, Mo, Expired, Set date) and a spoken label. Colour alone never carries state.

**The 4.5 Floor Rule.** All text, including tag figures and state words, holds at least 4.5:1 against its fill in both themes. Non-text controls use Faded Ink for their off state (the switch off-track) so they remain visible.

## Typography

**Display Font:** Barlow Condensed (600/700/800, loaded via `@expo-google-fonts`), the shelf-label voice.
**Body Font:** the platform system sans (system-ui on iOS, Roboto on Android).

**Character:** A narrow, heavy grocery-signage face against a plain, readable system sans. Rank comes from weight, case and face more than size; the scale is small.

### Hierarchy

- **Display** (Barlow Condensed 700, 36/40): screen titles in the label-stock header band ("Fridge", "Settings").
- **Title** (Barlow Condensed 700, 24/28): panel titles, empty-state headline, review quantity.
- **Numeral** (Barlow Condensed 800, 32/32, tabular figures; 26/26 in the compact tag): the tag's days-left figure only.
- **Body** (system 500, 16/22): item names (raised to 700 in rows), field values, explanations.
- **Body small** (system 500 / 700, 14/19): meta lines (source · storage), chip and button labels, aisle tabs.
- **Label** (system 700, 12/16, 0.8 tracking, uppercase): tag unit words, the "Skipped" state, list captions; tab-bar labels use 11px with 0.6 tracking.

### Named Rules

**The Condensed Is Signage Rule.** Barlow Condensed is for screen titles, panel titles and tag numerals. Reading text, buttons and form values stay in the system sans.

**The Grow-Don't-Clip Rule.** Tag figure and unit cap Dynamic Type at `maxFontSizeMultiplier` 1.4, and the tag uses a minimum width (84, compact 72) and minimum height (72, compact 60) rather than a fixed size, so large text widens the tag instead of clipping it.

## Layout

A single column on a 4-point scale (2, 4, 8, 16, 24, 32, 64), centred and capped at 800 wide. Screen headers sit in a label-stock band under the top safe area with 24 horizontal padding and a hairline bottom divider; content sits on the shelf ground with 16 padding and 16 gaps. Fridge rows are separated by a 10 gap.

The Fridge reads top to bottom: display title with a one-line count summary ("8 items · 5 need you this week") and a 48 outlined add button, aisle tabs with counts (All, Fridge, Freezer, Pantry), then rows sorted soonest-first with no section headers. The primary action is a full-width green Scan a receipt bar docked above the tab bar. Forms (add/edit item) use 24 padding and 24 gaps, with the product label and its tag at the top.

Every interactive element meets 48 (TouchTarget): chips are 40 visually and reach 48 through hit slop; buttons are 52 tall.

**The Soonest-First Rule.** Item lists are one flat run sorted by expiry, soonest first. No Expired / Expiring soon / Fresh section headers; the tags already say it.

## Elevation & Depth

Flat. No shadows or elevation anywhere. Depth comes from tonal layering: white label stock over the cool ground, hairline borders (`StyleSheet.hairlineWidth`) around labels and panels, and Pressed Stock as the pressed state. Interactive outlines (buttons, chips, inputs, the add button) use a heavier 1.5 stroke.

**The Paper Label Rule.** Surfaces are paper on a shelf: flat at rest, separated by tone and hairlines, never lifted by shadow.

## Shapes

Rectangular labels with small radii from a three-step scale: tag 6 (chips, inputs, compact tags, emoji/photo tiles), label 10 (rows, buttons, add button, the row tag's right corners), panel 14 (settings panels; the scan bar sits just under at 12). The row tag is square on its left edge where it joins the label and punched with a 12 circular notch in the label's colour, half over the seam. The aisle underline is a 3-high rule. Nothing is pill-shaped.

**The No-Pill Rule.** Radii stop at 14. Chips, tabs and buttons are rectangles, never capsules.

## Components

### Buttons

- **Shape:** gently squared (10), 52 tall, 24 horizontal padding, 1.5 border.
- **Primary:** Grocer Green fill and border, on-tint label, 16 bold system sans, optional 20 leading icon.
- **Secondary:** Label Stock fill, Hairline border, Shelf Ink label.
- **Danger:** Label Stock fill, Danger border and label (outlined, never filled).
- **Pressed / Disabled:** press scales to 0.985; disabled and loading drop to 0.45 opacity, loading swaps the label for a spinner in the label colour.

### Scan Bar (primary action)

- Full-width Grocer Green bar, 56 tall, radius 12, receipt icon plus "Scan a receipt" in 17 / 800 system sans, docked above the tab bar with 16 side and bottom padding. Press scales to 0.985. One per screen.

### Chips

- **Style:** rectangular label toggles, radius 6, 40 tall (48 touch), 16 horizontal padding, 1.5 stroke; optional 18 icon. Used for storage choice, product actions, and the review quantity steppers.
- **State:** unselected is Label Stock with Hairline stroke and Shelf Ink; selected is Grocer Green fill and stroke with on-tint text; pressed drops to 0.75 opacity.

### Cards / Containers

- **Item row (shelf label):** Label Stock, radius 10, hairline border, min 72 tall, clipped. Left: 64 square photo/emoji tile flush to the edge. Middle: name in 16 bold with "×N" in Faded Ink when quantity is above 1, then a meta line that leads with the date source (USDA estimate / AI estimate / Your date), then storage on the All aisle. Right: the full-height shelf tag. The whole row opens the item; no inline quantity stepper.
- **Panel:** Label Stock, radius 14, hairline border, 16 padding and gap, condensed title. Settings groups and notes.
- **Review card:** a label with checkbox, 48 tile, editable name and compact tag; a hairline-divided body holds storage chips, the date field, the source line, quantity steppers and product actions. An error swaps the border to Danger at 2.

### Inputs / Fields

- **Style:** Label Stock fill, Hairline 1.5 stroke, radius 6, 16 horizontal padding, 17 text.
- **Date / time fields:** the same field shape with a calendar or clock icon; they open the system date/time picker (accent Grocer Green). An unset date shows "Set date" with a green icon and the tag shows "?".
- **Switches:** native switches, on-track Grocer Green, off-track Faded Ink.
- **Error:** Danger text under the field; review cards outline in Danger.

### Navigation

- **Tab bar:** one JS bottom bar on all platforms (Fridge, Scan, Settings), Label Stock with a hairline top, 64 tall plus the bottom inset. Material Community Icons, outlined when inactive and filled when active; labels 11 bold uppercase. Active is Grocer Green, inactive Faded Ink.
- **Aisle tabs:** a horizontal scroll of text tabs with tabular counts, 24 apart, 48 tall. Selected: Shelf Ink label, green count and a 3 green underline; unselected: Faded Ink with no rule.

### Shelf Tag (signature)

The days-left figure set like a shelf price. Figure: days under 14, weeks ("Wks") from 14, months ("Mo") from 60; "0 Today" for today; a true minus sign for expired ("−2 Expired"); "? Set date" with no date. Full-height on rows (min 84 × 72, right corners 10) and compact in review (min 72 × 60, radius 6, 26 figure). A 12 notch in the host label's colour is punched at the left edge. The tag is one accessible element with a spoken label ("Use soon, 3 days left").

### Item Avatar

The Open Food Facts product photo contained on a white tile (white in both themes, since product shots are shot on white), or the food emoji at half the tile size on Pressed Stock. Food emoji are content, not icons.

### Motion

One authored motion, on the Fridge list: rows settle with a 220ms linear layout transition, new rows fade in over 180ms, removed rows fade out over 160ms. All three follow the system Reduce Motion setting. Rows already on screen do not animate in when the list mounts or the aisle changes. Elsewhere, feedback is a press scale (0.985) or press opacity only.

## Do's and Don'ts

### Do:

- **Do** put every item's days left on a Shelf Tag, with the state word and a spoken label.
- **Do** lead every item's meta with its date source: USDA estimate, AI estimate, or Your date.
- **Do** show "?" and "Set date" when no reliable date exists, and ask for it in the field.
- **Do** sort item lists soonest-first as one flat run.
- **Do** show quantity as "×N" beside the name and edit it on the item screen.
- **Do** keep Grocer Green for actions and selection, and one primary action per screen.
- **Do** use Material Community Icons for every glyph: outlined at rest, filled when active.
- **Do** keep native switches and system date/time pickers, and 48 touch targets.
- **Do** cap tag text at `maxFontSizeMultiplier` 1.4 and size tags by minimum, not fixed, dimensions.
- **Do** hold 4.5:1 for all text in both themes, and use Faded Ink for the switch off-track.
- **Do** respect Reduce Motion on any animation.

### Don't:

- **Don't** use badge pills or soft shadowed cards for expiry state.
- **Don't** invent or prefill a use-by date the app can't source.
- **Don't** add Expired / Expiring soon / Fresh section headers to item lists.
- **Don't** add an inline +/- quantity stepper to Fridge rows.
- **Don't** use tag yellow, red or pale green outside the shelf tag.
- **Don't** use shadows or elevation; separate surfaces with tone and hairlines.
- **Don't** round anything past 14 or make pill-shaped controls.
- **Don't** set reading text, buttons or form values in Barlow Condensed.
- **Don't** mix in a second icon set or use OS-specific tab bars.
