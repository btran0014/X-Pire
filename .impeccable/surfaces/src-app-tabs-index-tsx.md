---
version: 1
slug: "src-app-tabs-index-tsx"
primary_target: "src/app/(tabs)/index.tsx"
related_targets: ["src/app/(tabs)/scan.tsx","src/app/scan/review.tsx","src/app/item/new.tsx","src/app/(tabs)/settings.tsx"]
---

# X-Pire app (all screens)

Scope: the whole phone app, replacing the old visual world. Fridge list, Scan, Review receipt, Add/Edit
item, Find product, Scan barcode, Settings. Mode: Operate.

Audience and job: anyone who buys groceries; the main moment is adding groceries after a shop (scan a
receipt, review, save), then glancing at what to use first. Must feel polished, fresh and appetising, at
the craft level of grocery-delivery and recipe apps. Avoid: generic template, childish or gamified, cold
or clinical, busy. Keep: green as the brand colour; product photos with emoji fallback. One shared look
on iOS and Android (PRODUCT.md), with each OS's guarantees kept.

Unresolved: none for this build.

## Direction contract

THESIS: Days left read like a supermarket shelf price: one big tag numeral per item, scannable from arm's length. Refuses the category default of soft cards with small coloured badge pills.

OWN-WORLD: White shelf-label stock on a pale cool ground, ink-black type, shelf-edge yellow tags for items due soon, pale green tags for fresh, a solid red clearance tag for expired; brand green for the shell's actions and selection. Rectangular labels with small radii, a tag notch, tabular bold numerals.

STORY: The visitor sees at once what to use first, scans a receipt, checks each line's tag, and saves; every date shows where it came from.

FIRST VIEWPORT: Fridge: large title with "13 items · 4 need you this week", aisle-style tabs with counts (All, Fridge, Freezer, Pantry), then rows: photo or emoji, name and source, and a full-height tag on the right with days left as the dominant numeral. Primary action: a full-width green Scan a receipt bar above the tab bar.

FORM: Shelf Tag, candidate 2 of my ordered list, seed:82a50b2392142bf5.

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
