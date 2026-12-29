import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  allergenGroups, answer, buildRecipe, bundledCatalog as catalog, createEngine, defaultPreferences as prefs, draftLines, emptyDraft, groupsOf, hintedTraits, searchAvoidable, starters, vouched, whyBlocked, withHints,
  type About, type Context, type Ingredient, type Preferences, type Reply, type Trait,
} from '../src/index.ts';

const engine = createEngine(catalog);
const all = catalog.ingredients;
const everything = all.map((i) => i.id);
const SESAME = ['sesame_seeds', 'tahini', 'sesame_oil', 'bagel_seasoning', 'zaatar', 'chili_oil'];
const without = (...avoidGroups: Trait[]): Preferences => ({ ...prefs, avoidGroups });
const ask = (q: string, more: Partial<Context> = {}): Reply => answer(q, { engine, pantry: everything, prefs, ...more });
const used = (r: Reply, p: Preferences) => (r.dishes ?? []).flatMap((d) => engine.resolve(engine.recipe(d.id)!, everything, p).lines.flatMap((l) => l.amounts.map((a) => a.id)));

test('sesame is its own group, with exactly these six ingredients', () => {
  assert.deepEqual(all.filter((i) => i.traits.includes('sesame')).map((i) => i.id).sort(), [...SESAME].sort());
});

test('leaving out sesame removes all of them from every dish, swap and suggestion', () => {
  for (const p of [without('sesame'), { ...prefs, diets: ['sesame-free' as const] }]) {
    for (const s of engine.suggest(everything, p, { limit: 500 })) assert.ok(!s.lines.some((l) => l.amounts.some((a) => SESAME.includes(a.id))), s.recipe.id);
    for (const pantry of [everything, [], ['egg', 'thyme', 'oregano']]) for (const r of catalog.recipes) {
      const d = engine.resolve(r, pantry, p);
      for (const l of d.lines) {
        assert.ok(!l.amounts.some((a) => SESAME.includes(a.id)), r.id);
        assert.ok(!l.options.some((o) => o.sub.use.some((u) => SESAME.includes(u.id)) || /sesame|tahini|za.?atar/i.test(o.sub.note)), `${r.id}: ${l.line.id}`);
      }
    }
    // Hummus can still be made, with peanut butter for the tahini. Without nuts as well, it can't.
    assert.deepEqual(engine.resolve(engine.recipe('hummus')!, everything, p).lines.find((l) => l.line.id === 'tahini')!.amounts.map((a) => a.id), ['peanut_butter']);
    assert.ok(engine.resolve(engine.recipe('hummus')!, everything, { ...p, avoidGroups: ['sesame', 'nuts'] }).blocked);
  }
});

test('a swap’s tip never brings in an allergen the swap doesn’t have', () => {
  // These two talk about what is being replaced or fried in, not about adding it.
  const fine = new Set(['butter>oil@fry,aromatic,liquid', 'shrimp>chickpeas@main']);
  for (const s of catalog.substitutions) if (!fine.has(s.id)) {
    const has = new Set(s.use.flatMap((u) => engine.ingredient(u.id).traits));
    assert.deepEqual(hintedTraits(s.note).filter((t) => !has.has(t)), [], `${s.id}: ${s.note}`);
  }
});

test('leaving out only one ingredient still allows the rest of its group', () => {
  const p = { ...prefs, avoid: ['sesame_seeds'] };
  assert.ok(engine.suggest(everything, p, { limit: 500 }).some((s) => s.recipe.id === 'hummus'));
  assert.deepEqual(groupsOf(engine.ingredient('soy_sauce')), ['soy', 'gluten']);
  assert.deepEqual(groupsOf(engine.ingredient('onion')), []);
});

