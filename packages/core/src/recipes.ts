import { stir, turn, turnEvery } from './cues.ts';
import type { Cue, Cuisine, Job, Recipe, RecipeLine, Role, Step, Unit } from './types.ts';

type L = [id: string, qty: number, unit: Unit, role: Role, job: Job];
type S = string | [text: string, timer: number | string, cue?: Cue];

const recipe = (
  id: string, title: string, blurb: string, cuisine: Cuisine, minutes: number, servings: number,
  base: string, lines: L[], steps: S[],
): Recipe => ({
  id, title, blurb, cuisine, minutes, servings, base,
  lines: lines.map(([i, qty, unit, role, job]): RecipeLine => ({ id: i, qty, unit, role, job })),
  steps: steps.map((s): Step => (typeof s === 'string' ? { text: s } : { text: s[0], timer: s[1], ...(s[2] ? { cue: s[2] } : {}) })),
});

export const recipes: Recipe[] = [
  recipe('shakshuka', 'Shakshuka', 'Eggs poached in a spiced tomato sauce, eaten from the pan.', 'Middle Eastern', 30, 2, '#D9402B', [
    ['egg', 4, 'pcs', 'core', 'main'], ['canned_tomatoes', 1, 'can', 'core', 'sauce'], ['onion', 1, 'pcs', 'support', 'aromatic'],
    ['bell_pepper', 1, 'pcs', 'support', 'side'], ['garlic', 3, 'clove', 'support', 'aromatic'], ['cumin', 1, 'tsp', 'support', 'aromatic'],
    ['paprika', 1, 'tsp', 'support', 'aromatic'], ['oil', 2, 'tbsp', 'support', 'fry'], ['salt', 0.5, 'tsp', 'support', 'finish'],
    ['feta', 60, 'g', 'optional', 'finish'], ['cilantro', 1, 'handful', 'optional', 'finish'],
  ], [
    'Peel and finely chop {onion*}. Slice {bell_pepper*} and mince {garlic*}.',
    ['Warm {oil*} in a wide pan over medium heat. Cook the {onion} and {bell_pepper} until soft and sweet.', 8, stir(2)],
    ['Stir in the {garlic}, {cumin*} and {paprika*}. Cook until it smells toasted.', 1],
    ['Add {canned_tomatoes*} and {salt*}. Simmer until thick enough that a spoon leaves a trail.', 10, stir(3)],
    ['Make {egg*!} wells in the sauce and crack an egg into each. Cover and cook until the whites are set and the yolks are as firm as you like.', 6],
    'Take the pan off the heat. [feta|Scatter over {feta*}. ][cilantro|Finish with {cilantro*}. ]Bring it to the table in the pan.',
  ]),
  recipe('tomato-pasta', 'Pasta with tomato and basil', 'A short list of ingredients and a sauce that takes care of itself.', 'Italian', 25, 2, '#E2492F', [
    ['pasta', 200, 'g', 'core', 'base'], ['canned_tomatoes', 1, 'can', 'core', 'sauce'], ['garlic', 3, 'clove', 'support', 'aromatic'],
    ['oil', 3, 'tbsp', 'support', 'fry'], ['salt', 1, 'tsp', 'support', 'finish'],
    ['basil', 1, 'handful', 'support', 'finish'], ['parmesan', 40, 'g', 'optional', 'finish'],
  ], [
    ['Slice {garlic*} thinly. Warm {oil*} over low heat and cook the {garlic} until pale gold.', 2],
    ['Add {canned_tomatoes*} and half of the {salt+}. Simmer gently, stirring now and then.', 15, stir(5)],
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
    ['Heat {butter*} in a wide pan over high heat. Add the {mushroom} and leave alone for 2 minutes, then stir and cook until {mushroom.done}.', 'mushroom', stir(2)],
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
    ['Warm {oil*} in a heavy pan. Cook the {onion} and {carrot} until soft.', 7, stir(2)],
    ['Turn the heat up and add the {beef}. Cook until {beef.done}.', 'beef', stir(2)],
    ['Stir in the {garlic} and {tomato_paste*}. Let it darken slightly.', 2],
    ['Add {canned_tomatoes*}, {salt*} and a splash of water. Simmer on low, half covered.', 25, stir(5)],
    ['Cook {pasta*} in salted water until just tender, then toss with the sauce. [parmesan|Serve with {parmesan*}.]', 'pasta'],
  ]),
  recipe('chicken-rice', 'One-pot chicken and rice', 'Everything cooks together, so the rice takes on all the flavor.', 'Middle Eastern', 40, 3, '#E9BE5B', [
    ['chicken', 400, 'g', 'core', 'main'], ['rice', 250, 'g', 'core', 'base'], ['onion', 1, 'pcs', 'support', 'aromatic'],
    ['garlic', 3, 'clove', 'support', 'aromatic'], ['stock', 500, 'ml', 'support', 'liquid'], ['paprika', 2, 'tsp', 'support', 'aromatic'],
    ['oil', 2, 'tbsp', 'support', 'fry'], ['salt', 1, 'tsp', 'support', 'finish'], ['lemon', 1, 'pcs', 'optional', 'acid'], ['parsley', 1, 'handful', 'optional', 'finish'],
  ], [
    'Rinse {rice*} until the water runs clear. Prepare {chicken*}: {chicken.prep}. Chop {onion*} and mince {garlic*}.',
    ['Season the {chicken} with {paprika*} and half of the {salt+}. Heat {oil*} in a lidded pot and cook until {chicken.done}. Lift out onto a plate.', 'chicken', stir(2)],
    ['Cook the {onion} in the same pot until soft. Add the {garlic} for the last minute.', 5, stir(2)],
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
    ['Warm {oil*} and cook the {onion} until golden at the edges.', 7, stir(2)],
    ['Add the {garlic}, {ginger} and {curry_powder*}. Stir until fragrant.', 1],
    ['Add the {chickpeas}. Cook until {chickpeas.done}.', 'chickpeas', stir(2)],
    ['Pour in {coconut_milk*} and {salt*}. Simmer gently until slightly thickened.', 8, stir(3)],
    '[spinach|Fold in {spinach*} until wilted. ]Taste, adjust the salt, and serve with the {rice}.',
  ]),
  recipe('lentil-soup', 'Red lentil soup', 'Smooth, warming, and brightened with lemon.', 'Middle Eastern', 35, 4, '#E58A2B', [
    ['lentils', 250, 'g', 'core', 'main'], ['onion', 1, 'pcs', 'support', 'aromatic'], ['carrot', 2, 'pcs', 'support', 'side'],
    ['garlic', 3, 'clove', 'support', 'aromatic'], ['cumin', 2, 'tsp', 'support', 'aromatic'], ['stock', 1000, 'ml', 'support', 'liquid'],
    ['oil', 2, 'tbsp', 'support', 'fry'], ['salt', 1, 'tsp', 'support', 'finish'], ['lemon', 1, 'pcs', 'optional', 'acid'], ['bread', 4, 'slice', 'optional', 'side'],
  ], [
    'Rinse {lentils*} until the water runs clear. Chop {onion*} and {carrot*}. Mince {garlic*}.',
    ['Warm {oil*} in a large pot. Cook the {onion} and {carrot} until soft.', 8, stir(2)],
    ['Stir in the {garlic} and {cumin*} until fragrant.', 1],
    ['Add the {lentils} and {stock*}. Simmer, half covered, until {lentils.done}.', 'lentils', stir(5)],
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
    ['Add the rest of the {oil} and turn the heat to high. Fry the {carrot} and {bell_pepper}, then the {garlic}[ginger| and {ginger}].', 4, stir(1)],
    ['Add the {rice} and press it against the pan. Toss until steaming hot all the way through.', 4, stir(1)],
    'Pour {soy_sauce*} around the edge of the pan, return the {egg}, toss and serve.',
  ]),
  recipe('glazed-salmon', 'Honey soy salmon', 'A sticky glaze, a green side and a bowl of rice.', 'East Asian', 25, 2, '#F4EBD3', [
    ['salmon', 2, 'pcs', 'core', 'main'], ['soy_sauce', 3, 'tbsp', 'core', 'sauce'], ['honey', 2, 'tbsp', 'support', 'sweeten'],
    ['garlic', 2, 'clove', 'support', 'aromatic'], ['rice', 150, 'g', 'support', 'side'], ['broccoli', 1, 'pcs', 'support', 'side'], ['oil', 1, 'tbsp', 'support', 'fry'],
  ], [
    ['Start cooking {rice*}.', 'rice'],
    'Stir together {soy_sauce*}, {honey*} and {garlic*}, finely grated.',
    'Prepare {salmon*}: {salmon.prep}. Cut {broccoli*} into bite-size pieces.',
    ['Heat {oil*} in a pan over medium-high heat. Cook the {salmon}, turning once, until {salmon.done}.', 'salmon', turn(4)],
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
    ['Heat {oil*} in a wide pan until it shimmers. Cook the {chicken} until {chicken.done}.', 'chicken', stir(2)],
    ['Add the {bell_pepper}, {garlic} and {ginger}. Keep everything moving.', 3, stir(1)],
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
    ['Melt {butter*} over low heat. Cook the {leek} gently, covered, until very soft but not brown.', 10, stir(3)],
    ['Add the {potato} and {stock*}. Simmer until you can crush the {potato} against the side of the pot.', 18, stir(5)],
    'Blend until smooth. Stir in {salt*} and {pepper*}[cream|, then {cream*}]. Serve hot.',
  ]),
  recipe('tacos', 'Beef tacos', 'Warm tortillas and a well-spiced filling.', 'Mexican', 25, 3, '#EFCF83', [
    ['beef', 350, 'g', 'core', 'main'], ['tortillas', 9, 'pcs', 'core', 'base'], ['onion', 1, 'pcs', 'support', 'aromatic'],
    ['cumin', 2, 'tsp', 'support', 'aromatic'], ['paprika', 2, 'tsp', 'support', 'aromatic'], ['tomato', 2, 'pcs', 'support', 'finish'],
    ['oil', 1, 'tbsp', 'support', 'fry'], ['salt', 0.5, 'tsp', 'support', 'finish'], ['cheddar', 60, 'g', 'optional', 'finish'], ['lime', 1, 'pcs', 'optional', 'acid'], ['cilantro', 1, 'handful', 'optional', 'finish'],
  ], [
    'Finely chop {onion*}. Dice {tomato*}. Prepare {beef*}: {beef.prep}.',
    ['Heat {oil*} over high heat. Cook the {onion} and {beef} until {beef.done}.', 'beef', stir(2)],
    ['Stir in {cumin*}, {paprika*}, {salt*} and a splash of water. Let it turn saucy.', 3],
    ['Warm {tortillas*} in a dry pan, a few seconds on each side. Keep them wrapped in a towel.', 2],
    'Fill with the {beef} and {tomato}. [cheddar|Add {cheddar*}. ][cilantro|Scatter with {cilantro*}. ][lime|Serve with {lime*}.]',
  ]),
  recipe('quesadillas', 'Black bean quesadillas', 'Crisp outside, melted inside.', 'Mexican', 20, 2, '#E9B44C', [
    ['beans', 1, 'can', 'core', 'main'], ['tortillas', 6, 'pcs', 'core', 'base'], ['cheddar', 120, 'g', 'core', 'melt'],
    ['bell_pepper', 1, 'pcs', 'support', 'side'], ['paprika', 1, 'tsp', 'support', 'aromatic'], ['oil', 1, 'tbsp', 'support', 'fry'], ['yogurt', 60, 'g', 'optional', 'sauce'],
  ], [
    'Dice {bell_pepper*} finely. Grate or crumble {cheddar*}. Prepare {beans*}: {beans.prep}.',
    ['Warm {oil*} and soften the {bell_pepper}.', 4, stir(2)],
    ['Add the {beans} and {paprika*}. Cook until {beans.done}.', 'beans', stir(2)],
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
    ['Heat {oil*} over medium-high heat. Fry the patties, turning once, until {beef.done}.', 8, turn(4)],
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
    ['Heat half of the {butter+} in a wide pan over medium-high heat. Cook the {shrimp} until {shrimp.done}. Lift out onto a clean plate.', 'shrimp', turn(1.5)],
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
    ['Soak {bread*} in the mix, turning once, until heavy but not falling apart.', 2, turn(1)],
    ['Melt {butter*} over medium heat. Fry the slices until deep golden underneath.', 3],
    ['Turn and cook the second side until set in the middle.', 3],
    '[banana|Slice {banana*} over the top. ][honey|Finish with {honey*}. ]Serve right away.',
  ]),
  recipe('roast-eggplant', 'Roast eggplant with garlic yogurt', 'Collapsing slices under a cool sauce.', 'Middle Eastern', 45, 2, '#8D6A9F', [
    ['eggplant', 2, 'pcs', 'core', 'main'], ['yogurt', 150, 'g', 'core', 'sauce'], ['garlic', 1, 'clove', 'support', 'aromatic'],
    ['lemon', 0.5, 'pcs', 'support', 'acid'], ['oil', 4, 'tbsp', 'support', 'fry'], ['cumin', 1, 'tsp', 'support', 'aromatic'], ['salt', 1, 'tsp', 'support', 'finish'], ['parsley', 1, 'handful', 'optional', 'finish'], ['bread', 2, 'slice', 'optional', 'side'],
  ], [
    ['Heat the oven to 220 °C. Prepare {eggplant*}: {eggplant.prep}.', 10],
    ['Brush with {oil*}, sprinkle with {cumin*} and most of the {salt+}, and roast, turning once, until {eggplant.done}.', 'eggplant', turn(15)],
    'Grate {garlic*} into {yogurt*}. Stir in {lemon*} and the rest of the {salt}.',
    'Spread the sauce on a plate and lay the {eggplant} on top. [parsley|Scatter with {parsley*}. ][bread|Serve with {bread*}.]',
  ]),
  recipe('carbonara', 'Carbonara', 'Eggs, cheese, pepper and pasta water. No cream.', 'Italian', 20, 2, '#F4D67E', [
    ['pasta', 200, 'g', 'core', 'base'], ['turkey_bacon', 100, 'g', 'core', 'side'], ['egg', 3, 'pcs', 'core', 'main'],
    ['parmesan', 60, 'g', 'core', 'finish'], ['pepper', 1, 'tsp', 'support', 'finish'], ['oil', 1, 'tbsp', 'support', 'fry'], ['salt', 0.5, 'tsp', 'support', 'finish'],
  ], [
    ['Cook {pasta*} in water seasoned with {salt*}. Save a cup of the cooking water before draining.', 'pasta'],
    'Prepare {turkey_bacon*}: {turkey_bacon.prep}. Beat {egg*} with {parmesan*} and {pepper*}.',
    ['Warm {oil*} in a wide pan. Cook the {turkey_bacon} until {turkey_bacon.done}.', 'turkey_bacon', stir(2)],
    'Take the pan off the heat. Add the {pasta} and a splash of cooking water, and toss.',
    'Wait 30 seconds, then add the egg mixture. Toss quickly until it turns into a glossy sauce. The eggs stay soft, so choose pasteurized eggs for anyone pregnant, very young or unwell.',
  ]),

  // Middle Eastern and North African
  recipe('koshari', 'Koshari', 'Egypt’s favorite street food: rice, lentils and pasta under a sharp tomato sauce.', 'Middle Eastern', 60, 4, '#C98A45', [
    ['rice', 200, 'g', 'core', 'base'], ['brown_lentils', 200, 'g', 'core', 'main'], ['pasta', 150, 'g', 'core', 'base'], ['chickpeas', 1, 'can', 'support', 'finish'], ['canned_tomatoes', 1, 'can', 'core', 'sauce'],
    ['onion', 3, 'pcs', 'core', 'side'], ['garlic', 4, 'clove', 'support', 'aromatic'], ['vinegar', 2, 'tbsp', 'support', 'acid'], ['cumin', 1, 'tsp', 'support', 'aromatic'], ['oil', 5, 'tbsp', 'support', 'fry'], ['salt', 1.5, 'tsp', 'support', 'finish'], ['chili_flakes', 0.5, 'tsp', 'optional', 'finish'],
  ], [
    ['Prepare {brown_lentils*}: {brown_lentils.prep}. Boil in plenty of water until half done.', 12],
    ['Add {rice*} and a third of the {salt+} to the lentils, with water to 2 cm above. Cover and cook on low until both are tender.', 15],
    ['Meanwhile, slice {onion*} thinly. Fry in {oil*} over medium-high heat, stirring often, until deep brown and crisp. Lift out onto paper and keep the oil.', 15, stir(2)],
    ['Mince {garlic*}. Cook it with {cumin*} in 2 spoonfuls of that oil until fragrant.', 1],
    ['Add {canned_tomatoes*}, {vinegar*} and the rest of the {salt}. [chili_flakes|Stir in {chili_flakes*}. ]Simmer until thick.', 12, stir(3)],
    ['Boil {pasta*} until just tender, and drain.', 'pasta'],
    'Layer the {rice} and lentils with the {pasta}. Spoon over the sauce, then {chickpeas*} and the crisp {onion}.',
  ]),
  recipe('ful', 'Ful medames', 'Warm fava beans with cumin and lemon. Breakfast that lasts until dinner.', 'Middle Eastern', 15, 2, '#A9744C', [
    ['fava_beans', 2, 'can', 'core', 'main'], ['garlic', 2, 'clove', 'support', 'aromatic'], ['lemon', 1, 'pcs', 'support', 'acid'], ['cumin', 1, 'tsp', 'support', 'aromatic'], ['oil', 3, 'tbsp', 'support', 'finish'], ['salt', 0.5, 'tsp', 'support', 'finish'],
    ['tomato', 1, 'pcs', 'optional', 'finish'], ['parsley', 1, 'handful', 'optional', 'finish'], ['pita', 2, 'pcs', 'support', 'side'],
  ], [
    ['Prepare {fava_beans*}: {fava_beans.prep}. Warm in a pan with a splash of the liquid until {fava_beans.done}.', 'fava_beans', stir(2)],
    'Crush {garlic*} with {salt*}. Stir into the beans with {cumin*} and {lemon*}.',
    'Mash about a third of the beans against the side of the pan, so it turns creamy.',
    'Spoon into bowls and pour over {oil*}. [tomato|Top with {tomato*}, diced. ][parsley|Scatter with {parsley*}. ]Scoop up with {pita*}.',
  ]),
  recipe('hummus', 'Smooth hummus', 'The secret is time in the blender and ice-cold water.', 'Middle Eastern', 10, 4, '#E9D3A2', [
    ['chickpeas', 1, 'can', 'core', 'base'], ['tahini', 4, 'tbsp', 'core', 'sauce'], ['lemon', 1, 'pcs', 'core', 'acid'], ['garlic', 1, 'clove', 'support', 'aromatic'], ['oil', 2, 'tbsp', 'support', 'finish'], ['salt', 0.5, 'tsp', 'support', 'finish'], ['paprika', 0.25, 'tsp', 'optional', 'finish'],
  ], [
    ['Blend {tahini*}, {lemon*}, {garlic*} and {salt*} until pale and thick.', 1],
    ['Add {chickpeas*}, drained, and blend. Trickle in 3 or 4 tablespoons of ice-cold water until very smooth.', 4],
    'Spread on a plate and pour {oil*} into the swirls. [paprika|Dust with {paprika*}.]',
  ]),
  recipe('tabbouleh', 'Tabbouleh', 'A parsley salad with a little bulgur, not the other way round.', 'Middle Eastern', 25, 4, '#8FB573', [
    ['parsley', 4, 'handful', 'core', 'main'], ['mint', 1, 'handful', 'support', 'finish'], ['bulgur', 60, 'g', 'core', 'base'], ['tomato', 3, 'pcs', 'core', 'side'], ['spring_onion', 3, 'pcs', 'support', 'side'], ['lemon', 1.5, 'pcs', 'core', 'acid'], ['oil', 4, 'tbsp', 'support', 'finish'], ['salt', 0.75, 'tsp', 'support', 'finish'],
  ], [
    ['Cover {bulgur*} with just-boiled water. Leave until tender, then drain and squeeze dry.', 'bulgur'],
    'Dice {tomato*} very small. Slice {spring_onion*} finely.',
    'Chop {parsley*} and {mint*} with a sharp knife. Slice rather than crush, so they stay dry.',
    'Toss everything with {lemon*}, {oil*} and {salt*}. Taste, and serve within the hour.',
  ]),
  recipe('fattoush', 'Fattoush', 'Crisp bread and crunchy vegetables with a sour dressing.', 'Middle Eastern', 20, 3, '#A9C77E', [
    ['pita', 2, 'pcs', 'core', 'base'], ['lettuce', 200, 'g', 'core', 'side'], ['cucumber', 1, 'pcs', 'core', 'side'], ['tomato', 3, 'pcs', 'core', 'side'], ['spring_onion', 3, 'pcs', 'support', 'side'], ['mint', 1, 'handful', 'support', 'finish'], ['lemon', 1, 'pcs', 'support', 'acid'], ['oil', 4, 'tbsp', 'support', 'fry'], ['salt', 0.5, 'tsp', 'support', 'finish'], ['zaatar', 1, 'tbsp', 'optional', 'finish'],
  ], [
    ['Heat the oven to 200 °C. Tear {pita*} into pieces, toss with a quarter of the {oil+} and bake until golden and crisp.', 8],
    'Chop {lettuce*}, {cucumber*} and {tomato*} into large bites. Slice {spring_onion*} and tear {mint*}.',
    'Whisk {lemon*}, {salt*} and the rest of the {oil} into a dressing.',
    'Toss the vegetables with the dressing. Add the bread at the last moment. [zaatar|Finish with {zaatar*}.]',
  ]),
  recipe('baba-ganoush', 'Baba ganoush', 'Burnt on the outside, silky and smoky on the inside.', 'Middle Eastern', 45, 4, '#CDBB97', [
    ['eggplant', 2, 'pcs', 'core', 'base'], ['tahini', 3, 'tbsp', 'core', 'sauce'], ['lemon', 1, 'pcs', 'support', 'acid'], ['garlic', 1, 'clove', 'support', 'aromatic'], ['oil', 2, 'tbsp', 'support', 'finish'], ['salt', 0.5, 'tsp', 'support', 'finish'], ['parsley', 1, 'handful', 'optional', 'finish'],
  ], [
    ['Heat the grill to its highest. Prick {eggplant*} all over and grill whole, turning, until black outside and collapsing.', 30, turnEvery(8)],
    ['Cool in a covered bowl. Scoop out the flesh and drain it in a sieve.', 10],
    'Chop the flesh. Mix with {tahini*}, {lemon*}, {garlic*}, grated, and {salt*}.',
    'Spread on a plate and pour over {oil*}. [parsley|Scatter with {parsley*}.]',
  ]),
  recipe('baked-falafel', 'Baked falafel', 'Crisp edges without a pan of oil.', 'Middle Eastern', 40, 3, '#B07F2E', [
    ['chickpeas', 2, 'can', 'core', 'base'], ['onion', 0.5, 'pcs', 'support', 'aromatic'], ['garlic', 3, 'clove', 'support', 'aromatic'], ['parsley', 2, 'handful', 'core', 'finish'], ['flour', 40, 'g', 'support', 'thicken'], ['cumin', 2, 'tsp', 'support', 'aromatic'], ['ground_coriander', 1, 'tsp', 'support', 'aromatic'], ['oil', 3, 'tbsp', 'support', 'fry'], ['salt', 1, 'tsp', 'support', 'finish'], ['tahini', 3, 'tbsp', 'optional', 'sauce'], ['pita', 3, 'pcs', 'optional', 'side'],
  ], [
    'Drain {chickpeas*} and dry them very well. Wet ones make falafel that fall apart.',
    'Pulse with {onion*}, {garlic*}, {parsley*}, {cumin*}, {ground_coriander*} and {salt*} until it looks like coarse crumbs. Stir in {flour*}.',
    ['Shape into 12 small patties and chill, so they hold together.', 10],
    ['Heat the oven to 210 °C. Brush the patties with {oil*} and bake, turning once, until deep golden.', 25, turn(12)],
    '[tahini|Thin {tahini*} with a little water to make a sauce. ]Serve hot[pita|, stuffed into {pita*}].',
  ]),
  recipe('shawarma', 'Chicken shawarma wraps', 'Yogurt and spices do the work while you do something else.', 'Middle Eastern', 45, 3, '#D98A3D', [
    ['chicken', 500, 'g', 'core', 'main'], ['yogurt', 100, 'g', 'support', 'sauce'], ['garlic', 3, 'clove', 'support', 'aromatic'], ['lemon', 1, 'pcs', 'support', 'acid'], ['cumin', 2, 'tsp', 'support', 'aromatic'], ['paprika', 2, 'tsp', 'support', 'aromatic'], ['turmeric', 0.5, 'tsp', 'support', 'aromatic'], ['cinnamon', 0.25, 'tsp', 'optional', 'aromatic'], ['oil', 2, 'tbsp', 'support', 'fry'], ['salt', 1, 'tsp', 'support', 'finish'], ['pita', 3, 'pcs', 'core', 'base'], ['cabbage', 150, 'g', 'optional', 'side'],
  ], [
    ['Mix {yogurt*}, {garlic*}, minced, {lemon*}, {cumin*}, {paprika*}, {turmeric*} and {salt*}. [cinnamon|Add {cinnamon*}. ]Coat {chicken*} and leave in the fridge.', 20],
    ['Heat {oil*} in a wide pan over high heat. Cook the {chicken} in one layer until {chicken.done}.', 'chicken', stir(3)],
    'Leave it in the hot pan for a minute without stirring, so the edges char.',
    'Warm {pita*}. Fill with the {chicken}[cabbage| and {cabbage*}, shredded].',
  ]),
  recipe('bamia', 'Bamia with lamb', 'Okra and lamb in tomato and garlic, made for spooning over rice.', 'Middle Eastern', 50, 4, '#B5402B', [
    ['okra', 400, 'g', 'core', 'side'], ['lamb', 350, 'g', 'core', 'main'], ['canned_tomatoes', 1, 'can', 'core', 'sauce'], ['tomato_paste', 1, 'tbsp', 'support', 'sauce'], ['onion', 1, 'pcs', 'support', 'aromatic'], ['garlic', 5, 'clove', 'core', 'aromatic'], ['ground_coriander', 2, 'tsp', 'support', 'aromatic'], ['lemon', 0.5, 'pcs', 'support', 'acid'], ['oil', 2, 'tbsp', 'support', 'fry'], ['salt', 1, 'tsp', 'support', 'finish'], ['rice', 250, 'g', 'support', 'side'],
  ], [
    ['Warm {oil*}. Chop {onion*} and cook until golden.', 6, stir(2)],
    ['Add {lamb*} and cook until {lamb.done}.', 'lamb', stir(2)],
    ['Mince {garlic*}. Stir in with {ground_coriander*} until fragrant.', 1],
    'Add {tomato_paste*}, {canned_tomatoes*}, {salt*} and half a can of water. Bring to a simmer.',
    ['Trim {okra*} without cutting into the pods. Add, half cover, and simmer without much stirring until tender.', 25],
    ['Meanwhile, cook {rice*}.', 'rice'],
    'Stir {lemon*} into the stew and serve over the {rice}.',
  ]),
  recipe('lamb-couscous', 'Spiced lamb with dates and couscous', 'Sweet, warm and on the table fast.', 'Middle Eastern', 30, 3, '#C98A45', [
    ['lamb', 400, 'g', 'core', 'main'], ['couscous', 200, 'g', 'core', 'base'], ['stock', 300, 'ml', 'support', 'liquid'], ['onion', 1, 'pcs', 'support', 'aromatic'], ['carrot', 2, 'pcs', 'support', 'side'], ['dates', 6, 'pcs', 'support', 'finish'], ['cinnamon', 1, 'tsp', 'support', 'aromatic'], ['cumin', 1, 'tsp', 'support', 'aromatic'], ['oil', 2, 'tbsp', 'support', 'fry'], ['salt', 1, 'tsp', 'support', 'finish'], ['almonds', 30, 'g', 'optional', 'finish'], ['mint', 1, 'handful', 'optional', 'finish'],
  ], [
    'Slice {onion*} and {carrot*} thinly. Pit and quarter {dates*}.',
    ['Warm {oil*} and cook the {onion} and {carrot} until soft.', 8, stir(2)],
    ['Add {lamb*}, {cinnamon*}, {cumin*} and {salt*}. Cook until {lamb.done}.', 'lamb', stir(2)],
    ['Heat {stock*} until steaming. Pour over {couscous*}, cover and leave to swell.', 'couscous'],
    'Fold the {dates} into the {lamb}. Fluff the {couscous} with a fork and pile it on top. [almonds|Scatter with {almonds*}. ][mint|Finish with {mint*}.]',
  ]),
  recipe('harissa-couscous', 'Harissa vegetable couscous', 'Roast vegetables with a kick, over quick couscous.', 'Middle Eastern', 45, 3, '#D9602B', [
    ['sweet_potato', 2, 'pcs', 'core', 'side'], ['chickpeas', 1, 'can', 'core', 'main'], ['bell_pepper', 1, 'pcs', 'support', 'side'], ['harissa', 2, 'tbsp', 'core', 'sauce'], ['oil', 3, 'tbsp', 'support', 'fry'], ['salt', 1, 'tsp', 'support', 'finish'], ['couscous', 200, 'g', 'core', 'base'], ['lemon', 1, 'pcs', 'support', 'acid'], ['yogurt', 100, 'g', 'optional', 'finish'], ['cilantro', 1, 'handful', 'optional', 'finish'],
  ], [
    'Heat the oven to 210 °C. Peel {sweet_potato*} and cut into 2 cm cubes. Slice {bell_pepper*}.',
    ['Toss both with {chickpeas*}, drained, {harissa*}, {oil*} and most of the {salt+}. Roast until the edges catch.', 30, stir(15)],
    ['Cover {couscous*} and the rest of the {salt} with 300 ml of just-boiled water. Leave to swell, then fluff.', 'couscous'],
    'Stir {lemon*} through the {couscous} and top with the vegetables. [yogurt|Add {yogurt*}. ][cilantro|Scatter with {cilantro*}.]',
  ]),
  recipe('halloumi-salad', 'Za’atar halloumi salad', 'Salty, squeaky cheese over something cool.', 'Middle Eastern', 15, 2, '#E4D9B0', [
    ['halloumi', 200, 'g', 'core', 'main'], ['cucumber', 1, 'pcs', 'core', 'side'], ['cherry_tomatoes', 200, 'g', 'core', 'side'], ['arugula', 60, 'g', 'support', 'side'], ['zaatar', 1, 'tbsp', 'support', 'finish'], ['lemon', 0.5, 'pcs', 'support', 'acid'], ['oil', 2, 'tbsp', 'support', 'fry'], ['olives', 50, 'g', 'optional', 'finish'],
  ], [
    'Chop {cucumber*} and halve {cherry_tomatoes*}. Toss with {arugula*}, {lemon*} and half of the {oil+}. [olives|Add {olives*}.]',
    'Slice {halloumi*} and pat it dry.',
    ['Warm the rest of the {oil} in a pan. Fry the {halloumi} on both sides until golden.', 4, turn(2)],
    'Lay it over the salad while hot and sprinkle with {zaatar*}.',
  ]),
  recipe('mujaddara', 'Mujaddara', 'Lentils, rice and crisp onions: two cheap things that become more than their parts.', 'Middle Eastern', 50, 3, '#9C7A4F', [
    ['brown_lentils', 200, 'g', 'core', 'base'], ['rice', 150, 'g', 'core', 'base'], ['onion', 3, 'pcs', 'core', 'side'], ['oil', 5, 'tbsp', 'support', 'fry'], ['cumin', 2, 'tsp', 'support', 'aromatic'], ['salt', 1.25, 'tsp', 'support', 'finish'], ['yogurt', 150, 'g', 'optional', 'finish'],
  ], [
    ['Slice {onion*} thinly. Fry in {oil*}, stirring often, until deep brown. Lift out half and dry it on paper.', 18, stir(2)],
    ['Meanwhile, rinse {brown_lentils*} and boil until almost tender. Drain.', 15],
    ['Add {cumin*} to the onions left in the pan, then the lentils, {rice*}, {salt*} and 350 ml of water. Cover and cook on low.', 18],
    ['Rest off the heat, still covered.', 5],
    'Fluff and top with the crisp onions. [yogurt|Serve with {yogurt*}.]',
  ]),

  // Salads and small plates
  recipe('smashed-cucumber', 'Smashed cucumber salad', 'Rough edges hold on to a sharp, nutty dressing.', 'East Asian', 10, 2, '#8FB573', [
    ['cucumber', 1, 'pcs', 'core', 'main'], ['garlic', 1, 'clove', 'support', 'aromatic'], ['soy_sauce', 1, 'tbsp', 'support', 'sauce'], ['vinegar', 1, 'tbsp', 'support', 'acid'], ['sesame_oil', 2, 'tsp', 'support', 'finish'], ['chili_oil', 1, 'tsp', 'support', 'finish'], ['salt', 0.25, 'tsp', 'support', 'finish'], ['sesame_seeds', 1, 'tsp', 'optional', 'finish'],
  ], [
    'Press {cucumber*} with the flat side of a knife until it cracks, then cut it into bites.',
    ['Toss with {salt*} and leave to stand, then pour off the water.', 5],
    'Whisk {soy_sauce*}, {vinegar*}, {sesame_oil*}, {chili_oil*} and {garlic*}, minced.',
    'Toss the {cucumber} in the dressing.[sesame_seeds| Scatter with {sesame_seeds*}.]',
  ]),
  recipe('cucumber-salad', 'Cucumber tomato salad', 'Everything cut small, so each spoonful has all of it.', 'Greek', 15, 4, '#8FB573', [
    ['cucumber', 2, 'pcs', 'core', 'side'], ['cherry_tomatoes', 300, 'g', 'core', 'side'], ['onion', 0.5, 'pcs', 'support', 'side'], ['parsley', 1, 'handful', 'support', 'finish'], ['lemon', 1, 'pcs', 'support', 'acid'], ['oil', 2, 'tbsp', 'support', 'finish'], ['salt', 0.5, 'tsp', 'support', 'finish'], ['pepper', 0.25, 'tsp', 'support', 'finish'], ['feta', 80, 'g', 'optional', 'finish'],
  ], [
    'Dice {cucumber*} and quarter {cherry_tomatoes*}. Dice {onion*} finely.',
    ['Rinse the {onion} in cold water and drain, which takes the sting out.', 2],
    'Chop {parsley*}. Toss everything with {lemon*}, {oil*}, {salt*} and {pepper*}. [feta|Crumble over {feta*}.]',
  ]),
  recipe('guacamole', 'Guacamole', 'Mash it with a fork and stop early.', 'Mexican', 10, 4, '#9CBF5A', [
    ['avocado', 3, 'pcs', 'core', 'base'], ['lime', 1, 'pcs', 'core', 'acid'], ['spring_onion', 2, 'pcs', 'support', 'side'], ['cilantro', 1, 'handful', 'support', 'finish'], ['salt', 0.5, 'tsp', 'support', 'finish'], ['chili', 1, 'pcs', 'optional', 'aromatic'], ['tomato', 1, 'pcs', 'optional', 'finish'],
  ], [
    'Slice {spring_onion*} finely and chop {cilantro*}. [chili|Deseed and mince {chili*}.]',
    'Mash {avocado*} with {lime*} and {salt*}, leaving some lumps.',
    'Fold in the {spring_onion} and {cilantro}[chili|, with the {chili}]. [tomato|Stir in {tomato*}, deseeded and diced. ]Taste for salt and serve right away.',
  ]),
  recipe('beet-orange-salad', 'Beetroot and orange salad', 'Sweet, sharp and bright enough for winter.', 'French', 15, 2, '#A8325E', [
    ['beetroot', 250, 'g', 'core', 'main'], ['orange', 2, 'pcs', 'core', 'side'], ['arugula', 80, 'g', 'core', 'side'], ['walnuts', 40, 'g', 'support', 'finish'], ['vinegar', 1, 'tbsp', 'support', 'acid'], ['mustard', 1, 'tsp', 'support', 'sauce'], ['oil', 2, 'tbsp', 'support', 'finish'], ['salt', 0.25, 'tsp', 'support', 'finish'], ['feta', 60, 'g', 'optional', 'finish'],
  ], [
    ['Toast {walnuts*} in a dry pan until they smell nutty.', 4, stir(1)],
    'Slice {beetroot*}. Peel {orange*} with a knife and cut into rounds.',
    'Whisk {vinegar*}, {mustard*}, {oil*} and {salt*}. Toss {arugula*} in half of it.',
    'Layer the {beetroot} and {orange} over the leaves. Spoon on the rest of the dressing and add the {walnuts}. [feta|Crumble over {feta*}.]',
  ]),
  recipe('quinoa-bowl', 'Quinoa, bean and avocado bowl', 'Lunch that travels well.', 'American', 25, 2, '#D9C58E', [
    ['quinoa', 150, 'g', 'core', 'base'], ['white_beans', 1, 'can', 'core', 'main'], ['avocado', 1, 'pcs', 'core', 'side'], ['sweetcorn', 100, 'g', 'support', 'side'], ['cherry_tomatoes', 150, 'g', 'support', 'side'], ['lime', 1, 'pcs', 'support', 'acid'], ['oil', 2, 'tbsp', 'support', 'finish'], ['salt', 0.5, 'tsp', 'support', 'finish'], ['cilantro', 1, 'handful', 'optional', 'finish'],
  ], [
    ['Rinse {quinoa*} well. Simmer in 300 ml of water, covered, until the water is gone.', 'quinoa'],
    ['Leave it covered off the heat, then fluff with a fork.', 5],
    'Whisk {lime*}, {oil*} and {salt*} into a dressing. Halve {cherry_tomatoes*} and slice {avocado*}.',
    'Toss the {quinoa} with {white_beans*}, drained, {sweetcorn*} and the dressing. Top with the {avocado} and {cherry_tomatoes}. [cilantro|Scatter with {cilantro*}.]',
  ]),
  recipe('avocado-toast', 'Avocado toast with egg', 'Five minutes, if the pan is already hot.', 'American', 10, 1, '#A9C77E', [
    ['bread', 2, 'slice', 'core', 'base'], ['avocado', 1, 'pcs', 'core', 'main'], ['egg', 2, 'pcs', 'core', 'main'], ['lemon', 0.25, 'pcs', 'support', 'acid'], ['oil', 1, 'tbsp', 'support', 'fry'], ['salt', 0.25, 'tsp', 'support', 'finish'], ['chili_flakes', 0.25, 'tsp', 'optional', 'finish'],
  ], [
    ['Warm {oil*} over medium heat and fry {egg*} until the whites are set.', 4],
    'Meanwhile, toast {bread*}. Mash {avocado*} with {lemon*} and {salt*}.',
    'Spread the {avocado} on the toast and top with the {egg}. [chili_flakes|Sprinkle with {chili_flakes*}.]',
  ]),
  recipe('tuna-sandwich', 'Tuna salad sandwich', 'The one worth getting right.', 'American', 10, 2, '#E6CFA0', [
    ['tuna', 1, 'can', 'core', 'main'], ['mayonnaise', 3, 'tbsp', 'core', 'sauce'], ['celery', 1, 'pcs', 'support', 'side'], ['lemon', 0.25, 'pcs', 'support', 'acid'], ['pepper', 0.25, 'tsp', 'support', 'finish'], ['bread', 4, 'slice', 'core', 'base'], ['lettuce', 40, 'g', 'optional', 'side'],
  ], [
    'Prepare {tuna*}: {tuna.prep}. Dice {celery*} finely.',
    'Mix both with {mayonnaise*}, {lemon*} and {pepper*}.',
    'Pile onto half of the {bread+}. [lettuce|Add {lettuce*}. ]Close and cut in two.',
  ]),
  recipe('corn-fritters', 'Sweetcorn fritters', 'Crisp, sweet and good for using up a can.', 'American', 25, 3, '#F0C54A', [
    ['sweetcorn', 300, 'g', 'core', 'main'], ['flour', 100, 'g', 'core', 'base'], ['egg', 2, 'pcs', 'core', 'bind'], ['milk', 60, 'ml', 'support', 'liquid'], ['spring_onion', 3, 'pcs', 'support', 'side'], ['baking_powder', 1, 'tsp', 'support', 'base'], ['salt', 0.5, 'tsp', 'support', 'finish'], ['oil', 3, 'tbsp', 'support', 'fry'], ['yogurt', 100, 'g', 'optional', 'sauce'],
  ], [
    'Whisk {egg*} with {milk*}. Stir in {flour*}, {baking_powder*} and {salt*} to make a thick batter.',
    'Slice {spring_onion*}. Fold in with {sweetcorn*}, well drained.',
    ['Warm some of the {oil+} over medium heat. Fry spoonfuls in batches until golden underneath, turn, and cook the other side.', 6, turn(3)],
    'Drain on paper. [yogurt|Serve with {yogurt*} for dipping.]',
  ]),

  // Pasta, pizza and bakes
  recipe('caprese-pasta', 'Caprese pasta', 'The sauce is made by the heat of the pasta.', 'Italian', 20, 2, '#E86A50', [
    ['pasta', 200, 'g', 'core', 'base'], ['cherry_tomatoes', 300, 'g', 'core', 'sauce'], ['mozzarella', 125, 'g', 'core', 'finish'], ['basil', 1, 'handful', 'support', 'finish'], ['garlic', 1, 'clove', 'support', 'aromatic'], ['oil', 3, 'tbsp', 'support', 'finish'], ['salt', 1, 'tsp', 'support', 'finish'],
  ], [
    ['Halve {cherry_tomatoes*}. Mix with {garlic*}, grated, {oil*} and half of the {salt+}. Leave to turn juicy.', 10],
    ['Cook {pasta*} in water seasoned with the rest of the {salt}. Drain, but not too well.', 'pasta'],
    'Toss the {pasta} with the {cherry_tomatoes}. Tear in {mozzarella*} and {basil*}, and serve at once.',
  ]),
  recipe('margherita', 'Margherita pizza', 'A soft dough you make with a spoon, and a very hot oven.', 'Italian', 100, 3, '#E2492F', [
    ['flour', 350, 'g', 'core', 'thicken'], ['yeast', 2, 'tsp', 'core', 'bind'], ['sugar', 0.5, 'tbsp', 'support', 'bind'], ['oil', 2, 'tbsp', 'support', 'finish'], ['salt', 1.5, 'tsp', 'support', 'finish'], ['canned_tomatoes', 0.5, 'can', 'core', 'sauce'], ['mozzarella', 200, 'g', 'core', 'melt'], ['basil', 1, 'handful', 'support', 'finish'],
  ], [
    ['Stir {yeast*} and {sugar*} into 230 ml of warm water. Leave until it foams.', 5],
    'Mix in {flour*}, half of the {oil+} and most of the {salt+}. Knead for a few minutes until smooth.',
    ['Cover and leave somewhere warm until doubled.', 60],
    'Heat the oven to 250 °C with a tray inside. Crush {canned_tomatoes*} with the rest of the {salt}.',
    'Stretch the dough into two rounds on baking paper. Spread with the sauce and tear over {mozzarella*}.',
    ['Slide onto the hot tray and bake until the edges blister.', 12],
    'Finish with {basil*} and the rest of the {oil}.',
  ]),
  recipe('spinach-ricotta-bake', 'Spinach and ricotta pasta bake', 'Creamy inside, crisp on top.', 'Italian', 45, 4, '#D9C58E', [
    ['pasta', 350, 'g', 'core', 'base'], ['spinach', 300, 'g', 'core', 'side'], ['ricotta', 250, 'g', 'core', 'sauce'], ['canned_tomatoes', 1, 'can', 'core', 'sauce'], ['mozzarella', 150, 'g', 'core', 'melt'], ['garlic', 2, 'clove', 'support', 'aromatic'], ['oil', 2, 'tbsp', 'support', 'fry'], ['salt', 1.5, 'tsp', 'support', 'finish'], ['parmesan', 30, 'g', 'optional', 'finish'],
  ], [
    ['Heat the oven to 200 °C. Boil {pasta*} with half of the {salt+} for 2 minutes less than the packet says.', 8],
    ['Warm {oil*}. Cook {garlic*}, minced, for a moment, then wilt {spinach*} in batches.', 4, stir(1)],
    'Stir in {canned_tomatoes*} and the rest of the {salt}. Fold in the drained {pasta} and spoonfuls of the {ricotta+}.',
    ['Tip into a dish and top with {mozzarella*}. [parmesan|Add {parmesan*}. ]Bake until bubbling and golden.', 22],
  ]),
  recipe('mac-and-cheese', 'Stovetop mac and cheese', 'A proper sauce in the time the pasta takes.', 'American', 25, 3, '#F5B43A', [
    ['pasta', 300, 'g', 'core', 'base'], ['cheddar', 200, 'g', 'core', 'melt'], ['milk', 450, 'ml', 'core', 'liquid'], ['butter', 30, 'g', 'support', 'fry'], ['flour', 25, 'g', 'support', 'thicken'], ['mustard', 1, 'tsp', 'support', 'sauce'], ['salt', 1, 'tsp', 'support', 'finish'], ['paprika', 0.25, 'tsp', 'optional', 'finish'],
  ], [
    ['Cook {pasta*} in water seasoned with half of the {salt+}. Drain.', 'pasta'],
    ['Warm {butter*} and stir in {flour*}. Cook, stirring, without letting it brown.', 2],
    ['Pour in {milk*} a little at a time, whisking. Simmer until it coats a spoon.', 5],
    'Take it off the heat. Stir in {cheddar*}, {mustard*} and the rest of the {salt} until smooth.',
    'Fold in the {pasta}. [paprika|Dust with {paprika*}.]',
  ]),
  recipe('shepherds-pie', 'Shepherd’s pie', 'Lamb, vegetables and a crisp potato top.', 'American', 70, 4, '#C98A45', [
    ['lamb', 500, 'g', 'core', 'main'], ['potato', 5, 'pcs', 'core', 'base'], ['carrot', 2, 'pcs', 'support', 'side'], ['peas', 150, 'g', 'support', 'side'], ['onion', 1, 'pcs', 'support', 'aromatic'], ['tomato_paste', 2, 'tbsp', 'support', 'sauce'], ['stock', 300, 'ml', 'support', 'liquid'], ['thyme', 1, 'tsp', 'support', 'aromatic'], ['butter', 40, 'g', 'support', 'sauce'], ['milk', 80, 'ml', 'support', 'liquid'], ['oil', 1, 'tbsp', 'support', 'fry'], ['salt', 1.5, 'tsp', 'support', 'finish'],
  ], [
    ['Heat the oven to 200 °C. Peel {potato*}, cut into chunks and boil until tender.', 'potato'],
    ['Meanwhile, dice {onion*} and {carrot*}. Cook in {oil*} until soft.', 8, stir(2)],
    ['Add {lamb*} and cook until {lamb.done}.', 'lamb', stir(2)],
    ['Stir in {tomato_paste*}, {thyme*}, {stock*} and half of the {salt+}. Simmer until thick, then add {peas*}.', 12, stir(3)],
    'Mash the {potato} with {butter*}, {milk*} and the rest of the {salt}.',
    ['Spread the mash over the filling and rough it up with a fork. Bake until the peaks brown.', 25],
  ]),
  recipe('ratatouille', 'Ratatouille', 'Cook the vegetables one after another, and it never turns to mush.', 'French', 60, 4, '#B5533C', [
    ['eggplant', 1, 'pcs', 'core', 'side'], ['zucchini', 2, 'pcs', 'core', 'side'], ['bell_pepper', 2, 'pcs', 'core', 'side'], ['onion', 1, 'pcs', 'support', 'aromatic'], ['garlic', 3, 'clove', 'support', 'aromatic'], ['canned_tomatoes', 1, 'can', 'core', 'sauce'], ['thyme', 1, 'tsp', 'support', 'aromatic'], ['oil', 5, 'tbsp', 'support', 'fry'], ['salt', 1.25, 'tsp', 'support', 'finish'], ['basil', 1, 'handful', 'optional', 'finish'],
  ], [
    'Cut {eggplant*}, {zucchini*} and {bell_pepper*} into 2 cm pieces. Slice {onion*}.',
    ['Warm half of the {oil+} over high heat. Brown the {eggplant}, then lift out.', 8, stir(2)],
    ['Do the same with the {zucchini}, using a little more of the {oil}.', 6, stir(2)],
    ['Cook the {onion} and {bell_pepper} in the rest of the {oil} until soft. Add {garlic*}, minced, for the last minute.', 10, stir(2)],
    ['Add {canned_tomatoes*}, {thyme*} and {salt*}. Return the vegetables and simmer gently.', 20, stir(5)],
    'Rest for a few minutes. It’s even better tomorrow. [basil|Finish with {basil*}.]',
  ]),

  // Mains
  recipe('steak-broccoli', 'Beef and broccoli stir-fry', 'High heat, a glossy sauce, and nothing overcooked.', 'East Asian', 20, 2, '#6B4A2F', [
    ['steak', 300, 'g', 'core', 'main'], ['broccoli', 1, 'pcs', 'core', 'side'], ['soy_sauce', 3, 'tbsp', 'core', 'sauce'], ['honey', 1, 'tbsp', 'support', 'sweeten'], ['cornstarch', 1, 'tbsp', 'support', 'thicken'], ['garlic', 3, 'clove', 'support', 'aromatic'], ['ginger', 1, 'tbsp', 'support', 'aromatic'], ['oil', 2, 'tbsp', 'support', 'fry'], ['rice', 150, 'g', 'support', 'side'], ['sesame_seeds', 1, 'tbsp', 'optional', 'finish'],
  ], [
    ['Start cooking {rice*}.', 'rice'],
    'Prepare {steak*}: {steak.prep}. Toss with {cornstarch*} and a third of the {soy_sauce+}.',
    ['Cut {broccoli*} into small florets. Cook in a wide pan with 4 tablespoons of water, covered, until bright green. Lift out and dry the pan.', 3],
    ['Heat {oil*} until shimmering. Cook the {steak} in one layer until {steak.done}.', 'steak', turn(2)],
    ['Add {garlic*}, minced, and {ginger*}, grated, and stir.', 1],
    'Add {honey*}, the rest of the {soy_sauce} and a splash of water. Put the florets back in and toss until glossy. [sesame_seeds|Sprinkle with {sesame_seeds*}. ]Serve with the {rice}.',
  ]),
  { ...recipe('steak-garlic-butter', 'Steak with garlic butter', 'A good crust, cooked the way you like it, with butter spooned over.', 'American', 25, 2, '#7A4632', [
    ['steak', 400, 'g', 'core', 'main'], ['green_beans', 250, 'g', 'support', 'side'], ['butter', 30, 'g', 'support', 'sauce'], ['garlic', 3, 'clove', 'support', 'aromatic'],
    ['oil', 1, 'tbsp', 'support', 'fry'], ['salt', 0.75, 'tsp', 'support', 'finish'], ['pepper', 0.5, 'tsp', 'support', 'finish'], ['thyme', 0.5, 'tsp', 'optional', 'aromatic'], ['lemon', 1, 'pcs', 'optional', 'finish'],
  ], [
    'Pat {steak*} dry: one steak each, about 2.5 cm thick. Rub with {salt*} and {pepper*}. Crush {garlic*}.',
    ['Boil {green_beans*} until bright and just tender. Drain.', 5],
    ['Heat {oil*} in a heavy pan over high heat until it shimmers. Cook the {steak} for <side> minutes on each side for <how>. Thinner steaks need less.', 'steak'],
    ['Turn the heat to low. Add {butter*} and the {garlic}[thyme| with {thyme*}], and keep spooning it over the meat.', 1],
    ['Check the thickest part with a thermometer. For <how>, take it off at <off> °C. It should be <look>. Rest it on a warm plate.', 5],
    'Slice across the grain and pour over what is left in the pan. Serve with the {green_beans}. [lemon|Squeeze over {lemon*}.]',
  ]), steak: true },
  { ...recipe('steak-mushroom', 'Steak with creamy mushroom sauce', 'The sauce is made in the same pan, so nothing is wasted.', 'French', 30, 2, '#8A5A3C', [
    ['steak', 400, 'g', 'core', 'main'], ['mushroom', 250, 'g', 'core', 'sauce'], ['cream', 150, 'ml', 'core', 'sauce'], ['garlic', 2, 'clove', 'support', 'aromatic'],
    ['butter', 20, 'g', 'support', 'fry'], ['oil', 1, 'tbsp', 'support', 'fry'], ['salt', 0.75, 'tsp', 'support', 'finish'], ['pepper', 0.5, 'tsp', 'support', 'finish'],
    ['mustard', 1, 'tsp', 'optional', 'finish'], ['parsley', 1, 'handful', 'optional', 'finish'],
  ], [
    'Prepare {mushroom*}: {mushroom.prep}. Mince {garlic*}. Pat {steak*} dry: one steak each, about 2.5 cm thick. Rub with {salt*} and {pepper*}.',
    ['Heat {oil*} in a heavy pan over high heat until it shimmers. Cook the {steak} for <side> minutes on each side for <how>. Thinner steaks need less.', 'steak'],
    ['Check the thickest part with a thermometer. For <how>, take it off at <off> °C. It should be <look>. Rest it on a warm plate.', 5],
    ['Melt {butter*} in the same pan over medium-high heat. Cook the {mushroom} until {mushroom.done}.', 'mushroom', stir(2)],
    ['Add the {garlic} for a moment, then {cream*}[mustard| and {mustard*}]. Let it bubble until it coats a spoon.', 3, stir(1)],
    'Stir in the juices from the plate. Pour the sauce over the {steak}. [parsley|Scatter with {parsley*}.]',
  ]), steak: true },
  recipe('fish-tacos', 'Fish tacos with lime slaw', 'Crisp, sharp and fast.', 'Mexican', 25, 3, '#F0D9A0', [
    ['white_fish', 3, 'pcs', 'core', 'main'], ['tortillas', 6, 'pcs', 'core', 'base'], ['cabbage', 200, 'g', 'core', 'side'], ['lime', 2, 'pcs', 'core', 'acid'], ['yogurt', 100, 'g', 'support', 'sauce'], ['paprika', 2, 'tsp', 'support', 'aromatic'], ['cumin', 1, 'tsp', 'support', 'aromatic'], ['oil', 2, 'tbsp', 'support', 'fry'], ['salt', 1, 'tsp', 'support', 'finish'], ['avocado', 1, 'pcs', 'optional', 'finish'], ['cilantro', 1, 'handful', 'optional', 'finish'],
  ], [
    'Shred {cabbage*}. Rub with half of the {lime+} and a third of the {salt+} until it softens.',
    'Prepare {white_fish*}: {white_fish.prep}. Rub with {paprika*}, {cumin*} and the rest of the {salt}.',
    ['Warm {oil*} over medium-high heat. Cook the {white_fish}, turning once, until {white_fish.done}.', 'white_fish', turn(5)],
    'Stir the rest of the {lime} into {yogurt*}. Warm {tortillas*} in a dry pan.',
    'Flake the {white_fish} into the {tortillas}. Top with the {cabbage} and sauce. [avocado|Add {avocado*}, sliced. ][cilantro|Finish with {cilantro*}.]',
  ]),
  recipe('baked-fish', 'Baked fish with tomatoes and olives', 'One dish, and the oven does the rest.', 'Greek', 30, 2, '#D9583C', [
    ['white_fish', 2, 'pcs', 'core', 'main'], ['cherry_tomatoes', 300, 'g', 'core', 'side'], ['olives', 60, 'g', 'support', 'finish'], ['garlic', 2, 'clove', 'support', 'aromatic'], ['lemon', 0.5, 'pcs', 'support', 'acid'], ['oregano', 1, 'tsp', 'support', 'finish'], ['oil', 3, 'tbsp', 'support', 'fry'], ['salt', 0.75, 'tsp', 'support', 'finish'], ['bread', 2, 'slice', 'optional', 'side'],
  ], [
    ['Heat the oven to 200 °C. Toss {cherry_tomatoes*}, {garlic*}, sliced, {olives*}, {oregano*} and most of the {oil+} in a baking dish. Roast until the skins split.', 12],
    'Prepare {white_fish*}: {white_fish.prep}. Season with {salt*} and place on top with the rest of the {oil}.',
    ['Bake until {white_fish.done}.', 'white_fish'],
    'Squeeze over {lemon*}. [bread|Serve with {bread*} for the juices.]',
  ]),
  recipe('dill-salmon', 'Mustard dill salmon with green beans', 'A sheet pan dinner with almost no washing up.', 'French', 25, 2, '#F09A74', [
    ['salmon', 2, 'pcs', 'core', 'main'], ['green_beans', 250, 'g', 'core', 'side'], ['mustard', 1, 'tbsp', 'support', 'sauce'], ['honey', 1, 'tbsp', 'support', 'sweeten'], ['dill', 1, 'handful', 'support', 'finish'], ['lemon', 0.5, 'pcs', 'support', 'acid'], ['oil', 2, 'tbsp', 'support', 'fry'], ['salt', 0.75, 'tsp', 'support', 'finish'],
  ], [
    ['Heat the oven to 210 °C. Toss {green_beans*} with {oil*} and half of the {salt+} on a tray. Roast for a head start.', 8],
    'Mix {mustard*}, {honey*} and most of the {dill+}, chopped.',
    'Prepare {salmon*}: {salmon.prep}. Season with the rest of the {salt} and spread with the mustard mix.',
    ['Make room on the tray for the {salmon}. Roast until {salmon.done}.', 10],
    'Squeeze over {lemon*} and scatter with the rest of the {dill}.',
  ]),
  recipe('rosemary-chicken', 'Rosemary chicken and potatoes', 'Everything browns in one tray.', 'French', 60, 3, '#D9A04E', [
    ['chicken', 600, 'g', 'core', 'main'], ['potato', 4, 'pcs', 'core', 'side'], ['onion', 1, 'pcs', 'support', 'side'], ['garlic', 6, 'clove', 'support', 'aromatic'], ['rosemary', 2, 'tsp', 'support', 'aromatic'], ['lemon', 1, 'pcs', 'support', 'acid'], ['oil', 4, 'tbsp', 'support', 'fry'], ['salt', 1.5, 'tsp', 'support', 'finish'], ['pepper', 0.5, 'tsp', 'support', 'finish'],
  ], [
    'Heat the oven to 210 °C. Cut {potato*} into 2 cm chunks and {onion*} into wedges.',
    ['Toss both with half of the {oil+}, half of the {salt+} and {garlic*}, whole. Roast for a head start.', 25],
    'Prepare {chicken*}: {chicken.prep}. Mix with {rosemary*}, {pepper*} and the rest of the {oil} and {salt}.',
    ['Add to the tray and roast until {chicken.done}.', 22],
    'Squeeze over {lemon*} and toss in the tray juices.',
  ]),
  recipe('butter-chicken', 'Butter chicken', 'Mild, creamy and better than delivery.', 'Indian', 45, 4, '#E07A2F', [
    ['chicken', 600, 'g', 'core', 'main'], ['yogurt', 120, 'g', 'support', 'sauce'], ['garam_masala', 3, 'tsp', 'core', 'aromatic'], ['turmeric', 0.5, 'tsp', 'support', 'aromatic'], ['garlic', 4, 'clove', 'support', 'aromatic'], ['ginger', 1, 'tbsp', 'support', 'aromatic'], ['onion', 1, 'pcs', 'support', 'aromatic'], ['canned_tomatoes', 1, 'can', 'core', 'sauce'], ['cream', 150, 'ml', 'core', 'sauce'], ['butter', 40, 'g', 'support', 'sauce'], ['oil', 1, 'tbsp', 'support', 'fry'], ['salt', 1.25, 'tsp', 'support', 'finish'], ['rice', 300, 'g', 'support', 'side'],
  ], [
    ['Mix {yogurt*} with half of the {garam_masala+}, {turmeric*} and half of the {salt+}. Coat {chicken*} and leave while you cook the sauce.', 10],
    ['Warm half of the {butter+} with {oil*}. Cook {onion*}, chopped, until golden.', 8, stir(2)],
    ['Add {garlic*}, minced, {ginger*}, grated, and the rest of the {garam_masala}.', 1],
    ['Add {canned_tomatoes*} and the rest of the {salt}. Simmer until thick, then blend smooth if you like.', 10, stir(3)],
    ['Start cooking {rice*}. Add the {chicken} to the sauce and simmer until cooked all the way through.', 12, stir(3)],
    'Stir in {cream*} and the rest of the {butter}. Serve with the {rice}.',
  ]),
  recipe('spinach-dal', 'Spinach dal', 'Red lentils, turmeric and a sizzling spoon of spices.', 'Indian', 35, 4, '#E3A02F', [
    ['lentils', 250, 'g', 'core', 'base'], ['spinach', 150, 'g', 'support', 'finish'], ['turmeric', 1, 'tsp', 'support', 'aromatic'], ['cumin', 2, 'tsp', 'support', 'aromatic'], ['garlic', 4, 'clove', 'support', 'aromatic'], ['tomato', 2, 'pcs', 'support', 'side'], ['butter', 30, 'g', 'support', 'fry'], ['salt', 1, 'tsp', 'support', 'finish'], ['lemon', 0.5, 'pcs', 'support', 'acid'], ['chili_flakes', 0.5, 'tsp', 'optional', 'aromatic'], ['rice', 250, 'g', 'optional', 'side'],
  ], [
    ['Prepare {lentils*}: {lentils.prep}. Simmer with {turmeric*} and 900 ml of water until {lentils.done}.', 'lentils', stir(5)],
    ['Chop {tomato*}. Add with {salt*} and cook until soft and collapsed.', 6, stir(2)],
    'Stir in {spinach*} until wilted.',
    ['Melt {butter*} in a small pan. Fry {garlic*}, sliced, and {cumin*} until golden. [chili_flakes|Add {chili_flakes*}.]', 2],
    'Pour it over the lentils and stir in {lemon*}. [rice|Serve with {rice*}.]',
  ]),
  recipe('aloo-gobi', 'Aloo gobi', 'Potato and cauliflower, dry-spiced and golden.', 'Indian', 40, 3, '#E8B93C', [
    ['potato', 3, 'pcs', 'core', 'main'], ['cauliflower', 1, 'pcs', 'core', 'main'], ['onion', 1, 'pcs', 'support', 'aromatic'], ['ginger', 1, 'tbsp', 'support', 'aromatic'], ['turmeric', 1, 'tsp', 'support', 'aromatic'], ['ground_coriander', 2, 'tsp', 'support', 'aromatic'], ['cumin', 1, 'tsp', 'support', 'aromatic'], ['oil', 4, 'tbsp', 'support', 'fry'], ['salt', 1.25, 'tsp', 'support', 'finish'], ['cilantro', 1, 'handful', 'optional', 'finish'],
  ], [
    'Cut {potato*} into 2 cm cubes and {cauliflower*} into florets.',
    ['Warm {oil*} and fry the {potato} until the edges brown.', 8, stir(2)],
    ['Add {onion*}, sliced, {ginger*}, grated, {turmeric*}, {ground_coriander*} and {cumin*}. Stir until the onion softens.', 5, stir(1)],
    ['Add the florets, {salt*} and 80 ml of water. Cover and cook until everything is tender.', 15, stir(5)],
    ['Uncover and let it dry out and catch a little.', 4],
    '[cilantro|Scatter with {cilantro*}. ]Serve hot.',
  ]),

  // Soups
  recipe('pumpkin-soup', 'Roast pumpkin soup', 'Roasting first is what makes it taste of something.', 'French', 50, 4, '#EE8E2E', [
    ['pumpkin', 900, 'g', 'core', 'main'], ['onion', 1, 'pcs', 'support', 'side'], ['garlic', 4, 'clove', 'support', 'aromatic'], ['ginger', 1, 'tbsp', 'support', 'aromatic'], ['coconut_milk', 200, 'ml', 'support', 'sauce'], ['stock', 700, 'ml', 'support', 'liquid'], ['oil', 3, 'tbsp', 'support', 'fry'], ['salt', 1, 'tsp', 'support', 'finish'], ['bread', 4, 'slice', 'optional', 'side'],
  ], [
    'Heat the oven to 210 °C. Peel {pumpkin*} and cut into chunks. Cut {onion*} into wedges.',
    ['Toss both on a tray with {garlic*}, whole, {oil*} and half of the {salt+}. Roast until soft and browned.', 30],
    ['Tip into a pot with {stock*}, {ginger*}, grated, and the rest of the {salt}. Simmer.', 5],
    'Add most of the {coconut_milk+} and blend until smooth. Swirl in the rest. [bread|Serve with {bread*}.]',
  ]),
  recipe('minestrone', 'Minestrone', 'Whatever vegetables you have, in the right order.', 'Italian', 45, 4, '#D9583C', [
    ['white_beans', 1, 'can', 'core', 'main'], ['pasta', 100, 'g', 'support', 'base'], ['carrot', 2, 'pcs', 'core', 'side'], ['celery', 2, 'pcs', 'core', 'side'], ['onion', 1, 'pcs', 'support', 'aromatic'], ['green_beans', 150, 'g', 'support', 'side'], ['canned_tomatoes', 1, 'can', 'core', 'sauce'], ['stock', 1000, 'ml', 'support', 'liquid'], ['garlic', 2, 'clove', 'support', 'aromatic'], ['oil', 3, 'tbsp', 'support', 'fry'], ['salt', 1, 'tsp', 'support', 'finish'], ['parmesan', 30, 'g', 'optional', 'finish'],
  ], [
    ['Dice {onion*}, {carrot*} and {celery*}. Cook gently in {oil*} until soft and sweet.', 12, stir(3)],
    ['Add {garlic*}, minced, and stir.', 1],
    ['Add {canned_tomatoes*}, {stock*} and {salt*}. Simmer.', 12, stir(5)],
    ['Add {pasta*} and {green_beans*}, cut short. Cook until the {pasta} is just tender.', 'pasta'],
    ['Stir in {white_beans*}, drained, and warm through.', 3],
    'Rest for a few minutes before serving. [parmesan|Grate over {parmesan*}.]',
  ]),
  recipe('chicken-corn-soup', 'Chicken and sweetcorn soup', 'Silky, gentle and quick.', 'East Asian', 25, 3, '#F0D36B', [
    ['chicken', 300, 'g', 'core', 'main'], ['sweetcorn', 300, 'g', 'core', 'side'], ['stock', 1000, 'ml', 'core', 'liquid'], ['ginger', 1, 'tbsp', 'support', 'aromatic'], ['cornstarch', 2, 'tbsp', 'support', 'thicken'], ['egg', 2, 'pcs', 'support', 'side'], ['soy_sauce', 1, 'tbsp', 'support', 'sauce'], ['spring_onion', 2, 'pcs', 'optional', 'finish'],
  ], [
    ['Bring {stock*} and {ginger*}, grated, to a simmer. Add {chicken*}, cut small, and cook all the way through.', 'chicken'],
    ['Add {sweetcorn*}, half of it crushed.', 4],
    ['Mix {cornstarch*} with a little cold water. Stir in and simmer until the soup thickens.', 2],
    'Beat {egg*}. Stir the soup in one direction and trickle it in, so it sets in ribbons.',
    'Season with {soy_sauce*}. [spring_onion|Scatter with {spring_onion*}, sliced.]',
  ]),

  // Sweet
  recipe('banana-bread', 'Banana bread', 'The blacker the bananas, the better.', 'American', 75, 8, '#C98A45', [
    ['banana', 3, 'pcs', 'core', 'base'], ['flour', 220, 'g', 'core', 'base'], ['brown_sugar', 120, 'g', 'support', 'sweeten'], ['butter', 90, 'g', 'support', 'liquid'], ['egg', 2, 'pcs', 'core', 'bind'], ['baking_soda', 1, 'tsp', 'core', 'bind'], ['cinnamon', 1, 'tsp', 'support', 'aromatic'], ['salt', 0.5, 'tsp', 'support', 'finish'], ['walnuts', 70, 'g', 'optional', 'finish'],
  ], [
    'Heat the oven to 175 °C. Line a loaf tin with baking paper.',
    'Mash {banana*}. Whisk in {butter*}, melted, {brown_sugar*} and {egg*}.',
    'Fold in {flour*}, {baking_soda*}, {cinnamon*} and {salt*} until just combined. [walnuts|Stir in {walnuts*}, chopped.]',
    ['Bake until a skewer comes out clean. Cover with foil if the top gets dark.', 55],
    ['Cool in the tin before slicing.', 10],
  ]),
  recipe('chocolate-cookies', 'Chocolate chunk cookies', 'Crisp edge, soft middle. Chilling the dough is not optional.', 'American', 60, 8, '#8A5A2E', [
    ['butter', 120, 'g', 'core', 'base'], ['brown_sugar', 150, 'g', 'core', 'sweeten'], ['egg', 1, 'pcs', 'core', 'custard'], ['flour', 190, 'g', 'core', 'thicken'], ['baking_soda', 0.5, 'tsp', 'core', 'bind'], ['vanilla_sugar', 1, 'tbsp', 'support', 'finish'], ['chocolate', 150, 'g', 'core', 'finish'], ['salt', 0.5, 'tsp', 'support', 'finish'],
  ], [
    'Melt {butter*} and let it cool a little. Beat with {brown_sugar*} and {vanilla_sugar*}.',
    'Beat in {egg*}. Stir in {flour*}, {baking_soda*} and {salt*}, then {chocolate*}, chopped.',
    ['Chill the dough until firm.', 30],
    'Heat the oven to 180 °C. Roll into 16 balls and space them out on lined trays.',
    ['Bake until the edges are set and the middles still look soft.', 11],
    ['Leave on the tray to firm up.', 5],
  ]),
  recipe('brownies', 'Fudgy brownies', 'One bowl, one tin, no mixer.', 'American', 45, 9, '#4A2C1A', [
    ['chocolate', 150, 'g', 'core', 'base'], ['butter', 120, 'g', 'core', 'base'], ['brown_sugar', 200, 'g', 'core', 'sweeten'], ['egg', 3, 'pcs', 'core', 'custard'], ['flour', 70, 'g', 'support', 'thicken'], ['cocoa', 3, 'tbsp', 'support', 'finish'], ['salt', 0.5, 'tsp', 'support', 'finish'], ['walnuts', 60, 'g', 'optional', 'finish'],
  ], [
    'Heat the oven to 175 °C. Line a 20 cm square tin.',
    ['Melt {chocolate*} and {butter*} over low heat, stirring.', 4],
    'Off the heat, whisk in {brown_sugar*}, then {egg*} one at a time until glossy.',
    'Fold in {flour*}, {cocoa*} and {salt*}. [walnuts|Stir in {walnuts*}.]',
    ['Bake until the top is set but a skewer comes out with moist crumbs.', 25],
    'Cool completely before cutting. This is what makes them fudgy.',
  ]),
  recipe('rice-pudding', 'Creamy rice pudding', 'Stir now and then, and let it take its time.', 'Middle Eastern', 45, 4, '#F4EBD3', [
    ['rice', 120, 'g', 'core', 'base'], ['milk', 1000, 'ml', 'core', 'base'], ['sugar', 5, 'tbsp', 'support', 'sweeten'], ['vanilla_sugar', 1, 'tbsp', 'support', 'finish'], ['cinnamon', 0.5, 'tsp', 'support', 'finish'], ['raisins', 40, 'g', 'optional', 'finish'], ['almonds', 30, 'g', 'optional', 'finish'],
  ], [
    ['Rinse {rice*}. Boil it in just enough water to cover until the water is almost gone.', 8],
    ['Add {milk*} and simmer on low, stirring often, until thick and creamy.', 32, stir(4)],
    'Stir in {sugar*} and {vanilla_sugar*}. [raisins|Add {raisins*}.]',
    'Spoon into bowls and dust with {cinnamon*}. [almonds|Top with {almonds*}. ]Serve warm or cold.',
  ]),
  recipe('overnight-oats', 'Strawberry overnight oats', 'Made in two minutes tonight, ready tomorrow.', 'American', 5, 1, '#F2A7B0', [
    ['oats', 50, 'g', 'core', 'main'], ['milk', 120, 'ml', 'core', 'liquid'], ['yogurt', 60, 'g', 'support', 'finish'], ['honey', 1, 'tbsp', 'support', 'sweeten'], ['strawberry', 80, 'g', 'core', 'finish'], ['almonds', 15, 'g', 'optional', 'finish'],
  ], [
    'Stir {oats*}, {milk*}, {yogurt*} and {honey*} together in a jar.',
    'Cover and leave in the fridge overnight, or for at least 4 hours.',
    'Slice {strawberry*} over the top. [almonds|Add {almonds*} for crunch.]',
  ]),
  recipe('mango-lassi', 'Mango lassi', 'Thick, cold and barely sweet.', 'Indian', 5, 2, '#F7B733', [
    ['mango', 1, 'pcs', 'core', 'base'], ['yogurt', 250, 'g', 'core', 'base'], ['milk', 100, 'ml', 'support', 'liquid'], ['honey', 1, 'tbsp', 'support', 'sweeten'], ['cardamom', 0.25, 'tsp', 'optional', 'aromatic'],
  ], [
    'Peel {mango*} and cut the flesh from the stone.',
    ['Blend with {yogurt*}, {milk*} and {honey*} until smooth. [cardamom|Add {cardamom*}.]', 1],
    'Pour over ice and drink right away.',
  ]),
  recipe('stuffed-dates', 'Cream cheese stuffed dates', 'Three ingredients, gone in a minute.', 'Middle Eastern', 10, 4, '#7A4B2A', [
    ['dates', 12, 'pcs', 'core', 'base'], ['cream_cheese', 100, 'g', 'core', 'main'], ['walnuts', 30, 'g', 'support', 'finish'], ['cinnamon', 0.25, 'tsp', 'optional', 'finish'],
  ], [
    'Slit {dates*} along one side and take out the stones.',
    'Fill each with a little of the {cream_cheese+} and press in some of the {walnuts+}.',
    'Chill until firm. [cinnamon|Dust with {cinnamon*} before serving.]',
  ]),
  // Soups, stews and one-pot dinners
  recipe('molokhia-chicken', 'Molokhia with chicken', 'Silky green soup with a hit of fried garlic and coriander, over rice.', 'Middle Eastern', 50, 4, '#4F8F3A', [
    ['molokhia', 400, 'g', 'core', 'main'], ['chicken', 500, 'g', 'core', 'main'], ['chicken_stock', 900, 'ml', 'core', 'liquid'], ['garlic', 8, 'clove', 'core', 'aromatic'], ['ground_coriander', 1, 'tbsp', 'core', 'aromatic'], ['butter', 30, 'g', 'support', 'fry'], ['bay_leaf', 1, 'pcs', 'optional', 'aromatic'], ['salt', 0.75, 'tsp', 'support', 'finish'], ['rice', 250, 'g', 'support', 'side'], ['lemon', 1, 'pcs', 'optional', 'acid'],
  ], [
    ['Bring {chicken_stock*} to a simmer with {chicken*}, cut into pieces,[bay_leaf| {bay_leaf*},] and {salt*}. Cook gently until the {chicken} has no pink left.', 25],
    ['Meanwhile, cook {rice*}.', 'rice'],
    ['Lift out the {chicken}. Stir {molokhia*}, finely chopped, into the hot broth and warm it through. Don’t let it boil, or it separates.', 5, stir(1)],
    ['Mince {garlic*}. Fry it in {butter*} until golden, then add {ground_coriander*} for the last seconds.', 2, stir(1)],
    'Tip the garlic into the soup while it sizzles. Serve with the {chicken} and the {rice}.[lemon| Squeeze over {lemon*}.]',
  ]),
  recipe('chicken-noodle-soup', 'Chicken noodle soup', 'What you want when it rains, or when you have a cold.', 'American', 35, 4, '#F0CF7A', [
    ['chicken', 400, 'g', 'core', 'main'], ['noodles', 150, 'g', 'core', 'base'], ['chicken_stock', 1500, 'ml', 'core', 'liquid'], ['carrot', 3, 'pcs', 'core', 'side'], ['celery', 2, 'pcs', 'support', 'side'], ['onion', 1, 'pcs', 'support', 'aromatic'], ['garlic', 2, 'clove', 'support', 'aromatic'], ['oil', 1, 'tbsp', 'support', 'fry'], ['thyme', 0.5, 'tsp', 'optional', 'aromatic'], ['salt', 0.5, 'tsp', 'support', 'finish'], ['parsley', 1, 'handful', 'optional', 'finish'],
  ], [
    'Chop {onion*}, {carrot*} and {celery*}. Mince {garlic*}.',
    ['Warm {oil*} in a large pot. Cook the vegetables until they start to soften.', 6, stir(2)],
    ['Add {chicken_stock*}, {chicken*}, {salt*}[thyme| and {thyme*}]. Simmer until the {chicken} has no pink left.', 15],
    'Lift out the {chicken} and pull it into shreds with two forks.',
    ['Add {noodles*} to the pot and cook until tender.', 'noodles'],
    'Return the {chicken}. [parsley|Scatter with {parsley*}. ]Taste for salt.',
  ]),
  recipe('kale-bean-soup', 'Kale and white bean soup', 'Thrifty and thick, and even better tomorrow.', 'Italian', 35, 4, '#7FA85B', [
    ['kale', 200, 'g', 'core', 'side'], ['white_beans', 2, 'can', 'core', 'main'], ['stock', 1000, 'ml', 'core', 'liquid'], ['onion', 1, 'pcs', 'support', 'aromatic'], ['carrot', 2, 'pcs', 'support', 'side'], ['garlic', 3, 'clove', 'support', 'aromatic'], ['tomato_paste', 1, 'tbsp', 'support', 'sauce'], ['oil', 2, 'tbsp', 'support', 'fry'], ['salt', 0.5, 'tsp', 'support', 'finish'], ['chili_flakes', 0.25, 'tsp', 'optional', 'finish'], ['parmesan', 30, 'g', 'optional', 'finish'],
  ], [
    'Chop {onion*} and {carrot*}. Mince {garlic*}. Strip {kale*} off its stems and slice it.',
    ['Warm {oil*} and cook the {onion} and {carrot} until soft.', 8, stir(2)],
    ['Stir in the {garlic} and {tomato_paste*}. Cook until it darkens.', 2, stir(1)],
    ['Add {white_beans*}, drained, {stock*} and {salt*}. Simmer, then crush some of the beans against the pot.', 10],
    ['Add the {kale} and cook until tender.', 6],
    'Ladle into bowls. [chili_flakes|Sprinkle with {chili_flakes*}. ][parmesan|Grate over {parmesan*}.]',
  ]),
  recipe('tomato-soup', 'Roast tomato soup', 'Roasting does the seasoning for you.', 'American', 50, 4, '#E2492F', [
    ['tomato', 10, 'pcs', 'core', 'main'], ['onion', 1, 'pcs', 'core', 'aromatic'], ['garlic', 6, 'clove', 'core', 'aromatic'], ['oil', 3, 'tbsp', 'support', 'fry'], ['stock', 500, 'ml', 'support', 'liquid'], ['salt', 1, 'tsp', 'support', 'finish'], ['cream', 80, 'ml', 'optional', 'finish'], ['basil', 1, 'handful', 'optional', 'finish'], ['bread', 4, 'slice', 'optional', 'side'],
  ], [
    'Heat the oven to 210 °C. Halve {tomato*} and cut {onion*} into wedges.',
    ['Spread them on a tray with {garlic*}, unpeeled, {oil*} and {salt*}. Roast until the edges darken.', 35],
    'Squeeze the {garlic} out of its skin. Blend everything with {stock*} until smooth.',
    ['Warm it through in a pot. [cream|Stir in {cream*}.]', 4, stir(2)],
    '[basil|Tear over {basil*}. ]Serve hot[bread| with {bread*}, toasted].',
  ]),
  recipe('beef-stew', 'Beef stew', 'Ten minutes of work, and the pot does the rest.', 'French', 150, 4, '#8A4B22', [
    ['steak', 700, 'g', 'core', 'main'], ['potato', 3, 'pcs', 'core', 'side'], ['carrot', 3, 'pcs', 'core', 'side'], ['onion', 1, 'pcs', 'support', 'aromatic'], ['garlic', 3, 'clove', 'support', 'aromatic'], ['flour', 20, 'g', 'support', 'thicken'], ['tomato_paste', 2, 'tbsp', 'support', 'sauce'], ['beef_stock', 800, 'ml', 'core', 'liquid'], ['mustard', 1, 'tbsp', 'optional', 'finish'], ['bay_leaf', 2, 'pcs', 'optional', 'aromatic'], ['oil', 2, 'tbsp', 'support', 'fry'], ['salt', 1, 'tsp', 'support', 'finish'],
  ], [
    'Cut {steak*} into 3 cm cubes. Choose a cut for stewing, such as chuck. Toss with {salt*} and {flour*}.',
    ['Heat {oil*} in a heavy pot. Brown the meat in two rounds, so it fries instead of steaming.', 10, turn(5)],
    ['Chop {onion*} and mince {garlic*}. Cook them in the same pot until soft, then stir in {tomato_paste*}.', 6, stir(2)],
    ['Return the meat with {beef_stock*}[bay_leaf| and {bay_leaf*}]. Cover and simmer very gently.', 80, stir(20)],
    ['Cut {potato*} and {carrot*} into chunks. Add them and cook until everything is tender.', 35, stir(15)],
    '[mustard|Stir in {mustard*}. ]Rest for a few minutes and taste for salt.',
  ]),
  recipe('chili', 'Beef and bean chili', 'Smoky and thick. Make it a day early if you can.', 'Mexican', 50, 4, '#A93A22', [
    ['beef', 500, 'g', 'core', 'main'], ['beans', 2, 'can', 'core', 'main'], ['canned_tomatoes', 2, 'can', 'core', 'sauce'], ['onion', 1, 'pcs', 'support', 'aromatic'], ['bell_pepper', 1, 'pcs', 'support', 'side'], ['garlic', 3, 'clove', 'support', 'aromatic'], ['cumin', 2, 'tsp', 'support', 'aromatic'], ['paprika', 2, 'tsp', 'support', 'aromatic'], ['cayenne', 0.5, 'tsp', 'optional', 'aromatic'], ['cocoa', 1, 'tsp', 'optional', 'finish'], ['oil', 1, 'tbsp', 'support', 'fry'], ['salt', 1, 'tsp', 'support', 'finish'], ['sour_cream', 100, 'g', 'optional', 'finish'], ['rice', 250, 'g', 'optional', 'side'],
  ], [
    'Chop {onion*} and {bell_pepper*}. Mince {garlic*}.',
    ['Heat {oil*} in a large pot. Cook {beef*} until {beef.done}.', 'beef', stir(2)],
    ['Add the {onion}, {bell_pepper} and {garlic}. Cook until soft.', 6, stir(2)],
    ['Stir in {cumin*}, {paprika*}[cayenne|, {cayenne*}] and {salt*} until fragrant.', 1],
    ['Add {canned_tomatoes*} and {beans*}, drained. [cocoa|Stir in {cocoa*}. ]Simmer until thick.', 25, stir(5)],
    '[rice|Serve over {rice*}, cooked. ]Taste for salt.[sour_cream| Spoon over {sour_cream*}.]',
  ]),
  recipe('chickpea-tagine', 'Vegetable and chickpea tagine', 'Sweet, warm spices and a pot of vegetables that looks after itself.', 'Middle Eastern', 45, 4, '#D98A3D', [
    ['chickpeas', 2, 'can', 'core', 'main'], ['sweet_potato', 2, 'pcs', 'core', 'side'], ['carrot', 3, 'pcs', 'core', 'side'], ['canned_tomatoes', 1, 'can', 'core', 'sauce'], ['onion', 1, 'pcs', 'support', 'aromatic'], ['garlic', 3, 'clove', 'support', 'aromatic'], ['cumin', 2, 'tsp', 'support', 'aromatic'], ['cinnamon', 1, 'tsp', 'support', 'aromatic'], ['turmeric', 0.5, 'tsp', 'support', 'aromatic'], ['raisins', 50, 'g', 'support', 'sweeten'], ['oil', 2, 'tbsp', 'support', 'fry'], ['salt', 1, 'tsp', 'support', 'finish'], ['couscous', 250, 'g', 'support', 'side'], ['almonds', 30, 'g', 'optional', 'finish'],
  ], [
    'Slice {onion*} and mince {garlic*}. Peel {sweet_potato*} and {carrot*} and cut into chunks.',
    ['Warm {oil*} in a wide pot and cook the {onion} until golden.', 8, stir(2)],
    ['Stir in the {garlic}, {cumin*}, {cinnamon*} and {turmeric*}.', 1],
    ['Add the vegetables, {canned_tomatoes*}, {chickpeas*}, drained, {raisins*}, {salt*} and 200 ml of water. Cover and simmer until tender.', 25, stir(10)],
    ['Meanwhile, cover {couscous*} with 350 ml of just-boiled water. Leave to swell, then fluff.', 'couscous'],
    'Pile the vegetables on the {couscous}.[almonds| Scatter with {almonds*}.]',
  ]),
  recipe('shrimp-curry', 'Coconut shrimp curry', 'Bright, creamy and done before the rice is.', 'Indian', 25, 3, '#F2B04B', [
    ['shrimp', 400, 'g', 'core', 'main'], ['coconut_milk', 1, 'can', 'core', 'sauce'], ['tomato', 2, 'pcs', 'support', 'sauce'], ['onion', 1, 'pcs', 'support', 'aromatic'], ['garlic', 3, 'clove', 'support', 'aromatic'], ['ginger', 1, 'tbsp', 'support', 'aromatic'], ['curry_powder', 1, 'tbsp', 'core', 'aromatic'], ['lime', 1, 'pcs', 'support', 'acid'], ['oil', 1, 'tbsp', 'support', 'fry'], ['salt', 0.75, 'tsp', 'support', 'finish'], ['rice', 200, 'g', 'support', 'side'], ['cilantro', 1, 'handful', 'optional', 'finish'],
  ], [
    ['Cook {rice*}.', 'rice'],
    'Meanwhile, chop {onion*} and {tomato*}. Mince {garlic*} and grate {ginger*}. Prepare {shrimp*}: {shrimp.prep}.',
    ['Warm {oil*} and cook the {onion} until soft.', 6, stir(2)],
    ['Stir in the {garlic}, {ginger} and {curry_powder*} until fragrant.', 1],
    ['Add the {tomato}, {coconut_milk*} and {salt*}. Simmer until slightly thicker.', 6, stir(2)],
    ['Add the {shrimp} and cook until {shrimp.done}.', 'shrimp'],
    'Stir in {lime*}. Spoon over the {rice}.[cilantro| Scatter with {cilantro*}.]',
  ]),

  // Chicken, beef and fish
  recipe('tuscan-chicken', 'Creamy chicken with spinach and tomatoes', 'One pan, and a sauce you’ll want bread for.', 'Italian', 30, 3, '#F0D9A8', [
    ['chicken', 500, 'g', 'core', 'main'], ['cream', 200, 'ml', 'core', 'sauce'], ['spinach', 120, 'g', 'core', 'side'], ['cherry_tomatoes', 200, 'g', 'core', 'side'], ['garlic', 4, 'clove', 'support', 'aromatic'], ['parmesan', 40, 'g', 'support', 'finish'], ['oregano', 1, 'tsp', 'support', 'aromatic'], ['oil', 1, 'tbsp', 'support', 'fry'], ['salt', 0.75, 'tsp', 'support', 'finish'], ['bread', 3, 'slice', 'optional', 'side'],
  ], [
    'Prepare {chicken*}: {chicken.prep}. Season with {salt*} and {oregano*}. Halve {cherry_tomatoes*} and mince {garlic*}.',
    ['Heat {oil*} in a wide pan. Cook the {chicken} until {chicken.done}. Lift out.', 'chicken', turn(4)],
    ['Cook the {cherry_tomatoes} and {garlic} in the same pan until the tomatoes slump.', 4, stir(1)],
    ['Pour in {cream*} and let it bubble until it coats a spoon.', 4, stir(1)],
    ['Add {spinach*} by the handful until wilted, then stir in {parmesan*}.', 2, stir(1)],
    'Return the {chicken} and turn it in the sauce.[bread| Serve with {bread*}.]',
  ]),
  recipe('crispy-chicken-bake', 'Crispy chicken with tomato and mozzarella', 'All the crunch, without a pan of hot oil.', 'Italian', 40, 4, '#D9602B', [
    ['chicken', 600, 'g', 'core', 'main'], ['breadcrumbs', 80, 'g', 'core', 'finish'], ['parmesan', 40, 'g', 'support', 'finish'], ['egg', 1, 'pcs', 'support', 'bind'], ['canned_tomatoes', 1, 'can', 'core', 'sauce'], ['garlic', 2, 'clove', 'support', 'aromatic'], ['mozzarella', 125, 'g', 'core', 'melt'], ['oil', 3, 'tbsp', 'support', 'fry'], ['salt', 0.75, 'tsp', 'support', 'finish'], ['basil', 1, 'handful', 'optional', 'finish'],
  ], [
    'Heat the oven to 210 °C. Slice {chicken*} into thin cutlets and season with {salt*}.',
    'Beat {egg*} in one dish. Mix {breadcrumbs*}, {parmesan*} and 2 spoonfuls of the {oil+} in another. Coat the {chicken} in both.',
    ['Bake on a lined tray, turning once, until golden.', 18, turn(9)],
    ['Meanwhile, mince {garlic*}. Simmer it with {canned_tomatoes*} and the rest of the {oil} until thick.', 12, stir(3)],
    ['Spoon the sauce over the {chicken} and lay {mozzarella*} on top. Bake until it bubbles and the {chicken} has no pink left.', 7],
    '[basil|Tear over {basil*}. ]Serve hot.',
  ]),
  recipe('sesame-chicken', 'Sticky sesame chicken', 'Crisp edges, glossy sauce, and quicker than ordering in.', 'East Asian', 25, 3, '#B8622B', [
    ['chicken', 500, 'g', 'core', 'main'], ['cornstarch', 3, 'tbsp', 'support', 'thicken'], ['soy_sauce', 4, 'tbsp', 'core', 'sauce'], ['honey', 3, 'tbsp', 'core', 'sweeten'], ['vinegar', 1, 'tbsp', 'support', 'acid'], ['sesame_oil', 1, 'tbsp', 'support', 'finish'], ['garlic', 3, 'clove', 'support', 'aromatic'], ['ginger', 1, 'tsp', 'support', 'aromatic'], ['oil', 2, 'tbsp', 'support', 'fry'], ['sesame_seeds', 1, 'tbsp', 'optional', 'finish'], ['rice', 200, 'g', 'support', 'side'], ['spring_onion', 2, 'pcs', 'optional', 'finish'],
  ], [
    ['Cook {rice*}.', 'rice'],
    'Meanwhile, prepare {chicken*}: {chicken.prep}. Toss with {cornstarch*}.',
    'Whisk {soy_sauce*}, {honey*}, {vinegar*} and {sesame_oil*}. Mince {garlic*} and grate {ginger*} into it.',
    ['Heat {oil*} in a wide pan over high heat. Cook the {chicken} until {chicken.done}.', 'chicken', turn(4)],
    ['Pour in the sauce and let it bubble until it clings.', 2, stir(1)],
    'Spoon over the {rice}. [sesame_seeds|Scatter with {sesame_seeds*}. ][spring_onion|Top with {spring_onion*}, sliced.]',
  ]),
  recipe('chicken-fajitas', 'Sheet-pan chicken fajitas', 'One tray, a pile of tortillas, and everyone builds their own.', 'Mexican', 35, 4, '#E58A2B', [
    ['chicken', 500, 'g', 'core', 'main'], ['bell_pepper', 3, 'pcs', 'core', 'side'], ['onion', 2, 'pcs', 'core', 'side'], ['tortillas', 8, 'pcs', 'core', 'base'], ['paprika', 2, 'tsp', 'support', 'aromatic'], ['cumin', 1, 'tsp', 'support', 'aromatic'], ['garlic_powder', 0.5, 'tsp', 'optional', 'aromatic'], ['lime', 1, 'pcs', 'support', 'acid'], ['oil', 2, 'tbsp', 'support', 'fry'], ['salt', 1, 'tsp', 'support', 'finish'], ['sour_cream', 120, 'g', 'optional', 'finish'], ['cilantro', 1, 'handful', 'optional', 'finish'],
  ], [
    'Heat the oven to 220 °C. Slice {chicken*}, {bell_pepper*} and {onion*} into strips.',
    ['Toss them on a large tray with {oil*}, {paprika*}, {cumin*}[garlic_powder|, {garlic_powder*}] and {salt*}. Roast until the edges char and the {chicken} has no pink left.', 22, stir(11)],
    ['Warm {tortillas*} in the oven, wrapped in foil.', 4],
    'Squeeze {lime*} over the tray. Fill the tortillas[sour_cream| and add {sour_cream*}].[cilantro| Scatter with {cilantro*}.]',
  ]),
  recipe('yogurt-roast-chicken', 'Yogurt roast chicken with lemon', 'The yogurt browns into a crust and keeps the meat juicy.', 'Middle Eastern', 60, 4, '#E3A94F', [
    ['chicken', 800, 'g', 'core', 'main'], ['yogurt', 150, 'g', 'core', 'sauce'], ['lemon', 1, 'pcs', 'core', 'acid'], ['garlic', 4, 'clove', 'support', 'aromatic'], ['paprika', 2, 'tsp', 'support', 'aromatic'], ['cumin', 1, 'tsp', 'support', 'aromatic'], ['potato', 4, 'pcs', 'core', 'side'], ['oil', 3, 'tbsp', 'support', 'fry'], ['salt', 1.5, 'tsp', 'support', 'finish'], ['mint', 1, 'handful', 'optional', 'finish'],
  ], [
    ['Mince {garlic*}. Mix with {yogurt*}, {lemon*}, {paprika*}, {cumin*} and two thirds of the {salt+}. Rub over {chicken*} and leave in the fridge.', 15],
    'Heat the oven to 210 °C. Cut {potato*} into wedges and toss with {oil*} and the rest of the {salt} on a large tray.',
    ['Lay the {chicken} on top. Roast until it is deep golden and has no pink left.', 40],
    '[mint|Scatter with {mint*}. ]Rest for a few minutes before serving.',
  ]),
  recipe('crispy-fish-peas', 'Crispy oven fish with peas', 'Fish and chips’ lighter cousin.', 'American', 30, 2, '#9CC977', [
    ['white_fish', 2, 'pcs', 'core', 'main'], ['breadcrumbs', 50, 'g', 'core', 'finish'], ['mayonnaise', 2, 'tbsp', 'support', 'bind'], ['mustard', 1, 'tsp', 'support', 'sauce'], ['peas', 250, 'g', 'core', 'side'], ['butter', 15, 'g', 'support', 'finish'], ['lemon', 1, 'pcs', 'support', 'acid'], ['oil', 1, 'tbsp', 'support', 'fry'], ['salt', 0.5, 'tsp', 'support', 'finish'], ['mint', 1, 'handful', 'optional', 'finish'],
  ], [
    'Heat the oven to 210 °C. Pat {white_fish*} dry and season with most of the {salt+}.',
    'Mix {mayonnaise*} and {mustard*} and spread over the top. Press on {breadcrumbs*}, tossed with {oil*}.',
    ['Bake until golden, and the {white_fish} is {white_fish.done}.', 14],
    ['Meanwhile, boil {peas*} until tender, then drain.', 4],
    'Crush the {peas} with {butter*} and the rest of the {salt}.[mint| Stir in {mint*}, chopped.] Serve with {lemon*}, cut into wedges.',
  ]),
  recipe('stuffed-peppers', 'Stuffed peppers with beef and rice', 'A whole dinner in its own bowl.', 'Middle Eastern', 65, 4, '#D9402B', [
    ['bell_pepper', 4, 'pcs', 'core', 'base'], ['beef', 300, 'g', 'core', 'main'], ['rice', 120, 'g', 'core', 'base'], ['canned_tomatoes', 1, 'can', 'core', 'sauce'], ['onion', 1, 'pcs', 'support', 'aromatic'], ['garlic', 2, 'clove', 'support', 'aromatic'], ['cinnamon', 0.5, 'tsp', 'support', 'aromatic'], ['mint', 1, 'handful', 'optional', 'finish'], ['oil', 2, 'tbsp', 'support', 'fry'], ['salt', 1, 'tsp', 'support', 'finish'], ['yogurt', 150, 'g', 'optional', 'finish'],
  ], [
    ['Boil {rice*} until almost tender, and drain.', 9],
    'Heat the oven to 200 °C. Cut the tops off {bell_pepper*} and take out the seeds. Chop {onion*} and mince {garlic*}.',
    ['Warm {oil*}. Cook the {onion} and {garlic} until soft.', 6, stir(2)],
    ['Add {beef*}, {cinnamon*} and {salt*}. Cook until {beef.done}.', 'beef', stir(2)],
    'Stir in the {rice} and half of the {canned_tomatoes+}. [mint|Add {mint*}, chopped. ]Fill the peppers.',
    ['Pour the rest of the {canned_tomatoes} around them, cover and bake until the peppers are soft.', 35],
    '[yogurt|Serve with {yogurt*}.]Let them stand for 5 minutes first.',
  ]),

  // Pasta and potatoes
  recipe('pesto-gnocchi', 'Pesto gnocchi with peas', 'Three minutes of boiling, and dinner is mostly done.', 'Italian', 15, 2, '#8DB04A', [
    ['gnocchi', 500, 'g', 'core', 'base'], ['pesto', 90, 'g', 'core', 'sauce'], ['peas', 150, 'g', 'core', 'side'], ['cherry_tomatoes', 150, 'g', 'support', 'side'], ['lemon', 0.5, 'pcs', 'optional', 'acid'], ['parmesan', 20, 'g', 'optional', 'finish'], ['salt', 0.5, 'tsp', 'support', 'finish'],
  ], [
    'Bring a large pot of water to the boil with {salt*}. Halve {cherry_tomatoes*}.',
    ['Cook {gnocchi*} and {peas*} together until the {gnocchi} float. Save half a cup of the cooking water.', 3],
    'Drain. Toss with {pesto*} and enough cooking water to make it glossy.',
    'Fold in the {cherry_tomatoes}. [lemon|Squeeze over {lemon*}. ][parmesan|Grate over {parmesan*}.]',
  ]),
  recipe('cacio-e-pepe', 'Cacio e pepe', 'Cheese, pepper, pasta. The trick is the water.', 'Italian', 20, 2, '#F4E3A8', [
    ['pasta', 200, 'g', 'core', 'base'], ['parmesan', 90, 'g', 'core', 'sauce'], ['pepper', 1.5, 'tsp', 'core', 'aromatic'], ['butter', 15, 'g', 'optional', 'finish'], ['salt', 0.5, 'tsp', 'support', 'finish'],
  ], [
    ['Toast {pepper*}, coarsely ground, in a wide dry pan until it smells sharp.', 1],
    ['Boil {pasta*} in less water than usual, with {salt*}, so the water turns cloudy. Save a full cup of it.', 'pasta'],
    'Grate {parmesan*} very finely. Mix it with a few spoonfuls of the water, cooled a little, until it is a smooth paste.',
    'Toss the {pasta} in the pan with the {pepper} and a splash of the water. Take it off the heat.',
    'Add the cheese paste and toss hard until creamy, loosening with more water.[butter| Finish with {butter*}.]',
  ]),
  recipe('potato-gratin', 'Potato gratin', 'Cream, garlic and patience.', 'French', 80, 4, '#E8C069', [
    ['potato', 6, 'pcs', 'core', 'main'], ['cream', 300, 'ml', 'core', 'sauce'], ['milk', 200, 'ml', 'support', 'liquid'], ['garlic', 2, 'clove', 'support', 'aromatic'], ['butter', 15, 'g', 'support', 'fry'], ['salt', 1, 'tsp', 'support', 'finish'], ['cheddar', 80, 'g', 'optional', 'melt'], ['thyme', 1, 'tsp', 'optional', 'aromatic'],
  ], [
    'Heat the oven to 170 °C. Rub a baking dish with {garlic*}, halved, then with {butter*}.',
    'Peel {potato*} and slice them 3 mm thick. Don’t rinse them, because the starch thickens the sauce.',
    ['Warm {cream*}, {milk*} and {salt*}[thyme| with {thyme*}] until steaming.', 4, stir(2)],
    'Layer the {potato} in the dish and pour over the cream. Press them under the surface.',
    ['Bake until a knife slides in easily and the top is golden. [cheddar|Scatter over {cheddar*} for the last 15 minutes.]', 60],
    'Leave to settle for 10 minutes before you cut it.',
  ]),
  recipe('leek-quiche', 'Leek quiche without a crust', 'All the good part, and no pastry to roll.', 'French', 50, 4, '#DCCB7B', [
    ['leek', 3, 'pcs', 'core', 'main'], ['egg', 4, 'pcs', 'core', 'custard'], ['milk', 250, 'ml', 'core', 'liquid'], ['cream', 100, 'ml', 'support', 'sauce'], ['flour', 60, 'g', 'support', 'thicken'], ['cheddar', 100, 'g', 'support', 'melt'], ['butter', 20, 'g', 'support', 'fry'], ['salt', 0.75, 'tsp', 'support', 'finish'], ['pepper', 0.25, 'tsp', 'support', 'finish'],
  ], [
    'Heat the oven to 190 °C. Prepare {leek*}: {leek.prep}.',
    ['Melt {butter*} and cook the {leek} until soft but not brown.', 10, stir(3)],
    'Whisk {egg*} with {flour*}, then with {milk*}, {cream*}, {salt*} and {pepper*} until smooth.',
    'Spread the {leek} in a greased dish, scatter with {cheddar*} and pour over the egg mix.',
    ['Bake until golden and just set in the middle.', 32],
  ]),

  // Salads and small plates
  recipe('burrata-tomatoes', 'Burrata with warm roast tomatoes', 'Cold, creamy cheese against hot, sweet tomatoes.', 'Italian', 25, 2, '#E85A3A', [
    ['burrata', 200, 'g', 'core', 'main'], ['cherry_tomatoes', 400, 'g', 'core', 'side'], ['shallot', 1, 'pcs', 'support', 'aromatic'], ['oil', 3, 'tbsp', 'support', 'fry'], ['vinegar', 2, 'tsp', 'support', 'acid'], ['salt', 0.5, 'tsp', 'support', 'finish'], ['pesto', 2, 'tbsp', 'optional', 'finish'], ['basil', 1, 'handful', 'optional', 'finish'], ['bread', 4, 'slice', 'support', 'side'],
  ], [
    'Heat the oven to 200 °C. Take {burrata*} out of the fridge. Chop {shallot*} finely.',
    ['Toss {cherry_tomatoes*} with the {shallot}, two thirds of the {oil+} and {salt*} on a tray. Roast until they soften but hold their shape.', 12],
    'Stir {vinegar*} into the juices on the tray, and tip everything onto a plate.',
    'Set the {burrata} on top and tear it open. [pesto|Dot with {pesto*}. ][basil|Scatter with {basil*}. ]Pour over the rest of the {oil} and mop it up with {bread*}.',
  ]),
  recipe('muhammara', 'Muhammara', 'Roast pepper and walnut dip, sweet, smoky and a little hot.', 'Middle Eastern', 40, 4, '#B3321F', [
    ['bell_pepper', 3, 'pcs', 'core', 'base'], ['walnuts', 100, 'g', 'core', 'base'], ['breadcrumbs', 40, 'g', 'support', 'thicken'], ['garlic', 1, 'clove', 'support', 'aromatic'], ['lemon', 0.5, 'pcs', 'support', 'acid'], ['cumin', 1, 'tsp', 'support', 'aromatic'], ['chili_flakes', 1, 'tsp', 'support', 'aromatic'], ['oil', 4, 'tbsp', 'support', 'finish'], ['salt', 0.5, 'tsp', 'support', 'finish'], ['pomegranate', 0.25, 'pcs', 'optional', 'finish'], ['pita', 4, 'pcs', 'optional', 'side'],
  ], [
    ['Heat the oven to 230 °C. Roast {bell_pepper*}, whole, until black in spots and soft.', 25, turn(12)],
    ['Cool in a covered bowl, then pull off the skin and take out the seeds.', 10],
    'Blend {walnuts*}, {breadcrumbs*} and {garlic*} to crumbs.',
    'Add the {bell_pepper}, {lemon*}, {cumin*}, {chili_flakes*}, {salt*} and three quarters of the {oil+}. Blend until thick, but not quite smooth.',
    'Spread on a plate and pour over the rest of the {oil}. [pomegranate|Scatter with the seeds of {pomegranate*}. ][pita|Serve with {pita*}.]',
  ]),
  recipe('coleslaw', 'Crunchy coleslaw', 'Salt the cabbage first, and it never turns watery.', 'American', 20, 4, '#CFE3B1', [
    ['cabbage', 500, 'g', 'core', 'main'], ['carrot', 2, 'pcs', 'core', 'side'], ['mayonnaise', 4, 'tbsp', 'core', 'sauce'], ['yogurt', 60, 'g', 'support', 'sauce'], ['vinegar', 1, 'tbsp', 'support', 'acid'], ['mustard', 1, 'tsp', 'support', 'sauce'], ['honey', 1, 'tsp', 'optional', 'sweeten'], ['salt', 0.75, 'tsp', 'support', 'finish'],
  ], [
    ['Shred {cabbage*} finely. Toss with {salt*} and leave to stand, then squeeze out the water.', 10],
    'Grate {carrot*}.',
    'Mix {mayonnaise*}, {yogurt*}, {vinegar*} and {mustard*}[honey| with {honey*}].',
    'Toss the {cabbage} and {carrot} in the dressing. It keeps for 2 days in the fridge.',
  ]),

  // Breakfast, baking and sweets
  recipe('crepes', 'Thin French crêpes', 'The first one is always for the cook.', 'French', 30, 4, '#F1D08A', [
    ['flour', 200, 'g', 'core', 'base'], ['egg', 3, 'pcs', 'core', 'bind'], ['milk', 450, 'ml', 'core', 'liquid'], ['butter', 40, 'g', 'support', 'fry'], ['sugar', 20, 'g', 'optional', 'sweeten'], ['salt', 0.25, 'tsp', 'support', 'finish'], ['strawberry', 250, 'g', 'optional', 'finish'],
  ], [
    'Whisk {flour*}, {salt*}[sugar|, {sugar*}] and {egg*} with a third of the {milk+} until smooth. Then whisk in the rest of the {milk}.',
    ['Melt {butter*} and stir half of it in. Let the batter rest.', 10],
    ['Brush a hot pan with some of the melted butter. Swirl in a thin layer of batter and cook until the edges lift.', 1],
    ['Turn and cook the other side for half as long. Repeat with the rest, and stack them under a cloth.', 1],
    'Serve warm.[strawberry| Fill with {strawberry*}, sliced.]',
  ]),
  recipe('yogurt-cake', 'French yogurt cake', 'The cake French children bake first. It’s hard to get wrong.', 'French', 50, 8, '#F0CE7E', [
    ['yogurt', 125, 'g', 'core', 'liquid'], ['flour', 250, 'g', 'core', 'base'], ['sugar', 150, 'g', 'core', 'sweeten'], ['egg', 3, 'pcs', 'core', 'bind'], ['oil', 100, 'ml', 'core', 'liquid'], ['baking_powder', 2, 'tsp', 'core', 'base'], ['lemon', 1, 'pcs', 'optional', 'aromatic'], ['vanilla', 1, 'tsp', 'optional', 'aromatic'], ['salt', 0.25, 'tsp', 'support', 'finish'],
  ], [
    'Heat the oven to 180 °C. Grease a loaf tin or a 22 cm round one.',
    'Whisk {yogurt*}, {sugar*}, {egg*} and {oil*} until smooth.[vanilla| Add {vanilla*}.][lemon| Grate in the zest of {lemon*}.]',
    'Stir in {flour*}, {baking_powder*} and {salt*}, just until no dry flour is left.',
    ['Bake until golden, and a skewer comes out clean.', 35],
    'Cool in the tin for 10 minutes, then turn it out.',
  ]),
  recipe('apple-crumble', 'Apple crumble', 'Hot fruit under a rough, buttery lid.', 'American', 50, 6, '#C98A45', [
    ['apple', 6, 'pcs', 'core', 'main'], ['flour', 150, 'g', 'core', 'base'], ['butter', 100, 'g', 'core', 'base'], ['brown_sugar', 100, 'g', 'core', 'sweeten'], ['oats', 60, 'g', 'support', 'base'], ['cinnamon', 1, 'tsp', 'support', 'aromatic'], ['lemon', 0.5, 'pcs', 'support', 'acid'], ['salt', 0.25, 'tsp', 'support', 'finish'], ['cream', 150, 'ml', 'optional', 'finish'],
  ], [
    'Heat the oven to 190 °C. Peel {apple*} and cut into chunks. Toss in a baking dish with {lemon*}, {cinnamon*} and a quarter of the {brown_sugar+}.',
    'Rub {butter*}, cold, into {flour*} and {salt*} with your fingertips until crumbly. Stir in {oats*} and the rest of the {brown_sugar}.',
    'Scatter it over the {apple}. Leave it loose, so it turns crisp.',
    ['Bake until golden, with juice bubbling at the edges.', 35],
    'Cool for 10 minutes.[cream| Serve with {cream*}.]',
  ]),
  recipe('basbousa', 'Basbousa', 'Semolina cake soaked in syrup. Cut it before it cools.', 'Middle Eastern', 55, 12, '#D9A441', [
    ['semolina', 350, 'g', 'core', 'base'], ['yogurt', 250, 'g', 'core', 'liquid'], ['butter', 120, 'g', 'core', 'base'], ['sugar', 300, 'g', 'core', 'sweeten'], ['coconut', 50, 'g', 'support', 'base'], ['baking_powder', 1.5, 'tsp', 'core', 'base'], ['lemon', 0.5, 'pcs', 'support', 'acid'], ['almonds', 30, 'g', 'optional', 'finish'], ['vanilla', 1, 'tsp', 'optional', 'aromatic'],
  ], [
    ['Heat the oven to 180 °C. Simmer two thirds of the {sugar+} with 180 ml of water and {lemon*} until it is a light syrup. [vanilla|Stir in {vanilla*}. ]Leave it to cool.', 8],
    'Melt {butter*}. Rub it into {semolina*}, {coconut*}, {baking_powder*} and the rest of the {sugar}.',
    ['Fold in {yogurt*} without beating. Press into a greased 20 x 30 cm tin and let it rest.', 10],
    'Cut shallow diamonds into the top.[almonds| Press one of the {almonds*} into each.]',
    ['Bake until deep golden.', 30],
    'Pour the cool syrup over the hot cake straight away. Cut along the lines, and let it drink for an hour if you can.',
  ]),
  recipe('bread-om-ali', 'Quick om ali with bread', 'Egypt’s bread pudding: hot milk, nuts and a golden top.', 'Middle Eastern', 30, 4, '#E9C98A', [
    ['bread', 6, 'slice', 'core', 'base'], ['milk', 600, 'ml', 'core', 'liquid'], ['cream', 100, 'ml', 'support', 'finish'], ['sugar', 60, 'g', 'core', 'sweeten'], ['raisins', 40, 'g', 'support', 'finish'], ['coconut', 20, 'g', 'support', 'finish'], ['pistachios', 40, 'g', 'optional', 'finish'], ['cinnamon', 0.5, 'tsp', 'optional', 'aromatic'],
  ], [
    ['Heat the oven to 200 °C. Tear {bread*} into pieces and toast them on a tray until dry and golden.', 8],
    ['Warm {milk*} and {sugar*}[cinnamon| with {cinnamon*}] until steaming.', 5, stir(2)],
    'Put the {bread} in a baking dish with {raisins*} and {coconut*}.[pistachios| Scatter over {pistachios*}.]',
    'Pour over the {milk} and wait until the {bread} has soaked it up. Spoon {cream*} on top.',
    ['Bake until the top is golden.', 12],
  ]),
  recipe('date-bites', 'Date and cocoa bites', 'Sweet, chewy, and no oven.', 'Other', 15, 6, '#6B3E26', [
    ['dates', 15, 'pcs', 'core', 'base'], ['oats', 80, 'g', 'core', 'base'], ['peanut_butter', 80, 'g', 'core', 'bind'], ['cocoa', 20, 'g', 'core', 'aromatic'], ['coconut', 30, 'g', 'optional', 'finish'], ['salt', 0.25, 'tsp', 'support', 'finish'],
  ], [
    'Pit {dates*}. If they are dry, soak them in hot water for 5 minutes and drain.',
    'Blend them with {oats*}, {peanut_butter*}, {cocoa*} and {salt*} until the mix holds together. Add a spoonful of water if it crumbles.',
    'Roll into 18 small balls.[coconut| Turn them in {coconut*}.]',
    ['Chill until firm. They keep for a week in the fridge.', 20],
  ]),
];
