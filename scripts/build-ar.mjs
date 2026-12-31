// Compile static Arabic messages BEFORE records are interpolated. Never translate user data.
import { parse } from 'acorn';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
const root = new URL('../', import.meta.url);
const catalog = JSON.parse(await readFile(new URL('locales/ar.json', root), 'utf8'));
const v2 = JSON.parse(await readFile(new URL('locales/v2.ar.json',root),'utf8'));
let modern=false;
function phrase(text, ui) {
  const dictionary = modern ? v2.ui : ui ? {...catalog.shared, ...catalog.ui} : catalog.shared;
  if (Object.hasOwn(dictionary,text)) return dictionary[text];
  const key = text.trim();
  return Object.hasOwn(dictionary,key) ? text.replace(key, () => dictionary[key]) : text;
}
function prose(text, ui) {
  if (/^\s*(?:SELECT|INSERT|UPDATE|DELETE|CREATE|ALTER|PRAGMA|WHERE|GROUP BY|ORDER BY|ON CONFLICT|VALUES)\b/.test(text)) return text;
  const exact = phrase(text, ui);
  if (exact !== text) return exact;
  // HTML markup and interpolated template fragments: translate only text nodes/labels.
  return text.split(/(<[^>]*>)/g).map(part => part.startsWith('<')
    ? part.replace(/\b(title|placeholder|aria-label)=(['"])(.*?)\2/g, (_,attr,q,value) => `${attr}=${q}${phrase(value,ui)}${q}`)
    : part.split('\n').map(line=>phrase(line,ui)).join('\n')).join('');
}
function javascript(source, ui = false) {
  const ast=parse(source,{ecmaVersion:'latest',sourceType:'module'}), edits=[];
  function visit(node,parent) {
    if (!node || typeof node !== 'object') return;
    if (node.type==='Literal' && typeof node.value==='string' && !(parent?.type==='Property' && parent.key===node && !parent.computed) && !parent?.type?.startsWith('Import')) {
      if(modern && parent?.type==='ArrayExpression' && parent.elements[1]===node && ['sleep','kcal'].includes(node.value))return;
      const translated=prose(node.value,ui);
      if (translated!==node.value) edits.push([node.start,node.end,JSON.stringify(translated)]);
    }
    if(node.type==='TemplateElement') {
      let translated=prose(node.value.cooked,ui);
      translated=translated.replace(/^g(?=$|\n|[ )_*])/u," غ");
      if(translated!==node.value.cooked) edits.push([node.start,node.end,translated.replace(/\\/g,'\\\\').replace(/`/g,'\\`').replace(/\$\{/g,'\\${')]);
    }
    for(const value of Object.values(node)) {
      if(Array.isArray(value)) value.forEach(child=>visit(child,node));
      else if(value && typeof value==='object') visit(value,node);
    }
  }
  visit(ast,null);
  for(const [start,end,replacement] of edits.sort((a,b)=>b[0]-a[0])) source=source.slice(0,start)+replacement+source.slice(end);
  parse(source,{ecmaVersion:'latest',sourceType:'module'});
  return source;
}
const rtl = `<style id="arabic-layout">
body,input,button,select,textarea{font-family:Tahoma,Arial,sans-serif;letter-spacing:normal!important}
body{line-height:1.65}h1,h2,h3,.label,.card-title{letter-spacing:normal!important}
input[type=date],input[type=time],input[type=number],input[inputmode=decimal],code,pre{direction:ltr;unicode-bidi:isolate}
input[type=text],textarea,.meal-name,.rep-summary{unicode-bidi:plaintext}
code,pre{display:inline-block;text-align:left}pre{display:block;overflow:auto}
.progress-bar,.hud-fill{margin-inline-start:0}
.macro-value{direction:ltr;unicode-bidi:isolate}.card{min-width:0}canvas{max-width:100%}th,td{text-align:start}.meal-time{direction:ltr;unicode-bidi:isolate}
</style>`;
await mkdir(new URL('public/ar/',root),{recursive:true});
for(const name of ['dashboard','manage','login','health-2027']) {
  modern=name==="health-2027";
  let html=await readFile(new URL(`public/${name}.html`,root),'utf8');
  if(name==='health-2027'){
    html=html.replace('en-GB','ar-u-ca-gregory-nu-latn').replace('</style>','</style>'+rtl+'<style>.right{text-align:left}.flat .i,.actions button .i{transform:scaleX(-1)}.kicker{letter-spacing:normal}.axis{direction:ltr}</style>');
  }
  const blocks=[];
  html=html.replace(/<(script|style)\b([^>]*)>([\s\S]*?)<\/\1>/g,(_,tag,attrs,body)=>{
    blocks.push(`<${tag}${attrs}>${tag==='script' && body.trim()?javascript(body,true):body}</${tag}>`);
    return `<!--AR-BLOCK-${blocks.length-1}-->`;
  });
  html=prose(html,true).replace(/<!--AR-BLOCK-(\d+)-->/g,(_,i)=>blocks[Number(i)])
    .replace('<html lang="en"','<html lang="ar" dir="rtl"').replace('</head>',rtl+'\n</head>');
  html=html.replace('s.textContent="taken"','s.textContent="تم تناوله"');
  if(name==='dashboard') html=html.replace('esc(mealConfidence(m))', 'esc(({high:"ثقة مرتفعة",medium:"تقديري",saved:"وجبة محفوظة","label-verified":"من الملصق"})[mealConfidence(m)] || mealConfidence(m))');
  if(name==='manage') html=html.replace('let v=input.value.trim();','let v=input.value.trim();\n  if(input.dataset.num) v=v.replace(/[٠-٩۰-۹]/g,c=>String(c.charCodeAt(0)-(c<=\"٩\"?1632:1776))).replace(/٫/g,\".\");');
  if(name==='dashboard') {
    const labelFunction=(await readFile(new URL('locales/ar-input.js',root),'utf8')).match(/function arWorkoutLabel\(value\) \{[\s\S]*?\n\}/)[0];
    html=html.replace('function updateAll(data)',labelFunction+'\nfunction updateAll(data)')
      .replace('esc(s)}</span>','esc(arWorkoutLabel(s))}</span>')
      .replace('esc(s.split)','esc(arWorkoutLabel(s.split))')
      .replaceAll('toLocaleDateString(undefined','toLocaleDateString("ar-u-ca-gregory-nu-latn"');
  }
  await writeFile(new URL(`public/ar/${name}.html`,root),html);
}
function patch(source, search, replacement) {
  const found=search instanceof RegExp ? source.match(search) : source.includes(search);
  if(!found) throw new Error('Arabic source adapter no longer matches: '+String(search));
  return source.replace(search,replacement);
}
modern=false;
Object.assign(catalog.shared,v2.bot);
let worker=javascript(await readFile(new URL('worker/index.js',root),'utf8'));
worker=patch(worker,/https:\/\/asset\/(login|dashboard|manage|health-2027)\.html/g,'https://asset/ar/$1.html');
// These input adapters preserve canonical database keys, enum values and date formats.
worker=patch(worker,'const input = String(text).trim().toLowerCase()', 'const input = arabicVacationText(text).trim().toLowerCase()');
worker=patch(worker,'function resolveWorkoutSplit(token) {','function resolveWorkoutSplit(token) {\n  token = AR_WORKOUT_INPUT[String(token).trim()] || token;');
worker=patch(worker,'const text  = (msg.text || msg.caption || "").trim();','const originalText = (msg.text || msg.caption || "").trim();\n  const text = arabicCommandInput(originalText);');
worker=patch(worker,'const system = messages.filter', 'const system = "Reply in clear Arabic unless explicitly asked for another language. For JSON extraction keep schema keys, enum values, units and canonical test names unchanged; use Arabic for free descriptions and clarifications.\\n" + messages.filter');
// Extraction calls go directly to geminiCall, so add the same language constraint there.
worker=patch(worker,'async function geminiCall(apiKey, model, payload, env = {}) {','async function geminiCall(apiKey, model, payload, env = {}) {\n  const parts=payload.systemInstruction?.parts || [];\n  payload={...payload,systemInstruction:{parts:[...parts,{text:"Use clear Arabic for natural-language replies, food descriptions and clarifications unless another language is requested. Keep JSON keys, canonical test names, units and enum values unchanged."}]}};');
worker=patch(worker,'`${Math.floor(minutes / 60)}h ${minutes % 60}m`','`${Math.floor(minutes / 60)} ساعة و${minutes % 60} دقيقة`');
worker=patch(worker,/splits\.join\(" · "\)/g,'splits.map(arWorkoutLabel).join(" · ")');
worker=patch(worker,'["yes", "y", "save", "confirm", "ok", "👍"]','["yes", "y", "save", "confirm", "ok", "👍", "نعم", "احفظ", "حفظ"]');
worker=patch(worker,'["no", "n", "cancel", "nope"]','["no", "n", "cancel", "nope", "لا", "إلغاء", "الغاء"]');
// Alias resolution runs only for an exact configured supplement, never for a question.
worker=patch(worker,'async function botToggleSupp(token, chatId, mid, db, text) {', 'async function botToggleSupp(token, chatId, mid, db, text) {\n  text=arSupplementInput(text);');
worker=patch(worker,'${split} * مسجّل', '${arWorkoutLabel(split)}* مسجّل');
worker=patch(worker,'all.join(" · ")','all.map(arWorkoutLabel).join(" · ")');
worker=patch(worker,'${s.split} ${s.n}', '${arWorkoutLabel(s.split)} ${s.n}');
const adapters=await readFile(new URL('locales/ar-input.js',root),'utf8');
worker='// Generated by npm run localize. Edit English source, locales/ar.json or locales/ar-input.js.\n'+worker+'\n'+adapters;
parse(worker,{ecmaVersion:'latest',sourceType:'module'});
await writeFile(new URL('worker/index.ar.js',root),worker);
console.log('PASS: Arabic Worker and four RTL pages generated from shared source.');
