import { decode, isEl, parseHtml, set, words, type El } from './html.ts';
import { matchIngredient, parseLine, type Draft } from './import.ts';
import { soundsLikePraise } from './lines.ts';
import { normalize } from './names.ts';
import { AMOUNT_FIRST, AMOUNT_ONLY, INGREDIENTS, NUMBERED, STEPS, VERBS } from './scan.ts';
import type { Ingredient } from './types.ts';

/**
 * Finds the recipe's own words on a web page. Comments are left out. Anything else that looks like an extra is left out too, unless
 * it holds something that reads like an ingredient or a step: then it is kept, and flagged for someone to look at.
 */

const NEVER = set('script style noscript svg template select iframe');
/** Around the content, as a rule. Some sites put the whole page in one, so it is checked first. */
const AROUND = set('nav footer header form aside button');
const PAGE = set('#root html body main article');
const LINES = set('br p li h1 h2 h3 h4 h5 h6 div tr dt dd dl ul ol table section article main aside header footer form blockquote pre label figure figcaption fieldset option address details summary');
/** One line of text. What stands inside belongs to it, such as a link on a food's name. */
const LINE = set('li p dt dd td label');
const INLINE = set('a span b strong em i u small mark');
const HEADING = /^h[1-6]$/;

const PART = /^[^\p{L}]*(?:ingredients?|ingr[ée]dients?|instructions?|method|directions?|preparation|pr[ée]paration|steps?|[ée]tapes?|what you(?:['’]ll)? need|(?:ال)?مقادير|(?:ال)?مكونات|(?:ال)?طريقة|التحضير|(?:ال)?خطوات)(?!\p{L})/iu;
/** Whole words of a class or an id: "comments-area", and not "shared-loads". */
const named = (w: string) => new RegExp(`(?:^|[\\s_-])(?:${w})(?=$|[\\s_-])`, 'i');
const COMMENTS = named('comments?|commentaires?|respond|reviews?');
const EXTRA = named('newsletter|subscribe|signup|related|recommended|sidebar|share|sharing|social|ads?|advert[a-z]*|sponsor[a-z]*|promo|cookies?|breadcrumbs?|popup|modal');
/** "comments-open" and "has-sidebar" tell something about a wrapper, not what it is. */
const ABOUT = /(?:^|\s)(?:(?:has|with|no|without)-\S+|\S+-(?:open|closed|enabled))(?=\s|$)/gi;

/** Headings that say nothing else. "Comments on the method" may be part of the recipe. */
const COMMENTS_TITLE = /^[^\p{L}]*(?:comments?|commentaires?|leave a (?:reply|comment)|laisse[rz] un commentaire|reviews?|avis|(?:\d+|one) (?:thoughts?|responses?|comments?|replies|commentaires?|réponses?) (?:on|to|sur|à)\s.*|التعليقات|تعليقات|اترك تعليقا?)[^\p{L}]*$/iu;
const EXTRA_TITLE = /^[^\p{L}]*(?:you (?:may|might) also (?:like|enjoy)|vous aimerez aussi|related (?:recipes|posts|articles)|more recipes|plus de recettes|newsletter|subscribe|abonnez-vous|وصفات (?:ذات صلة|مشابهة))[^\p{L}]*$/iu;
const AR_STEP = /^و?(?:أضف|أضيفي|اطبخ|اخلط|قطع|ضع|سخن|اترك|اغسل|اسلق|حرك|قلب|اسكب|قدم|يضاف|يقدم|تضاف|يوضع|توضع|يترك|نضيف|نضع|نقطع|نخلط)(?:ي|وا)?(?!\p{L})/u;
const WARNING = /^(?:do not|don['’]t|never|make sure|ne (?:pas|jamais)|n['’]\p{L}+ pas|لا )/iu;

const marks = /[\u064b-\u0652\u0640]/g;
const tidy = (t: string) => decode(t).replace(/\s+/g, ' ').trim();
const titleOf = (e: El) => tidy(words(e)).replace(marks, '');
const linesIn = (t: string) => decode(t).replace(/[^\S\n]+/g, ' ').split('\n').map((l) => l.trim()).filter(Boolean);

/** Asked again at every level of a page, so each answer is kept. */
const held = new WeakMap<El, boolean>();
/** Something inside says that the recipe is here. */
function holdsRecipe(e: El): boolean {
  let holds = held.get(e);
  if (holds === undefined) held.set(e, holds = e.kids.some((k) => isEl(k) && (saysRecipe(k) || holdsRecipe(k))));
  return holds;
}
function saysRecipe(k: El): boolean {
  if (k.tag === 'h1' || /recipeIngredient|recipeInstructions/.test(k.attrs.itemprop ?? '')) return true;
  if (HEADING.test(k.tag)) return PART.test(titleOf(k));
  // Many blogs write their headings as a short line in bold.
  if (k.tag !== 'b' && k.tag !== 'strong') return false;
  const t = titleOf(k);
  return t.length < 40 && (INGREDIENTS.test(t) || STEPS.test(t));
}

/** The heading that an element is, or that is all there is in it: <div><h3>Comments</h3></div>. */
export function headingOf(e: El): El | null {
  if (HEADING.test(e.tag)) return e;
  const kids = e.kids.filter((k) => isEl(k) || k.trim());
  return kids.length === 1 && isEl(kids[0]!) ? headingOf(kids[0]) : null;
}
/** The heading that an element opens with. */
function opening(e: El): El | null {
  if (HEADING.test(e.tag)) return e;
  const first = e.kids.find((k) => isEl(k) || k.trim());
  return first !== undefined && isEl(first) ? opening(first) : null;
}
const levelOf = (h: El) => Number(h.tag[1]);

const nameOf = (k: El) => `${k.attrs.class ?? ''} ${k.attrs.id ?? ''}`.replace(ABOUT, ' ');
/** An ad, a menu, comments and the like, unless the recipe itself is in there. */
export const isExtra = (k: El): boolean => !PAGE.has(k.tag) && (AROUND.has(k.tag) || COMMENTS.test(nameOf(k)) || EXTRA.test(nameOf(k))) && !holdsRecipe(k);
/** "Comments", "You may also like". */
export const isExtraTitle = (k: El): boolean => { const h = headingOf(k); const t = h ? titleOf(h) : ''; return COMMENTS_TITLE.test(t) || EXTRA_TITLE.test(t); };
/** Reads like something to do. */
export const stepLike = (t: string): boolean => { const plain = t.replace(marks, ''); return VERBS.test(plain) || AR_STEP.test(plain); };

class Cleaner {
  doubt: string[] = [];
  known: Ingredient[];
  constructor(known: Ingredient[]) { this.known = known; }

  isFood(t: string): boolean {
    if (AMOUNT_FIRST.test(t) || AMOUNT_ONLY.test(t)) return true;
    const p = parseLine(t);
    return !!p && p.qty > 0 && (p.unit !== 'pcs' || !!matchIngredient(this.known, p.name));
  }

  /** Links don't count: "Roast chicken" under "You may also like" is another recipe. */
  readsLikeRecipe(e: El): boolean {
    const own = (k: El | string): string => (!isEl(k) ? k.replace(/\s+/g, ' ') : k.tag === 'a' || NEVER.has(k.tag) ? ' ' : LINES.has(k.tag) ? `\n${k.kids.map(own).join('')}\n` : k.kids.map(own).join(''));
    return linesIn(own(e)).some((l) => { const t = l.replace(marks, ''); return stepLike(t) || WARNING.test(t) || NUMBERED.test(t) || this.isFood(l); });
  }

  text(e: El, line = false, pre = false): string {
    let out = '';
    /** The level of a heading such as "Comments", while what stands under it is left out. */
    let skip = 0;
    let comments = false;
    const inLine = LINE.has(e.tag) || (line && INLINE.has(e.tag));
    for (const k of e.kids) {
      if (!isEl(k)) { if (!skip) out += pre ? k : k.replace(/\s+/g, ' '); continue; }
      if (NEVER.has(k.tag)) continue;
      const alone = headingOf(k);
      const title = alone ? titleOf(alone) : '';
      if (alone && (COMMENTS_TITLE.test(title) || EXTRA_TITLE.test(title))) {
        skip = skip ? Math.min(skip, levelOf(alone)) : levelOf(alone);
        comments = COMMENTS_TITLE.test(title);
        continue;
      }
      const holds = (skip > 0 || AROUND.has(k.tag) || !!k.attrs.class || !!k.attrs.id) && holdsRecipe(k);
      const head = skip ? opening(k) : null;
      if (head && (levelOf(head) <= skip || PART.test(titleOf(head)) || NUMBERED.test(titleOf(head)))) skip = 0;
      if (holds) skip = 0;

      if (k.tag === 'button' && inLine) {
        // A button on a food's name, and not "Add to cart".
        const t = titleOf(k);
        if (!skip && (AMOUNT_ONLY.test(tidy(out)) || matchIngredient(this.known, t))) out += ` ${this.text(k, true)} `;
        continue;
      }
      if (!holds) {
        const name = PAGE.has(k.tag) || (inLine && INLINE.has(k.tag)) ? '' : nameOf(k);
        if ((skip && comments) || COMMENTS.test(name)) continue;
        if (skip || AROUND.has(k.tag) || EXTRA.test(name)) {
          if (!this.readsLikeRecipe(k)) continue;
          // The recipe goes on here, so what follows isn't an extra either.
          skip = 0;
          const kept = this.text(k, inLine);
          this.doubt.push(...linesIn(kept));
          out += `\n${kept}\n`;
          continue;
        }
      }
      const inner = this.text(k, inLine, pre || k.tag === 'pre');
      out += LINES.has(k.tag) ? `\n${inner}\n` : ` ${inner} `;
    }
    return out;
  }
}

/** The lines of one element, cleaned in the same way. */
export const linesOf = (e: El, known: Ingredient[] = []): string[] => linesIn(new Cleaner(known).text(e));

/** With a heading for the ingredients and one for the steps, whole sentences above both are the writer's story. Short lines stay: the name, "Serves 4". */
function withoutIntro(lines: string[]): string[] {
  const [a, b] = [INGREDIENTS, STEPS].map((re) => lines.findIndex((l) => l.length < 40 && re.test(l.replace(marks, '')))) as [number, number];
  if (a < 0 || b < 0) return lines;
  const first = Math.min(a, b);
  return lines.filter((l, i) => i >= first || !(l.length > 120 || (/[.!?؟…]["”»)]?$/.test(l) && l.split(' ').length > 4)));
}

/** The text of a page, one line per paragraph, and the lines that may not belong to the recipe. */
export function cleanPage(html: string, known: Ingredient[] = []): { text: string; doubt: string[] } {
  const c = new Cleaner(known);
  return { text: withoutIntro(linesIn(c.text(parseHtml(html)))).join('\n'), doubt: c.doubt };
}
export const pageText = (html: string, known: Ingredient[] = []): string => cleanPage(html, known).text;

/** Someone telling how it went, or the site asking for something. Steps tell you what to do. */
const CHATTER = new RegExp(`(?<!\\p{L})(?:${[
  '(?:says?|said|wrote|a écrit)\\s*:', 'i(?:[’\']ve)?\\s+(?:just\\s+|also\\s+)?(?:made|added|used|tried|loved?|doubled|substituted|subbed)', 'my (?:husband|wife|kids|family|son|daughter)',
  '(?:thanks|thank you) (?:for|so)', 'newsletter', 'subscribe', 'sign up', 'log in', 'click here', 'leave a (?:comment|reply)', '\\d+ (?:days?|weeks?|months?|years?) ago',
  'j[’\']ai (?:fait|ajouté|mis|essayé|adoré|remplacé|utilisé)', 'mon mari', 'ma femme', 'mes enfants', 'merci (?:pour|beaucoup)', 'abonnez[ -]vous', 'inscrivez[ -]vous', 'laissez un commentaire', 'il y a \\d+ (?:jours?|semaines?|mois|ans?)',
  '(?:full |get the )?recipe (?:at|on|in) (?:my|the|our) (?:bio|blog|site|website|link)', 'شكرا', 'جربت(?:ها|ه)?', 'أضفت', 'اشترك(?:وا|ي)?', 'اترك تعليقا?', 'زوجي', 'قبل \\d+ (?:يوم|أيام|أسابيع|أشهر|سنوات)',
].join('|')})(?!\\p{L})`, 'iu');

/** The steps that may not belong to the recipe, one per line, for someone to look at. Nothing is taken out. */
export const chatter = (steps: string): string[] => steps.split('\n').filter((l) => CHATTER.test(l.replace(/[\u064b-\u0652]/g, '')) || soundsLikePraise(l) || /https?:\/\/|\bwww\./i.test(l));

/** The lines of these recipes to look at twice: steps that sound like a comment, and what the page left in doubt. */
export function oddLines(drafts: Draft[], doubt: string[] = []): string[] {
  const unsure = new Set(doubt.map(normalize));
  return [...new Set(drafts.flatMap((d) => {
    const odd = new Set(chatter(d.steps));
    return [...d.ingredients.split('\n').filter((l) => unsure.has(normalize(l))), ...d.steps.split('\n').filter((l) => odd.has(l) || unsure.has(normalize(l)))];
  }).map((l) => l.trim()).filter(Boolean))];
}
