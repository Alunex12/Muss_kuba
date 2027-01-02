# Clean Pages Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A recipe link gives only the recipe: no comments, ads or newsletters saved as steps, with doubtful lines shown for checking.

**Architecture:** A small HTML reader in `packages/core` turns a page into a tree. One module prunes that tree and gives back text for the existing `scanText` / `scanRecipes`; `links.ts` also reads recipe microdata from it. The add screen shows lines that read like chatter and lets the person keep or remove them.

**Tech Stack:** TypeScript run directly by Node 22.18+, `node:test`, React Native 0.88 / Expo 58.

**Spec:** `docs/superpowers/specs/2027-01-01-recipe-intelligence-design.md` (stage 1)

## Global Constraints

- `packages/core` has no dependencies and no DOM.
- No cloud AI, API keys or required server.
- When unsure, keep the line and flag it. Never silently drop a real ingredient or step.
- Structured recipe data wins over page text.
- Every sentence on a screen has French and Arabic in `apps/mobile/src/i18n/phrases.ts`, listed once.
- Imports inside `packages/core/src` keep the `.ts` extension.
- Commit only if the person has asked for commits. Otherwise leave the changes in the working tree.

## Review Focus

1. A page whose `<body>` or wrapper has a class such as `comments-open` or `has-sidebar`: the recipe survives (Task 2).
2. A page wrapped whole in a `<form>`, or a recipe inside an `<aside>`: the recipe survives (Task 2).
3. Broken HTML (unclosed tags, a stray `<`, missing quotes) or a very large page: no crash and no freeze (Task 1).
4. The author's name inside recipe microdata: it never becomes the recipe's title (Task 3).
5. A real step that sounds personal, "I like to add the salt last.": not flagged (Task 4).

## Files

| File | Job |
| --- | --- |
| Create `packages/core/src/html.ts` | HTML text to a tree. Knows nothing about recipes |
| Create `packages/core/src/clean.ts` | Prunes the tree, gives the page's text, spots chatter |
| Modify `packages/core/src/links.ts` | Microdata, next to the JSON-LD reading |
| Modify `packages/core/src/index.ts` | Exports `clean.ts` only |
| Modify `apps/mobile/src/data/reader.ts`, `screens/AddRecipe.tsx`, `i18n/phrases.ts` | Use it and show flagged lines |
| Create `packages/core/test/clean.test.ts` | All core tests below |

---

### Task 0: Working baseline

- [ ] **Step 1:** Run `npm install` in the project root. `expo-speech`, `expo-speech-recognition` and `yoga-layout` are listed but not installed. `git diff --stat package-lock.json` should be empty; if not, stop and report it.
- [ ] **Step 2:** Run `npm test` and `npm run typecheck`. Expected: both pass. If not, report the failures before going on.

### Task 1: Read HTML into a tree

**Files:** Create `packages/core/src/html.ts`, `packages/core/test/clean.test.ts`

**Interfaces:**
- Produces: `interface El { tag: string; attrs: Record<string, string>; kids: (El | string)[] }`, `parseHtml(html: string): El` (root tag `'#root'`, text left undecoded), `isEl(k: El | string): k is El`, `words(k: El | string): string` (all text under a node, joined with spaces)

- [ ] **Step 1: Write the failing tests**

```ts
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
  parseHtml(`${'<div>'.repeat(3_000)}${'<p>x</p>'.repeat(100_000)}`);
  assert.ok(performance.now() - start < 2_000);
});
```

- [ ] **Step 2:** Run `node --test packages/core/test/clean.test.ts`. Expected: FAIL, `html.ts` not found.
- [ ] **Step 3: Implement.** One forward pass with an open-element stack.
  - Void elements never open. `script`, `style`, `noscript`, `svg`, `template` and `textarea` take everything up to their closing tag as one piece of text.
  - A new `li` closes an open `li` directly above it; the same for `p`. A closing tag with no match is ignored.
  - Past 400 open elements, attach new ones without opening them, so later recursion stays safe.
  - Find a tag's end by hopping between quotes and `>` with `indexOf`. One regular expression for a whole tag took 2.8 s on the test above. When no `>` is left in the page, the rest is text.
- [ ] **Step 4:** Run the same command. Expected: PASS.
- [ ] **Step 5:** Commit `read web pages as a tree`.

### Task 2: Remove what isn't the recipe

**Files:** Create `packages/core/src/clean.ts`; modify `packages/core/src/links.ts` (export `decode`), `packages/core/src/index.ts`; test `packages/core/test/clean.test.ts`

