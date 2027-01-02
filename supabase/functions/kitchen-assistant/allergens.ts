// A second look at what the model wrote, in code: does a recipe name something the person is
// allergic to? It knows the usual sources in English, so it catches slips. It can't read labels, so
// the app reminds people to do that whatever this finds.

type Allergen = {
  /** What people call it. */
  names: RegExp;
  foods: RegExp;
  /** Foods that only sound like it. They are taken out before looking. */
  safe?: RegExp;
};

const FREE_OF = /\b(dairy|milk|egg|nut|gluten|wheat|soy|lactose)[- ]free( \w+)?|\bvegan \w+/gi;

const ALLERGENS: readonly Allergen[] = [
  {
    names: /^(peanuts?|groundnuts?|(all )?nuts)$/i,
    foods: /\b(peanuts?|groundnuts?|satay)\b/i,
  },
  {
    names: /^((tree|all) ?nuts?|nuts)$/i,
    foods:
      /\b(almonds?|cashews?|walnuts?|pecans?|pistachios?|hazelnuts?|macadamias?|brazil nuts?|pine nuts?|nuts?|praline|marzipan|nutella|pesto)\b/i,
  },
  {
    names: /^(milk|dairy|lactose|cow'?s milk|cheese)$/i,
    foods:
      /\b(milk|buttermilk|butter|ghee|cream|crème|cheeses?|yogh?urts?|whey|casein|cheddar|mozzarella|parmesan|parmigiano|feta|ricotta|halloumi|paneer|mascarpone|gouda|brie|gruy[eè]re|custard|kefir|pesto|b[eé]chamel)\b/i,
    safe: /\b(coconut|almond|oat|soya?|rice|cashew|hemp) (milk|cream|yogh?urt|butter)\b|\b(peanut|nut|cocoa|shea) butter\b|\bbutter (beans?|lettuce)\b|\bcream of tartar\b/gi,
  },
  {
    names: /^eggs?$/i,
    foods: /\b(eggs?|yolks?|mayo|mayonnaise|aioli|meringues?|hollandaise|frittata|omelett?es?)\b/i,
    safe: /\b(flax|chia) eggs?\b/gi,
  },
  {
    names: /^(wheat|gluten([- ]free)?|coeliac|celiac)( disease)?$/i,
    foods:
      /\b(wheat|flour|bread|breadcrumbs?|panko|toast|croutons?|pasta|spaghetti|penne|macaroni|lasagn[ae]|linguine|fusilli|orzo|noodles?|ramen|udon|couscous|bulgur|semolina|seitan|farro|spelt|barley|rye|crackers?|tortillas?|pita|naan|bagels?|baguettes?|buns?|pastry|soy sauce|beer)\b/i,
    safe: /\b(rice|glass|buckwheat|soba|shirataki) noodles?\b|\b(rice|almond|corn|chickpea|coconut|buckwheat|tapioca) flour\b|\bcorn tortillas?\b/gi,
  },
  {
    names: /^(soy|soya|soy ?beans?)$/i,
    foods: /\b(soya?|soy ?beans?|tofu|tempeh|edamame|miso|tamari|teriyaki|hoisin)\b/i,
  },
  {
    names: /^(fish|seafood)$/i,
    foods:
      /\b(fish|salmon|tuna|cod|haddock|trout|tilapia|halibut|sardines?|mackerel|anchov(y|ies)|sea ?bass|worcestershire|caesar)\b/i,
  },
  {
    names: /^(shellfish|seafood|crustaceans?|molluscs?|mollusks?)$/i,
    foods:
      /\b(shellfish|shrimps?|prawns?|crabs?|lobsters?|crayfish|langoustines?|clams?|mussels?|oysters?|scallops?|squid|calamari)\b/i,
    safe: /\boyster mushrooms?\b/gi,
  },
  {
    names: /^sesame( seeds?| oil)?$/i,
    foods: /\b(sesame|tahini|hummus|houmous|halva|za'?atar)\b/i,
  },
];

const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Anything we have no list for ("Kiwi", "Strawberries") is looked for by its own name. */
function byName(allergy: string): RegExp {
  const stem = allergy
    .toLowerCase()
    .replace(/ies$/, '')
    .replace(/(?<=[^s])(es|s|y)$/, '');
  // No \b: it only knows English letters, and "Œuf" is a word too.
  return new RegExp(`(?<!\\p{L})${escape(stem)}(ies|es|e|s|y)?(?!\\p{L})`, 'iu');
}

/** The word in the text that means it contains something from this allergy, or null. */
export function findAllergen(text: string, allergy: string): string | null {
  const name = allergy.trim();
  if (!name) return null;
  const known = ALLERGENS.filter((a) => a.names.test(name));
  if (known.length === 0) return byName(name).exec(text)?.[0] ?? null;
  for (const { foods, safe } of known) {
    const rest = text.replace(FREE_OF, ' ').replace(safe ?? /(?!)/g, ' ');
    const found = foods.exec(rest);
    if (found) return found[0];
  }
  return null;
}
