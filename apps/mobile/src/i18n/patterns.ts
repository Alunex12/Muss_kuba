import type { Help } from './tr.ts';

type Say = (m: string[], h: Help) => string;
const N = '(\\d+)';
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
const SHUHUR = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];

const s = (n: string, one: string, many: string) => `${n} ${Number(n) < 2 ? one : many}`;
/** Arabic counts differently for one, two, 3 to 10, and more. */
export const count = (n: string, [one, two, few, many]: [string, string, string, string]): string => {
  const k = Number(n) % 100;
  return Number(n) === 1 ? one : Number(n) === 2 ? two : k >= 3 && k <= 10 ? `${n} ${few}` : `${n} ${many}`;
};
const dish: [string, string, string, string] = ['طبق واحد', 'طبقان', 'أطباق', 'طبقًا'];
const minute: [string, string, string, string] = ['دقيقة واحدة', 'دقيقتان', 'دقائق', 'دقيقة'];
const swap: [string, string, string, string] = ['بديل واحد', 'بديلان', 'بدائل', 'بديلًا'];
const thing: [string, string, string, string] = ['مكوّن واحد', 'مكوّنان', 'مكوّنات', 'مكوّنًا'];
const recipe: [string, string, string, string] = ['وصفة واحدة', 'وصفتان', 'وصفات', 'وصفة'];
const step: [string, string, string, string] = ['خطوة واحدة', 'خطوتان', 'خطوات', 'خطوة'];
const day: [string, string, string, string] = ['يوم واحد', 'يومان', 'أيام', 'يومًا'];
const kcal: [string, string, string, string] = ['سعرة واحدة', 'سعرتان', 'سعرات', 'سعرة'];
const p = (re: string) => new RegExp(`^${re}$`, 'su');
const cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
const low = (t: string) => (/^(?:Moyen|Asie|Muss)/.test(t) ? t : t.charAt(0).toLowerCase() + t.slice(1));
/** "d’huile", "de riz". */
export const de = (name: string): string => (/^(?:[aeiouàâéèêëîïôœ]|h(?:uile|erbe))/i.test(name) ? `d’${name}` : `de ${name}`);
/** "2 onions and 1 lemon": every part is an amount of its own. */
const each = (t: string, h: Help, and: string) => t.split(' and ').map((x) => h.all(x)).join(and);
/** What a timer in the list says after its name: "time’s up", "stir now" or the clock. */
const ending = (t: string, h: Help) => (t === 'time’s up' ? 'c’est l’heure' : /^\p{Ll}/u.test(t) ? low(h.all(cap(t))) : h.all(t));
/** “a” and “b” are someone's own words, so only the word between them changes. */
const quoted = (t: string, and: string) => t.replace(/” and “/g, `”${and}“`);

