export type Unit = 'pcs' | 'g' | 'ml' | 'tbsp' | 'tsp' | 'clove' | 'can' | 'handful' | 'slice';

export type Category = 'vegetables' | 'fruit' | 'protein' | 'dairy' | 'cupboard' | 'spices';

/** What an ingredient contains. Diets are expressed as sets of excluded traits. */
export type Trait =
  | 'meat' | 'pork' | 'fish' | 'shellfish' | 'dairy' | 'egg' | 'honey' | 'rennet'
  | 'gluten' | 'nuts' | 'soy' | 'sesame' | 'alcohol';

export type Diet =
  | 'vegetarian' | 'vegan' | 'halal' | 'gluten-free' | 'dairy-free' | 'nut-free' | 'shellfish-free' | 'sesame-free';

export type Meal = 'Breakfast' | 'Lunch' | 'Dinner' | 'Snack' | 'Dessert' | 'Soup' | 'Salad' | 'Side dish' | 'Drink';

export interface Ingredient {
  id: string;
  name: string;
  one: string;
  many: string;
  category: Category;
  traits: Trait[];
  /** Extra words people type when looking for it. */
  aliases?: string[];
  /** How to get it ready, how long it takes in the pan, and how to tell it is done.
   *  Steps read these, so swapping the ingredient changes the instructions too. */
  prep?: string;
  mins?: number;
  done?: string;
  /** Added by the person, not part of the catalog. */
  custom?: boolean;
  /** For custom ingredients: someone or something has worked out `traits`. Otherwise diets can't be vouched for. */
  checked?: boolean;
  /** For custom ingredients checked before the app asked about these. They still need a look at the label. */
  unsure?: Trait[];
  /** For custom ingredients: `art:onion`, `jar:#C62F1C`, `emoji:🌶️`, or a small picture as a data: address. */
  icon?: string;
  /** For custom ingredients: calories in 100 g, when the person filled it in. */
  kcal?: number;
  /** The same for protein, carbohydrates and fat. */
  macros?: { protein: number; carbs: number; fat: number };
}

/** The job an ingredient does in a recipe. An egg that binds can be replaced; an omelette's cannot. */
export type Job =
  | 'main' | 'bind' | 'sauce' | 'thicken' | 'fry' | 'side' | 'melt' | 'finish'
  | 'aromatic' | 'liquid' | 'sweeten' | 'acid' | 'base' | 'custard';

export type Role = 'core' | 'support' | 'optional';

export interface RecipeLine {
  id: string;
  qty: number;
  unit: Unit;
  role: Role;
  job: Job;
}

/** Something to do while a timer runs: stir every few minutes, or turn once at a given minute. */
export interface Cue { do: 'stir' | 'turn'; every: number; once?: boolean }

export type Doneness = 'rare' | 'medium-rare' | 'medium' | 'medium-well' | 'well-done';

/**
 * Step text markup:
 *   {onion}       name          {onion*}      amount and name
 *   {onion+}      name, and lists the amount beside the step (for ingredients used in stages)
 *   {onion=red onions}  the author's own words, used until the ingredient is swapped (imported recipes)
 *   {onion.prep}  how to prep   {onion.done}  doneness cue     {onion.mins}  minutes
 *   <how> <side> <off> <look>  how this person likes a steak: name, minutes a side, °C to take it off, and what it looks like
 *   [feta| ...]   only shown when feta (or its substitute) is in the dish
 */
export interface Step {
  text: string;
  /** Minutes, an ingredient id whose `mins` sets the timer, or 'steak': both sides, the way this person likes it. */
  timer?: number | string;
  cue?: Cue;
  /** The part of the dish that starts here: "Sauce". */
  part?: string;
}

/** A part of the ingredients: sauce, meat, toppings. `share` is how much of the whole amount goes here, when an ingredient is in several parts. */
export interface RecipePart { name: string; lines: { id: string; share?: number }[] }

export type Cuisine =
  | 'Other' | 'Italian' | 'Middle Eastern' | 'Indian' | 'East Asian' | 'Mexican' | 'French' | 'Greek' | 'American';

