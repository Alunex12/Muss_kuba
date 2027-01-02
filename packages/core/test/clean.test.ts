import assert from 'node:assert/strict';
import { test } from 'node:test';
import { bundledCatalog, chatter, cleanPage, createEngine, draftsFromPage, emptyDraft, fillFromSteps, oddLines, pageText, scanText } from '../src/index.ts';
import { parseHtml, words, type El } from '../src/html.ts';

test('reads tags, attributes and text, also when tags are left open', () => {
  const ul = parseHtml('<ul class="a b"><li>200 g lentils<li data-x=1>1 onion</ul>').kids[0] as El;
  assert.equal(ul.attrs.class, 'a b');
  assert.deepEqual(ul.kids.map((k) => words(k).trim()), ['200 g lentils', '1 onion']);
  assert.equal((ul.kids[1] as El).attrs['data-x'], '1');
});

test('broken or huge pages neither crash nor freeze', () => {
  for (const t of ['', '<', '<div', '</p>', '<a "', '<!-- x', '<script>if (a<b)', 'salt < 5 g']) assert.doesNotThrow(() => parseHtml(t), t);
  assert.match(words(parseHtml('salt < 5 g')), /salt < 5 g/);
  const start = performance.now();
  parseHtml('<a "'.repeat(20_000));
  parseHtml('<script>'.repeat(20_000));
  parseHtml('<!--'.repeat(20_000));
  parseHtml(`${'<div>'.repeat(3_000)}${'<p>x</p>'.repeat(100_000)}`);
  assert.ok(performance.now() - start < 2_000);
});

test('a stray quote in a tag doesn’t swallow the page', () => {
  assert.match(words(parseHtml('<p title="it"s">Chop the onion.</p><p>Fry it.</p>')), /Chop the onion\.[\s\S]*Fry it\./);
});

const known = bundledCatalog.ingredients;
const recipe = '<h1>Lentil soup</h1><h2>Ingredients</h2><ul><li>200 g lentils</li><li>1 onion</li></ul><h2>Instructions</h2><ol><li>Chop the onion.</li><li>Simmer the lentils for 20 minutes.</li></ol>';
const read = (html: string) => { const { draft: d } = scanText(pageText(html, known), known); return [d.title, d.ingredients.split('\n'), d.steps.split('\n')]; };
const right = ['Lentil soup', ['200 g lentils', '1 onion'], ['Chop the onion.', 'Simmer the lentils for 20 minutes.']];

test('comments, ads and suggestions stay out of a recipe', () => {
  const extras = {
    comments: '<section class="comments"><h3>3 Comments</h3><p>Sara says: I added 2 cups spinach.</p></section>',
    'comments left open': '<div id="respond"><p>Cook it for 40 minutes instead.',
    'comments without a class': '<h2>Comments</h2><p>Cook it for 40 minutes instead.</p>',
    suggestions: '<aside><h3>You may also like</h3><a>Chicken curry</a><p>Sign up for more recipes!</p></aside>',
  };
  for (const [name, html] of Object.entries(extras)) assert.deepEqual(read(recipe + html), right, name);
  assert.deepEqual(read(recipe.replace('<li>1 onion</li>', '<li>1 onion</li><li class="ad-slot ad">Buy 2 pans today</li>')), right, 'ad in the list');
});

test('a recipe is never thrown out with its wrapper', () => {
  assert.deepEqual(read(`<body class="single comments-open has-sidebar"><div class="content with-sidebar">${recipe}</div></body>`), right);
  assert.deepEqual(read(`<form id="page">${recipe}</form>`), right);
  assert.deepEqual(read(`<aside>${recipe}</aside>`), right);
  assert.deepEqual(read(recipe.replace('<h2>Instr', '<p class="shared-loads">Serves 4</p><h2>Instr')), right);
});

test('what follows the comments under its own heading is kept', () => {
  const text = pageText(`${recipe}<h2>Comments</h2><p>Nice!</p><h2>Notes</h2><p>Keeps for 3 days.</p>`);
  assert.match(text, /Keeps for 3 days/);
  assert.doesNotMatch(text, /Nice|Comments/);
});

