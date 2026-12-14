// Issue #40 D5-2c-2 (instructions §8): one HTML page with the production screens before and after the display wording,
// side by side, PC and phone (from scripts/shoot-issue40-d5-2c-2.mjs). Images are embedded as WebP (quality 82, lossy;
// prototypes/d5-2c/to-webp.py), the PNG originals stay in artifacts/issue40-d5-2c-2-screens/<label>/.
// Usage: node scripts/gallery-issue40-d5-2c-2.mjs → artifacts/issue40-d5-2c-2-screens/gallery.html (not committed)
import {readFile,writeFile} from 'node:fs/promises';import {existsSync} from 'node:fs';import {execFileSync} from 'node:child_process';
const DIR='artifacts/issue40-d5-2c-2-screens';
const log=Object.fromEntries(await Promise.all(['before','after'].map(async l=>[l,JSON.parse(await readFile(`${DIR}/${l}/shots.json`,'utf8'))])));
const esc=t=>String(t).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const img=f=>existsSync(f)?`<img loading="lazy" alt="" src="data:image/webp;base64,${execFileSync('python3',['-I','prototypes/d5-2c/to-webp.py',f,'1'],{maxBuffer:1<<28}).toString('base64')}">`:'<p class="missing">（画像なし）</p>';
const fmt=v=>new Intl.NumberFormat('ja-JP').format(v);
let body='';
for(const c of [...new Set(log.after.shots.map(s=>s.case))]){
 const a=log.after.shots.filter(s=>s.case===c),first=a[0];
 body+=`<section><h2>${esc(c)} ${esc(first.title)}</h2><p class="meta">seed ${first.seed} · ${esc(first.world)} · 世界暦 ${fmt(first.year)}年${first.record?` · 記録 ID ${esc(first.record)}`:''}${first.site!==null&&first.site!==undefined?` · 地点 ${['川辺','丘陵','入り江'][first.site]}`:''}${first.synthetic?' · <strong>合成</strong>':' · 実例'}</p><div class="grid">`;
 for(const vp of ['pc','phone'])for(const l of ['before','after']){const s=log[l].shots.find(x=>x.case===c&&x.viewport===vp);
  body+=`<figure class="${vp}"><figcaption>${l==='before'?'変更前':'変更後'} · commit ${esc(log[l].commit)} · ${vp==='pc'?'PC 1280×900':'スマートフォン 390×844'}${s?` · 世界暦 ${fmt(s.year)}年`:''}</figcaption>${s?img(`${DIR}/${l}/${s.file}`):'<p class="missing">（撮影なし）</p>'}</figure>`;}
 body+='</div></section>';
}
const html=`<!doctype html><html lang="ja"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>D5-2c-2 本番画面</title>
<style>:root{color-scheme:light;font-family:system-ui,sans-serif;background:#f6f4ed;color:#2e332f}body{margin:0 auto;max-width:1400px;padding:16px}h1{font-size:20px}h2{font-size:16px;margin:28px 0 4px}
.meta{font-size:12px;color:#6f7369;margin:0 0 8px}.grid{display:grid;grid-template-columns:1fr 1fr;gap:12px}figure{margin:0;background:#fff;border:1px solid #e1dfd5;padding:8px;min-width:0}
figcaption{font-size:12px;color:#52695d;margin-bottom:6px}img{max-width:100%;height:auto;display:block}figure.phone img{max-width:390px}@media(max-width:800px){.grid{grid-template-columns:1fr}}</style></head>
<body><h1>Issue #40 D5-2c-2 — 表示の文言の本番画面（変更前・変更後）</h1>
<p class="meta">同じ世界（v11 の保存、変更前に記録した tests/fixtures/issue40-d5-2c-v11）・同じ記録・同じ年。変更前は ${esc(log.before.commit)}、変更後は ${esc(log.after.commit)} の本番のビルド。合成の場面はない（全て実例）。画像は WebP（品質82）で、縦 2400 CSS px を超える部分は切っている。再生成：scripts/shoot-issue40-d5-2c-2.mjs、scripts/gallery-issue40-d5-2c-2.mjs。</p>${body}</body></html>`;
await writeFile(`${DIR}/gallery.html`,html);console.log(`${DIR}/gallery.html`,Math.round(html.length/1024),'KB');
