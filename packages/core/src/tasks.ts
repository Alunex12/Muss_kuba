/** Words that start a job in a recipe's first step. A sentence that starts with anything else explains the one before it. */
const VERBS = 'peel|slice|mince|chop|finely|roughly|thinly|dice|grate|rinse|prepare|drain|cut|halve|quarter|deseed|shred|crush|blend|whisk|beat|mix|stir|heat|line|press|toss|add|season|get|bring|rub|melt|slit|pit|soak|zest|crumble|trim|wash|cook|boil|warm|tear|use|save|preheat|measure';
const START = new RegExp(`^(?:${VERBS})\\b`, 'i');
/** "Chop 1 onion and mince 3 cloves" is two jobs. "Peel and chop 1 onion" and "peel 2 potatoes and cut into 2 cm cubes" are one. */
const AND = new RegExp(`(?<=\\d.*|[½¼¾⅓⅔].*) and (?=(?:(?:finely|roughly|thinly) )?(?:${VERBS}) [\\d½¼¾⅓⅔])`, 'gi');
const cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

/** Splits a preparation step into separate jobs. Empty when there is only one, which reads better as a sentence. */
export function tasksIn(text: string): string[] {
  const out: string[] = [];
  for (const sentence of text.split(/(?<=[.!])\s+(?=\p{Lu})/u)) {
    if (out.length && !START.test(sentence)) { out[out.length - 1] += ` ${sentence}`; continue; }
    out.push(...sentence.split(AND).map((x) => cap(x.trim())));
  }
  const list = out.map((x) => (/[.!]$/.test(x) ? x : `${x}.`));
  return list.length > 1 ? list : [];
}
