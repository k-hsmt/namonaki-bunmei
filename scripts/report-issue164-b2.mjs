// Issue #164 (D5-3b-2): one HTML page with the landscapes of the coast inlet drawn by the D4a comparison model
// (tag issue40-d4-final) with the D5-3b-2 production fix applied (stage 6), before and after 4828.
// Inputs: artifacts/issue164/b2/landscape-<year>.png (scripts/shoot-issue164.mjs with OUT_DIR=artifacts/issue164/b2),
// artifacts/issue164/b2-old-continue.json (scripts/prototype-issue164-continue.mjs with OUT=...).
//   COMMIT=<this repository's commit> node scripts/report-issue164-b2.mjs   -> artifacts/issue164/b2/report.html
// Landscapes only, as the game draws them at 320x180 (shown enlarged, pixelated). No investigation overlays.
import {readFile,writeFile,readdir} from 'node:fs/promises';import {execSync} from 'node:child_process';
const D='artifacts/issue164/b2';
const cont=JSON.parse(await readFile('artifacts/issue164/b2-old-continue.json','utf8'));
const commit=process.env.COMMIT??execSync('git rev-parse HEAD').toString().trim();
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const years=(await readdir(D)).map(f=>/^landscape-(\d+)\.png$/.exec(f)?.[1]).filter(Boolean).map(Number).sort((a,b)=>a-b);
const note={4263:'最初の再利用の前年',4264:'最初の再利用（coast-inlet-10、2階建て）',4781:'公会堂 coast-inlet-3 の再建前年',
 4782:'公会堂 coast-inlet-3 を2階建てで再建',4827:'修正前に確定していた最後の年',4828:'coast-inlet-10 の再建が段6（最小形・1階建て・R05）で成立',
 4829:'4828年の翌年'};
const t=cont.target.find(x=>x.year===4828);
const figs=await Promise.all(years.map(async y=>{const b64=(await readFile(`${D}/landscape-${y}.png`)).toString('base64');
 return `<figure><img src="data:image/png;base64,${b64}" width="960" height="540" alt="${y}年の海辺の入江の景観"><figcaption>
 <b>${y}年</b>${note[y]?'　'+esc(note[y]):''}<br><span class="m">モデル：D4a比較モデル（issue40-d4-final）＋D5-3b-2修正／seed 147／地区：海辺の入江（coast inlet）／施設：coast-inlet-10（再利用の対象）・coast-inlet-3（公会堂）</span></figcaption></figure>`;}));
const html=`<!doctype html><html lang="ja"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Issue 164 段6の景観</title><style>
:root{--bg:#fbfaf7;--fg:#1d1c1a;--mut:#5c5a55;--line:#d9d5cc}
@media (prefers-color-scheme:dark){:root:not([data-theme="light"]){--bg:#1a1917;--fg:#ecebe7;--mut:#a9a69f;--line:#3a3833}}
:root[data-theme="dark"]{--bg:#1a1917;--fg:#ecebe7;--mut:#a9a69f;--line:#3a3833}
body{background:var(--bg);color:var(--fg);font:15px/1.6 system-ui,sans-serif;margin:0 auto;max-width:1000px;padding:16px}
img{max-width:100%;height:auto;image-rendering:pixelated;border:1px solid var(--line)}figure{margin:0 0 28px}.m{color:var(--mut);font-size:13px}
code{font-size:13px}table{border-collapse:collapse}td,th{border:1px solid var(--line);padding:2px 8px;text-align:left}</style>
<h1>Issue #164：段6の成立と4828年以降の景観</h1>
<p class="m">このリポジトリのコミット <code>${esc(commit)}</code>。描画はタグ issue40-d4-final の作業ツリー（コミット <code>${esc(cont.commit)}</code>）に
D5-3b-2 の本番修正（<code>src/architecture/</code> の4ファイル）を当てたもの。描画器は同モデル自身の <code>drawWorldSession</code>、観測窓 320×180（2倍で出力し、さらに拡大表示）。
調査用の重ね描きはない。比較モデル（旧モデル）の結果であり、本番 v11 の結果とは別物。</p>
<h2>4828年の再建</h2>
<table><tr><th>施設</th><td>${esc(t.key)}</td></tr><tr><th>年</th><td>${t.year}</td></tr><tr><th>段</th><td>${t.stage}</td></tr>
<tr><th>階数</th><td>${t.storeys}</td></tr><tr><th>屋根</th><td>${esc(t.roof)}</td></tr><tr><th>置換（envelope）</th><td>${t.subs.map(esc).join('、')}</td></tr></table>
<p>到達年：${cont.reached}（停止：${cont.stop?esc(JSON.stringify(cont.stop)):'なし'}）。4828〜${cont.until}年の段6は ${cont.stage6.length} 件、段4以上は ${cont.stage4plus} 件。</p>
<h2>景観</h2>${figs.join('\n')}
</html>`;
await writeFile(`${D}/report.html`,html);console.log('wrote',`${D}/report.html`,years.join(','));