test('works on French and Arabic pages', () => {
  assert.deepEqual(read('<h1>Soupe</h1><h2>Ingrédients</h2><ul><li>200 g de lentilles</li><li>1 oignon</li></ul><h2>Préparation</h2><p>Faire cuire 20 minutes.</p><h3>Commentaires</h3><p>Ajouter 2 carottes, cuire 40 minutes.</p>'),
    ['Soupe', ['200 g de lentilles', '1 oignon'], ['Faire cuire 20 minutes.']]);
  assert.deepEqual(read('<h1>شوربة عدس</h1><h2>المقادير</h2><ul><li>200 غرام عدس</li><li>1 بصلة</li></ul><h2>طريقة التحضير</h2><p>اطبخ العدس 20 دقيقة.</p><h3>التعليقات</h3><p>أضف الجزر واطبخ 40 دقيقة.</p>'),
    ['شوربة عدس', ['200 غرام عدس', '1 بصلة'], ['اطبخ العدس 20 دقيقة.']]);
});

test('page text is decoded once and laid out in lines', () => {
  assert.equal(pageText('<h1>Mac &amp; cheese</h1><p>&frac12; cup\n  milk<br>Heat to 180&deg;</p><p>write &amp;lt;b&amp;gt;</p>'), 'Mac & cheese\n½ cup milk\nHeat to 180°\nwrite &lt;b&gt;');
});

test('reads recipes labelled in the page itself', () => {
  const html = `<div itemscope itemtype="https://schema.org/Recipe"><span itemprop="author" itemscope><b itemprop="name">Sara</b></span><h1 itemprop="name">Soup</h1>
    <meta itemprop="totalTime" content="PT30M"><i itemprop="recipeYield">Serves 4</i><li itemprop="recipeIngredient">200 g lentils</li>
    <div itemprop="recipeInstructions" itemscope itemtype="https://schema.org/HowToStep"><p itemprop="text">Simmer.</p></div>
    <ol itemprop="recipeInstructions"><li>Chop.</li><li>Serve.</li></ol></div>`;
  const [d, ...rest] = draftsFromPage(html, 'https://a.fr/x');
  assert.equal(rest.length, 0);
  assert.deepEqual([d!.title, d!.minutes, d!.servings, d!.ingredients, d!.steps, d!.source], ['Soup', '30', '4', '200 g lentils', 'Simmer.\nChop.\nServe.', 'https://a.fr/x']);
  const ld = { '@type': 'Recipe', name: 'From data', recipeIngredient: ['1 egg'], recipeInstructions: ['Boil it.'] };
  assert.deepEqual(draftsFromPage(`<script type="application/ld+json">${JSON.stringify(ld)}</script>${html}`, '').map((x) => x.title), ['From data']);
});

test('flags comments among the steps, and no real step', () => {
  const odd = ['Sara says: I added 2 cups spinach and it was great.', 'Thank you for this!', 'My husband loved it.', 'Subscribe for more.', 'Posted 3 days ago', 'J’ai ajouté des carottes, délicieux.', 'شكرا على الوصفة'];
  const fine = ['I like to add the salt last.', 'Add the spinach I mentioned.', 'Ajouter les carottes.', 'أضف الجزر.'];
  assert.deepEqual(chatter([...odd, ...fine].join('\n')), odd);
  for (const r of bundledCatalog.recipes) assert.deepEqual(chatter(r.steps.map((s) => s.text).join('\n')), [], r.title);
});

const list = (html: string) => `<h1>Lentil soup</h1><h2>Ingredients</h2><ul><li>200 g lentils</li><li>2 carrots</li>${html}</ul><h2>Instructions</h2><ol><li>Chop the onion.</li></ol>`;
const has = (html: string, ...want: string[]) => { const { text } = cleanPage(html, known); for (const w of want) assert.ok(text.split('\n').includes(w), `${w} is missing from:\n${text}`); };
const flagged = (html: string) => cleanPage(html, known).doubt;

