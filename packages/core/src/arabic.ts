import { matchIngredient } from './import.ts';
import { normalize } from './names.ts';
import type { Ingredient } from './types.ts';

/**
 * Turns an Arabic question into the English one the helper knows. Only whole sentences count, and every food in them has to be known.
 * Half an understanding is worse than none: "what can I cook without …" must never lose the last part.
 */
const GROUPS: [RegExp, string][] = [[/^(?:مكسرات|جوز)$/, 'nuts'], [/^(?:سمك|اسماك)$/, 'fish'], [/^(?:البان|منتجات البان|لاكتوز|منتجات الالبان|الالبان|لبان)$/, 'dairy'], [/^(?:جلوتين|غلوتين|قمح)$/, 'gluten'], [/^سمسم$/, 'sesame'], [/^(?:قشريات|محار|ماكولات بحريه)$/, 'shellfish'], [/^صويا$/, 'soy']];
const WHAT = '(?:ما|ماذا|شو|ايش|وش|ايه)';
const COOK = '(?:اطبخ|اكل|اطهو|اعمل للعشاء|اعمل للغداء|نطبخ|ناكل|يمكنني ان اطبخ|استطيع ان اطبخ|ممكن اطبخ)';

type Rule = [RegExp, string | ((foods: string) => string), ('foods' | 'allergy')?];
const RULES: Rule[] = [
  [new RegExp(`^${WHAT} (?:احضر|اجهز|افعل|اعمل|اسوي|يمكنني ان احضر|يمكنني ان افعل)(?: (?:الان|في هذه اثناء|في اثناء|اثناء الانتظار|اثناء انتظار|بينما انتظر))?$`), 'What can I do meanwhile?'],
  [/^(?:خطوه )?تاليه?$|^(?:ماذا|وماذا) بعد(?: ذلك)?$/, 'Next step'], [/^(?:خطوه )?سابقه?$/, 'Previous step'], [/^(?:اعد|كرر)(?: (?:خطوه|الخطوه))?$|^مره اخري$/, 'Repeat the step'],
  [/^(?:اعرض |اظهر |اقرا |ارني |اريني |وريني )?(?:لي )?(?:خطوات|طريقه(?: تحضير| عمل)?)$/, 'Show me the steps'],
  [new RegExp(`^${WHAT} (?:ينقصني|ناقصني|ناقص|ينقص)$`), 'What am I missing?'],
  [/^(?:عندي|لدي) حساسيه$/, 'I have an allergy'], [/^(?:عندي|لدي|انا عندي|انا لدي) حساسيه (?:من |ضد |تجاه |لل|ل)(.+)$/, (f) => `I am allergic to ${f}`, 'allergy'],
  [new RegExp(`^${WHAT} ${COOK} (?:بدون|من دون|من غير|بلا) (.+)$`), (f) => `What can I cook without ${f}?`, 'foods'],
  [new RegExp(`^${WHAT} ${COOK} (?:مع |باستخدام |من |ب)(.+)$`), (f) => `What can I cook with ${f}?`, 'foods'],
  [new RegExp(`^${WHAT} ${COOK}(?: اليوم| الان| الليله)?$`), 'What can I cook?'],
  [/^(?:شيء|شي|وصفه|وصفات|طبق|اكله) (?:سريعه?|سريع)$/, 'Something under 20 minutes'],
  [/^(?:شيء|شي|وصفه|طبق|اكله) (?:في |خلال )?(?:اقل من|تحت) (\d{1,3}) (?:دقيقه|دقائق)$/, (n) => `Something under ${n} minutes`],
  [/^(?:شيء|شي|طبق|وصفه) (?:اخر|اخري|ثاني|ثانيه)$|^غيره?$/, 'Something else'],
  [/^(?:شيء|شي|طبق|وصفه|اكله) (?:بدون|من دون|من غير|بلا) (.+)$/, (f) => `Something without ${f}`, 'foods'],
  [new RegExp(`^(?:${WHAT} )?(?:هو |هي )?(?:بديل|بدائل|بدل) (.+)$`), (f) => `What can I use instead of ${f}?`, 'foods'],
  [/^(?:ماذا|بماذا|شو|ايش|بم) (?:استخدم|استعمل|اضع|احط|استبدل|يمكنني ان استخدم) (?:بدل |بدلا من |بدلا عن |مكان |عوضا عن )?(.+)$/, (f) => `What can I use instead of ${f}?`, 'foods'],
  [/^(?:ليس (?:لدي|عندي|معي)|ما (?:عندي|لدي|معي|في)|ماعندي|معنديش|ماعنديش|مفيش(?: عندي)?|لا يوجد(?: لدي| عندي)?|لا املك|نفدت?(?: مني)?|خلصت?(?: عندي)?|انتهت?ي?) (?:اي )?(.+)$/, (f) => `I have no ${f}`, 'foods'],
  [/^(?:هل )(?:فيها?|(?:ي|ت)حتوي(?: علي)?|يوجد فيها?) (.+)$/, (f) => `Does it contain ${f}?`, 'foods'],
  [/^كم (?:احتاج (?:من )?|كميه |مقدار )(.+)$/, (f) => `How much ${f}?`, 'foods'],
  [/^(?:عندي|لدي|معي|اشتريت) (.+)$/, (f) => `I have ${f}`, 'foods'],
  [/^(?:كيف )?(?:اضيف|اضافه|اضف) وصفه$/, 'How do I add a recipe?'], [/^(?:خمن|احزر)(?: .*)?$/, 'Guess what I’m in the mood for'], [/^(?:مساعده|ساعدني|ماذا تستطيع ان تفعل)$/, 'Help'],
  [/^(?:مرحبا|اهلا|اهلا وسهلا|سلام عليكم|السلام عليكم|سلام|صباح خير|مساء خير)$/, 'Hello'], [/^(?:شكرا|شكرا لك|شكرا جزيلا|تسلم)$/, 'Thanks'],
  [/^نعم$|^اي$|^ايوه?$/, 'Yes'], [/^لا$/, 'No'], [/^(.+)$/, (f) => f, 'foods'],
];

function food(word: string, all: Ingredient[]): string | null {
  const w = word.replace(/^لل|^ال(?=\p{L}{2})/u, '').trim();
  // "البان" is dairy, not "بان" with an article.
  const group = GROUPS.find(([re]) => re.test(w) || re.test(word))?.[1];
  if (group) return group;
  const i = matchIngredient(all, w);
  // One that someone added under an Arabic name would be lost in an English sentence.
  return i && /^[\x20-\x7e\u00c0-\u024f’]+$/.test(i.many) ? i.many : null;
}

/** Null when it isn't a question the helper knows. */
export function fromArabic(question: string, all: Ingredient[]): string | null {
  const q = normalize(question.replace(/[؟?!.،,؛:]+/g, (c) => (/[،,]/.test(c) ? ' ، ' : ' '))).replace(/^(?:من فضلك|لو سمحت) | (?:من فضلك|لو سمحت)$/g, '').trim();
  for (const [re, say, kind] of RULES) {
    const m = re.exec(q);
    if (!m) continue;
    if (typeof say === 'string') return say;
    if (!kind) return say(m[1]!);
    const foods = m[1]!.split(/ ، | و ?(?=\p{L})| او /u).map((x) => food(x.trim(), all));
    if (foods.every((f) => f !== null)) return say(foods.length > 1 ? `${foods.slice(0, -1).join(', ')} and ${foods.at(-1)}` : foods[0]!);
    // Not knowing what someone is allergic to is no reason to forget that they are.
    return kind === 'allergy' ? 'I have an allergy' : null;
  }
  return null;
}
