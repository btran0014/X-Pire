/**
 * Picks a generic food emoji for items without a product photo.
 *
 * The app's own name rules come first. The receipt AI also suggests an emoji, but it is often
 * wrong (a beer mug for pita crackers, a statue for a cola), so it is only used when no rule
 * matches the name, and only if it is on the food and drink list below.
 *
 * Order matters: dishes and drinks come before their ingredients ("French onion soup" is soup,
 * not an onion), and "frozen" is a last resort, so "Frozen mixed fruit" is fruit.
 */
const RULES: [RegExp, string][] = [
  // Dishes and drinks before ingredients
  [/\b(ice cream|gelato|popsicle)/, '🍨'],
  [/\b(soup|broth|stock|chowder|ramen)\b/, '🍲'],
  [/\b(pizza)/, '🍕'],
  [/\b(pies?|quiche)\b/, '🥧'],
  [/\b(peanut butter|almond butter|nut butter)\b/, '🥜'],
  [/\b(sauce|ketchup|mustard|mayo|mayonnaise|dressing|salsa|vinaigrette)/, '🫙'],
  [/\b(juice|lemonade)/, '🧃'],
  [
    /\b(soda|cola|coke|pepsi|sprite|fanta|7 ?up|dr\.? pepper|ginger ale|root beer|pop|sparkling|seltzer)\b/,
    '🥤',
  ],
  [/\b(coffee|espresso)/, '☕'],
  [/\b(tea)\b/, '🍵'],
  [/\b(water)\b/, '💧'],
  [/\b(beer|ale|lager)\b/, '🍺'],
  [/\b(wine)\b/, '🍷'],
  // Dairy and eggs (cheese before cream, so cream cheese is cheese)
  [/\b(cheese|cheddar|mozzarella|parmesan|brie|feta)/, '🧀'],
  [/\b(yogh?urt)/, '🥣'],
  [/\b(milk|cream|kefir|half and half)\b/, '🥛'],
  [/\b(butter|margarine)\b/, '🧈'],
  [/\beggs?\b/, '🥚'],
  // Meat and fish
  [/\b(chicken|turkey|poultry|wings?|drumsticks?)\b/, '🍗'],
  [/\b(beef|steak|pork|lamb|ground meat|mince|veal)\b/, '🥩'],
  [/\b(bacon|ham)\b/, '🥓'],
  [/\b(sausage|hot dog|bratwurst|salami|pepperoni|deli)\b/, '🌭'],
  [/\b(fish|salmon|tuna|cod|tilapia|trout)\b/, '🐟'],
  [/\b(shrimp|prawn|lobster|crab|scallop)/, '🦐'],
  // Snacks before bakery, so pita crackers are crackers
  [/\b(crackers?|rice cakes?)\b/, '🍘'],
  [/\b(pretzels?)\b/, '🥨'],
  [/\b(chips|crisps|popcorn|snacks?)\b/, '🍿'],
  [/\b(chocolate|candy)/, '🍫'],
  [/\b(cake|cookies?|brownies?)\b/, '🍰'],
  // Bakery and grains
  [/\b(bagels?)\b/, '🥯'],
  [/\b(croissant|pastry|muffin|donut|doughnut)/, '🥐'],
  [/\b(tortilla|wraps?\b|pita|naan|flatbread)/, '🫓'],
  [/\b(bread|buns?\b|rolls?\b|loaf|toast\b|baguette)/, '🍞'],
  [/\b(rice)\b/, '🍚'],
  [/\b(pasta|spaghetti|noodle|macaroni|penne)/, '🍝'],
  [/\b(cereal|oat|granola|muesli|müsli)/, '🥣'],
  // Fruit
  [/\b(pineapple)/, '🍍'],
  [/\b(apple)/, '🍎'],
  [/\b(banana)/, '🍌'],
  [/\b(orange|clementine|mandarin)/, '🍊'],
  [/\b(lemon|lime)\b/, '🍋'],
  [/\b(grape)/, '🍇'],
  [/\b(strawberr|raspberr|blueberr|blackberr|berr)/, '🍓'],
  [/\b(cherr)/, '🍒'],
  [/\b(peach|nectarine|apricot)/, '🍑'],
  [/\b(pear)\b/, '🍐'],
  [/\b(melon|watermelon|cantaloupe)/, '🍉'],
  [/\b(mango)/, '🥭'],
  [/\b(kiwi)/, '🥝'],
  [/\b(coconut)/, '🥥'],
  [/\b(avocado)/, '🥑'],
  // Vegetables and herbs
  [/\b(tomato)/, '🍅'],
  [/\b(sweet potato|yam)/, '🍠'],
  [/\b(potato|fries)/, '🥔'],
  [/\b(carrot)/, '🥕'],
  [/\b(corn)\b/, '🌽'],
  [/\b(broccoli|cauliflower)/, '🥦'],
  [/\b(lettuce|spinach|kale|salad|greens|arugula|cabbage)/, '🥬'],
  [/\b(cucumber|zucchini)/, '🥒'],
  [/\b(pepper|chili)/, '🫑'],
  [/\b(garlic)/, '🧄'],
  [/\b(onion|shallot)/, '🧅'],
  [/\b(mushroom)/, '🍄'],
  [/\b(eggplant|aubergine)/, '🍆'],
  [/\b(peas?|beans?|lentils?|chickpeas?)\b/, '🫘'],
  [/\b(cilantro|coriander|parsley|basil|dill|mint|thyme|rosemary|herbs?)\b/, '🌿'],
  [/\b(nuts?|almonds?|peanuts?|cashews?|walnuts?|pecans?|pistachios?)\b/, '🥜'],
  [/\b(honey)\b/, '🍯'],
  // General words, only when nothing more specific matched
  [/\b(fruits?)\b/, '🍇'],
  [/\b(vegetables?|veggies?|veg|stir[- ]fry)\b/, '🥦'],
  [/\b(frozen|ice)\b/, '🧊'],
];