test('the "Never use" search finds groups first, then everything in them, in English and French', () => {
  const first = (q: string) => searchAvoidable(q, all).groups.map((g) => g.id);
  for (const [q, g] of [['fish', 'fish'], ['Poisson', 'fish'], ['nuts', 'nuts'], ['noix', 'nuts'], ['cacahuète', 'nuts'], ['crab', 'shellfish'], ['crabe', 'shellfish'], ['shellfish', 'shellfish'], ['Crustacés', 'shellfish'], ['crevettes', 'shellfish'], ['milk', 'dairy'], ['produits laitiers', 'dairy'], ['fromage', 'dairy'], ['œufs', 'egg'], ['eggs', 'egg'], ['gluten', 'gluten'], ['blé', 'gluten'], ['soja', 'soy'], ['Sésame', 'sesame'], ['sesame', 'sesame'], ['tahini', 'sesame']] as const) {
    assert.ok(first(q).includes(g), `${q}: ${first(q)}`);
    const found = searchAvoidable(q, all).ingredients;
    for (const i of all.filter((x) => x.traits.includes(g))) assert.ok(found.includes(i), `${q} should list ${i.id}`);
  }
  // Starts working before the word is finished.
  assert.ok(first('shellf').includes('shellfish') && first('sésa').includes('sesame'));
  const names = (q: string) => searchAvoidable(q, all).ingredients.map((i) => i.id);
  assert.ok(names('champignon').includes('mushroom') && names('menthe').includes('mint') && names('agneau').includes('lamb') && names('crème').includes('cream'));
  assert.deepEqual(first('onion'), []);
  assert.deepEqual(first('eggplant'), []);
  assert.deepEqual(searchAvoidable('xyzzy', all), { groups: [], ingredients: [] });
});

const WORDS: Record<string, [en: string, fr: string]> = {
  sesame: ['sesame', 'sésame'], fish: ['fish', 'poisson'], shellfish: ['shellfish', 'crustacés'], nuts: ['nuts', 'noix'], dairy: ['dairy', 'produits laitiers'], egg: ['eggs', 'œufs'], gluten: ['gluten', 'gluten'], soy: ['soy', 'soja'],
};
test('the helper leaves out a whole allergen however it is asked, in English and French', () => {
  assert.deepEqual(Object.keys(WORDS).sort(), allergenGroups.map((g) => g.id).sort());
  for (const [g, [en, fr]] of Object.entries(WORDS) as [Trait, [string, string]][]) {
    const one = en.replace(/s$/, '');
    const questions = [`something without ${en}`, `What can I cook without ${en}?`, `no ${en}`, `no ${en} please`, `${one}-free dinner`, `${one} free`, `free of ${en}`, `I’m allergic to ${en}`, `I am allergic to ${en}, what can I eat?`, `I have a ${one} allergy`, `I can't eat ${en}`,
      `sans ${fr}`, `quelque chose sans ${fr}`, `une recette sans ${fr}`, `un plat sans ${fr} svp`, `je suis allergique aux ${fr}`, `je suis allergique au ${fr}`, `je ne mange pas de ${fr}`];
    for (const q of questions) {
      const r = ask(q);
      assert.ok((r.dishes ?? []).length > 0, `${q}: ${r.text}`);
      assert.match(r.text, /without/, q);
      for (const id of used(r, without(g))) assert.ok(!engine.ingredient(id).traits.includes(g), `${q}: ${id}`);
      for (const d of r.dishes!) assert.ok(!engine.resolve(engine.recipe(d.id)!, everything, without(g)).blocked, `${q}: ${d.id}`);
      assert.deepEqual(r.about.without?.traits, [g], q);
    }
  }
});

test('the helper’s dish names never win over what is refused', () => {
  assert.ok(!ask('something without fish').dishes!.some((d) => d.id === 'fish-tacos'));
  assert.equal(ask('fish tacos without dairy').about.recipeId, 'fish-tacos');
});

test('the helper takes the whole group for one of its foods, and says so', () => {
  const crab = ask('dinner without crab');
  assert.match(crab.text, /without any shellfish, because of crab/);
  const butter = ask('something without butter');
  assert.match(butter.text, /without any dairy, because of butter/);
  assert.equal(butter.ask![0], 'Only without butter');
  const only = ask('Only without butter');
  assert.deepEqual([only.about.without!.traits, only.about.without!.ids], [[], ['butter']]);
  const both = ask('something without nuts or eggs');
  assert.deepEqual(both.about.without!.traits, ['nuts', 'egg']);
  assert.ok(ask('gluten and dairy free dinner').about.without!.traits.length === 2);
  // Every kind of tomato, not only fresh ones.
  assert.ok(['tomato', 'canned_tomatoes', 'cherry_tomatoes', 'tomato_paste'].every((id) => ask('something without tomatoes').about.without!.ids.includes(id)));
});