/** A point in a video, in seconds from the start. */
export interface Moment { at: number; name: string }
/** The video on the page a recipe came from: its address, and what the site says about it. */
export interface Video {
  url: string;
  title: string;
  /** A plain file, which plays in the app. Others open on their own site. */
  file?: boolean;
  seconds?: number;
  moments?: Moment[];
}

export interface Recipe {
  id: string;
  title: string;
  blurb: string;
  cuisine: Cuisine;
  /** When it is eaten, or what kind of dish it is. Picked by the person for recipes they add. */
  meals?: Meal[];
  minutes: number;
  servings: number;
  /** Colour of the food on the plate illustration. */
  base: string;
  lines: RecipeLine[];
  steps: Step[];
  /** The same ingredients, by part. Only changes how they are shown. Missing when the recipe has no parts. */
  parts?: RecipePart[];
  /** Water the recipe asks for. It comes from the tap, so it isn't an ingredient. */
  water?: { qty: number; unit: Unit }[];
  /** A whole steak, cooked the way this person likes it. Nothing can stand in for the meat here. */
  steak?: boolean;
  custom?: boolean;
  /** Where an imported recipe came from. */
  source?: string;
  video?: Video;
  /** Worked out from a picture of the food, not read from a written recipe. */
  estimated?: boolean;
}

export interface SubPart { id: string; ratio: number; unit?: Unit }

export interface Substitution {
  id: string;
  for: string;
  use: SubPart[];
  /** 0 to 1: how near the result is to the original. */
  close: number;
  /** Jobs this works for. Omitted means any. */
  jobs?: Job[];
  note: string;
}

export interface Catalog {
  version: string;
  ingredients: Ingredient[];
  recipes: Recipe[];
  substitutions: Substitution[];
}

export interface Preferences {
  diets: Diet[];
  /** Ingredient ids never to use. */
  avoid: string[];
  /** Allergen groups never to use. Missing in data saved before groups existed. */
  avoidGroups?: Trait[];
  cuisines: Cuisine[];
  maxMinutes: number | null;
  servings: number;
  /** How they like a steak. Missing until they choose. */
  steak?: Doneness;
  /** False when they don't want to be told to stir or turn. */
  reminders?: boolean;
  /** Ingredients assumed to be at home without selecting them. */
  staples: string[];
}

export interface Amount {
  id: string;
  qty: number;
  unit: Unit;
  /** Shown as written or worked out, not rounded to something handy: baking, and recipes at their own size. */
  exact?: boolean;
}

export type LineStatus = 'have' | 'swapped' | 'missing' | 'left-out';

export interface ResolvedLine {
  line: RecipeLine;
  status: LineStatus;
  /** What actually goes in the dish. Empty when left out. */
  amounts: Amount[];
  sub?: Substitution;
  /** Why the original is not used, when it is not. */
  reason?: 'not-in-kitchen' | 'diet' | 'chosen';
  /** Allowed alternatives, best first. */
  options: { sub: Substitution; inKitchen: boolean }[];
}

/** An ingredient in one step. Without `known`, how much goes in isn't said, so only its name is shown. */
export interface Use extends Amount { known: boolean; share?: string }

export interface ResolvedStep {
  text: string;
  minutes?: number;
  /** When to stir or turn while the timer runs. */
  cue?: Cue;
  uses: Use[];
  /** The first step's preparation, one job per line, to tick off. */
  tasks?: string[];
  /** The part of the dish that starts here. */
  part?: string;
  /** The water this step needs, when the recipe says how much. */
  water?: { qty: number; unit: Unit }[];
  notes: string[];
}

export interface ResolvedRecipe {
  recipe: Recipe;
  servings: number;
  lines: ResolvedLine[];
  /** True when the user's diet cannot be met by any substitution. */
  blocked: boolean;
  missing: ResolvedLine[];
  swaps: ResolvedLine[];
}

export interface Suggestion extends ResolvedRecipe { score: number }

/** Per-recipe choices, keyed by original ingredient id: a substitution id, or 'original'. */
export type Overrides = Record<string, string>;