export const DEFAULT_EMOJI = '🍽️';

/**
 * Food and drink emoji the receipt AI may suggest. Anything else (a statue, a face, a tool)
 * is dropped. Keep in sync with FOOD_EMOJI in supabase/functions/parse-receipt/logic.ts
 * (a test checks that the two lists match).
 */
// prettier-ignore
export const FOOD_EMOJI: readonly string[] = [
  '🍏', '🍎', '🍐', '🍊', '🍋', '🍌', '🍉', '🍇', '🍓', '🫐', '🍈', '🍒', '🍑', '🥭', '🍍',
  '🥥', '🥝', '🍅', '🍆', '🥑', '🫛', '🥦', '🥬', '🥒', '🌶️', '🫑', '🌽', '🥕', '🫒', '🧄',
  '🧅', '🥔', '🍠', '🫚', '🥐', '🥯', '🍞', '🥖', '🥨', '🧀', '🥚', '🍳', '🧈', '🥞', '🧇',
  '🥓', '🥩', '🍗', '🍖', '🌭', '🍔', '🍟', '🍕', '🫓', '🥪', '🥙', '🧆', '🌮', '🌯', '🫔',
  '🥗', '🥘', '🫕', '🥫', '🍝', '🍜', '🍲', '🍛', '🍣', '🍱', '🥟', '🦪', '🍤', '🍙', '🍚',
  '🍘', '🥠', '🥮', '🍢', '🍡', '🍧', '🍨', '🍦', '🥧', '🧁', '🍰', '🎂', '🍮', '🍭', '🍬',
  '🍫', '🍿', '🍩', '🍪', '🌰', '🥜', '🫘', '🍯', '🥛', '🍼', '☕', '🫖', '🍵', '🧃', '🥤',
  '🧋', '🍶', '🍺', '🍻', '🍷', '🥂', '🍸', '🍹', '🧉', '🍾', '🥃', '🧊', '🍽️', '🥣', '🫙',
  '🧂', '🌿', '🍄', '🐟', '🦐', '🦞', '🦀', '🦑', '🐙', '💧',
];

const bare = (emoji: string) => emoji.replace(/️/g, '');
const FOOD_BY_BARE = new Map(FOOD_EMOJI.map((e) => [bare(e), e]));

/** The emoji from the name rules, or null when no rule matches. */
export function ruleEmoji(name: string): string | null {
  const text = name.toLowerCase();
  for (const [pattern, emoji] of RULES) if (pattern.test(text)) return emoji;
  return null;
}

/** Generic emoji for a name from the rules alone. */
export function emojiFor(name: string): string {
  return ruleEmoji(name) ?? DEFAULT_EMOJI;
}

/**
 * The emoji to show or save for an item: the name rules first, then a suggested emoji
 * (from the AI, or saved earlier) if it is a food or drink emoji, then the plate.
 */
export function pickEmoji(name: string, suggested?: string | null): string {
  return ruleEmoji(name) ?? foodEmoji(suggested) ?? DEFAULT_EMOJI;
}

/** A suggested emoji, only if it is one of the food and drink emoji. */
export function foodEmoji(value: unknown): string | null {
  const clean = cleanEmoji(value);
  return clean ? (FOOD_BY_BARE.get(bare(clean)) ?? null) : null;
}

/** Accepts a model-supplied emoji only if it's a short pictograph, not text. */
export function cleanEmoji(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > 16) return null;
  return /\p{Extended_Pictographic}/u.test(trimmed) && !/[A-Za-z0-9]/.test(trimmed)
    ? trimmed
    : null;
}