test('the helper says when it can’t check something, and offers no dishes', () => {
  for (const q of ['something without lupin', 'I’m allergic to lupin', 'lupin-free dinner', 'sans lupin', 'no sulfites please', 'something without fish and lupin', 'does the hummus contain lupin?']) {
    const r = ask(q);
    assert.match(r.text, /can’t check/, q);
    assert.equal(r.dishes, undefined, q);
  }
});

test('a dish that needs a swap to be safe says so', () => {
  let about: About | undefined;
  const notes: string[] = [];
  for (let i = 0; i < 40; i += 1) { const r = ask(i ? 'something else' : 'something without dairy', about ? { about } : {}); about = r.about; for (const d of r.dishes ?? []) { notes.push(d.note); if (engine.recipe(d.id)!.lines.some((l) => l.id === 'butter' && l.role !== 'optional')) assert.match(d.note, /instead of butter/, d.id); } }
  assert.ok(notes.some((n) => /instead of butter/.test(n)));
});

test('“something else” keeps leaving it out, and an allergy lasts the whole conversation', () => {
  let about: About = ask('something without sesame').about;
  for (let i = 0; i < 25; i += 1) {
    const r = ask('something else', { about });
    assert.ok(!used(r, without('sesame')).some((id) => SESAME.includes(id)));
    about = r.about;
  }
  about = ask('I’m allergic to sesame and nuts').about;
  about = ask('how many ml in a cup', { about }).about;
  about = ask('hello', { about }).about;
  assert.match(ask('how do I make hummus', { about }).text, /contains tahini.*no swap/);
  assert.ok(ask('what can I cook', { about }).dishes!.every((d) => !engine.resolve(engine.recipe(d.id)!, everything, without('sesame')).blocked));
});

test('“does it contain” and “is it free of” answer the question that was asked', () => {
  assert.match(ask('does the hummus contain nuts?').text, /^No, I found no nuts/);
  assert.match(ask('does the hummus contain sesame?').text, /^Yes, Smooth hummus contains sesame: tahini/);
  assert.match(ask('is the hummus sesame-free?').text, /^No, Smooth hummus is not sesame-free, because of tahini/);
  assert.match(ask('is the hummus nut free?').text, /^Yes, Smooth hummus is nut-free/);
  assert.match(ask('is there fish in the fish tacos').text, /^Yes/);
  assert.match(ask('is hummus safe for a sesame allergy').text, /^No/);
  assert.match(ask('does soy sauce contain gluten').text, /^Yes, soy sauce contains gluten/);
  assert.match(ask('does it contain dairy', { recipeId: 'pancakes' }).text, /^Yes, Fluffy pancakes contains dairy/);
});

test('the helper understands dislikes, conditions, typos and questions the other way round', () => {
  const traits = (q: string) => ask(q).about.without?.traits;
  for (const q of ['I don’t like fish', 'I hate fish', 'je n’aime pas le poisson']) { assert.deepEqual(traits(q), ['fish'], q); assert.ok(!ask(q).dishes!.some((d) => d.id === 'fish-tacos')); }
  for (const q of ['I’m coeliac', 'celiac friendly dinner', 'je suis cœliaque']) assert.deepEqual(traits(q), ['gluten'], q);
  assert.deepEqual(traits('I’m lactose intolerant'), ['dairy']);
  assert.deepEqual(traits('je suis allergique au lait de vache'), ['dairy']);
  assert.deepEqual(traits('allergic to shelfish'), ['shellfish']);
  assert.deepEqual(traits('something without sesam'), ['sesame']);
  assert.equal(traits('I’m not allergic to nuts'), undefined);
  for (const q of ['which dishes contain nuts', 'what contains nuts']) { const r = ask(q); assert.match(r.text, /Dishes with nuts as written: /, q); assert.equal(r.dishes, undefined); }
  // Running out isn't refusing.
  for (const q of ['what if I don’t have eggs', 'I have no eggs', 'j’ai pas d’œufs']) assert.match(ask(q).text, /Instead of eggs/, q);
  assert.doesNotMatch(ask('what can I use instead of butter without dairy').text, /yogurt|cream/i);
  assert.match(ask('what can I use instead of butter without dairy').text, /Instead of butter/);
});

