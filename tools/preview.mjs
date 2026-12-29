// Packs the Expo web export into a folder that works as one web page, with a text reader that runs in the browser.
//   npm install --no-save tesseract.js@7.0.0 @tesseract.js-data/eng@1.0.0 @tesseract.js-data/fra@1.0.0
//   cd apps/mobile && EXPO_PUBLIC_DEMO=1 npx expo export --platform web --output-dir ../../dist-web && cd ../..
//   node tools/preview.mjs dist-web preview
import { cpSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const [dir, out, oldPrefix] = process.argv.slice(2);
const modules = process.env.READER_MODULES ?? 'node_modules';

const js = join(dir, '_expo/static/js/web');
let code = readFileSync(join(js, readdirSync(js).find((f) => f.startsWith('index'))), 'utf8');
for (const file of readdirSync(join(dir, 'assets'), { recursive: true })) {
  if (!/\.(ttf|png|wav)$/.test(file)) continue;
  const type = file.endsWith('ttf') ? 'font/ttf' : file.endsWith('wav') ? 'audio/wav' : 'image/png';
  code = code.replaceAll(`/assets/${file}`, () => `data:${type};base64,${readFileSync(join(dir, 'assets', file)).toString('base64')}`);
}

mkdirSync(join(out, 'ocr'), { recursive: true });
cpSync(new URL('samples', import.meta.url), join(out, 'samples'), { recursive: true });
for (const f of ['tesseract.js/dist/tesseract.min.js', 'tesseract.js/dist/worker.min.js', 'tesseract.js-core/tesseract-core-simd-lstm.wasm.js']) cpSync(join(modules, f), join(out, 'ocr', f.split('/').at(-1)));
// tesseract.js 7.0.0 names a language by its data instead of its code when the data is passed in.
const worker = join(out, 'ocr/worker.min.js');
const fixed = readFileSync(worker, 'utf8').replace(/"string"==typeof (\w)\?\1:\1\.data/, '"string"==typeof $1?$1:$1.code');
if (!fixed.includes('.code')) throw new Error('worker.min.js has changed: check the fix above');
writeFileSync(worker, fixed);
writeFileSync(join(out, 'ocr/languages.json'), JSON.stringify(Object.fromEntries(['eng', 'fra'].map((l) => [l, readFileSync(join(modules, `@tesseract.js-data/${l}/4.0.0_best_int/${l}.traineddata.gz`)).toString('base64')]))));

// After a rename, carries over what people had already saved in their browser.
const carry = oldPrefix ? `try{for(const k of Object.keys(localStorage))if(k.startsWith(${JSON.stringify(`${oldPrefix}/`)})){const n='musskuba/'+k.slice(${oldPrefix.length + 1});if(localStorage.getItem(n)===null)localStorage.setItem(n,localStorage.getItem(k))}}catch{}` : '';
const reader = `
const here = (f) => new URL(f, document.baseURI).href;
window.openTextReader = async () => {
  if (!window.Tesseract) await new Promise((ok, no) => { const s = document.createElement('script'); s.src = here('ocr/tesseract.min.js'); s.onload = ok; s.onerror = () => no(new Error('reader')); document.head.append(s); });
  const languages = await (await fetch(here('ocr/languages.json'))).json();
  const lang = Object.entries(languages).map(([code, data]) => ({ code, data: Uint8Array.from(atob(data), (c) => c.charCodeAt(0)) }));
  return Tesseract.createWorker(lang, 1, { workerPath: here('ocr/worker.min.js'), corePath: here('ocr/tesseract-core-simd-lstm.wasm.js'), workerBlobURL: false, cacheMethod: 'none' });
};`;
writeFileSync(join(out, 'index.html'), `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8">
<title>Muss Kuba cooking guide</title>
<meta name="claude:search" content="Working preview of Muss Kuba, a mobile cooking guide app. Pick the ingredients you have, see dishes you can cook, swap missing ingredients, add recipes by reading the text in a photo, screenshot or video on the device, and follow step-by-step instructions with timers. Phone interface in light and dark themes with drawn ingredients. Recipe finder, pantry app, recipe scanner.">
<meta name="viewport" content="width=device-width, initial-scale=1">
<style>html,body,#root{height:100%}body{margin:0;overflow:hidden;background:#17307F}#root{display:flex}:focus-visible{outline:3px solid #FFD65A;outline-offset:2px}input:focus,textarea:focus{outline:none}
@media(prefers-reduced-motion:reduce){*,*::before,*::after{animation:none!important;transition:none!important}}</style>
</head><body><noscript>Turn on JavaScript to use the preview.</noscript><div id="root"></div>
<script>${carry}${reader}</script>
<script>${code.replaceAll('</script', '<\\/script')}</script></body></html>`);