/** Sentences with something in them. The first that fits is used, so the narrow ones stand before the wide ones. */
export const patterns: [en: RegExp, fr: Say, ar: Say][] = [
  // What a screen reader says for a dish: name, time, then what is missing.
  [p(`(.+), ${N} minutes\\. (.+)`), (m, h) => `${h.all(m[1]!)}, ${m[2]} minutes. ${m[3]!.replace(/\.+$/, '').split(/\.+ /).map(h.all).join('. ')}`, (m, h) => `${h.all(m[1]!)}، ${count(m[2]!, minute)}. ${m[3]!.replace(/\.+$/, '').split(/\.+ /).map(h.all).join('. ')}`],
  // Timers: "1 h 30 min", "4 min 10 s".
  [p('(?=\\d+ (?:h|min|s)(?: |$))(?!\\d+ min$)(?:(\\d+) h)? ?(?:(\\d+) min)? ?(?:(\\d+) s)?'), (m) => [m[1] && `${m[1]} h`, m[2] && `${m[2]} min`, m[3] && `${m[3]} s`].filter(Boolean).join(' '), (m) => [m[1] && count(m[1], ['ساعة واحدة', 'ساعتان', 'ساعات', 'ساعة']), m[2] && count(m[2], minute), m[3] && count(m[3], ['ثانية واحدة', 'ثانيتان', 'ثوانٍ', 'ثانية'])].filter(Boolean).join(' و')],
  [p('Timer, ([^:]+)(?:: (.+))?'), (m, h) => `Minuteur, ${h.all(m[1]!)}${m[2] ? ` : ${ending(m[2], h)}` : ''}`, (m, h) => `مؤقت ${h.all(m[1]!)}${m[2] ? `: ${h.all(cap(m[2]))}` : ''}`],
  [p('Time’s up: (?!step)([^.]+)(\\.?)'), (m, h) => `C’est l’heure : ${h.all(m[1]!)}${m[2]}`, (m, h) => `انتهى الوقت: ${h.all(m[1]!)}${m[2]}`],
  [p('You can start step (\\d+) now\\.'), (m) => `Vous pouvez commencer l’étape ${m[1]}.`, (m) => `يمكنك بدء الخطوة ${m[1]} الآن.`],
  [p('Have ready for step (\\d+):'), (m) => `À préparer pour l’étape ${m[1]} :`, (m) => `جهّز للخطوة ${m[1]}:`],
  // Counts
  [p(`${N} minutes?`), (m) => s(m[1]!, 'minute', 'minutes'), (m) => count(m[1]!, minute)],
  [p(`${N} min`), (m) => `${m[1]} min`, (m) => `${m[1]} د`],
  [p(`${N} dish(?:es)?`), (m) => s(m[1]!, 'plat', 'plats'), (m) => count(m[1]!, dish)],
  [p(`${N} ingredients?`), (m) => s(m[1]!, 'ingrédient', 'ingrédients'), (m) => count(m[1]!, thing)],
  [p(`${N} steps?`), (m) => s(m[1]!, 'étape', 'étapes'), (m) => count(m[1]!, step)],
  [p(`${N} servings?`), (m) => s(m[1]!, 'portion', 'portions'), (m) => count(m[1]!, ['حصة واحدة', 'حصتان', 'حصص', 'حصة'])],
  [p(`${N} (?:person|people)`), (m) => s(m[1]!, 'personne', 'personnes'), (m) => count(m[1]!, ['شخص واحد', 'شخصان', 'أشخاص', 'شخصًا'])],
  [p(`${N} days?`), (m) => s(m[1]!, 'jour', 'jours'), (m) => count(m[1]!, day)],
  [p(`${N} days left`), (m) => `Encore ${m[1]} jours`, (m) => `بقي ${count(m[1]!, day)}`],
  [p(`${N} recipes? (left|found)`), (m) => `${s(m[1]!, 'recette', 'recettes')} ${m[2] === 'left' ? (m[1] === '1' ? 'restante' : 'restantes') : m[1] === '1' ? 'trouvée' : 'trouvées'}`, (m) => (m[2] === 'left' ? `بقي ${count(m[1]!, recipe)}` : `وجدنا ${count(m[1]!, recipe)}`)],
  [p(`${N} ingredients?, ${N} steps?`), (m) => `${s(m[1]!, 'ingrédient', 'ingrédients')}, ${s(m[2]!, 'étape', 'étapes')}`, (m) => `${count(m[1]!, thing)}، ${count(m[2]!, step)}`],
  [p(`(~?)${N} kcal`), (m) => `${m[1]}${m[2]} kcal`, (m) => count(m[2]!, kcal)],
  [p(`About ${N} calories a serving`), (m) => `Environ ${m[1]} calories par portion`, (m) => `نحو ${count(m[1]!, kcal)} للحصة`],
  [p(`About ${N} calories a serving, without (.+)`), (m, h) => `Environ ${m[1]} calories par portion, sans compter : ${h.list(m[2]!)}`, (m, h) => `نحو ${count(m[1]!, kcal)} للحصة، دون احتساب: ${h.list(m[2]!)}`],
  [p(`${N} (${MONTHS.join('|')})`), (m) => `${m[1]} ${MOIS[MONTHS.indexOf(m[2]!)]}`, (m) => `${m[1]} ${SHUHUR[MONTHS.indexOf(m[2]!)]}`],

  // Kitchen
  [p('Protein (\\d+) g, carbs (\\d+) g, fat (\\d+) g'), (m) => `Protéines ${m[1]} g, glucides ${m[2]} g, lipides ${m[3]} g`, (m) => `بروتين ${m[1]} غ، كربوهيدرات ${m[2]} غ، دهون ${m[3]} غ`],
  [p('In 100 g: (\\d+) kcal'), (m) => `Pour 100 g : ${m[1]} kcal`, (m) => `في 100 غ: ${count(m[1]!, kcal)}`],
  [p(`(${MONTHS.join('|')}) (\\d{4})`), (m) => `${cap(MOIS[MONTHS.indexOf(m[1]!)]!)} ${m[2]}`, (m) => `${SHUHUR[MONTHS.indexOf(m[1]!)]} ${m[2]}`],
  [p(`${N} recipes on this page`), (m) => `${m[1]} recettes sur cette page`, (m) => `${count(m[1]!, recipe)} في هذه الصفحة`],
  [p(`Get ${N} recipes?`), (m) => `Obtenir ${s(m[1]!, 'recette', 'recettes')}`, (m) => `احصل على ${count(m[1]!, recipe)}`],
  [p(`Opened ${N} of ${N} recipes`), (m) => `${m[1]} recettes ouvertes sur ${m[2]}`, (m) => `فُتحت ${m[1]} من ${m[2]}`],
  [p('Couldn’t read (.+)\\.'), (m) => `Impossible de lire ${m[1]}.`, (m) => `تعذرت قراءة ${m[1]}.`],
  [p('The closest thing in the app is (.+)\\. Dishes can swap one for the other\\.'), (m, h) => `Le plus proche dans l’application : ${h.food(m[1]!)}. Les plats peuvent remplacer l’un par l’autre.`, (m, h) => `الأقرب إليه في التطبيق: ${h.food(m[1]!)}. يمكن أن يحل أحدهما محل الآخر.`],
  [p('Like (.+)'), (m, h) => `Proche de : ${h.food(m[1]!)}`, (m, h) => `يشبه ${h.food(m[1]!)}`],
  [p(`${N} to buy`), (m) => `${m[1]} à acheter`, (m) => `${m[1]} للشراء`],
  [p('Plus (.+) water'), (m, h) => `Et ${each(m[1]!, h, ' et ')} d’eau`, (m, h) => `و${each(m[1]!, h, ' و')} ماء`],
  [p('((?:\\d+ )?\\d+(?:\\/\\d)?(?: (?:ml|l|g|tbsp|tsp|handfuls?))?) water'), (m, h) => `${h.all(m[1]!)} d’eau`, (m, h) => `${h.all(m[1]!)} ماء`],
  [p(`Shopping list, ${N} to buy`), (m) => `Liste de courses, ${m[1]} à acheter`, (m) => `قائمة التسوق، ${m[1]} للشراء`],
  [p('You always have (.+)'), (m, h) => `Toujours chez vous : ${h.list(m[1]!)}`, (m, h) => `دائمًا لديك: ${h.list(m[1]!)}`],
  [p('(.+): hidden by your preferences'), (m, h) => `${h.food(m[1]!)} : masqué par vos préférences`, (m, h) => `${h.food(m[1]!)}: مخفي بسبب تفضيلاتك`],
  [p('That’s (?!the )(.+)'), (m, h) => `C’est ${h.food(m[1]!)}`, (m, h) => `هذا هو ${h.food(m[1]!)}`],
  [p('Nothing called “(.+)”'), (m) => `Rien du nom de « ${m[1]} »`, (m) => `لا شيء باسم “${m[1]}”`],
  [p('Add “(.+)” as new'), (m) => `Ajouter « ${m[1]} »`, (m) => `أضف “${m[1]}” كجديد`],
  [p('We assume you always have (.+)\\. You can change this in Preferences\\.'), (m, h) => `Nous supposons que vous avez toujours : ${h.list(m[1]!)}. Vous pouvez le changer dans Préférences.`, (m, h) => `نفترض أن لديك دائمًا: ${h.list(m[1]!)}. يمكنك تغيير ذلك في التفضيلات.`],
  [p(`Cook ${N} dish(?:es)?`), (m) => `Cuisiner ${s(m[1]!, 'plat', 'plats')}`, (m) => `اطبخ ${m[1] === '1' ? 'طبقًا' : m[1] === '2' ? 'طبقين' : count(m[1]!, dish)}`],
  [p(`Start with ${N} ingredients?`), (m) => `Commencer avec ${s(m[1]!, 'ingrédient', 'ingrédients')}`, (m) => `ابدأ مع ${m[1] === '2' ? 'مكوّنين' : count(m[1]!, thing)}`],

  // Dishes
  [p('Needs (.+?)'), (m, h) => `Il manque : ${h.list(m[1]!)}`, (m, h) => `ينقص: ${h.list(m[1]!)}`],
  [p(`(.+ instead of [^.]+?), plus ${N} more swaps?`), (m, h) => `${h.all(m[1]!)}, et ${s(m[2]!, 'autre remplacement', 'autres remplacements')}`, (m, h) => `${h.all(m[1]!)}، و${count(m[2]!, swap)} غيره`],
  [p('(.+ instead of [^.]+)\\. (Needs [^.]+)\\.'), (m, h) => `${h.all(m[1]!)}. ${h.all(m[2]!)}.`, (m, h) => `${h.all(m[1]!)}. ${h.all(m[2]!)}.`],
  [p('(.+ instead of [^,]+), (.+ instead of .+)'), (m, h) => `${h.all(m[1]!)}, ${low(h.all(m[2]!))}`, (m, h) => `${h.all(m[1]!)}، ${h.all(m[2]!)}`],
  [p('(.+) instead of (.+)'), (m, h) => `${cap(h.list(m[1]!))} au lieu ${de(h.list(m[2]!))}`, (m, h) => `${h.list(m[1]!)} بدل ${h.list(m[2]!)}`],
  [p('Instead of (.+)'), (m, h) => `Au lieu ${de(h.list(m[1]!))}`, (m, h) => `بدل ${h.list(m[1]!)}`],
  [p('Not in your kitchen\\. Replaces (.+)\\.'), (m, h) => `Pas dans votre cuisine. Remplace : ${h.list(m[1]!)}.`, (m, h) => `ليس في مطبخك. بديل عن ${h.list(m[1]!)}.`],
  [p('Replaces (.+), which you don’t eat'), (m, h) => `Remplace : ${h.list(m[1]!)}, que vous ne mangez pas`, (m, h) => `بديل عن ${h.list(m[1]!)}، الذي لا تأكله`],
  [p('Contains pork or alcohol: (.+)\\. Change it above and in the steps if you want something else\\.'), (m, h) => `Contient du porc ou de l’alcool : ${h.list(m[1]!)}. Changez-le ci-dessus et dans les étapes si vous préférez autre chose.`, (m, h) => `يحتوي على لحم خنزير أو كحول: ${h.list(m[1]!)}. غيّره أعلاه وفي الخطوات إن أردت غيره.`],
  [p('Contains (.+), which you don’t eat\\.'), (m, h) => `Contient : ${h.list(m[1]!)}, que vous ne mangez pas.`, (m, h) => `يحتوي على ${h.list(m[1]!)}، وهو ما لا تأكله.`],
  [p(`Uses ${N} things? you have`), (m) => `Utilise ${s(m[1]!, 'ingrédient', 'ingrédients')} que vous avez`, (m) => `يستخدم ${count(m[1]!, thing)} لديك`],
  [p(`Uses ${N} things? you have, ${N} swaps?`), (m) => `Utilise ${s(m[1]!, 'ingrédient', 'ingrédients')} que vous avez, ${s(m[2]!, 'remplacement', 'remplacements')}`, (m) => `يستخدم ${count(m[1]!, thing)} لديك، ${count(m[2]!, swap)}`],
  [p(`Helps finish your (.+), uses ${N} more things?`), (m, h) => `Aide à finir : ${h.list(m[1]!)}. Utilise aussi ${s(m[2]!, 'autre ingrédient', 'autres ingrédients')}`, (m, h) => `يساعد على استهلاك ${h.list(m[1]!)}، ويستخدم ${count(m[2]!, thing)} غيره`],
  [p('Helps finish your (.+)'), (m, h) => `Aide à finir : ${h.list(m[1]!)}`, (m, h) => `يساعد على استهلاك ${h.list(m[1]!)}`],
  [p('(One|\\d+) dish(?:es)? (?:is|are) left out because of your preferences\\.'), (m) => (m[1] === 'One' ? 'Un plat est masqué à cause de vos préférences.' : `${m[1]} plats sont masqués à cause de vos préférences.`), (m) => `أُخفي ${count(m[1] === 'One' ? '1' : m[1]!, dish)} بسبب تفضيلاتك.`],
  [p('No dish found for “(.+)”'), (m) => `Aucun plat pour « ${m[1]} »`, (m) => `لا طبق باسم “${m[1]}”`],
  [p(`(.+), step ${N} of ${N}(?:, (a timer is|\\d+ timers are) running)?`), (m, h) => `${h.all(m[1]!)}, étape ${m[2]} sur ${m[3]}${m[4] ? (m[4] === 'a timer is' ? ', un minuteur tourne' : `, ${m[4].split(' ')[0]} minuteurs tournent`) : ''}`, (m, h) => `${h.all(m[1]!)}، خطوة ${m[2]} من ${m[3]}${m[4] ? '، والمؤقّت يعمل' : ''}`],
  [p(`${N} minutes?, (.+)`), (m, h) => `${s(m[1]!, 'minute', 'minutes')}, ${m[2]!.split(', ').map((x) => low(h.all(cap(x)))).join(', ')}`, (m, h) => `${count(m[1]!, minute)}، ${m[2]!.split(', ').map((x) => h.all(cap(x))).join('، ')}`],
  [p('Video(?: on ([^,]+))?(?:, ([\\d:]+))?'), (m) => `Vidéo${m[1] ? ` sur ${m[1]}` : ''}${m[2] ? `, ${m[2]}` : ''}`, (m) => `فيديو${m[1] ? ` على ${m[1]}` : ''}${m[2] ? `، ${m[2]}` : ''}`],
  [p('This needs a one-time download of about (\\d+) MB\\. Without Wi-Fi it uses mobile data\\. After that, translating works offline\\.'), (m) => `Il faut télécharger environ ${m[1]} Mo, une seule fois. Sans Wi-Fi, cela utilise les données mobiles. Ensuite, la traduction marche hors ligne.`, (m) => `يلزم تنزيل نحو ${m[1]} ميغابايت مرة واحدة. بدون Wi-Fi تُستخدم بيانات الهاتف. بعد ذلك تعمل الترجمة دون إنترنت.`],
  [p('Original recipe at (.+)'), (m) => `Recette d’origine sur ${m[1]}`, (m) => `الوصفة الأصلية على ${m[1]}`],
  [p('We can’t check (.+) against your diet\\. Read the label first\\.'), (m, h) => `Nous ne pouvons pas vérifier : ${h.list(m[1]!)}. Lisez d’abord l’étiquette.`, (m, h) => `لا نستطيع التحقق من ${h.list(m[1]!)} حسب نظامك الغذائي. اقرأ الملصق أولًا.`],
  [p('I have (?!it$|all)(.+)'), (m, h) => `J’ai : ${h.list(m[1]!)}`, (m, h) => `لديّ ${h.list(m[1]!)}`],
  [p('Swap (.+)'), (m, h) => `Remplacer : ${h.list(m[1]!)}`, (m, h) => `استبدال ${h.list(m[1]!)}`],
  [p('(Very close|Close|Tastes different|Original), (in|not in) your kitchen'), (m, h) => `${m[1] === 'Close' ? 'Proche' : h.all(m[1]!)}, ${m[2] === 'in' ? 'dans votre cuisine' : 'pas dans votre cuisine'}`, (m, h) => `${m[1] === 'Close' ? 'قريب' : h.all(m[1]!)}، ${m[2] === 'in' ? 'في مطبخك' : 'ليس في مطبخك'}`],
  [p(`Add ${N} missing items to list`), (m) => `Ajouter ${m[1]} ingrédients manquants à la liste`, (m) => `أضف ${m[1] === '2' ? 'مكوّنين ناقصين' : `${count(m[1]!, thing)} ناقصة`} إلى القائمة`],
  [p(`Resume cooking, step ${N}`), (m) => `Reprendre à l’étape ${m[1]}`, (m) => `متابعة الطبخ، خطوة ${m[1]}`],
  [p('A timer for (.+) is still running and will be cancelled\\.'), (m, h) => `Un minuteur pour ${h.all(m[1]!)} tourne encore et sera annulé.`, (m, h) => `ما زال مؤقّت ${h.all(m[1]!)} يعمل وسيُلغى.`],

  // Cooking
  [p(`Step ${N} of ${N}`), (m) => `Étape ${m[1]} sur ${m[2]}`, (m) => `خطوة ${m[1]} من ${m[2]}`],
  [p(`Step ${N} of ${N}\\. (.+)`), (m) => `Étape ${m[1]} sur ${m[2]}. ${m[3]}`, (m) => `خطوة ${m[1]} من ${m[2]}. ${m[3]}`],
  [p(`Step ${N}: (.+)`), (m, h) => `Étape ${m[1]} : ${ending(m[2]!, h)}`, (m, h) => `خطوة ${m[1]}: ${h.all(cap(m[2]!))}`],
  [p(`Time’s up: step ${N}`), (m) => `C’est l’heure : étape ${m[1]}`, (m) => `انتهى الوقت: خطوة ${m[1]}`],
  [p(`Time’s up for step ${N} of (.+)\\.`), (m, h) => `C’est l’heure pour l’étape ${m[1]} : ${h.all(m[2]!)}.`, (m, h) => `انتهى وقت الخطوة ${m[1]}: ${h.all(m[2]!)}.`],
  [p(`(Stir now|Turn it over now)\\. Step ${N} of (.+)\\.`), (m, h) => `${h.all(m[1]!)}. Étape ${m[2]} : ${h.all(m[3]!)}.`, (m, h) => `${h.all(m[1]!)}. خطوة ${m[2]}: ${h.all(m[3]!)}.`],
  [p(`(.+), step ${N}`), (m, h) => `${h.all(m[1]!)}, étape ${m[2]}`, (m, h) => `${h.all(m[1]!)}، خطوة ${m[2]}`],
  [p('Stir every (.+) min'), (m) => `Remuer toutes les ${m[1]} min`, (m) => `حرّك كل ${m[1]} د`],
  [p('Turn every (.+) min'), (m) => `Retourner toutes les ${m[1]} min`, (m) => `اقلب كل ${m[1]} د`],
  [p('Turn over after (.+) min'), (m) => `Retourner après ${m[1]} min`, (m) => `اقلب بعد ${m[1]} د`],
  [p('Turn over at (\\S+)\\. Ready at (\\S+)\\.'), (m) => `À retourner à ${m[1]}. Prêt à ${m[2]}.`, (m) => `اقلب عند ${m[1]}. جاهز عند ${m[2]}.`],
  [p('(?:((?:Stir|Turn) .+)\\. )?Ready at (\\S+)\\.'), (m, h) => `${m[1] ? `${h.all(m[1])}. ` : ''}Prêt à ${m[2]}.`, (m, h) => `${m[1] ? `${h.all(m[1])}. ` : ''}جاهز عند ${m[2]}.`],
  [p('(Stir|Turn over) in (\\S+)'), (m) => `${m[1] === 'Stir' ? 'Remuer' : 'Retourner'} dans ${m[2]}`, (m) => `${m[1] === 'Stir' ? 'حرّك' : 'اقلب'} بعد ${m[2]}`],
  [p(`Start ${N} min timer`), (m) => `Lancer un minuteur de ${m[1]} min`, (m) => `شغّل مؤقّت ${count(m[1]!, minute)}`],
  [p('Next: (.+)'), (m) => `Ensuite : ${m[1]}`, (m) => `التالي: \u2066${m[1]}\u2069`],
  [p('(half|most|a little|a little more|some|a third|a quarter) of (.+)'), (m, h) => `${h.all(m[1]!)} de ${h.all(m[2]!)}`, (m, h) => `${h.all(m[1]!)} من ${h.all(m[2]!)}`],
  [p(`${N} minutes a side, off the heat at ${N} °C: (.+)\\.`), (m, h) => `${m[1]} minutes par côté, hors du feu à ${m[2]} °C : ${h.all(m[3]!)}.`, (m, h) => `${count(m[1]!, minute)} لكل جهة، ويُرفع عن النار عند ${m[2]} °م: ${h.all(m[3]!)}.`],
  [p('(.+) stays below 63 °C, the US safe minimum\\. Choose medium well or more for children, older people, or anyone who is pregnant or has a weak immune system\\.'), (m, h) => `« ${h.all(m[1]!)} » reste sous 63 °C, le minimum sûr aux États-Unis. Choisissez « Cuit » ou plus pour les enfants, les personnes âgées, enceintes ou immunodéprimées.`, (m, h) => `“${h.all(m[1]!)}” يبقى تحت 63 °م، وهو الحد الأدنى الآمن في الولايات المتحدة. اختر “شبه ناضج” أو أكثر للأطفال وكبار السن والحوامل وضعاف المناعة.`],

  // Preferences and groups
  [p('Muss Kuba ([\\d.]+)'), (m) => `Muss Kuba ${m[1]}`, (m) => `Muss Kuba ${m[1]}`],
  [p('All (.+)'), (m, h) => `Tout : ${h.all(m[1]!)}`, (m, h) => `كل ${h.all(m[1]!)}`],
  [p('You never use (.+)'), (m, h) => `Vous n’utilisez jamais : ${h.list(m[1]!)}`, (m, h) => `لا تستخدم أبدًا: ${h.list(m[1]!)}`],
  [p('Never use (.+)'), (m, h) => `Ne jamais utiliser : ${h.list(m[1]!)}`, (m, h) => `عدم استخدام ${h.list(m[1]!)} أبدًا`],
  [p(`Also leaves out (.+) and ${N} more\\.`), (m, h) => `Exclut aussi : ${h.list(m[1]!)} et ${m[2]} autres.`, (m, h) => `يستبعد أيضًا ${h.list(m[1]!)} و${m[2]} غيرها.`],
  [p('Also leaves out (.+)\\.'), (m, h) => `Exclut aussi : ${h.list(m[1]!)}.`, (m, h) => `يستبعد أيضًا ${h.list(m[1]!)}.`],
  [p('Only (.+)'), (m, h) => `Seulement : ${h.list(m[1]!)}`, (m, h) => `فقط ${h.list(m[1]!)}`],
  [p('Dishes with other (.+) can still show up\\.'), (m, h) => `Les plats avec d’autres aliments du groupe (${m[1]!.split(/, | and /).map(h.all).join(', ')}) peuvent encore apparaître.`, (m, h) => `قد تظهر أطباق فيها أنواع أخرى من ${m[1]!.split(/, | and /).map(h.all).join(' و')}.`],
  [p('Leave out all (.+)'), (m, h) => `Tout exclure : ${m[1]!.split(/, | and /).map(h.all).join(', ')}`, (m, h) => `استبعاد كل ${m[1]!.split(/, | and /).map(h.all).join(' و')}`],
  [p('Leave out only (.+)'), (m, h) => `Exclure seulement : ${h.list(m[1]!)}`, (m, h) => `استبعاد ${h.list(m[1]!)} فقط`],

  // Shopping
  [p('• (.+)'), (m, h) => `• ${each(m[1]!, h, ' et ')}`, (m, h) => `• ${each(m[1]!, h, ' و')}`],
  [p('For (.+)'), (m, h) => `Pour ${m[1]!.split(/, | and (?=[A-Z])/).map(h.all).join(', ')}`, (m, h) => `لـ ${m[1]!.split(/, | and (?=[A-Z])/).map(h.all).join('، ')}`],
  [p(`Put ${N} ticked items in my kitchen`), (m) => `Mettre ${m[1]} articles cochés dans ma cuisine`, (m) => `ضع ${m[1]} عناصر محدّدة في مطبخي`],
  [p('Remove picture (\\d+)'), (m) => `Retirer l’image ${m[1]}`, (m) => `إزالة الصورة ${m[1]}`],
  [p('Remove (.+)'), (m, h) => `Retirer : ${h.all(m[1]!)}`, (m, h) => `إزالة ${h.all(m[1]!)}`],

  // Adding a recipe
  [p('Picture (\\d+)'), (m) => `Image ${m[1]}`, (m) => `صورة ${m[1]}`],
  [p('Recipe (\\d+)'), (m) => `Recette ${m[1]}`, (m) => `وصفة ${m[1]}`],
  [p('Jar (\\d+)'), (m) => `Bocal ${m[1]}`, (m) => `مرطبان ${m[1]}`],
  [p('Caption from (.+)'), (m) => `Légende de ${m[1]}`, (m) => `التعليق من ${m[1]}`],
  [p('Optional, but it’s the surest way\\. Copy the pin’s description and paste it here\\.'), () => 'Facultatif, mais c’est le plus sûr. Copiez la description de l’épingle et collez-la ici.', () => 'اختياري لكنه الأضمن. انسخ وصف الدبوس والصقه هنا.'],
  [p('Optional, but it’s the surest way\\. In (.+), open the caption, copy it and paste it here\\.'), (m) => `Facultatif, mais c’est le plus sûr. Dans ${m[1]}, ouvrez la légende, copiez-la et collez-la ici.`, (m) => `اختياري لكنه الأضمن. في ${m[1]} افتح التعليق وانسخه والصقه هنا.`],
  [p('Reading the video, (\\d+)%'), (m) => `Lecture de la vidéo, ${m[1]} %`, (m) => `جارٍ قراءة الفيديو، ${m[1]}%`],
  [p('Reading picture (\\d+) of (\\d+)'), (m) => `Lecture de l’image ${m[1]} sur ${m[2]}`, (m) => `جارٍ قراءة الصورة ${m[1]} من ${m[2]}`],
  [p(`Save ${N} recipes?`), (m) => `Enregistrer ${s(m[1]!, 'recette', 'recettes')}`, (m) => `حفظ ${m[1] === '2' ? 'وصفتين' : count(m[1]!, recipe)}`],
  [p('Check (“.+”)\\.'), (m) => `Vérifiez ${quoted(m[1]!, ' et ')}.`, (m) => `تحقّق من ${quoted(m[1]!, ' و')}.`],
  [p('(.+) \\(new\\)'), (m, h) => `${h.all(m[1]!)} (nouveau)`, (m, h) => `${h.all(m[1]!)} (جديد)`],
  [p('(Merged: .+) (Couldn’t add .+)'), (m, h) => `${h.all(m[1]!)} ${h.all(m[2]!)}`, (m, h) => `${h.all(m[1]!)} ${h.all(m[2]!)}`],
  [p('Merged: (“.+”) into (about )?(.+)\\.'), (m, h) => `Réunis : ${quoted(m[1]!, ' et ')}, soit ${m[2] ? 'environ ' : ''}${h.all(m[3]!)}.`, (m, h) => `جُمعت: ${quoted(m[1]!, ' و')} لتصبح ${m[2] ? 'نحو ' : ''}${h.all(m[3]!)}.`],
  [p('Couldn’t add (“.+”), so change one of the units\\.'), (m) => `Impossible d’ajouter ${quoted(m[1]!, ' et ')} : changez une des unités.`, (m) => `تعذّر جمع ${quoted(m[1]!, ' و')}، فغيّر إحدى الوحدات.`],
  [p('Added because the steps mention (?:them|it): (.+)\\. (Write the amounts in front if you know them, or delete|Delete) what doesn’t belong\\.'), (m) => `Ajouté car les étapes en parlent : ${m[1]!.replace(' and ', ' et ')}. ${m[2] === 'Delete' ? 'Supprimez' : 'Écrivez les quantités devant si vous les connaissez, ou supprimez'} ce qui n’a rien à y faire.`, (m) => `أُضيف لأن الخطوات تذكره: ${m[1]!.replace(' and ', ' و')}. ${m[2] === 'Delete' ? 'احذف' : 'اكتب الكميات قبله إن كنت تعرفها، أو احذف'} ما لا ينتمي.`],
  [p('(\\S+) is right'), (m) => `${m[1]} est juste`, (m) => `${m[1]} صحيحة`],
  [p('Doesn’t fit your preferences: (.+)\\. Muss Kuba will look for a swap\\.'), (m, h) => `Ne convient pas à vos préférences : ${h.list(m[1]!)}. Muss Kuba cherchera un remplacement.`, (m, h) => `لا يناسب تفضيلاتك: ${h.list(m[1]!)}. سيبحث Muss Kuba عن بديل.`],
  [p('The steps also mention (.+)\\.'), (m, h) => `Les étapes parlent aussi de : ${h.list(m[1]!)}.`, (m, h) => `تذكر الخطوات أيضًا: ${h.list(m[1]!)}.`],
  [p('The steps still mention (.+), which isn’t in the ingredients\\.'), (m, h) => `Les étapes parlent encore de : ${h.list(m[1]!)}, absent des ingrédients.`, (m, h) => `ما زالت الخطوات تذكر ${h.list(m[1]!)} وهو ليس في المكوّنات.`],
  [p('(.+) didn’t include a recipe with that link\\. If the pin .+'), (m) => `${m[1]} n’a pas donné de recette avec ce lien. Si l’épingle mène à un site de recettes, collez ce lien-là, ou ajoutez une capture de l’épingle.`, (m) => `لم يقدّم ${m[1]} وصفة مع هذا الرابط. إن كان الدبوس يقود إلى موقع وصفات فالصق رابطه، أو أضف لقطة للدبوس.`],
  [p('(.+) didn’t include a recipe with that link\\. .+'), (m) => `${m[1]} n’a pas donné de recette avec ce lien. Ajoutez des captures ou une copie de la vidéo, ou collez sa légende.`, (m) => `لم يقدّم ${m[1]} وصفة مع هذا الرابط. أضف لقطات أو نسخة محفوظة من الفيديو، أو الصق تعليقه.`],
  [p('(.+) couldn’t be reached\\. Check your connection and try again\\.'), (m) => `${m[1]} est injoignable. Vérifiez votre connexion et réessayez.`, (m) => `تعذّر الوصول إلى ${m[1]}. تحقّق من اتصالك وحاول مجددًا.`],
  [p('About (.+)'), (m, h) => `À propos de ${h.all(m[1]!)}`, (m, h) => `عن ${h.all(m[1]!)}`],
  [p('(Edit|Add|Use) (.+)'), (m, h) => `${{ Edit: 'Modifier', Add: 'Ajouter', Use: 'Utiliser' }[m[1]!]} : ${h.food(m[2]!)}`, (m, h) => `${{ Edit: 'تعديل', Add: 'أضف', Use: 'استخدم' }[m[1]!]} ${h.food(m[2]!)}`],

  // "Eggs (past your date), Milk and 2 more"
  [p('(.+) \\(past your date\\)(.*)'), (m, h) => `${h.list(m[1]!)} (date dépassée)${m[2] ? h.all(m[2]) : ''}`, (m, h) => `${h.list(m[1]!)} (تجاوز تاريخك)${m[2] ? h.all(m[2]) : ''}`],
  [p(', (.+)'), (m, h) => `, ${h.all(m[1]!)}`, (m, h) => `، ${h.all(m[1]!)}`],
  [p(`(.+) and ${N} more`), (m, h) => `${h.list(m[1]!)} et ${m[2]} de plus`, (m, h) => `${h.list(m[1]!)} و${m[2]} غيرها`],
  [p('(.+), (Use soon|Past your date|Use today|Use by tomorrow|\\d+ days left)'), (m, h) => `${h.food(m[1]!)}, ${low(h.all(m[2]!))}`, (m, h) => `${h.food(m[1]!)}، ${h.all(m[2]!)}`],
  [p(`(Use soon|Past your date|Use today|Use by tomorrow|\\d+ days left), (.+)`), (m, h) => `${h.all(m[1]!)}, ${h.all(m[2]!)}`, (m, h) => `${h.all(m[1]!)}، ${h.all(m[2]!)}`],
];

/** Two foods shown together: "50 g butter and 2 onions", or a plain list of names. Tried last. */
export const together: [RegExp, Say, Say] = [/^(\d.*?) and (\d.*)$/, (m, h) => `${h.all(m[1]!)} et ${h.all(m[2]!)}`, (m, h) => `${h.all(m[1]!)} و${h.all(m[2]!)}`];