test('ingredients in a block that looks like an extra are kept and flagged', () => {
  for (const html of [
    '<aside><h3>For the salsa</h3><ul><li>3 tomatoes</li><li>1 onion</li></ul></aside>',
    '<div class="ingredient-group social-share-anchor"><h3>For the salsa</h3><ul><li>3 tomatoes</li><li>1 onion</li></ul></div>',
  ]) { has(recipe + html, '3 tomatoes', '1 onion'); assert.ok(flagged(recipe + html).includes('3 tomatoes')); }
  has(list('<li class="ingredient sponsored">200 g Brand lentils</li>'), '200 g Brand lentils');
  has(`${recipe}<div class="box promo"><h3>مكوّنات الصلصة</h3><p>2 كوب حليب</p></div>`, '2 كوب حليب');
});

test('a button or a link inside a line is part of the line', () => {
  has(list('<li>100 g <button>rice</button></li><li>1 <a class="modal-trigger">onion</a></li><li>1 lemon <button>Add to cart</button></li>'), '100 g rice', '1 onion', '1 lemon');
});

test('steps in or after something that looks like an extra are kept', () => {
  has(`${recipe}<aside>Do not add salt before the lentils are soft.</aside>`, 'Do not add salt before the lentils are soft.');
  has(`${recipe}<p>Chop it.</p><div class="ad">Buy pans<p>Simmer the lentils.</p><p>Add the lemon juice.</p>`, 'Simmer the lentils.', 'Add the lemon juice.');
  const related = `${recipe}<h3>You may also like</h3><ul><li><a>Roast chicken</a></li></ul><p>Simmer the lentils gently.</p><p>Serve with lemon.</p>`;
  has(related, 'Simmer the lentils gently.', 'Serve with lemon.');
  assert.doesNotMatch(pageText(related, known), /Roast chicken/);
  has(`${recipe}<h2>Newsletter</h2><p>Join us</p><h3>Step 2</h3><p>Simmer the lentils gently.</p>`, 'Simmer the lentils gently.');
  has(`${recipe}<h2>Comments</h2><p>Nice!</p><section><h2>Notes</h2><p>Keeps for 3 days.</p></section>`, 'Keeps for 3 days.');
});

test('every item of a list is a line, whatever the list is made of', () => {
  has('<dl><dt>200 g lentils</dt><dt>1 onion</dt></dl><label><input type="checkbox"> 2 carrots</label><label>1 lemon</label><pre>3 eggs\n1 cup milk</pre><section>Chop.</section><section>Fry.</section>',
    '200 g lentils', '1 onion', '2 carrots', '1 lemon', '3 eggs', '1 cup milk', 'Chop.', 'Fry.');
});

test('pages with bold or Arabic headings are cleaned too', () => {
  const comment = '<div id="comments"><p>Add 2 cups spinach and cook 40 minutes.</p></div>';
  for (const [a, b] of [['<p><b>Ingredients</b></p>', '<p><b>Method</b></p>'], ['<h2>المكوّنات</h2>', '<h2>طريقة العمل</h2>']]) {
    const text = pageText(`<div class="post comments-open">${a}<p>200 g lentils</p>${b}<p>Simmer the lentils.</p></div>${comment}`, known);
    assert.match(text, /200 g lentils[\s\S]*Simmer the lentils/);
    assert.doesNotMatch(text, /spinach/);
  }
});

test('comments are left out when their heading stands in a box of its own', () => {
  for (const title of ['3 thoughts on “Lentil soup”', 'Comments (3)', '2 responses to Lentil soup']) {
    assert.deepEqual(read(`${recipe}<div class="cm"><div class="cm-head"><h3>${title}</h3></div><div class="cm-list"><p>Sara</p><p>Mix in 2 cups spinach, cook 40 minutes.</p></div></div>`), right, title);
  }
});

const marked = (ingredients: string, steps: string) => draftsFromPage(`<article itemscope itemtype="http://schema.org/Recipe"><h1 itemprop="name">Soup</h1>${ingredients}${steps}</article>`, '', known)[0];
const two = '<li itemprop="recipeIngredient">200 g lentils</li><li itemprop="recipeIngredient">1 onion</li>';

