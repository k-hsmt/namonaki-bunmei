// D5-2b-1 prototype: one HTML page with the screenshots of shoot.mjs (embedded), A and B side by side, PC and phone.
// Usage: node prototypes/d5-2b-e1/gallery.mjs → artifacts/d5-2b-e1/gallery.html (not committed)
import {readFile,writeFile} from 'node:fs/promises';import {existsSync} from 'node:fs';
process.chdir(new URL('../..',import.meta.url).pathname);
const log=JSON.parse(await readFile('artifacts/d5-2b-e1/shoot-log.json','utf8')),sc=log.scenes;
const rec=k=>sc[k]?`記録 ${sc[k].index}（${sc[k].id}）世界暦 ${sc[k].year}年「${sc[k].title}」`:'';
const CASES=[
 ['01-normal-present','通常の観測（現在・3000年）','砂漠の世界 seed 3、3000年まで進めた世界。現在の最新の記録は不足とも引用とも関係しないため、入口は出ない。'],
 ['02-chronicle-record','年代記から記録を開く（入口だけ）',`${rec('citingRich')}。年代記を選ぶと観測はその年（過去）へ移る。`],
 ['03-chronicle-background-citing','年代記から背景を開く（引用する記録）',`同じ記録。観測年 Y=${sc.citingRich?.year}。「この記録が名指しで引く記録」→連なり→引用→同じ時期→この後→正式なエピソード。`],
 ['04-closed-back-to-observation','閉じて観測へ戻る','B は元のボタンへフォーカスを戻す。A は折りたたむ。風景の画素は開閉の前後で同じ（確認済み）。'],
 ['05-shortage-citation-vs-same-period','明示の引用と同じ時期の記録の区別（不足の記録）',`${rec('shortageRich')}。引用には「◯年の不足を引く」の向きを付け、同じ時期の記録は矢印も色も付けずに分ける。`],
 ['06-episode-area','正式なエピソードの欄（別の欄）','連なりとは別の地色の欄に、観測年までの遷移だけを示す。'],
 ['07-sparse','情報の少ない連なり',`${rec('sparse')}。不足の記録が1件だけで、引用も同じ時期の記録もない。空の見出しを並べず1行にまとめた。`],
 ['08-cites-two-series','2つの連なりを引く記録',`${rec('citesTwoSeries')}。引く不足ごとに連なりを並べる。`],
 ['09-unrelated-no-entry','関係のない記録（入口なし）','不足でも引用でもない記録には、空欄も入口も出さない。'],
 ['10-inspect-entry','「調べる」から：入口',`「調べる」で ${sc.inspect?.subject} を選び、年代記と結び付いた変化（${rec('inspect')}）の行に入口を出す。`],
 ['11-inspect-background','「調べる」から：背景',`観測年 Y=${sc.inspect?.year}（その年を観測中）。`],
 ['11b-inspect-present-later-course','「調べる」から：現在（3000年）で古い記録の背景',`${rec('inspectPresent')}。観測年は 3000年のまま。「この後の記録」に、次の不足の記録までの変化が出る。`],
 ['12-present-entry','現在の最新の記録が引用する記録',`同じ seed 3 を ${sc.presentCiting?.worldYears}年まで進めた世界。最新の記録 ${rec('presentCiting')} に入口が出る。`],
 ['13-present-background','現在の記録の背景','観測年＝現在。'],
];
const img=async f=>existsSync(f)?`<img loading="lazy" src="data:image/png;base64,${(await readFile(f)).toString('base64')}" alt="${f}">`:'<p class="none">（画像なし：この案では撮っていません）</p>';
let body='';
for(const [key,title,note] of CASES){
 body+=`<section><h2>${title}</h2><p>${note}</p><div class="grid">`;
 for(const device of ['pc','phone'])for(const v of ['A','B'])body+=`<figure class="${device}"><figcaption>案${v}（${v==='A'?'記録カード内で開く':'別パネル'}）· ${device==='pc'?'PC 1280×900':'スマートフォン 390×844'}</figcaption>${await img(`artifacts/d5-2b-e1/shots/${v}-${device}-${key}.png`)}</figure>`;
 body+='</div></section>';
}
const checks=log.checks.map(c=>`<li>${c.ok?'合格':'不合格'}：${c.what}（案${c.variant}・${c.device}）</li>`).join('');
const html=`<!doctype html><html lang="ja"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>E1 画面試作</title>
<style>body{font-family:system-ui,"Noto Sans JP",sans-serif;background:#f6f4ed;color:#2e332f;margin:0;padding:16px;line-height:1.6}h1{font-size:20px}h2{font-size:16px;margin:32px 0 4px}
.grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}figure{margin:0;background:#fffefb;border:1px solid #e1dfd5;padding:8px}figure.phone img{max-width:390px}
img{width:100%;height:auto;display:block}figcaption{font-size:12px;color:#5c5f57;margin-bottom:4px}.none{color:#85867e;font-size:12px}@media(max-width:700px){.grid{grid-template-columns:1fr}}</style>
<h1>E1「この記録の背景」画面試作（D5-2b-1）</h1>
<p>本番のページ（dist）に試作のスクリプトを外から差し込んで撮影したもの。本番UIには組み込んでいない。世界：砂漠 seed 3（参照Cの desert-1）、自動進行。Chromium 158、Playwright 1.62.1、動きを減らす設定。</p>
<h2>画面上の非干渉の確認</h2><ul>${checks}</ul>${body}</html>`;
await writeFile('artifacts/d5-2b-e1/gallery.html',html);console.log('gallery',html.length);
