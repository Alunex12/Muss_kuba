import { normalize } from './names.ts';

/**
 * Reads what someone wants from a kitchen timer, said or typed, in English, French or Arabic.
 * It only answers when the whole sentence is about a timer: "something under 20 minutes" isn't.
 */
export interface TimerAsk {
  do: 'set' | 'add' | 'left' | 'stop';
  /** How long, or for "stop the 10 minute timer" which one. Null when it wasn't said. */
  minutes: number | null;
  /** The step it is about, from 0. */
  step?: number;
  /** "Add 5 minutes to the 10 minute timer". */
  of?: number;
  all?: true;
  /** The word timer was said, or something as clear. Listening to a kitchen needs more than "5 more minutes". */
  named: boolean;
}

const EN = 'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty'.split(' ');
const FR = 'zero un deux trois quatre cinq six sept huit neuf dix onze douze treize quatorze quinze seize dix-sept dix-huit dix-neuf vingt'.split(' ');
const TENS: Record<string, number> = { twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, ninety: 90, vingt: 20, trente: 30, quarante: 40, cinquante: 50, soixante: 60, 'عشرين': 20, 'عشرون': 20, 'ثلاثين': 30, 'ثلاثون': 30, 'اربعين': 40, 'اربعون': 40, 'خمسين': 50, 'خمسون': 50, 'ستين': 60, 'ستون': 60, 'تسعين': 90, 'تسعون': 90 };
/** The stems of 3 to 10, with or without the ending. */
const AR: [string, number][] = [['ثلاث', 3], ['تلات', 3], ['اربع', 4], ['خمس', 5], ['ست', 6], ['سبع', 7], ['ثماني', 8], ['تماني', 8], ['ثمان', 8], ['تسع', 9], ['عشر', 10]];
const ONES = new Map<string, number>([...EN.map((w, i): [string, number] => [w, i]), ['une', 1], ...FR.filter((w) => !w.includes('-')).map((w): [string, number] => [w, FR.indexOf(w)]), ...AR.flatMap(([w, n]): [string, number][] => [[w, n], [`${w}ه`, n]])]);

const HOUR = '(?:h|hrs?|hours?|heures?|ساعه|ساعات)';
const MIN = '(?:m|mn|mins?|minutes?|دقيقه|دقائق|دقايق|د)';
const SEC = '(?:s|secs?|seconds?|secondes?|ثانيه|ثواني|ثوان)';
const END = '(?![\\p{L}\\d])';