test('labelled recipes are read by what is shown, not by how the page is typed', () => {
  assert.equal(marked(two, '<ol itemprop="recipeInstructions"><li>Chop the onion and fry it\n   in the oil.</li><li>\n<span>2.</span>\n<span>Simmer.</span>\n</li></ol>')!.steps, 'Chop the onion and fry it in the oil.\n2. Simmer.');
  assert.equal(marked('<ul itemprop="recipeIngredient"><li>200 g lentils</li><li>1 onion</li></ul>', '<p itemprop="recipeInstructions">Chop.<br>Fry.</p>')!.ingredients, '200 g lentils\n1 onion');
  assert.equal(marked(two, '<ol itemprop="recipeInstructions"><li itemprop="recipeInstructions">Chop.</li><li itemprop="recipeInstructions">Simmer.</li></ol>')!.steps, 'Chop.\nSimmer.');
  assert.equal(marked(two, '<div itemprop="recipeInstructions"><p>Keep the oil &lt;180 °C and fry for &gt;5 minutes.</p><p>Serve.</p></div>')!.steps, 'Keep the oil <180 °C and fry for >5 minutes.\nServe.');
});

test('a recipe that is only partly labelled is read from its text', () => {
  assert.equal(marked(two, '<h2>Method</h2><ol><li itemprop="recipeInstructions">Chop the onion.</li><li>Simmer the lentils.</li></ol>'), undefined);
});

test('a comment inside a labelled recipe is flagged, and junk is left out', () => {
  const d = marked(two, '<div itemprop="recipeInstructions"><p>Chop.</p><p>Simmer.</p><div class="social-share">Share this: Facebook</div><p>Sara says: I added 2 cups spinach</p></div>')!;
  assert.equal(d.steps, 'Chop.\nSimmer.\nSara says: I added 2 cups spinach');
  assert.deepEqual(oddLines([d]), ['Sara says: I added 2 cups spinach']);
});

test('flags are the doubtful lines that are really in the recipe', () => {
  const d = { ...emptyDraft, ingredients: '200 g lentils\n3 tomatoes', steps: 'Chop.\nThank you for this!' };
  assert.deepEqual(oddLines([d, d], ['3 Tomatoes', 'Somewhere else']), ['3 tomatoes', 'Thank you for this!']);
});

test('a flagged line adds nothing to the ingredients', () => {
  const d = { ...emptyDraft, ingredients: '200 g lentils', steps: 'Stir in 2 cups milk.\nSara says: I added 2 cups spinach.' };
  const engine = createEngine(bundledCatalog);
  assert.deepEqual(fillFromSteps(d, engine, [], [], ['Sara says: I added 2 cups spinach.']).added.map((a) => a.id), ['milk']);
  assert.equal(fillFromSteps(d, engine).draft.steps, d.steps);
});

test('the writer’s story above the recipe is not a step', () => {
  const html = '<h1>Onion chicken</h1><p>I love this dish, my grandmother made it.</p><p>Serves 3</p><h2>Ingredients</h2><ul><li>2 onions</li><li>400 g chicken</li></ul><h2>Instructions</h2><p>Fry the onions.</p><p>Add the chicken and cook for 20 minutes.</p>';
  const { draft } = scanText(pageText(html, bundledCatalog.ingredients), bundledCatalog.ingredients);
  assert.deepEqual([draft.title, draft.servings, draft.steps], ['Onion chicken', '3', 'Fry the onions.\nAdd the chicken and cook for 20 minutes.']);
  // Without both headings there is no telling what is a story, so nothing goes.
  assert.match(pageText('<h1>Eggs</h1><p>Beat the eggs with a fork first.</p><h2>Ingredients</h2><p>2 eggs</p>'), /Beat the eggs/);
});
test('recipe data with a line break inside a text, or a comma too many, is still exact', () => {
  const html = '<script type="application/ld+json">{"@type":"Recipe","name":"Say \\"eggs\\", please","recipeIngredient":["2 eggs",],"recipeInstructions":"Beat the eggs.\nFry\tthem.",}</script>';
  const [d] = draftsFromPage(html, 'https://x.com', bundledCatalog.ingredients);
  assert.deepEqual([d?.title, d?.ingredients, d?.steps], ['Say "eggs", please', '2 eggs', 'Beat the eggs.\nFry them.']);
});
