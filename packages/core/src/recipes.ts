import type { Cuisine, Job, Recipe, RecipeLine, Role, Step, Unit } from './types.ts';

type L = [id: string, qty: number, unit: Unit, role: Role, job: Job];
type S = string | [text: string, timer: number | string];

const recipe = (
  id: string, title: string, blurb: string, cuisine: Cuisine, minutes: number, servings: number,
  base: string, lines: L[], steps: S[],
): Recipe => ({
  id, title, blurb, cuisine, minutes, servings, base,
  lines: lines.map(([i, qty, unit, role, job]): RecipeLine => ({ id: i, qty, unit, role, job })),
  steps: steps.map((s): Step => (typeof s === 'string' ? { text: s } : { text: s[0], timer: s[1] })),
});

export const recipes: Recipe[] = [
  recipe('shakshuka', 'Shakshuka', 'Eggs poached in a spiced tomato sauce, eaten from the pan.', 'Middle Eastern', 30, 2, '#D9402B', [
    ['egg', 4, 'pcs', 'core', 'main'], ['canned_tomatoes', 1, 'can', 'core', 'sauce'], ['onion', 1, 'pcs', 'support', 'aromatic'],
    ['bell_pepper', 1, 'pcs', 'support', 'side'], ['garlic', 3, 'clove', 'support', 'aromatic'], ['cumin', 1, 'tsp', 'support', 'aromatic'],
    ['paprika', 1, 'tsp', 'support', 'aromatic'], ['oil', 2, 'tbsp', 'support', 'fry'], ['salt', 0.5, 'tsp', 'support', 'finish'],
    ['feta', 60, 'g', 'optional', 'finish'], ['cilantro', 1, 'handful', 'optional', 'finish'],
  ], [
    'Peel and finely chop {onion*}. Slice {bell_pepper*} and mince {garlic*}.',
    ['Warm {oil*} in a wide pan over medium heat. Cook the {onion} and {bell_pepper} until soft and sweet.', 8],
    ['Stir in the {garlic}, {cumin*} and {paprika*}. Cook until it smells toasted.', 1],
    ['Add {canned_tomatoes*} and {salt*}. Simmer until thick enough that a spoon leaves a trail.', 10],
    ['Make {egg*!} wells in the sauce and crack an egg into each. Cover and cook until the whites are set and the yolks are as firm as you like.', 6],
    'Take the pan off the heat. [feta|Scatter over {feta*}. ][cilantro|Finish with {cilantro*}. ]Bring it to the table in the pan.',
  ]),
  recipe('tomato-pasta', 'Pasta with tomato and basil', 'A short list of ingredients and a sauce that takes care of itself.', 'Italian', 25, 2, '#E2492F', [
    ['pasta', 200, 'g', 'core', 'base'], ['canned_tomatoes', 1, 'can', 'core', 'sauce'], ['garlic', 3, 'clove', 'support', 'aromatic'],
    ['oil', 3, 'tbsp', 'support', 'fry'], ['salt', 1, 'tsp', 'support', 'finish'],
    ['basil', 1, 'handful', 'support', 'finish'], ['parmesan', 40, 'g', 'optional', 'finish'],
  ], [
    ['Slice {garlic*} thinly. Warm {oil*} over low heat and cook the {garlic} until pale gold.', 2],
    ['Add {canned_tomatoes*} and half of the {salt+}. Simmer gently, stirring now and then.', 15],
    ['Meanwhile, bring a large pot of water to the boil with the rest of the {salt}. Cook {pasta*} until just tender. Save a cup of the cooking water.', 'pasta'],
    'Combine the {pasta} and the sauce over medium heat. Loosen with a splash of cooking water until glossy.',
    'Take it off the heat and stir in {basil*}. [parmesan|Finish with {parmesan*}.]',
  ]),
  recipe('mushroom-pasta', 'Creamy mushroom pasta', 'Deeply browned mushrooms in a quick pan sauce.', 'Italian', 25, 2, '#EBD9B0', [
    ['pasta', 200, 'g', 'core', 'base'], ['mushroom', 300, 'g', 'core', 'main'], ['cream', 150, 'ml', 'core', 'sauce'],
    ['garlic', 2, 'clove', 'support', 'aromatic'], ['butter', 20, 'g', 'support', 'fry'], ['salt', 1, 'tsp', 'support', 'finish'],
    ['parmesan', 30, 'g', 'support', 'finish'], ['pepper', 0.5, 'tsp', 'support', 'finish'], ['parsley', 1, 'handful', 'optional', 'finish'],
  ], [
    'Bring a large pot of water to the boil with {salt*}. Prepare {mushroom*}: {mushroom.prep}. Mince {garlic*}.',
    ['Heat {butter*} in a wide pan over high heat. Add the {mushroom} and leave alone for 2 minutes, then stir and cook until {mushroom.done}.', 'mushroom'],
    ['Cook {pasta*} until just tender. Save a cup of the cooking water.', 'pasta'],
    ['Lower the heat under the pan. Stir in the {garlic} for a minute, then add {cream*} and {pepper*} and let it bubble.', 3],
    'Toss the {pasta} through the sauce with {parmesan*} and enough cooking water to coat. [parsley|Scatter with {parsley*}.]',
  ]),
  recipe('bolognese', 'Weeknight bolognese', 'A quicker ragù with the vegetables chopped small.', 'Italian', 45, 4, '#B8351F', [
    ['pasta', 400, 'g', 'core', 'base'], ['beef', 400, 'g', 'core', 'sauce'], ['canned_tomatoes', 1, 'can', 'core', 'sauce'],
    ['onion', 1, 'pcs', 'support', 'aromatic'], ['carrot', 1, 'pcs', 'support', 'aromatic'], ['garlic', 2, 'clove', 'support', 'aromatic'],
    ['tomato_paste', 2, 'tbsp', 'support', 'sauce'], ['oil', 2, 'tbsp', 'support', 'fry'], ['salt', 1, 'tsp', 'support', 'finish'],
    ['parmesan', 40, 'g', 'optional', 'finish'],
  ], [
    'Finely chop {onion*} and {carrot*}. Mince {garlic*}. Prepare {beef*}: {beef.prep}.',
    ['Warm {oil*} in a heavy pan. Cook the {onion} and {carrot} until soft.', 7],
    ['Turn the heat up and add the {beef}. Cook until {beef.done}.', 'beef'],
    ['Stir in the {garlic} and {tomato_paste*}. Let it darken slightly.', 2],
    ['Add {canned_tomatoes*}, {salt*} and a splash of water. Simmer on low, half covered.', 25],
    ['Cook {pasta*} in salted water until just tender, then toss with the sauce. [parmesan|Serve with {parmesan*}.]', 'pasta'],
  ]),
  recipe('chicken-rice', 'One-pot chicken and rice', 'Everything cooks together, so the rice takes on all the flavor.', 'Middle Eastern', 40, 3, '#E9BE5B', [
    ['chicken', 400, 'g', 'core', 'main'], ['rice', 250, 'g', 'core', 'base'], ['onion', 1, 'pcs', 'support', 'aromatic'],
    ['garlic', 3, 'clove', 'support', 'aromatic'], ['stock', 500, 'ml', 'support', 'liquid'], ['paprika', 2, 'tsp', 'support', 'aromatic'],
    ['oil', 2, 'tbsp', 'support', 'fry'], ['salt', 1, 'tsp', 'support', 'finish'], ['lemon', 1, 'pcs', 'optional', 'acid'], ['parsley', 1, 'handful', 'optional', 'finish'],
  ], [
    'Rinse {rice*} until the water runs clear. Prepare {chicken*}: {chicken.prep}. Chop {onion*} and mince {garlic*}.',
    ['Season the {chicken} with {paprika*} and half of the {salt+}. Heat {oil*} in a lidded pot and cook until {chicken.done}. Lift out onto a plate.', 'chicken'],
    ['Cook the {onion} in the same pot until soft. Add the {garlic} for the last minute.', 5],
    ['Stir in the {rice}, {stock*} and the rest of the {salt}. Bring to a boil, cover, and turn the heat to its lowest.', 14],
    ['Lay the {chicken} on top, cover again and rest off the heat. Serve steaming hot throughout.', 8],
    'Fluff with a fork. [lemon|Brighten with {lemon*}. ][parsley|Scatter with {parsley*}.]',
  ]),
  recipe('chickpea-curry', 'Coconut chickpea curry', 'Mild, creamy and mostly from the cupboard.', 'Indian', 30, 3, '#E3A02F', [
    ['chickpeas', 2, 'can', 'core', 'main'], ['coconut_milk', 400, 'ml', 'core', 'sauce'], ['onion', 1, 'pcs', 'support', 'aromatic'],
    ['garlic', 3, 'clove', 'support', 'aromatic'], ['ginger', 1, 'tbsp', 'support', 'aromatic'], ['curry_powder', 1.5, 'tbsp', 'core', 'aromatic'],
    ['oil', 2, 'tbsp', 'support', 'fry'], ['salt', 0.5, 'tsp', 'support', 'finish'], ['spinach', 100, 'g', 'optional', 'finish'], ['rice', 225, 'g', 'support', 'side'],
  ], [
    ['Start cooking {rice*} now, so it is ready with the curry.', 'rice'],
    'Chop {onion*}. Mince {garlic*} and grate {ginger*}. Prepare {chickpeas*}: {chickpeas.prep}.',
    ['Warm {oil*} and cook the {onion} until golden at the edges.', 7],
    ['Add the {garlic}, {ginger} and {curry_powder*}. Stir until fragrant.', 1],
    ['Add the {chickpeas}. Cook until {chickpeas.done}.', 'chickpeas'],
    ['Pour in {coconut_milk*} and {salt*}. Simmer gently until slightly thickened.', 8],
    '[spinach|Fold in {spinach*} until wilted. ]Taste, adjust the salt, and serve with the {rice}.',
  ]),
  recipe('lentil-soup', 'Red lentil soup', 'Smooth, warming, and brightened with lemon.', 'Middle Eastern', 35, 4, '#E58A2B', [
    ['lentils', 250, 'g', 'core', 'main'], ['onion', 1, 'pcs', 'support', 'aromatic'], ['carrot', 2, 'pcs', 'support', 'side'],
    ['garlic', 3, 'clove', 'support', 'aromatic'], ['cumin', 2, 'tsp', 'support', 'aromatic'], ['stock', 1000, 'ml', 'support', 'liquid'],
    ['oil', 2, 'tbsp', 'support', 'fry'], ['salt', 1, 'tsp', 'support', 'finish'], ['lemon', 1, 'pcs', 'optional', 'acid'], ['bread', 4, 'slice', 'optional', 'side'],
  ], [
    'Rinse {lentils*} until the water runs clear. Chop {onion*} and {carrot*}. Mince {garlic*}.',
    ['Warm {oil*} in a large pot. Cook the {onion} and {carrot} until soft.', 8],
    ['Stir in the {garlic} and {cumin*} until fragrant.', 1],
    ['Add the {lentils} and {stock*}. Simmer, half covered, until {lentils.done}.', 'lentils'],
    'Blend until smooth, or mash for more texture. Season with {salt*}. Add water if it is too thick.',
    'Ladle into bowls. [lemon|Brighten with {lemon*}. ][bread|Serve with {bread*}.]',
  ]),
  recipe('fried-rice', 'Vegetable fried rice', 'The best use for yesterday’s rice.', 'East Asian', 20, 2, '#F0DFA8', [
    ['rice', 180, 'g', 'core', 'base'], ['egg', 2, 'pcs', 'support', 'side'], ['carrot', 1, 'pcs', 'support', 'side'],
    ['bell_pepper', 1, 'pcs', 'support', 'side'], ['garlic', 2, 'clove', 'support', 'aromatic'], ['soy_sauce', 2, 'tbsp', 'core', 'sauce'],
    ['oil', 2, 'tbsp', 'support', 'fry'], ['ginger', 1, 'tsp', 'optional', 'aromatic'],
  ], [
    'Use {rice*} (dry weight), cooked and cooled quickly in the fridge. Cold grains stay separate.',
    'Dice {carrot*} and {bell_pepper*} small. Mince {garlic*}[ginger| and grate {ginger*}].',
    ['Heat half of the {oil+} in a wide pan. Cook {egg*} until {egg.done}, then move to a plate.', 'egg'],
    ['Add the rest of the {oil} and turn the heat to high. Fry the {carrot} and {bell_pepper}, then the {garlic}[ginger| and {ginger}].', 4],
    ['Add the {rice} and press it against the pan. Toss until steaming hot all the way through.', 4],
    'Pour {soy_sauce*} around the edge of the pan, return the {egg}, toss and serve.',
  ]),
  recipe('glazed-salmon', 'Honey soy salmon', 'A sticky glaze, a green side and a bowl of rice.', 'East Asian', 25, 2, '#F4EBD3', [
    ['salmon', 2, 'pcs', 'core', 'main'], ['soy_sauce', 3, 'tbsp', 'core', 'sauce'], ['honey', 2, 'tbsp', 'support', 'sweeten'],
    ['garlic', 2, 'clove', 'support', 'aromatic'], ['rice', 150, 'g', 'support', 'side'], ['broccoli', 1, 'pcs', 'support', 'side'], ['oil', 1, 'tbsp', 'support', 'fry'],
  ], [
    ['Start cooking {rice*}.', 'rice'],
    'Stir together {soy_sauce*}, {honey*} and {garlic*}, finely grated.',
    'Prepare {salmon*}: {salmon.prep}. Cut {broccoli*} into bite-size pieces.',
    ['Heat {oil*} in a pan over medium-high heat. Cook the {salmon}, turning once, until {salmon.done}.', 'salmon'],
    ['Pour in the sauce and let it bubble, spooning it over the {salmon} until sticky.', 2],
    ['Steam or boil the {broccoli} until bright and just tender. Serve everything with the {rice}.', 4],
  ]),
  recipe('chicken-noodles', 'Chicken stir-fry noodles', 'High heat, quick hands, dinner in twenty minutes.', 'East Asian', 20, 2, '#DDB568', [
    ['chicken', 300, 'g', 'core', 'main'], ['noodles', 180, 'g', 'core', 'base'], ['bell_pepper', 1, 'pcs', 'support', 'side'],
    ['soy_sauce', 3, 'tbsp', 'core', 'sauce'], ['garlic', 3, 'clove', 'support', 'aromatic'], ['ginger', 1, 'tbsp', 'support', 'aromatic'],
    ['oil', 2, 'tbsp', 'support', 'fry'], ['honey', 1, 'tbsp', 'optional', 'sweeten'],
  ], [
    'Prepare {chicken*}: {chicken.prep}. Slice {bell_pepper*}. Mince {garlic*} and grate {ginger*}.',
    ['Cook {noodles*} according to the packet, drain and rinse briefly.', 'noodles'],
    ['Heat {oil*} in a wide pan until it shimmers. Cook the {chicken} until {chicken.done}.', 'chicken'],
    ['Add the {bell_pepper}, {garlic} and {ginger}. Keep everything moving.', 3],
    ['Add the {noodles} and {soy_sauce*}[honey| with {honey*}]. Toss until glossy and hot.', 2],
  ]),
  recipe('pancakes', 'Fluffy pancakes', 'A bowl, a whisk and a hot pan.', 'American', 20, 2, '#E8B765', [
    ['flour', 150, 'g', 'core', 'base'], ['milk', 180, 'ml', 'core', 'liquid'], ['egg', 1, 'pcs', 'support', 'bind'],
    ['baking_powder', 2, 'tsp', 'core', 'base'], ['butter', 25, 'g', 'support', 'fry'], ['sugar', 1, 'tbsp', 'support', 'sweeten'], ['honey', 2, 'tbsp', 'optional', 'finish'],
  ], [
    'Whisk {flour*}, {baking_powder*} and {sugar*} in a large bowl.',
    'In a second bowl, mix {milk*} and {egg*} until smooth.',
    ['Pour the wet mix into the dry and stir until just combined. Small lumps are fine. Let it rest.', 5],
    ['Melt a little of the {butter+} in a pan over medium heat. Add small ladles of batter and wait until bubbles open on top.', 2],
    ['Flip and cook the other side until golden and set in the middle. Repeat with the rest.', 1],
    'Stack them up. [honey|Finish with {honey*}.]',
  ]),
  recipe('banana-oat', 'Banana oat pancakes', 'No flour and no added sugar. The banana does the work.', 'American', 15, 2, '#D9A75A', [
    ['banana', 2, 'pcs', 'core', 'base'], ['oats', 100, 'g', 'core', 'base'], ['egg', 2, 'pcs', 'core', 'bind'],
    ['cinnamon', 0.5, 'tsp', 'optional', 'aromatic'], ['butter', 15, 'g', 'support', 'fry'],
  ], [
    'Blend {banana*}, {oats*} and {egg*}[cinnamon| with {cinnamon*}] until smooth.',
    ['Let the batter stand so it thickens.', 5],
    ['Melt {butter*} over medium-low heat. Add small spoonfuls and cook until the edges look dry.', 3],
    ['Turn gently and cook the other side until set in the middle.', 2],
  ]),
  recipe('omelette', 'Cheese omelette', 'Soft in the middle, on the table in ten minutes.', 'French', 10, 1, '#F6C934', [
    ['egg', 3, 'pcs', 'core', 'main'], ['cheddar', 40, 'g', 'support', 'melt'], ['butter', 15, 'g', 'support', 'fry'],
    ['salt', 0.25, 'tsp', 'support', 'finish'], ['mushroom', 100, 'g', 'optional', 'finish'], ['parsley', 1, 'handful', 'optional', 'finish'],
  ], [
    'Beat {egg*} with {salt*} until no streaks remain. Get {cheddar*} ready.',
    '[mushroom|Slice {mushroom*} and fry with a little of the {butter} until browned, then set aside. ]Heat the pan over medium heat.',
    ['Melt {butter*} until it foams. Pour in the eggs and pull the set edges toward the middle.', 2],
    'When the top is just set, add the {cheddar}[mushroom| and the {mushroom}]. Fold in half and slide onto a plate. [parsley|Scatter with {parsley*}.]',
  ]),
  recipe('potato-leek', 'Potato and leek soup', 'Silky, simple and good for two days.', 'French', 40, 4, '#E4E3B4', [
    ['potato', 4, 'pcs', 'core', 'base'], ['leek', 2, 'pcs', 'core', 'aromatic'], ['butter', 30, 'g', 'support', 'fry'],
    ['stock', 900, 'ml', 'support', 'liquid'], ['cream', 100, 'ml', 'optional', 'finish'], ['salt', 1, 'tsp', 'support', 'finish'], ['pepper', 0.5, 'tsp', 'support', 'finish'],
  ], [
    'Peel and dice {potato*}. Prepare {leek*}: {leek.prep}.',
    ['Melt {butter*} over low heat. Cook the {leek} gently, covered, until very soft but not brown.', 10],
    ['Add the {potato} and {stock*}. Simmer until you can crush the {potato} against the side of the pot.', 18],
    'Blend until smooth. Stir in {salt*} and {pepper*}[cream|, then {cream*}]. Serve hot.',
  ]),
  recipe('tacos', 'Beef tacos', 'Warm tortillas and a well-spiced filling.', 'Mexican', 25, 3, '#EFCF83', [
    ['beef', 350, 'g', 'core', 'main'], ['tortillas', 9, 'pcs', 'core', 'base'], ['onion', 1, 'pcs', 'support', 'aromatic'],
    ['cumin', 2, 'tsp', 'support', 'aromatic'], ['paprika', 2, 'tsp', 'support', 'aromatic'], ['tomato', 2, 'pcs', 'support', 'finish'],
    ['oil', 1, 'tbsp', 'support', 'fry'], ['salt', 0.5, 'tsp', 'support', 'finish'], ['cheddar', 60, 'g', 'optional', 'finish'], ['lime', 1, 'pcs', 'optional', 'acid'], ['cilantro', 1, 'handful', 'optional', 'finish'],
  ], [
    'Finely chop {onion*}. Dice {tomato*}. Prepare {beef*}: {beef.prep}.',
    ['Heat {oil*} over high heat. Cook the {onion} and {beef} until {beef.done}.', 'beef'],
    ['Stir in {cumin*}, {paprika*}, {salt*} and a splash of water. Let it turn saucy.', 3],
    ['Warm {tortillas*} in a dry pan, a few seconds on each side. Keep them wrapped in a towel.', 2],
    'Fill with the {beef} and {tomato}. [cheddar|Add {cheddar*}. ][cilantro|Scatter with {cilantro*}. ][lime|Serve with {lime*}.]',
  ]),
  recipe('quesadillas', 'Black bean quesadillas', 'Crisp outside, melted inside.', 'Mexican', 20, 2, '#E9B44C', [
    ['beans', 1, 'can', 'core', 'main'], ['tortillas', 6, 'pcs', 'core', 'base'], ['cheddar', 120, 'g', 'core', 'melt'],
    ['bell_pepper', 1, 'pcs', 'support', 'side'], ['paprika', 1, 'tsp', 'support', 'aromatic'], ['oil', 1, 'tbsp', 'support', 'fry'], ['yogurt', 60, 'g', 'optional', 'sauce'],
  ], [
    'Dice {bell_pepper*} finely. Grate or crumble {cheddar*}. Prepare {beans*}: {beans.prep}.',
    ['Warm {oil*} and soften the {bell_pepper}.', 4],
    ['Add the {beans} and {paprika*}. Cook until {beans.done}.', 'beans'],
    ['Cover half of the {tortillas+} with the filling and {cheddar}, and top with the rest. Cook in a dry pan until crisp underneath.', 3],
    ['Flip carefully and cook the second side.', 2],
    'Cut into wedges. [yogurt|Serve with {yogurt*} for dipping.]',
  ]),
  recipe('greek-salad', 'Greek salad', 'Big pieces, good oil and no cooking.', 'Greek', 10, 2, '#DDEBC6', [
    ['cucumber', 1, 'pcs', 'core', 'side'], ['tomato', 3, 'pcs', 'core', 'main'], ['feta', 120, 'g', 'core', 'main'],
    ['onion', 0.5, 'pcs', 'support', 'side'], ['oil', 3, 'tbsp', 'support', 'finish'], ['lemon', 0.5, 'pcs', 'support', 'acid'], ['oregano', 1, 'tsp', 'support', 'finish'], ['salt', 0.25, 'tsp', 'support', 'finish'],
  ], [
    'Cut {cucumber*} and {tomato*} into large chunks. Slice {onion*} as thinly as you can.',
    ['Toss the {tomato} with {salt*} and leave until juicy.', 3],
    'Mix the juices with {oil*} and {lemon*} to make the dressing.',
    'Combine everything, top with {feta*} and sprinkle with {oregano*}.',
  ]),
  recipe('kofta', 'Kofta with cucumber yogurt', 'Spiced patties with a cold, sharp sauce.', 'Middle Eastern', 30, 3, '#F7F3E4', [
    ['beef', 400, 'g', 'core', 'base'], ['onion', 1, 'pcs', 'support', 'side'], ['garlic', 2, 'clove', 'support', 'aromatic'],
    ['cumin', 2, 'tsp', 'support', 'aromatic'], ['yogurt', 200, 'g', 'core', 'sauce'], ['cucumber', 0.5, 'pcs', 'support', 'side'],
    ['bread', 3, 'slice', 'support', 'side'], ['oil', 1, 'tbsp', 'support', 'fry'], ['salt', 1, 'tsp', 'support', 'finish'], ['parsley', 1, 'handful', 'optional', 'finish'],
  ], [
    'Grate {onion*} and squeeze out the liquid. Mince {garlic*}[parsley| and chop {parsley*}].',
    'Mix {beef*}, the {onion}, half of the {garlic}, {cumin*} and most of the {salt+}[parsley| with half of the {parsley}]. Shape into 9 small patties, then wash your hands.',
    ['Chill the patties so they hold their shape.', 10],
    'Grate {cucumber*} and stir into {yogurt*} with the rest of the {garlic} and {salt}.',
    ['Heat {oil*} over medium-high heat. Fry the patties, turning once, until {beef.done}.', 8],
    'Serve hot with the sauce and {bread*}.[parsley| Scatter with the remaining {parsley}.]',
  ]),
  recipe('tuna-spaghetti', 'Tuna and lemon pasta', 'A cupboard dinner that tastes fresh.', 'Italian', 20, 2, '#F0D27A', [
    ['pasta', 200, 'g', 'core', 'base'], ['tuna', 1, 'can', 'core', 'main'], ['lemon', 1, 'pcs', 'core', 'acid'],
    ['garlic', 2, 'clove', 'support', 'aromatic'], ['oil', 3, 'tbsp', 'support', 'fry'], ['salt', 1, 'tsp', 'support', 'finish'], ['tomato', 2, 'pcs', 'optional', 'finish'], ['parsley', 1, 'handful', 'optional', 'finish'],
  ], [
    ['Cook {pasta*} in water seasoned with {salt*}. Save a cup of the cooking water.', 'pasta'],
    'Get {lemon*} ready. Slice {garlic*}. Prepare {tuna*}: {tuna.prep}.',
    ['Warm {oil*} over low heat and cook the {garlic} until pale gold.', 2],
    ['Add the {tuna}[tomato| and {tomato*}, chopped]. Cook until {tuna.done}.', 'tuna'],
    'Toss in the {pasta}, the {lemon} and enough cooking water to make it glossy. [parsley|Finish with {parsley*}.]',
  ]),
  recipe('garlic-shrimp', 'Garlic butter shrimp', 'Ten minutes, one pan, and bread for the sauce.', 'French', 15, 2, '#F5D58A', [
    ['shrimp', 300, 'g', 'core', 'main'], ['butter', 50, 'g', 'core', 'sauce'], ['garlic', 5, 'clove', 'core', 'aromatic'],
    ['stock', 85, 'ml', 'support', 'liquid'], ['lemon', 1, 'pcs', 'support', 'acid'], ['bread', 4, 'slice', 'support', 'side'], ['salt', 0.5, 'tsp', 'support', 'finish'], ['parsley', 1, 'handful', 'optional', 'finish'],
  ], [
    'Prepare {shrimp*}: {shrimp.prep}. Season with {salt*}. Slice {garlic*} thinly.',
    ['Heat half of the {butter+} in a wide pan over medium-high heat. Cook the {shrimp} until {shrimp.done}. Lift out onto a clean plate.', 'shrimp'],
    ['Lower the heat and cook the {garlic} until just golden.', 1],
    ['Add {stock*} and let it bubble until reduced by half.', 3],
    'Stir in the rest of the {butter}, then return the {shrimp} with {lemon*}. [parsley|Scatter with {parsley*}. ]Serve hot with {bread*}.',
  ]),
  recipe('peanut-noodles', 'Peanut noodles', 'A no-cook sauce over hot or cold noodles.', 'East Asian', 15, 2, '#C98A45', [
    ['noodles', 180, 'g', 'core', 'base'], ['peanut_butter', 80, 'g', 'core', 'sauce'], ['soy_sauce', 3, 'tbsp', 'support', 'sauce'],
    ['lime', 1, 'pcs', 'support', 'acid'], ['honey', 1, 'tbsp', 'support', 'sweeten'], ['garlic', 1, 'clove', 'support', 'aromatic'], ['cucumber', 0.5, 'pcs', 'optional', 'finish'], ['cilantro', 1, 'handful', 'optional', 'finish'],
  ], [
    'Whisk {peanut_butter*}, {soy_sauce*}, {lime*} and {honey*} with {garlic*}, finely grated. Loosen with warm water until it pours.',
    ['Cook {noodles*} according to the packet. Drain, saving some of the water.', 'noodles'],
    'Toss the {noodles} in the sauce, adding a spoonful of cooking water at a time until everything is coated.',
    '[cucumber|Top with {cucumber*}, cut into thin sticks. ][cilantro|Scatter with {cilantro*}. ]Eat warm or cold.',
  ]),
  recipe('french-toast', 'Cinnamon French toast', 'Slightly stale bread works best here.', 'French', 15, 2, '#E0A650', [
    ['bread', 4, 'slice', 'core', 'base'], ['egg', 2, 'pcs', 'core', 'custard'], ['milk', 120, 'ml', 'core', 'custard'],
    ['cinnamon', 1, 'tsp', 'optional', 'aromatic'], ['butter', 20, 'g', 'support', 'fry'], ['honey', 2, 'tbsp', 'optional', 'finish'], ['banana', 1, 'pcs', 'optional', 'finish'],
  ], [
    'Whisk {egg*} and {milk*}[cinnamon| with {cinnamon*}] in a shallow dish.',
    ['Soak {bread*} in the mix, turning once, until heavy but not falling apart.', 2],
    ['Melt {butter*} over medium heat. Fry the slices until deep golden underneath.', 3],
    ['Turn and cook the second side until set in the middle.', 3],
    '[banana|Slice {banana*} over the top. ][honey|Finish with {honey*}. ]Serve right away.',
  ]),
  recipe('roast-eggplant', 'Roast eggplant with garlic yogurt', 'Collapsing slices under a cool sauce.', 'Middle Eastern', 45, 2, '#8D6A9F', [
    ['eggplant', 2, 'pcs', 'core', 'main'], ['yogurt', 150, 'g', 'core', 'sauce'], ['garlic', 1, 'clove', 'support', 'aromatic'],
    ['lemon', 0.5, 'pcs', 'support', 'acid'], ['oil', 4, 'tbsp', 'support', 'fry'], ['cumin', 1, 'tsp', 'support', 'aromatic'], ['salt', 1, 'tsp', 'support', 'finish'], ['parsley', 1, 'handful', 'optional', 'finish'], ['bread', 2, 'slice', 'optional', 'side'],
  ], [
    ['Heat the oven to 220 °C. Prepare {eggplant*}: {eggplant.prep}.', 10],
    ['Brush with {oil*}, sprinkle with {cumin*} and most of the {salt+}, and roast, turning once, until {eggplant.done}.', 'eggplant'],
    'Grate {garlic*} into {yogurt*}. Stir in {lemon*} and the rest of the {salt}.',
    'Spread the sauce on a plate and lay the {eggplant} on top. [parsley|Scatter with {parsley*}. ][bread|Serve with {bread*}.]',
  ]),
  recipe('carbonara', 'Carbonara', 'Eggs, cheese, pepper and pasta water. No cream.', 'Italian', 20, 2, '#F4D67E', [
    ['pasta', 200, 'g', 'core', 'base'], ['turkey_bacon', 100, 'g', 'core', 'side'], ['egg', 3, 'pcs', 'core', 'main'],
    ['parmesan', 60, 'g', 'core', 'finish'], ['pepper', 1, 'tsp', 'support', 'finish'], ['oil', 1, 'tbsp', 'support', 'fry'], ['salt', 0.5, 'tsp', 'support', 'finish'],
  ], [
    ['Cook {pasta*} in water seasoned with {salt*}. Save a cup of the cooking water before draining.', 'pasta'],
    'Prepare {turkey_bacon*}: {turkey_bacon.prep}. Beat {egg*} with {parmesan*} and {pepper*}.',
    ['Warm {oil*} in a wide pan. Cook the {turkey_bacon} until {turkey_bacon.done}.', 'turkey_bacon'],
    'Take the pan off the heat. Add the {pasta} and a splash of cooking water, and toss.',
    'Wait 30 seconds, then add the egg mixture. Toss quickly until it turns into a glossy sauce. The eggs stay soft, so choose pasteurized eggs for anyone pregnant, very young or unwell.',
  ]),
];
