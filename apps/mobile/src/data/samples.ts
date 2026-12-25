import { bundledCatalog, readAnswer, type Draft } from '@musskuba/core';

/**
 * Worked examples for the web preview, so the whole flow can be reviewed without using Claude.
 * The answers are written by hand in the format Claude returns, then go through the same checks as real ones.
 */
export interface Example { id: string; label: string; from: string; input: string; draft: Draft; note: string }

type Row = [name: string, qty: number, unit: string, id: string, role: string, job: string, traits?: string[], category?: string];
const answer = (basis: string, title: string, minutes: number, servings: number, cuisine: string, rows: Row[], steps: string[], missing = '') => ({
  found: true, basis, title, minutes, servings, cuisine, steps, missing,
  ingredients: rows.map(([name, qty, unit, id, role, job, traits = [], category = 'cupboard']) => ({ name, qty, unit, id, role, job, traits, category })),
});
const example = (id: string, label: string, from: string, input: string, a: object, source = ''): Example => {
  const r = readAnswer(a, bundledCatalog.ingredients, source);
  if (!r.ok) throw new Error(`Broken example: ${id}`);
  return { id, label, from, input, draft: r.draft, note: r.note };
};

export const examples: Example[] = process.env.EXPO_PUBLIC_DEMO !== '1' ? [] : [
  example('dish', 'Photo of a dish', 'A photo of a finished plate, with no recipe in sight',
    'The picture shows: a bowl of rice topped with browned chicken pieces, cucumber slices, chopped parsley, a lemon wedge and a white sauce.',
    answer('guess', 'Chicken rice bowl with yogurt sauce', 35, 2, 'Middle Eastern', [
      ['chicken', 350, 'g', 'chicken', 'core', 'main', ['meat']], ['rice', 160, 'g', 'rice', 'core', 'side'], ['yogurt', 120, 'g', 'yogurt', 'core', 'sauce', ['dairy']],
      ['cucumber', 1, 'pcs', 'cucumber', 'support', 'side'], ['lemon', 1, 'pcs', 'lemon', 'support', 'acid'], ['garlic', 1, 'clove', 'garlic', 'support', 'aromatic'],
      ['paprika', 1, 'tsp', 'paprika', 'support', 'aromatic'], ['oil', 1, 'tbsp', 'oil', 'support', 'fry'], ['parsley', 1, 'handful', 'parsley', 'optional', 'finish'], ['salt', 0, 'pcs', 'salt', 'support', 'finish'],
    ], ['Cook the rice for 15 minutes, then keep it covered.', 'Cut the chicken into bite-size pieces and coat with the paprika, oil and salt.', 'Fry the chicken over medium-high heat for 8 minutes, until browned with no pink in the middle (74 °C).',
      'Grate the garlic into the yogurt and stir in half of the lemon juice.', 'Slice the cucumber. Fill bowls with the rice and chicken, spoon over the yogurt, and top with the parsley.'], 'The spices on the chicken can’t be told from the picture.')),
  example('instagram', 'Instagram reel', 'A caption pasted from a reel',
    'CREAMY tomato pasta in 20 min 🍅 200g pasta • 3 cloves garlic • 2 tbsp tomato paste • 150ml cream • 40g parmesan • basil. Fry garlic 1 min, tomato paste 2 min, add cream, toss w/ pasta + parm. Save this!! #pasta #dinnerideas',
    answer('written', 'Creamy tomato pasta', 20, 2, 'Italian', [
      ['pasta', 200, 'g', 'pasta', 'core', 'base', ['gluten']], ['cream', 150, 'ml', 'cream', 'core', 'sauce', ['dairy']], ['tomato paste', 2, 'tbsp', 'tomato_paste', 'core', 'sauce'],
      ['garlic', 3, 'clove', 'garlic', 'support', 'aromatic'], ['parmesan', 40, 'g', 'parmesan', 'support', 'finish', ['dairy', 'rennet']], ['basil', 1, 'handful', 'basil', 'optional', 'finish'],
    ], ['Cook the pasta in salted water. Save a cup of the cooking water.', 'Fry the garlic gently for 1 minute.', 'Stir in the tomato paste and cook for 2 minutes, until it darkens.', 'Pour in the cream and let it warm through.', 'Toss with the pasta and parmesan, loosening with cooking water. Finish with the basil.'],
    'The caption doesn’t say how long to cook the pasta.'), 'https://www.instagram.com/reel/EXAMPLE/'),
  example('tiktok', 'TikTok video', 'On-screen text from a saved video',
    'Text in the frames: “Crispy chilli chickpeas” · “2 cans chickpeas, DRY them” · “2 tbsp oil” · “1 tbsp harissa” · “200°C 25 min, shake halfway” · “squeeze of lime” · “yogurt on the side”',
    answer('written', 'Crispy harissa chickpeas', 35, 3, 'Middle Eastern', [
      ['chickpeas', 2, 'can', 'chickpeas', 'core', 'main'], ['harissa', 1, 'tbsp', '', 'core', 'aromatic', [], 'spices'], ['oil', 2, 'tbsp', 'oil', 'support', 'fry'],
      ['lime', 1, 'pcs', 'lime', 'support', 'acid'], ['yogurt', 0, 'pcs', 'yogurt', 'optional', 'sauce', ['dairy']], ['salt', 0, 'pcs', 'salt', 'support', 'finish'],
    ], ['Heat the oven to 200 °C. Drain the chickpeas and dry them very well.', 'Toss the chickpeas with the oil, harissa and salt.', 'Roast for 25 minutes, shaking the tray halfway, until crisp.', 'Squeeze over the lime and serve with the yogurt.'],
    'The video doesn’t give an amount for the yogurt.'), 'https://www.tiktok.com/@example/video/0'),
];