**Interfaces:**
- Consumes: Task 1
- Produces: `pageText(html: string): string`, one line per block, entities decoded

- [ ] **Step 1: Write the failing tests**

```ts
const known = bundledCatalog.ingredients;
const recipe = '<h1>Lentil soup</h1><h2>Ingredients</h2><ul><li>200 g lentils</li><li>1 onion</li></ul><h2>Instructions</h2><ol><li>Chop the onion.</li><li>Simmer the lentils for 20 minutes.</li></ol>';
const read = (html: string) => { const { draft: d } = scanText(pageText(html), known); return [d.title, d.ingredients.split('\n'), d.steps.split('\n')]; };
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
  assert.match(pageText(`${recipe}<h2>Comments</h2><p>Nice!</p><h2>Notes</h2><p>Keeps for 3 days.</p>`), /Keeps for 3 days/);
});

test('works on French and Arabic pages', () => {
  assert.deepEqual(read('<h1>Soupe</h1><h2>Ingrédients</h2><ul><li>200 g de lentilles</li><li>1 oignon</li></ul><h2>Préparation</h2><p>Faire cuire 20 minutes.</p><h3>Commentaires</h3><p>Ajouter 2 carottes, cuire 40 minutes.</p>'),
    ['Soupe', ['200 g de lentilles', '1 oignon'], ['Faire cuire 20 minutes.']]);
  assert.deepEqual(read('<h1>شوربة عدس</h1><h2>المقادير</h2><ul><li>200 غرام عدس</li><li>1 بصلة</li></ul><h2>طريقة التحضير</h2><p>اطبخ العدس 20 دقيقة.</p><h3>التعليقات</h3><p>أضف الجزر واطبخ 40 دقيقة.</p>'),
    ['شوربة عدس', ['200 غرام عدس', '1 بصلة'], ['اطبخ العدس 20 دقيقة.']]);
});
```

- [ ] **Step 2:** Run `node --test packages/core/test/clean.test.ts`. Expected: FAIL, `pageText` missing.
- [ ] **Step 3: Implement `pageText`.** Rules, in order:
  1. An element *holds the recipe* when something inside it is an `h1`, a heading that starts with a word for ingredients or method in English, French or Arabic, or has `itemprop` `recipeIngredient` or `recipeInstructions`. Such an element is never dropped; its children are checked instead.
  2. Drop `script style noscript svg template` always, and `nav footer header form aside button iframe select` unless they hold the recipe.
  3. Drop an element whose `class` or `id` has one of these as a whole word, split on spaces, `-` and `_`: comment(s), commentaire(s), respond, review(s), newsletter, subscribe, signup, related, recommended, sidebar, share, sharing, social, ad(s), advert…, sponsor…, promo, cookie(s), breadcrumb(s), popup, modal. Never `html`, `body`, `main` or `article`.
  4. A heading that is only "Comments", "3 Comments", "Leave a reply", "Reviews", "You may also like", "Related recipes", "More recipes", "Newsletter" or "Subscribe", or the French or Arabic equivalent, is dropped with its following siblings, up to the next heading of the same or a higher level.
  5. Write the text directly from the tree, with a new line after `br p li h1-h6 div tr`. Don't pass it back through `htmlToText`, which would delete a kept form.
- [ ] **Step 4:** Run `node --test "packages/core/test/*.test.ts"`. Expected: PASS, including the older tests.
- [ ] **Step 5:** Commit `keep comments and ads out of recipes`.

### Task 3: Read recipe microdata

**Files:** Modify `packages/core/src/links.ts`; test `packages/core/test/clean.test.ts`

**Interfaces:**
- Consumes: Task 1
- Produces: `draftsFromPage(html, source): Draft[]`, same signature, now falling back to microdata when JSON-LD gives no recipe

- [ ] **Step 1: Write the failing test**

```ts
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
```

- [ ] **Step 2:** Run `node --test packages/core/test/clean.test.ts`. Expected: FAIL, no recipe found.
- [ ] **Step 3: Implement.** Move the part of `draftsFromPage` that turns a schema.org node into a `Draft` into `draftFromNode(node: Record<string, unknown>, source: string): Draft | null`. Build the same kind of node from microdata: collect `itemprop` under each `itemscope` whose `itemtype` ends in `schema.org/Recipe`, don't enter nested `itemscope`s, prefer `content` and `datetime` over text, accept the old name `ingredients`, and split instructions into lines. Keep the limit of 20 recipes and the removal of duplicate names.
- [ ] **Step 4:** Run `node --test "packages/core/test/*.test.ts"`. Expected: PASS.
- [ ] **Step 5:** Commit `read recipes labelled with microdata`.

