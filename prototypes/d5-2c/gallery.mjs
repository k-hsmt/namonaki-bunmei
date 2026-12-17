// D5-2c-1 prototype: one HTML page with the screenshots of shoot.mjs (embedded), before/after side by side, PC and phone.
// Usage: node prototypes/d5-2c/gallery.mjs → artifacts/d5-2c/gallery.html (not committed; regenerate with shoot.mjs)
import {readFile,writeFile} from 'node:fs/promises';import {existsSync} from 'node:fs';import {execFileSync} from 'node:child_process';
process.chdir(new URL('../..',import.meta.url).pathname);
const log=JSON.parse(await readFile('artifacts/d5-2c/shoot-log.json','utf8'));
const esc=t=>String(t).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
// embedded as WebP by to-webp.py (quality 82, lossy, long images cut; cut to the first 2400 CSS pixels in height — the full chronicle is long; the PNG originals stay in artifacts/d5-2c/shots) to keep the page small
const img=async f=>existsSync(f)?`<img loading="lazy" src="data:image/webp;base64,${execFileSync('python3',['-I','prototypes/d5-2c/to-webp.py',f,f.includes('-phone-')?'2':'1'],{maxBuffer:1<<28}).toString('base64')}" alt="${esc(f)}">`:'<p class="none">（画像なし）</p>';
let body='';
for(const [name,c] of Object.entries(log.cases)){
 const r=c.record,label=r?`記録 ${r.index}（ID ${r.id}）· 世界暦 ${r.year}年 · ${r.site??'—'} ·「${esc(r.title)}」`:c.pending?`保留中の分かれ道 · 世界暦 ${c.pending.year}年 · 型 ${c.pending.template}`:'現在 3000年';
 body+=`<section><h2>${esc(name)} ${esc(c.what)}</h2><p class="meta">commit ${log.commit} · seed ${log.seed}（参照 C desert-1）· ${label}</p><div class="grid">`;
 for(const device of ['pc','phone'])for(const v of ['before','after'])
  body+=`<figure class="${device}"><figcaption>${v==='before'?'現行':'提案'} · ${device==='pc'?'PC 1280×900':'スマートフォン 390×844'}</figcaption>${await img(`artifacts/d5-2c/shots/${name}-${device}-${v}.png`)}</figure>`;
 body+='</div></section>';
}
const ok=log.checks.filter(c=>c.ok).length;
const html=`<!doctype html><html lang="ja"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>D5-2c 文言の試作画面</title>
<style>:root{--bg:#f6f4ed;--fg:#2e332f;--card:#fffefb;--line:#e1dfd5;--mute:#5c5f57}@media(prefers-color-scheme:dark){:root:not([data-theme="light"]){--bg:#1f211e;--fg:#e9e7df;--card:#2a2c28;--line:#3a3c37;--mute:#b4b3aa}}
body{font-family:system-ui,"Noto Sans JP",sans-serif;background:var(--bg);color:var(--fg);margin:0;padding:16px;line-height:1.6}h1{font-size:20px}h2{font-size:16px;margin:32px 0 4px}.meta{font-size:12px;color:var(--mute);margin:0 0 8px}
.grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}figure{margin:0;background:var(--card);border:1px solid var(--line);padding:8px}figure.phone img{max-width:390px}
img{width:100%;height:auto;display:block}figcaption{font-size:12px;color:var(--mute);margin-bottom:4px}@media(max-width:700px){.grid{grid-template-columns:1fr}}</style></head><body>
<h1>D5-2c-1 文言の試作画面（現行と提案）</h1>
<p>本番のページ（dist）を開き、同じ記録・同じ観測年で、提案の文言を外から差し込んだもの（prototypes/d5-2c/text-overlay.js）。本番UIと保存データには組み込んでいない。ブラウザ：Chromium ${esc(log.browser)}。設計：docs/issue40-d5-2c-text-design.md。</p>
<p>差し込みの前後で、保存データ・情景の画素・観測年が同じであることを各画面で確認：${ok} / ${log.checks.length} 件で一致。</p>${body}</body></html>`;
await writeFile('artifacts/d5-2c/gallery.html',html);console.log('gallery bytes',html.length);
