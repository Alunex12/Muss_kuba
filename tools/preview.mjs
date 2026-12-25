// Packs the Expo web export into one HTML file. Usage: node tools/preview.mjs <export-dir> <out.html> [old-storage-prefix]
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const [dir, out, oldPrefix] = process.argv.slice(2);
// After a rename, carries over what people had already saved in their browser.
const carry = oldPrefix ? `<script>try{for(const k of Object.keys(localStorage))if(k.startsWith(${JSON.stringify(`${oldPrefix}/`)})){const n='musskuba/'+k.slice(${oldPrefix.length + 1});if(localStorage.getItem(n)===null)localStorage.setItem(n,localStorage.getItem(k))}}catch{}</script>` : '';
const js = join(dir, '_expo/static/js/web');
let code = readFileSync(join(js, readdirSync(js).find((f) => f.startsWith('index'))), 'utf8');
for (const file of readdirSync(join(dir, 'assets'), { recursive: true })) {
  if (!/\.(ttf|png)$/.test(file)) continue;
  const type = file.endsWith('ttf') ? 'font/ttf' : 'image/png';
  code = code.replaceAll(`/assets/${file}`, () => `data:${type};base64,${readFileSync(join(dir, 'assets', file)).toString('base64')}`);
}
writeFileSync(out, `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8">
<title>Muss Kuba cooking guide</title>
<meta name="claude:search" content="Working preview of Muss Kuba, a mobile cooking guide app. Pick the ingredients you have, see dishes you can cook, swap missing ingredients, and add your own recipes from a photo, video, TikTok or Instagram link, and follow step-by-step instructions with timers. Cobalt, white and yellow phone interface with drawn ingredients. Recipe finder, pantry app, meal helper.">
<meta name="viewport" content="width=device-width, initial-scale=1">
<style>html,body,#root{height:100%}body{margin:0;overflow:hidden;background:#1B3FAB}#root{display:flex}:focus-visible{outline:3px solid #FFD65A;outline-offset:2px}input:focus{outline:none}
@media(prefers-reduced-motion:reduce){*,*::before,*::after{animation:none!important;transition:none!important}}</style>
</head><body><noscript>Turn on JavaScript to use the preview.</noscript><div id="root"></div>${carry}
<script>${code.replaceAll('</script', '<\\/script')}</script></body></html>`);
