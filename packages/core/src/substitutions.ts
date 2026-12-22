import type { Job, SubPart, Substitution, Unit } from './types.ts';

type Part = [id: string, ratio: number, unit?: Unit];

const sub = (from: string, parts: Part[], close: number, note: string, jobs?: Job[]): Substitution => ({
  id: `${from}>${parts.map((p) => p[0]).join('+')}${jobs ? `@${jobs.join(',')}` : ''}`,
  for: from,
  use: parts.map(([id, ratio, unit]): SubPart => (unit ? { id, ratio, unit } : { id, ratio })),
  close,
  note,
  ...(jobs ? { jobs } : {}),
});

/** `ratio` multiplies the original quantity; `unit` replaces the original unit. */
export const substitutions: Substitution[] = [
  // Eggs: only where they bind or set, never where they are the dish.
  sub('egg', [['banana', 0.5]], 0.7, 'Mash the banana until smooth. It binds well and tastes a little sweet.', ['bind']),
  sub('egg', [['yogurt', 60, 'g']], 0.75, 'Yogurt binds and keeps the middle soft. Expect slightly less rise.', ['bind']),
  sub('egg', [['cornstarch', 1, 'tbsp'], ['milk', 40, 'ml']], 0.6, 'Whisk the cornstarch into the cold milk first, so it sets without lumps.', ['custard']),
  sub('egg', [['tofu', 80, 'g']], 0.6, 'Crumble the tofu and fry it until the edges turn gold.', ['side']),

  // Dairy
  sub('milk', [['yogurt', 0.6], ['cream', 0.2]], 0.7, 'Whisk together with a splash of water until it pours like milk.', ['liquid', 'custard']),
  sub('milk', [['coconut_milk', 1]], 0.7, 'Shake the can well. It adds a light coconut flavor.', ['liquid', 'custard']),
  sub('milk', [['yogurt', 0.8]], 0.65, 'Thin the yogurt with a little water until it pours.', ['liquid']),
  sub('butter', [['oil', 0.8, 'ml']], 0.8, 'Oil will not brown like butter, so go by the color of the food.', ['fry', 'aromatic', 'liquid']),
  sub('butter', [['oil', 0.8, 'ml']], 0.6, 'Stir the oil in off the heat for gloss, and add a pinch more salt.', ['sauce']),
  sub('cream', [['yogurt', 0.8]], 0.7, 'Take the pan off the heat before adding the yogurt, or it will split.', ['sauce', 'finish']),
  sub('cream', [['coconut_milk', 1]], 0.7, 'It thickens nicely but tastes faintly of coconut. A squeeze of lemon balances it.', ['sauce', 'finish']),
  sub('cream', [['milk', 0.8], ['butter', 0.15, 'g']], 0.75, 'Melt the butter into warm milk. Simmer a minute longer to thicken.', ['sauce', 'finish']),
  sub('yogurt', [['feta', 0.5], ['milk', 0.4, 'ml']], 0.65, 'Mash the feta with the milk until smooth. Skip the added salt.', ['sauce']),
  sub('yogurt', [['tofu', 0.8], ['lemon', 0.002, 'pcs']], 0.55, 'Blend the tofu with the lemon juice until completely smooth.', ['sauce']),
  sub('cheddar', [['parmesan', 0.6]], 0.6, 'Parmesan melts less and is saltier, so use less.', ['melt']),
  sub('cheddar', [['feta', 0.9]], 0.55, 'Feta softens but does not stretch.', ['melt', 'finish']),
  sub('parmesan', [['cheddar', 1]], 0.7, 'Grate it finely and add it off the heat so it stays smooth.'),
  sub('parmesan', [['feta', 0.8]], 0.55, 'Crumble it over at the end, and salt the dish less.', ['finish']),
  sub('feta', [['cheddar', 0.8]], 0.5, 'Milder and less salty. Add an extra pinch of salt.', ['finish']),
  sub('feta', [['tofu', 1], ['lemon', 0.004, 'pcs']], 0.55, 'Crumble the tofu, then toss with the lemon juice and a good pinch of salt.', ['finish', 'main']),

  // Proteins
  sub('chicken', [['tofu', 1]], 0.7, 'Press the tofu for a few minutes first so it browns.', ['main']),
  sub('chicken', [['shrimp', 0.9]], 0.7, 'Shrimp cook fast. Take them out as soon as they curl.', ['main']),
  sub('chicken', [['chickpeas', 0.004, 'can']], 0.6, 'Dry the chickpeas well so they crisp in the pan.', ['main']),
  sub('chicken', [['mushroom', 1]], 0.55, 'Give the mushrooms room in the pan, or they steam.', ['main']),
  sub('beef', [['lentils', 0.5]], 0.6, 'Boil the lentils on their own for about 15 minutes and drain before you start.', ['sauce', 'main']),
  sub('beef', [['mushroom', 1]], 0.6, 'Chop the mushrooms very finely and cook until dry for a meaty texture.', ['sauce', 'main']),
  sub('beef', [['beans', 0.0035, 'can']], 0.6, 'Crush about half of the beans so the filling holds together.', ['main']),
  sub('turkey_bacon', [['mushroom', 1.3]], 0.55, 'Fry the mushrooms hard with a pinch of paprika and salt.'),
  sub('salmon', [['chicken', 150, 'g']], 0.6, 'Chicken takes the same glaze well.', ['main']),
  sub('salmon', [['tofu', 150, 'g']], 0.6, 'Tofu soaks up the glaze. Brown it before the sauce goes in.', ['main']),
  sub('shrimp', [['chicken', 1]], 0.65, 'Cut the chicken small so it cooks quickly.', ['main']),
  sub('shrimp', [['chickpeas', 0.004, 'can']], 0.55, 'They drink up the garlic butter. Dry them well first.', ['main']),
  sub('tuna', [['chickpeas', 1, 'can']], 0.6, 'Crush them roughly with a fork so they cling to the pasta.'),
  sub('chickpeas', [['beans', 1]], 0.75, 'Softer than chickpeas, so stir gently.'),
  sub('chickpeas', [['chicken', 200, 'g']], 0.65, 'Brown the chicken well before the sauce goes in.', ['main']),
  sub('chickpeas', [['tofu', 200, 'g']], 0.65, 'Brown the tofu well before the sauce goes in.', ['main']),
  sub('beans', [['chickpeas', 1]], 0.75, 'Crush them well, as they are firmer than black beans.'),

  // Vegetables
  sub('onion', [['leek', 1]], 0.85, 'Leeks are gentler and burn sooner, so keep the heat medium.', ['aromatic']),
  sub('leek', [['onion', 1]], 0.8, 'Cook the onions slowly so they turn sweet, not brown.'),
  sub('bell_pepper', [['zucchini', 1]], 0.65, 'It softens faster than pepper. Add it a couple of minutes later.'),
  sub('bell_pepper', [['carrot', 1.5]], 0.6, 'Slice it very thin, as carrot takes longer to soften.'),
  sub('spinach', [['broccoli', 0.004, 'pcs']], 0.5, 'Cut the florets small and give them 4 extra minutes.', ['finish']),
  sub('broccoli', [['zucchini', 1]], 0.6, 'It needs about half the time, so add it later.', ['side']),
  sub('broccoli', [['spinach', 200, 'g']], 0.55, 'It wilts in under a minute. Add it last.', ['side']),
  sub('mushroom', [['zucchini', 0.005, 'pcs']], 0.6, 'Fry it on high heat so it browns and does not turn watery.', ['main', 'finish']),
  sub('mushroom', [['eggplant', 0.004, 'pcs']], 0.55, 'Cut it into small cubes and allow a few extra minutes until soft.', ['main']),
  sub('eggplant', [['zucchini', 1.5]], 0.65, 'It roasts faster than eggplant, so start checking after 15 minutes.', ['main']),
  sub('carrot', [['bell_pepper', 0.7]], 0.6, 'It softens quicker and tastes sweeter.'),
  sub('cucumber', [['apple', 1]], 0.45, 'Different, but it brings the same crunch. Add extra lemon.', ['finish', 'side']),
  sub('ginger', [['lemon', 0.3, 'pcs']], 0.4, 'Use only the grated zest, for brightness in place of heat.'),
  sub('tomato', [['bell_pepper', 0.5]], 0.45, 'Adds sweetness and crunch, but less juice.', ['finish']),
  sub('canned_tomatoes', [['tomato', 5, 'pcs']], 0.85, 'Chop ripe tomatoes and simmer 5 minutes longer so the sauce thickens.'),
  sub('canned_tomatoes', [['tomato_paste', 4, 'tbsp'], ['stock', 300, 'ml']], 0.7, 'Whisk the paste into the stock. Simmer until it coats a spoon.'),
  sub('tomato_paste', [['canned_tomatoes', 0.12, 'can']], 0.7, 'Cook it down until most of the liquid is gone.'),

  // Acids and herbs
  sub('lemon', [['lime', 1.3]], 0.9, 'Limes are smaller and sharper. Taste as you go.'),
  sub('lemon', [['vinegar', 1.5, 'tbsp']], 0.65, 'Add half, taste, then add the rest.'),
  sub('lime', [['lemon', 0.7]], 0.9, 'A little less sharp, with nearly the same result.'),
  sub('lime', [['vinegar', 1, 'tbsp']], 0.6, 'Add half, taste, then add the rest.'),
  sub('parsley', [['cilantro', 1]], 0.7, 'A stronger flavor. Start with half.'),
  sub('parsley', [['basil', 1]], 0.65, 'Tear it and add it at the last moment.'),
  sub('cilantro', [['parsley', 1]], 0.75, 'Milder, with the same freshness.'),
  sub('basil', [['parsley', 1]], 0.6, 'Fresh, but less sweet.'),
  sub('basil', [['oregano', 1, 'tsp']], 0.6, 'Dried herbs need heat. Stir it in while the sauce simmers.'),

  // Cupboard
  sub('stock', [['soy_sauce', 0.03, 'ml']], 0.55, 'Top up with water to the same volume, and salt only at the end.'),
  sub('pasta', [['noodles', 0.9]], 0.65, 'Noodles cook in about 4 minutes. Follow the packet.'),
  sub('pasta', [['rice', 0.8]], 0.55, 'Boil the rice separately and spoon the sauce over it.'),
  sub('noodles', [['pasta', 1]], 0.75, 'Use spaghetti and follow the packet time.'),
  sub('noodles', [['rice', 0.9]], 0.6, 'Boil the rice, cool it a little, then toss it through.'),
  sub('rice', [['noodles', 1]], 0.6, 'Cook to the packet time and serve in place of the rice.', ['side']),
  sub('rice', [['potato', 0.013, 'pcs']], 0.5, 'Boil until tender and serve alongside.', ['side']),
  sub('bread', [['tortillas', 1, 'pcs']], 0.65, 'Warm them in a dry pan so they stay soft.', ['side']),
  sub('bread', [['rice', 40, 'g']], 0.5, 'Boil the rice and serve it alongside to catch the sauce.', ['side']),
  sub('bread', [['potato', 1, 'pcs']], 0.5, 'Boil or roast them, and serve alongside.', ['side']),
  sub('tortillas', [['bread', 1, 'slice']], 0.5, 'Toast it and serve the filling on top.', ['side', 'base']),
  sub('flour', [['oats', 1.1]], 0.65, 'Blend the oats to a fine powder first. Let the batter rest 5 minutes.', ['base']),
  sub('oats', [['flour', 0.75]], 0.65, 'The texture is smoother and less chewy.'),
  sub('honey', [['sugar', 0.8]], 0.8, 'Stir until it dissolves completely.'),
  sub('sugar', [['honey', 0.8]], 0.8, 'It browns faster, so turn the heat down a little.', ['sweeten']),
  sub('soy_sauce', [['salt', 0.25, 'tsp'], ['vinegar', 0.3]], 0.45, 'Gives salt and sharpness, but not the depth.'),
  sub('peanut_butter', [['yogurt', 1]], 0.4, 'Makes a lighter, tangier sauce. Add it off the heat.', ['sauce']),
  sub('coconut_milk', [['cream', 0.7]], 0.7, 'Thin with a splash of water. The curry will be milder.', ['sauce']),
  sub('coconut_milk', [['yogurt', 0.6]], 0.65, 'Take the pan off the heat before you stir it in.', ['sauce']),

  // Spices
  sub('cumin', [['curry_powder', 1]], 0.65, 'It already contains cumin, and tastes warmer.'),
  sub('paprika', [['cumin', 0.5]], 0.5, 'Earthier and stronger, so use less.'),
  sub('curry_powder', [['cumin', 0.6], ['paprika', 0.4]], 0.65, 'Toast both in the oil for 30 seconds.'),
  sub('oregano', [['basil', 1, 'handful']], 0.6, 'Fresh herbs go in at the very end.'),
];
