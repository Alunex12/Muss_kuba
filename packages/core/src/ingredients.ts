import type { Category, Ingredient, Trait } from './types.ts';

type Extra = Pick<Ingredient, 'aliases' | 'prep' | 'mins' | 'done'>;

const make = (category: Category) =>
  (id: string, name: string, one: string, many = one, traits: Trait[] = [], extra: Extra = {}): Ingredient =>
    ({ id, name, one, many, category, traits, ...extra });

const veg = make('vegetables');
const fruit = make('fruit');
const protein = make('protein');
const dairy = make('dairy');
const cupboard = make('cupboard');
const spice = make('spices');

export const ingredients: Ingredient[] = [
  veg('onion', 'Onion', 'onion', 'onions', [], { aliases: ['oignon'], prep: 'peel and finely chop' }),
  veg('garlic', 'Garlic', 'garlic', 'garlic', [], { aliases: ['ail'] }),
  veg('tomato', 'Tomatoes', 'tomato', 'tomatoes', [], { aliases: ['tomate'] }),
  veg('potato', 'Potatoes', 'potato', 'potatoes', [], { aliases: ['pomme de terre', 'pommes de terre'], mins: 18 }),
  veg('carrot', 'Carrots', 'carrot', 'carrots', [], { aliases: ['carotte'] }),
  veg('bell_pepper', 'Bell pepper', 'bell pepper', 'bell peppers', [], { aliases: ['capsicum', 'poivron', 'red pepper', 'green pepper', 'yellow pepper', 'orange pepper', 'sweet pepper'] }),
  veg('mushroom', 'Mushrooms', 'mushroom', 'mushrooms', [], { aliases: ['champignon', 'champignons de paris'], prep: 'wipe clean and slice', mins: 7, done: 'browned and their liquid has cooked off' }),
  veg('spinach', 'Spinach', 'spinach', 'spinach', [], { aliases: ['épinard', 'épinards'] }),
  veg('zucchini', 'Zucchini', 'zucchini', 'zucchini', [], { aliases: ['courgette'], prep: 'cut into half-moons', mins: 6, done: 'golden and just tender' }),
  veg('broccoli', 'Broccoli', 'head of broccoli', 'broccoli', [], { aliases: ['brocoli'] }),
  veg('eggplant', 'Eggplant', 'eggplant', 'eggplants', [], { aliases: ['aubergine'], prep: 'cut into thick rounds', mins: 30, done: 'deep golden and completely soft' }),
  veg('leek', 'Leek', 'leek', 'leeks', [], { aliases: ['poireau', 'poireaux'], prep: 'halve, rinse well and slice' }),
  veg('cucumber', 'Cucumber', 'cucumber', 'cucumbers', [], { aliases: ['concombre'] }),
  veg('ginger', 'Ginger', 'ginger', 'ginger', [], { aliases: ['gingembre'] }),

  fruit('lemon', 'Lemon', 'lemon', 'lemons', [], { aliases: ['citron', 'lemon juice', 'jus de citron'] }),
  fruit('lime', 'Lime', 'lime', 'limes', [], { aliases: ['citron vert', 'lime juice'] }),
  fruit('banana', 'Banana', 'banana', 'bananas', [], { aliases: ['banane'] }),
  fruit('apple', 'Apple', 'apple', 'apples', [], { aliases: ['pomme'] }),
  fruit('parsley', 'Parsley', 'parsley', 'parsley', [], { aliases: ['herbs', 'persil'] }),
  fruit('cilantro', 'Cilantro', 'cilantro', 'cilantro', [], { aliases: ['coriander', 'herbs', 'coriandre'] }),
  fruit('basil', 'Basil', 'basil', 'basil', [], { aliases: ['herbs', 'basilic'] }),

  protein('chicken', 'Chicken', 'chicken', 'chicken', ['meat'], { aliases: ['breast', 'thigh', 'poultry', 'poulet', 'blanc de poulet', 'blancs de poulet', 'filet de poulet', 'filets de poulet'], prep: 'cut into bite-size pieces', mins: 8, done: 'browned, with no pink in the middle (74 °C)' }),
  protein('beef', 'Minced beef', 'minced beef', 'minced beef', ['meat'], { aliases: ['ground beef', 'mince', 'boeuf haché', 'bœuf haché', 'viande hachée'], prep: 'break up with a fork', mins: 8, done: 'browned all over, with no pink left (71 °C)' }),
  protein('turkey_bacon', 'Turkey bacon', 'turkey bacon', 'turkey bacon', ['meat'], { prep: 'cut into short strips', mins: 6, done: 'browned at the edges and cooked through' }),
  protein('salmon', 'Salmon', 'salmon fillet', 'salmon fillets', ['fish'], { aliases: ['saumon', 'pavé de saumon', 'pavés de saumon'], prep: 'pat dry', mins: 8, done: 'opaque and flaking easily (63 °C)' }),
  protein('tuna', 'Canned tuna', 'canned tuna', 'canned tuna', ['fish'], { aliases: ['tuna', 'thon'], prep: 'drain and flake', mins: 1, done: 'just warmed through' }),
  protein('shrimp', 'Shrimp', 'shrimp', 'shrimp', ['shellfish'], { aliases: ['prawns', 'crevette', 'crevettes'], prep: 'peel and pat dry', mins: 3, done: 'pink, opaque and curled' }),
  protein('egg', 'Eggs', 'egg', 'eggs', ['egg'], { aliases: ['oeuf', 'œuf', 'oeufs', 'œufs'], mins: 2, done: 'just set, breaking them into pieces' }),
  protein('tofu', 'Firm tofu', 'firm tofu', 'firm tofu', ['soy'], { aliases: ['tofu ferme'], prep: 'press dry and cut into cubes', mins: 8, done: 'golden on most sides' }),
  protein('chickpeas', 'Chickpeas', 'chickpeas', 'chickpeas', [], { aliases: ['garbanzo', 'pois chiche', 'pois chiches'], prep: 'drain and rinse', mins: 5, done: 'hot and starting to crisp' }),
  protein('lentils', 'Red lentils', 'red lentils', 'red lentils', [], { aliases: ['lentilles corail'], prep: 'rinse until the water runs clear', mins: 18, done: 'completely soft' }),
  protein('beans', 'Black beans', 'black beans', 'black beans', [], { aliases: ['kidney beans', 'haricots noirs'], prep: 'drain and rinse', mins: 5, done: 'hot, with some of them crushed' }),

  dairy('milk', 'Milk', 'milk', 'milk', ['dairy'], { aliases: ['lait'] }),
  dairy('butter', 'Butter', 'butter', 'butter', ['dairy'], { aliases: ['beurre'] }),
  dairy('cream', 'Cream', 'cream', 'cream', ['dairy'], { aliases: ['crème', 'crème liquide', 'crème fraîche', 'heavy cream', 'double cream'] }),
  dairy('yogurt', 'Plain yogurt', 'yogurt', 'yogurt', ['dairy'], { aliases: ['yaourt', 'yoghurt'] }),
  dairy('cheddar', 'Cheddar', 'cheddar', 'cheddar', ['dairy'], { aliases: ['cheese'] }),
  dairy('parmesan', 'Parmesan', 'parmesan', 'parmesan', ['dairy', 'rennet'], { aliases: ['cheese', 'parmigiano'] }),
  dairy('feta', 'Feta', 'feta', 'feta', ['dairy'], { aliases: ['cheese', 'féta'] }),

  cupboard('rice', 'Rice', 'rice', 'rice', [], { aliases: ['riz'], mins: 15 }),
  cupboard('pasta', 'Pasta', 'pasta', 'pasta', ['gluten'], { aliases: ['spaghetti', 'penne', 'pâtes'], mins: 10 }),
  cupboard('noodles', 'Wheat noodles', 'noodles', 'noodles', ['gluten'], { aliases: ['nouilles'], mins: 4 }),
  cupboard('bread', 'Bread', 'bread', 'bread', ['gluten'], { aliases: ['pain'] }),
  cupboard('tortillas', 'Corn tortillas', 'corn tortilla', 'corn tortillas', []),
  cupboard('flour', 'Flour', 'flour', 'flour', ['gluten'], { aliases: ['farine'] }),
  cupboard('oats', 'Oats', 'oats', 'oats', ['gluten'], { aliases: ['porridge', 'flocons d\'avoine', 'flocons d’avoine', 'rolled oats'] }),
  cupboard('canned_tomatoes', 'Canned tomatoes', 'canned tomatoes', 'canned tomatoes', [], { aliases: ['tomates concassées', 'chopped tomatoes', 'tomates pelées'] }),
  cupboard('tomato_paste', 'Tomato paste', 'tomato paste', 'tomato paste', [], { aliases: ['concentré de tomate', 'tomato puree'] }),
  cupboard('coconut_milk', 'Coconut milk', 'coconut milk', 'coconut milk', [], { aliases: ['lait de coco'] }),
  cupboard('stock', 'Vegetable stock', 'vegetable stock', 'vegetable stock', [], { aliases: ['broth', 'bouillon', 'bouillon de légumes'] }),
  cupboard('soy_sauce', 'Soy sauce', 'soy sauce', 'soy sauce', ['soy', 'gluten'], { aliases: ['sauce soja'] }),
  cupboard('peanut_butter', 'Peanut butter', 'peanut butter', 'peanut butter', ['nuts'], { aliases: ['beurre de cacahuète'] }),
  cupboard('vinegar', 'Vinegar', 'vinegar', 'vinegar', [], { aliases: ['vinaigre'] }),
  cupboard('honey', 'Honey', 'honey', 'honey', ['honey'], { aliases: ['miel'] }),
  cupboard('sugar', 'Sugar', 'sugar', 'sugar', [], { aliases: ['sucre'] }),
  cupboard('cornstarch', 'Cornstarch', 'cornstarch', 'cornstarch', [], { aliases: ['cornflour', 'maïzena', 'fécule de maïs'] }),
  cupboard('baking_powder', 'Baking powder', 'baking powder', 'baking powder', [], { aliases: ['levure chimique'] }),
  cupboard('oil', 'Olive oil', 'oil', 'oil', [], { aliases: ['vegetable oil', 'huile', 'huile d\'olive', 'huile d’olive'] }),

  spice('salt', 'Salt', 'salt', 'salt', [], { aliases: ['sel'] }),
  spice('pepper', 'Black pepper', 'black pepper', 'black pepper', [], { aliases: ['poivre', 'poivre noir', 'pepper'] }),
  spice('cumin', 'Cumin', 'ground cumin'),
  spice('paprika', 'Paprika', 'paprika'),
  spice('curry_powder', 'Curry powder', 'curry powder', 'curry powder', [], { aliases: ['curry'] }),
  spice('cinnamon', 'Cinnamon', 'cinnamon', 'cinnamon', [], { aliases: ['cannelle'] }),
  spice('oregano', 'Oregano', 'dried oregano', 'dried oregano', [], { aliases: ['origan'] }),
];
