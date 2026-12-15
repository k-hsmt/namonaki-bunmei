// Issue #164 (D5-3b-0 §6): one HTML page with the confirmed landscapes and the investigation diagrams.
// Inputs: artifacts/issue164/investigation.json (scripts/investigate-issue164.mjs), landscape-*.png
// (scripts/shoot-issue164.mjs), survey-AB.json and survey-LONG-*.json (scripts/survey-issue164-v2.mjs).
// Output: artifacts/issue164/report.html (images embedded). The coast inlet is drawn mirrored (render.mirrorX), so the
// air-space rectangles (record coordinates) are drawn at x' = 320 - x on the landscape.
// Landscapes are what the model confirmed. Outlines (dashed, labelled) are investigation overlays: the 4828 candidates
// were never confirmed and never drawn by the game.
import {readFile,writeFile} from 'node:fs/promises';
const D='artifacts/issue164',inv=JSON.parse(await readFile(`${D}/investigation.json`,'utf8'));
const png=async y=>'data:image/png;base64,'+(await readFile(`${D}/landscape-${y}.png`)).toString('base64');
const survey=JSON.parse(await readFile(`${D}/survey-AB.json`,'utf8'));
const long=await Promise.all([0,1].map(async i=>JSON.parse(await readFile(`${D}/survey-LONG-${i}.json`,'utf8')).worlds[0]));
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const g=y=>inv.generations.find(x=>x.year===y),g4264=g(4264),g4828=g(4828);
const hallAt=y=>inv.hall.filter(h=>h.year<=y).at(-1);
// mirrored rectangle in screen pixels
const M=r=>({x:320-r.x1,y:r.y0,w:r.x1-r.x0,h:r.y1-r.y0});
const rect=(r,cls,label)=>{const m=M(r);return `<rect class="${cls}" x="${m.x}" y="${m.y}" width="${m.w}" height="${m.h}"><title>${esc(label)}: x${r.x0}–${r.x1} y${r.y0}–${r.y1}</title></rect>`;};
// a zoomed SVG over a landscape: view box around the two buildings
const VB={x:200,y:70,w:110,h:65};
function figure(img,shapes,caption,scale=6){return `<figure style="max-width:${VB.w*scale+2}px"><svg viewBox="${VB.x} ${VB.y} ${VB.w} ${VB.h}" width="${VB.w*scale}" height="${VB.h*scale}" role="img" aria-label="${esc(caption)}">
 <image href="${img}" x="0" y="0" width="320" height="180" style="image-rendering:pixelated"/>${shapes}</svg><figcaption>${caption}</figcaption></figure>`;}