test('one dish without an allergen: every line is handled, or it says there is no swap', () => {
  const p = ask('pancakes without dairy');
  assert.match(p.text, /Fluffy pancakes without dairy:\n• Milk: use .*\n• Butter: use/);
  assert.doesNotMatch(p.text, /yogurt|cream\b/i);
  assert.match(ask('hummus without sesame').text, /Instead of tahini in Smooth hummus:\n• Peanut butter/);
  assert.match(ask('hummus without sesame or nuts').text, /Contains tahini.*no swap/);
  assert.match(ask('hummus without fish').text, /has no fish in its ingredients/);
  // Out of milk isn't the same as not drinking it.
  assert.match(ask('no milk', { recipeId: 'pancakes' }).text, /Instead of milk in Fluffy pancakes/);
  assert.match(ask('I have no milk').text, /Instead of milk/);
});

test('with sesame left out in Preferences, no helper answer offers it', () => {
  const p = without('sesame');
  const questions = [...starters, 'hummus', 'how do I make hummus', 'show me the steps for hummus', 'ingredients for hummus', 'hummus for 6', 'what am I missing for hummus', 'baba ganoush', 'how to make falafel', 'what can I use instead of sesame oil', 'what can I use instead of tahini', 'what can I use instead of zaatar', 'what can I cook with chickpeas', 'middle eastern dinner', 'asian dinner', 'what can I cook with tahini', 'salad', 'cucumber salad steps', 'something quick', 'vegan ideas', 'surprise me'];
  for (const pantry of [everything, ['chickpeas', 'lemon', 'garlic', 'cucumber', 'soy_sauce', 'oil', 'egg']]) for (const q of questions) {
    let about: About | undefined;
    for (const ask_ of [q, 'show me the steps', 'next step', 'something else', 'what am I missing?']) {
      const r = answer(ask_, { engine, pantry, prefs: p, ...(about ? { about } : {}) });
      about = r.about;
      assert.ok(!used(r, p).some((id) => SESAME.includes(id)), `${q} > ${ask_}`);
      for (const d of r.dishes ?? []) assert.ok(!engine.resolve(engine.recipe(d.id)!, pantry, p).blocked, `${q} > ${ask_}: ${d.id}`);
      // Naming it is only right when saying the dish has it, or that there is none.
      if (/sesame|tahini|za.?atar/i.test(r.text)) assert.match(r.text, /contains|good swap for|[Ii]nstead of|found nothing|in your kitchen/, `${q} > ${ask_}: ${r.text}`);
    }
  }
});

test('own recipes: a named allergen is found, and anything unknown is pointed out', () => {
  const own = (ingredients: string) => {
    const made = buildRecipe({ ...emptyDraft, title: 'Mine', ingredients, steps: 'Mix it all.' }, engine, 'own_1');
    const mine = createEngine({ ...catalog, ingredients: [...all, ...made.ingredients], recipes: [...catalog.recipes, made.recipe] });
    return { mine, dish: (p: Preferences) => mine.resolve(made.recipe, everything, p) };
  };
  const paste = own('200 g rice\n2 tbsp black sesame paste');
  const blocked = paste.dish(without('sesame'));
  assert.ok(blocked.blocked);
  assert.match(whyBlocked(blocked, (id) => paste.mine.ingredient(id).many)!, /^Contains black sesame paste, which you don’t eat\.$/);
  assert.equal(draftLines({ ...emptyDraft, ingredients: '2 tbsp sesame paste' }, engine)[0]!.ingredient.id, 'tahini');

  const mystery = own('200 g rice\n1 tbsp mystery sauce');
  const names = (p: Preferences) => mystery.mine.unsure(mystery.dish(p), p).map((i) => i.many);
  assert.deepEqual(names(prefs), []);
  assert.deepEqual(names(without('sesame')), ['mystery sauce']);
  assert.deepEqual(names({ ...prefs, avoid: ['mushroom'] }), ['mystery sauce']);
  assert.deepEqual(names({ ...prefs, diets: ['vegan'] }), ['mystery sauce']);
  assert.ok(!(ask('rice without sesame', { engine: mystery.mine }).dishes ?? []).some((d) => d.id === 'own_1'));
  assert.match(ask('does mine contain sesame', { engine: mystery.mine, recipeId: 'own_1' }).text, /can’t check mystery sauce/);
});