### Task 4: Spot lines that sound like a comment

**Files:** Modify `packages/core/src/clean.ts`; test `packages/core/test/clean.test.ts`

**Interfaces:**
- Produces: `chatter(steps: string): string[]`, the lines of a draft's steps that may not belong, unchanged and in order

- [ ] **Step 1: Write the failing test**

```ts
test('flags comments among the steps, and no real step', () => {
  const odd = ['Sara says: I added 2 cups spinach and it was great.', 'Thank you for this!', 'My husband loved it.', 'Subscribe for more.', 'Posted 3 days ago', 'J’ai ajouté des carottes, délicieux.', 'شكرا على الوصفة'];
  const fine = ['I like to add the salt last.', 'Add the spinach I mentioned.', 'Ajouter les carottes.', 'أضف الجزر.'];
  assert.deepEqual(chatter([...odd, ...fine].join('\n')), odd);
  for (const r of bundledCatalog.recipes) assert.deepEqual(chatter(r.steps.map((s) => s.text).join('\n')), [], r.title);
});
```

- [ ] **Step 2:** Run `node --test packages/core/test/clean.test.ts`. Expected: FAIL, `chatter` missing.
- [ ] **Step 3: Implement** with word lists for the three languages. Use `(?<!\p{L})` and `(?!\p{L})` instead of `\b`, which fails after "é" and in Arabic.
- [ ] **Step 4:** Run `node --test "packages/core/test/*.test.ts"`. Expected: PASS.
- [ ] **Step 5:** Commit `spot comments among steps`.

### Task 5: Use it in the app

**Files:** Modify `apps/mobile/src/data/reader.ts`, `apps/mobile/src/screens/AddRecipe.tsx`, `apps/mobile/src/i18n/phrases.ts`, `README.md`

**Interfaces:**
- Consumes: `pageText`, `chatter`
- Produces: `ReadDone.odd?: string[]`, step lines to look at twice

- [ ] **Step 1: Link reading.** In `readLink`, when `draftsFromPage` finds nothing, scan `pageText(page.body)`. If that lacks ingredients or steps, scan `htmlToText(page.body)` as today, so no page that works now stops working. Return the `sort(...)` result with `odd` set to `chatter` of every found draft's steps.
- [ ] **Step 2: Add screen.** Keep `odd` in state, set and cleared exactly where `unsure` is. Above the Steps field, for each `odd` line still present in `draft.steps`, show in amber `These lines may not be part of the recipe:` then the line (`raw`) with two chips: `Keep` (stops flagging it) and `Delete` (deletes that line from the steps). In the list of several recipes, add these lines to the existing "Check …" text.
- [ ] **Step 3: Translations.** Add to `phrases.ts` (`Keep` and `Delete` are already there):

| English | French | Arabic |
| --- | --- | --- |
| These lines may not be part of the recipe: | Ces lignes ne font peut-être pas partie de la recette : | قد لا تكون هذه الأسطر جزءًا من الوصفة: |

- [ ] **Step 4:** In the README table, change the "Recipe website" row to: "The phone opens the page and uses its recipe data (schema.org), or its text without comments, ads and suggestions. Lines that still sound like a comment are shown for checking".
- [ ] **Step 5:** Run `npm test` and `npm run typecheck`. Expected: PASS.
- [ ] **Step 6: Check by eye.** In the web preview, temporarily start with `odd` filled, check both chips in English and Arabic, then undo that. The preview can't open links, so the full path needs a phone: open one labelled recipe site, one blog with comments, and one page that isn't a recipe. Report which of these were really done.
- [ ] **Step 7:** Commit `clean recipe pages in the app`.

## Not in this plan

Videos, translation and the helper (stages 2 to 4). Pages that build their content with JavaScript and have no recipe data still end in "The full recipe wasn't found on that page".

## Changed after the review (2027-01-01)

- Only comments are dropped for certain. Any other extra that holds something like an ingredient or a step is kept and flagged. `cleanPage(html, known)` returns the text and those doubtful lines; `oddLines(drafts, doubt)` gives the ones to show.
- Flags cover ingredients as well as steps. A flagged line adds nothing to the ingredients until it is kept.
- Microdata is read as lines of text, like the page itself. A recipe that is only partly labelled is read from the page's text.
- Known limit: a long blog article without recipe labels still leaves many of its paragraphs among the steps.