/** Plain words, Western digits, and every length written as a number with its unit. */
function plain(text: string): string {
  let q = ` ${normalize(text).replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d))).replace(/(\d)[,٫](\d)/g, '$1.$2').replace(/\.(?!\d)|[^\p{L}\p{N}.' ]+/gu, ' ').replace(/(\d)(?=\p{L})/gu, '$1 ').replace(/(\p{L})(?=\d)/gu, '$1 ').replace(/\s+/g, ' ').trim()} `;
  q = q.replace(/ (?:three quarters of an hour|trois quarts? d'heure) /g, ' 45 min ').replace(/ (?:an? )?quarter (?:of )?(?:an )?hour | (?:un )?quart d'heure | ربع ساعه /g, ' 15 min ')
    .replace(/ (?:an?|one|1) hour and a half | (?:une|1) heure et demie? | ساعه و ?نصف? /g, ' 90 min ').replace(/ half (?:an )?hour | (?:une )?demi heure | نصف? ساعه /g, ' 30 min ')
    .replace(/ (?:an?|one|1) minute and a half | (?:une|1) minute et demie? | دقيقه و ?نصف? /g, ' 1.5 min ')
    .replace(/ دقيقت(?:ين|ان) /g, ' 2 min ').replace(/ ساعت(?:ين|ان) /g, ' 2 h ').replace(new RegExp(` an? (?=(?:${HOUR}|${MIN}|${SEC}) )`, 'gu'), ' 1 ');
  // "l'étape 4" is a step like any other.
  q = q.replace(/ [ld]'(?=\p{L})/gu, ' ');
  const words = q.trim().split(' ');
  const out: string[] = [];
  for (let i = 0; i < words.length; i += 1) {
    const [w, next, third] = [words[i]!, words[i + 1], words[i + 2]];
    const [one, ten] = [ONES.get(w), TENS[w]];
    // "خمس وعشرين" is five and twenty. "خمسه عشر" is fifteen.
    const after = next?.startsWith('و') ? TENS[next.slice(1)] ?? (next === 'و' ? TENS[third ?? ''] : undefined) : undefined;
    if (one !== undefined && one < 10 && after) { out.push(String(one + after)); i += next === 'و' ? 2 : 1; continue; }
    if (one !== undefined && one > 2 && one < 10 && (next === 'عشر' || next === 'عشره')) { out.push(String(one + 10)); i += 1; continue; }
    if (w === 'dix' && /^(?:sept|huit|neuf)$/.test(next ?? '')) { out.push(String(10 + ONES.get(next!)!)); i += 1; continue; }
    const extra = next === 'et' && third === 'un' ? 1 : next ? ONES.get(next) : undefined;
    if (ten && /^[a-z]/.test(w) && extra && extra < 10) { out.push(String(ten + extra)); i += next === 'et' ? 2 : 1; continue; }
    out.push(ten ? String(ten) : one !== undefined ? String(one) : w);
  }
  return ` ${out.join(' ')} `
    .replace(new RegExp(` (\\d+) and a half (${HOUR}|${MIN})(?= )`, 'gu'), ' $1.5 $2').replace(new RegExp(` (\\d+) (${HOUR}|${MIN}) (?:and a half|et demie?|و ?نصف?)(?= )`, 'gu'), ' $1.5 $2')
    // "1h30", "1 hour 30".
    .replace(new RegExp(` (\\d+) (${HOUR}) (?:and |et )?(\\d{1,2}) (?!${MIN} |${SEC} )`, 'gu'), ' $1 $2 $3 min ')
    // An hour or a minute with no number in front is one.
    .replace(/ (?<!\d )(ساعه|دقيقه) /g, ' 1 $1 ');
}

const LENGTH = new RegExp(`(\\d+(?:\\.\\d+)?) (?:(${HOUR})|(${MIN})|(${SEC}))${END}(?: (?:and|et|و)(?= \\d))?`, 'gu');
const sum = (q: string): number | null => {
  let n: number | null = null;
  for (const m of q.matchAll(LENGTH)) n = (n ?? 0) + Number(m[1]) * (m[2] ? 60 : m[3] ? 1 : 1 / 60);
  return n === null ? null : Math.round(n * 60) / 60;
};
/** "Ten minutes", "1h30", "نصف ساعة", in minutes. Null when no length of time was said. */
export const durationIn = (text: string): number | null => sum(plain(text));
/** The same, when there is nothing else in it: the answer to "For how long?". */
export const onlyDuration = (text: string): number | null => { const q = plain(text); return q.replace(LENGTH, '').replace(/ (?:for|about|please|pour|environ|svp|لمده)(?= )/g, '').trim() ? null : sum(q); };

const TIMER = / (?:timers?|alarms?|countdown|minuteurs?|minuterie|chrono\w*|compte a rebours|alarme|(?:ال)?موقت(?:ات)?|(?:ال)?منبه|(?:ال)?تايمر)(?= )/;
const ASKS_HOW = /^ (?:how (?:do|does|can|to|should)|is|are|does|do|what|why|where|when|which|can (?:several|two|i|the)|comment|est ce|pourquoi|ou|quand|كيف|هل|لماذا|اين|متي)(?= )/;
const LEFT = / how (?:long|much time|many minutes|much)(?: (?:is|are|time|more|there|it|do|does|i|we|have|has|until|minutes))*(?: (?:left|remaining|remains|to go))(?= )| how much longer(?= )|^ (?:the )?time (?:is )?(?:left|remaining) | combien de (?:temps|minutes)(?: [\w']+)? (?:reste|restant)|(?:reste|restait) (?:t )?(?:il )?combien | combien (?:de temps )?(?:il )?reste |^ (?:le )?temps restant | كم (?:من )?(?:وقت |دقيقه )?(?:ال)?(?:بقي|باقي|تبقي|يتبقي|متبقي|فاضل|ضل)(?= )|(?:فاضل|باقي|بقي) كم |^ (?:ال)?وقت (?:ال)?(?:متبقي|باقي) /;
const STOP = /^ (?:stop|cancel|dismiss|turn off|switch off|silence|clear|end|delete|remove|arrete\w*|annule\w*|supprime\w*|coupe\w*|eteins|اوقف|وقف|الغ|الغي|اطفي|اطفء|اطفئ|سكت)(?= )/;
const SET = / (?:set|start|begin|launch|put|run|make|lance\w*|demarre\w*|mets|met|mettre|regle\w*|programme\w*|اضبط|شغل|ابدا|ضع|حط|اعمل|شغلي|اضبطي|ابدئي)(?= )/;
const REMIND = / (?:remind me|wake me|ring|beep|rappelle moi|sonne|ذكرني|ذكريني|نبهني)(?: (?:in|after|dans|apres|بعد))(?= )/;
const NEW = / (?:a|an|1|another|new|second|autre|nouveau)(?: [\w.]+){0,4}? (?:timer|alarm|minuteur|alarme)(?= )/;
const MORE = / (?:add|plus|extend|another|more|extra|longer|ajoute\w*|rajoute\w*|encore|prolonge\w*|زد|زيد|زود|اضف|اخري|كمان|زياده|اضافيه)(?= )/;
/** "5 more minutes". */
const BETWEEN = /( \d+(?:\.\d+)?) (?:more|extra|additional)(?= )/g;
/** What may stand around "5 more minutes" without making it about something else. */
const SMALL = / (?:give|me|it|i|need|want|wait|please|to|by|for|on|the|a|an|of|step|etape|خطوه|donne|moi|le|la|au|a|sur|l|de|d|du|svp|stp|لي|علي|الي|من|فضلك)(?= )/g;
const BY_NAME = / (?:to|on|au|a la|sur|علي|الي)(?= .*(?:\d|timer|minuteur|موقت))/;

export function timerAsk(text: string): TimerAsk | null {
  const q = plain(text);
  if (!q.trim() || q.split(' ').length > 18) return null;
  const named = TIMER.test(q);
  const nth = / (?:step|etape|(?:ال)?خطوه)(?: number| numero| رقم)? (\d{1,2})(?= )/.exec(q);
  const step = nth && Number(nth[1]) > 0 ? { step: Number(nth[1]) - 1 } : {};
  if (LEFT.test(q)) return { do: 'left', minutes: null, ...step, named: true };
  if (STOP.test(q)) {
    const bare = q.replace(STOP, '').replace(/ (?:it|please|svp)(?= )/g, '').trim() === '' && !/^ (?:clear|end|delete|remove|supprime|coupe)/.test(q);
    return named || bare || (nth && !/ (?:cook|using)/.test(q)) ? { do: 'stop', minutes: sum(q), ...step, ...(/ (?:all|every|tous?|toutes|كل|جميع)(?= )/.test(q) ? { all: true as const } : {}), named } : null;
  }
  if (ASKS_HOW.test(q)) return null;
  if (MORE.test(q) && !NEW.test(q)) {
    const at = BY_NAME.exec(q);
    const said = (at ? `${q.slice(0, at.index)} ` : q).replace(BETWEEN, '$1');
    const minutes = sum(said);
    const rest = q.replace(BETWEEN, '$1').replace(LENGTH, '').replace(TIMER, '').replace(new RegExp(MORE, 'g'), '').replace(SMALL, '').replace(/ \d{1,2}(?= )/, '').trim();
    const of = at ? sum(q.slice(at.index)) : null;
    if (minutes !== null && !rest) return { do: 'add', minutes, ...step, ...(of !== null ? { of } : {}), named };
    if (!named) return null;
  }
  const minutes = sum(q);
  if (named && (minutes !== null || SET.test(q))) return { do: 'set', minutes, ...step, named };
  return REMIND.test(q) && minutes !== null ? { do: 'set', minutes, ...step, named: true } : null;
}