const L={};for(const y of [4263,4264,4781,4782,4827])L[y]=await png(y);
const hall4264=hallAt(4264),hall4828=hallAt(4828);
const t1=g4264.trace[0],stages=g4828.trace;
const coords=r=>`x${r.x0}–${r.x1}・y${r.y0}–${r.y1}`;
const stageRows=stages.map((t,i)=>`<tr><td>段${i+1}</td><td>${t.spec.storeys}階・${t.spec.roofFamily}・軒 ${t.spec.eaves}・勾配 ${t.spec.pitch}</td><td>${coords(t.rect)}</td><td>${coords(t.minimal)}</td><td>${t.excess.map(coords).join('<br>')}</td><td>${t.why??'収まる'}</td><td>${t.hits.map(h=>`${h.with}（${h.year}年の世代）・重なり ${coords(h.area)}`).join('<br>')}</td></tr>`).join('');
const gens=inv.generations.map(x=>`<tr><td>${x.year}</td><td>${x.kind==='built'?'建設':'再利用（建て直し）'}</td><td>${x.rebuild?`第${x.rebuild.generation}世代・${x.rebuild.mode}（伝統の変化 ${x.rebuild.changedAxes} 軸）`:'第1世代'}</td><td>${x.scale}</td><td>${x.features?x.features.storeys+'階・'+x.features.roofFamily:x.inherit?.features.storeys+'階（前の世代を再現）'}</td><td>${(x.adjustments??[]).join(', ')}</td><td>${x.status==='ok'?'段'+x.stage+'で収まる':'全段で収まらず停止'}</td></tr>`).join('');
const halls=inv.hall.map(h=>`<tr><td>${h.year}</td><td>${h.rebuild?`第${h.rebuild.generation}世代・${h.rebuild.mode}`:'第1世代'}</td><td>${h.features.storeys}階・${h.features.roofFamily}</td><td>${(h.adjustments??[]).join(', ')}</td><td>${coords(h.envelope)}</td></tr>`).join('');
const cf=Object.entries(inv.counterfactuals).map(([k,v])=>`<tr><td>${esc({'one-storey-inherited':'前の世代の2階を1階として継ぐ','mode-current':'建て直しの方式を current にする','mode-mixed':'建て直しの方式を mixed にする','hall-as-in-4264':'集会所の外形を 4264年当時（4221年の世代）に戻す','without-hall':'集会所の外形を除く','extra-stage-minimal':'段6として最小の形を試す（案 A′）'}[k]??k)}</td><td>${v.status==='ok'?'収まる（段'+v.stage+'）':'収まらない'}</td><td>${v.storeys??'—'}階</td></tr>`).join('');
const T=survey.totals;
const html=`<!doctype html><html lang="ja"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Issue #164 調査図</title>
<style>:root{--bg:#fbfaf6;--fg:#2d2b28;--mut:#6c675f;--line:#d9d4ca;--hall:#2f6fb0;--cand:#c0392b;--ok:#2e8b57;--min:#7a6a4f}
@media (prefers-color-scheme:dark){:root{--bg:#1d1c1a;--fg:#ebe7df;--mut:#a7a197;--line:#3d3a35}}
body{background:var(--bg);color:var(--fg);font:15px/1.7 system-ui,sans-serif;margin:0 auto;max-width:1100px;padding:16px}
h1{font-size:1.4rem}h2{font-size:1.15rem;margin-top:2rem;border-bottom:1px solid var(--line)}figure{margin:12px 0;display:inline-block;vertical-align:top}
figcaption{color:var(--mut);font-size:.85rem;max-width:660px}svg{max-width:100%;height:auto;border:1px solid var(--line)}
.row{display:flex;flex-wrap:wrap;gap:12px}.real img{width:640px;max-width:100%;image-rendering:pixelated;border:1px solid var(--line)}
table{border-collapse:collapse;font-size:.82rem;margin:8px 0;display:block;overflow-x:auto}td,th{border:1px solid var(--line);padding:3px 6px;vertical-align:top}
.note{background:rgba(192,57,43,.08);border-left:3px solid var(--cand);padding:6px 10px}
rect{fill:none;stroke-width:.4}.hall{stroke:var(--hall)}.min{stroke:var(--min);stroke-dasharray:1 1}.cand{stroke:var(--cand);stroke-dasharray:1.2 .8}.excess{fill:rgba(192,57,43,.25);stroke:none}.hit{fill:rgba(192,57,43,.7);stroke:none}.okx{fill:rgba(46,139,87,.3);stroke:none}</style>
<h1>Issue #164 調査図（D5-3b-0）</h1>
<p>D4a の比較検証モデル（タグ <code>issue40-d4-final</code> = <code>${inv.commit.slice(0,7)}</code>）、desert-6・seed ${inv.seed}・<code>${esc(inv.policy)}</code>、自動進行。入り江（coast-inlet）、施設 <code>coast-inlet-10</code>（家屋、区画 x72・y120・幅18・奥行7）。Node ${inv.node}。</p>
<p class="note">景観（枠なしの画像）は、モデルが確定した年を、そのモデル自身の描画で描いたもの。破線と色の重ねは調査用の図で、本番の画面には出ない。<b>4828年の候補は確定していない</b>（その年は確定せず、景観もない）。入り江は左右反転して描かれるため、上空の矩形（記録の座標）は x' = 320 − x で重ねている。</p>
<h2>1. 確定した景観（観測窓 320×180、2倍）</h2>
<div class="row real">${[4263,4264,4781,4782,4827].map(y=>`<figure><img src="${L[y]}" alt="${y}年の入り江"><figcaption>${y}年 ${{4263:'（1回目の再利用の前年）',4264:'（1回目の再利用：2階建てで成立）',4781:'（集会所の建て直しの前年）',4782:'（集会所 coast-inlet-3 が2階建てで建て直される）',4827:'（最後に確定した年）'}[y]}</figcaption></figure>`).join('')}</div>
<h2>2. 4264年：再利用が成立した理由（拡大・調査用）</h2>
<div class="row">
${figure(L[4263],rect(hall4264.envelope,'hall','集会所 coast-inlet-3（'+hall4264.year+'年の世代）の上空')+rect(t1.minimal,'min','coast-inlet-10 の最小の形')+t1.excess.map(p=>rect(p,'okx','超過（収まる）')).join('')+rect(t1.rect,'cand','4264年の候補（段1）'),`4263年の景観に重ねた 4264年の誕生。青：集会所の上空（${hall4264.year}年の世代、${coords(hall4264.envelope)}）。茶の点線：最小の形。緑：最小の形を超える部分（${t1.excess.map(coords).join('、')}）。集会所の上端 y${hall4264.envelope.y0} より上で重ならないため、段1で収まった。`)}
${figure(L[4264],'',`4264年の確定した景観（重ねなし）。`)}
</div>
<h2>3. 4828年：全段が収まらなかった理由（拡大・調査用）</h2>
<div class="row">
${stages.map((t,i)=>figure(L[4827],rect(hall4828.envelope,'hall','集会所（4782年の世代）')+rect(t.minimal,'min','最小の形')+t.excess.map(p=>rect(p,'excess','超過')).join('')+t.hits.map(h=>rect(h.area,'hit','重なり')).join('')+rect(t.rect,'cand','候補'),`段${i+1}：${t.spec.storeys}階・${t.spec.roofFamily}・軒 ${t.spec.eaves}・勾配 ${t.spec.pitch}。赤い塗り：集会所と重なる部分 ${t.hits.map(h=>coords(h.area)).join('、')}。`,3)).join('')}
</div>
<table><tr><th>段</th><th>候補の形</th><th>外形</th><th>最小の形</th><th>超過</th><th>判定</th><th>衝突の相手と重なり</th></tr>${stageRows}</table>
<p>集会所（青）の上空は 4782年の建て直しで y${hall4264.envelope.y0} から y${hall4828.envelope.y0} まで伸びた。coast-inlet-10 は前の世代（4264年）の2階をそのまま再現する（old）。どの段も2階を外さないため、最小の形の上に y98〜106 の超過が残り、x68〜80・y99〜106 で集会所と重なる。</p>
<h2>4. 施設と集会所の世代</h2>
<table><tr><th>年</th><th>出来事</th><th>世代・方式</th><th>規模</th><th>形</th><th>調整</th><th>外形の段</th></tr>${gens}</table>
<table><tr><th>年</th><th>集会所 coast-inlet-3 の世代・方式</th><th>形</th><th>調整</th><th>上空</th></tr>${halls}</table>
<h2>5. 条件を一つずつ変えた場合（4828年の誕生だけ。調査用の入力で、規則ではない）</h2>
<table><tr><th>変えた条件</th><th>結果</th><th>階数</th></tr>${cf}</table>
<h2>6. 現行 v2（採用規則）での調査</h2>
<p>参照 A・B の固定の seed（140世界×5000年、自動進行）と seed 147・seed 3（10000年）。誕生は記録済みの台帳と一致を確かめた複製で数えた（不一致 ${T.replicaMismatch}）。</p>
<table><tr><th>項目</th><th>140世界</th><th>seed 147（10000年）</th><th>seed 3（10000年）</th></tr>
${[['廃屋になった施設（畑・橋を除く）','abandoned'],['再利用（建て直し）','reused'],['3世代目以降の建て直し','generation3plus'],['段2以降で収まった誕生','stage2plus'],['上空で拒否された候補','refused'],['うち隣の建物','refusedNeighbour'],['前の世代の2階を再現した建て直し（後退の段で外せない）','inheritedUpperStorey'],['段5の形が最小の形を超える誕生','residual'],['全段が拒否された誕生（停止）','holds']].map(([l,k])=>`<tr><td>${l}</td><td>${T[k]}</td><td>${long[0][k]}</td><td>${long[1][k]}</td></tr>`).join('')}
</table>
<p>段の内訳（140世界）：段1 ${survey.stages[0]}・段2 ${survey.stages[1]}・段3 ${survey.stages[2]}・段4 ${survey.stages[3]}・段5 ${survey.stages[4]}。前の世代の2階を再現した建て直しは、すべて段1で収まっていた。</p>
</html>`;
await writeFile(`${D}/report.html`,html);console.log(`${D}/report.html`,Math.round(html.length/1024)+' KB');