test('the reason a dish can’t be made names what is in it', () => {
  const made = buildRecipe({ ...emptyDraft, title: 'Mine', ingredients: '100 g peanuts\n1 tbsp fish sauce\n200 g rice', steps: 'Mix.' }, engine, 'own_2');
  const mine = createEngine({ ...catalog, ingredients: [...all, ...made.ingredients], recipes: [made.recipe] });
  const p = without('nuts', 'fish');
  assert.equal(whyBlocked(mine.resolve(made.recipe, [], p), (id) => mine.ingredient(id).many), 'Contains peanuts and fish sauce, which you don’t eat.');
  assert.equal(whyBlocked(mine.resolve(made.recipe, [], prefs), (id) => mine.ingredient(id).many), null);
});

test('allergen words, in English and French', () => {
  const expected: Record<string, Trait[]> = {
    'cacahuète': ['nuts'], 'marzipan': ['nuts'], 'frangipane': ['nuts', 'dairy', 'egg'], 'pesto': ['nuts', 'dairy'], 'chapelure': ['gluten'], 'orge': ['gluten'], 'orge perlé': ['gluten'], 'seitan': ['gluten'], 'gnocchi': ['gluten'],
    'filo pastry': ['gluten'], 'puff pastry': ['gluten'], 'paneer': ['dairy'], 'whey': ['dairy'], 'kefir': ['dairy'], 'kéfir': ['dairy'], 'meringue': ['egg'], 'aioli': ['egg'], 'aïoli': ['egg'], 'crabe': ['shellfish'], 'surimi': ['fish', 'shellfish'],
    'Worcestershire sauce': ['fish'], 'kirsch': ['alcohol'], 'sesame': ['sesame'], 'graines de sésame noir': ['sesame'], 'tahina': ['sesame'], 'beurre demi-sel': ['dairy'],
  };
  for (const [name, traits] of Object.entries(expected)) for (const t of traits) assert.ok(hintedTraits(name).includes(t), `${name}: ${t}`);
  for (const name of ['noix de coco', 'noix de muscade', 'lait de coco', 'beurre de cacahuète', 'eggplant', 'orange', 'graham', 'butternut squash']) assert.ok(!hintedTraits(name).some((t) => (name === 'beurre de cacahuète' ? t === 'dairy' : true)), `${name}: ${hintedTraits(name)}`);
});

test('ingredients saved before these words existed learn them, but a person’s own answer stands', () => {
  const old: Ingredient = { id: 'my_x', name: 'Black sesame paste', one: 'x', many: 'x', category: 'cupboard', traits: [], custom: true, checked: false };
  assert.deepEqual(withHints(old).traits, ['sesame']);
  assert.deepEqual(withHints({ ...old, checked: true }).traits, []);
  assert.equal(vouched({ ...old, checked: true }, ['sesame']), true);
  assert.equal(vouched({ ...old, checked: true, unsure: ['sesame'] }, ['sesame']), false);
  assert.equal(vouched({ ...old, checked: true, unsure: ['sesame'] }, ['nuts']), true);
});

test('meal types are kept with an added recipe', () => {
  const made = buildRecipe({ ...emptyDraft, title: 'Mine', ingredients: '2 eggs', steps: 'Boil.', meals: ['Breakfast', 'Snack'] }, engine, 'own_3');
  assert.deepEqual(made.recipe.meals, ['Breakfast', 'Snack']);
  assert.equal(buildRecipe({ ...emptyDraft, title: 'Mine', ingredients: '2 eggs', steps: 'Boil.' }, engine, 'own_4').recipe.meals, undefined);
});
