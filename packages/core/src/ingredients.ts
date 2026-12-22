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
  veg('onion', 'Onion', 'onion', 'onions', [], { prep: 'peel and finely chop' }),
  veg('garlic', 'Garlic', 'garlic'),
  veg('tomato', 'Tomatoes', 'tomato', 'tomatoes'),
  veg('potato', 'Potatoes', 'potato', 'potatoes', [], { mins: 18 }),
  veg('carrot', 'Carrots', 'carrot', 'carrots'),
  veg('bell_pepper', 'Bell pepper', 'bell pepper', 'bell peppers', [], { aliases: ['capsicum', 'poivron'] }),
  veg('mushroom', 'Mushrooms', 'mushroom', 'mushrooms', [], { prep: 'wipe clean and slice', mins: 7, done: 'browned and their liquid has cooked off' }),
  veg('spinach', 'Spinach', 'spinach'),
  veg('zucchini', 'Zucchini', 'zucchini', 'zucchini', [], { aliases: ['courgette'], prep: 'cut into half-moons', mins: 6, done: 'golden and just tender' }),
  veg('broccoli', 'Broccoli', 'head of broccoli', 'broccoli'),
  veg('eggplant', 'Eggplant', 'eggplant', 'eggplants', [], { aliases: ['aubergine'], prep: 'cut into thick rounds', mins: 30, done: 'deep golden and completely soft' }),
  veg('leek', 'Leek', 'leek', 'leeks', [], { prep: 'halve, rinse well and slice' }),
  veg('cucumber', 'Cucumber', 'cucumber', 'cucumbers'),
  veg('ginger', 'Ginger', 'ginger'),

  fruit('lemon', 'Lemon', 'lemon', 'lemons'),
  fruit('lime', 'Lime', 'lime', 'limes'),
  fruit('banana', 'Banana', 'banana', 'bananas'),
  fruit('apple', 'Apple', 'apple', 'apples'),
  fruit('parsley', 'Parsley', 'parsley', 'parsley', [], { aliases: ['herbs'] }),
  fruit('cilantro', 'Cilantro', 'cilantro', 'cilantro', [], { aliases: ['coriander', 'herbs'] }),
  fruit('basil', 'Basil', 'basil', 'basil', [], { aliases: ['herbs'] }),

  protein('chicken', 'Chicken', 'chicken', 'chicken', ['meat'], { aliases: ['breast', 'thigh', 'poultry'], prep: 'cut into bite-size pieces', mins: 8, done: 'browned, with no pink in the middle (74 °C)' }),
  protein('beef', 'Minced beef', 'minced beef', 'minced beef', ['meat'], { aliases: ['ground beef', 'mince'], prep: 'break up with a fork', mins: 8, done: 'browned all over, with no pink left (71 °C)' }),
  protein('turkey_bacon', 'Turkey bacon', 'turkey bacon', 'turkey bacon', ['meat'], { prep: 'cut into short strips', mins: 6, done: 'browned at the edges and cooked through' }),
  protein('salmon', 'Salmon', 'salmon fillet', 'salmon fillets', ['fish'], { prep: 'pat dry', mins: 8, done: 'opaque and flaking easily (63 °C)' }),
  protein('tuna', 'Canned tuna', 'canned tuna', 'canned tuna', ['fish'], { prep: 'drain and flake', mins: 1, done: 'just warmed through' }),
  protein('shrimp', 'Shrimp', 'shrimp', 'shrimp', ['shellfish'], { aliases: ['prawns'], prep: 'peel and pat dry', mins: 3, done: 'pink, opaque and curled' }),
  protein('egg', 'Eggs', 'egg', 'eggs', ['egg'], { mins: 2, done: 'just set, breaking them into pieces' }),
  protein('tofu', 'Firm tofu', 'firm tofu', 'firm tofu', ['soy'], { prep: 'press dry and cut into cubes', mins: 8, done: 'golden on most sides' }),
  protein('chickpeas', 'Chickpeas', 'chickpeas', 'chickpeas', [], { aliases: ['garbanzo'], prep: 'drain and rinse', mins: 5, done: 'hot and starting to crisp' }),
  protein('lentils', 'Red lentils', 'red lentils', 'red lentils', [], { prep: 'rinse until the water runs clear', mins: 18, done: 'completely soft' }),
  protein('beans', 'Black beans', 'black beans', 'black beans', [], { aliases: ['kidney beans'], prep: 'drain and rinse', mins: 5, done: 'hot, with some of them crushed' }),

  dairy('milk', 'Milk', 'milk', 'milk', ['dairy']),
  dairy('butter', 'Butter', 'butter', 'butter', ['dairy']),
  dairy('cream', 'Cream', 'cream', 'cream', ['dairy']),
  dairy('yogurt', 'Plain yogurt', 'yogurt', 'yogurt', ['dairy']),
  dairy('cheddar', 'Cheddar', 'cheddar', 'cheddar', ['dairy'], { aliases: ['cheese'] }),
  dairy('parmesan', 'Parmesan', 'parmesan', 'parmesan', ['dairy', 'rennet'], { aliases: ['cheese'] }),
  dairy('feta', 'Feta', 'feta', 'feta', ['dairy'], { aliases: ['cheese'] }),

  cupboard('rice', 'Rice', 'rice', 'rice', [], { mins: 15 }),
  cupboard('pasta', 'Pasta', 'pasta', 'pasta', ['gluten'], { aliases: ['spaghetti', 'penne'], mins: 10 }),
  cupboard('noodles', 'Wheat noodles', 'noodles', 'noodles', ['gluten'], { mins: 4 }),
  cupboard('bread', 'Bread', 'bread', 'bread', ['gluten']),
  cupboard('tortillas', 'Corn tortillas', 'corn tortilla', 'corn tortillas', []),
  cupboard('flour', 'Flour', 'flour', 'flour', ['gluten']),
  cupboard('oats', 'Oats', 'oats', 'oats', ['gluten'], { aliases: ['porridge'] }),
  cupboard('canned_tomatoes', 'Canned tomatoes', 'canned tomatoes', 'canned tomatoes'),
  cupboard('tomato_paste', 'Tomato paste', 'tomato paste'),
  cupboard('coconut_milk', 'Coconut milk', 'coconut milk'),
  cupboard('stock', 'Vegetable stock', 'vegetable stock', 'vegetable stock', [], { aliases: ['broth', 'bouillon'] }),
  cupboard('soy_sauce', 'Soy sauce', 'soy sauce', 'soy sauce', ['soy', 'gluten']),
  cupboard('peanut_butter', 'Peanut butter', 'peanut butter', 'peanut butter', ['nuts']),
  cupboard('vinegar', 'Vinegar', 'vinegar'),
  cupboard('honey', 'Honey', 'honey', 'honey', ['honey']),
  cupboard('sugar', 'Sugar', 'sugar'),
  cupboard('cornstarch', 'Cornstarch', 'cornstarch', 'cornstarch', [], { aliases: ['cornflour'] }),
  cupboard('baking_powder', 'Baking powder', 'baking powder'),
  cupboard('oil', 'Olive oil', 'oil', 'oil', [], { aliases: ['vegetable oil'] }),

  spice('salt', 'Salt', 'salt'),
  spice('pepper', 'Black pepper', 'black pepper'),
  spice('cumin', 'Cumin', 'ground cumin'),
  spice('paprika', 'Paprika', 'paprika'),
  spice('curry_powder', 'Curry powder', 'curry powder'),
  spice('cinnamon', 'Cinnamon', 'cinnamon'),
  spice('oregano', 'Oregano', 'dried oregano'),
];
