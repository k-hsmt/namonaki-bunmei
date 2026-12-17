// Issue #40 D5-3c-0/1 (docs/issue40-d5-3c-performance-inventory.md): static SVG figures from the measurement JSON in
// artifacts/issue40-d5-3c/ (node-3.json, node-4.json, proto-save.json). Static images: labels and values are drawn on the
// figure (no hover layer); light surface only.
//   node scripts/perf-issue40-d5-3c-report.mjs   → docs/images/issue40-d5-3c/*.svg
import {readFile,writeFile,mkdir} from 'node:fs/promises';
const A='artifacts/issue40-d5-3c',OUT='docs/images/issue40-d5-3c';await mkdir(OUT,{recursive:true});
const C={s1:'#257de0',s2:'#f47230',s3:'#00b894',s4:'#f2a600',text:'#191919',sub:'#666666',grid:'#e6e6e6',surface:'#ffffff'};
const esc=s=>String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;');
const svg=(w,h,body,title)=>`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" font-family="system-ui, sans-serif" role="img" aria-label="${esc(title)}">
<rect width="${w}" height="${h}" fill="${C.surface}"/>
<text x="16" y="26" font-size="16" font-weight="600" fill="${C.text}">${esc(title)}</text>
${body}</svg>\n`;
const legend=(items,x,y)=>{let at=x;return items.map(([label,color])=>{const w=24+[...label].reduce((a,c)=>a+(c.charCodeAt(0)>255?12:7),0)+18,s=`<rect x="${at}" y="${y-10}" width="12" height="12" rx="2" fill="${color}"/><text x="${at+18}" y="${y}" font-size="12" fill="${C.text}">${esc(label)}</text>`;at+=w;return s;}).join('');};

// 1. checked save (the save button's check) by world: the parts, stacked horizontally
{const rows=[];for(const seed of [3,4]){const d=JSON.parse(await readFile(`${A}/node-${seed}.json`,'utf8'));
  for(const r of d.rows){const s=r.save,m=k=>s[k].median;rows.push({label:`seed ${seed} · ${r.year}年（${r.records}件）`,parts:[m('read'),m('compare'),m('prepare'),m('encode')+m('decode')+m('parse')],total:m('checkedSaveTotal'),open:m('openTotal')});}}
 const names=[['読み戻しの検証（read）',C.s1],['復元結果の比較（compare）',C.s2],['保存内容の準備（prepare）',C.s3],['符号化・復号・解析',C.s4]];
 const W=900,L=230,R=90,top=70,bh=18,gap=10,H=top+rows.length*(bh+gap)+50,max=Math.max(...rows.map(r=>r.parts.reduce((a,b)=>a+b,0))),sx=v=>(W-L-R)*v/max;
 let body=legend(names,16,52);
 for(let t=0;t<=max;t+=2000){const x=L+sx(t);body+=`<line x1="${x}" x2="${x}" y1="${top-6}" y2="${H-40}" stroke="${C.grid}"/><text x="${x}" y="${H-24}" font-size="11" fill="${C.sub}" text-anchor="middle">${t/1000}s</text>`;}
 rows.forEach((r,i)=>{const y=top+i*(bh+gap);let x=L;body+=`<text x="${L-8}" y="${y+13}" font-size="12" fill="${C.text}" text-anchor="end">${esc(r.label)}</text>`;
  r.parts.forEach((v,j)=>{const w=Math.max(0,sx(v)-2);body+=`<rect x="${x}" y="${y}" width="${w}" height="${bh}" fill="${names[j][1]}"><title>${esc(names[j][0])} ${Math.round(v)} ms</title></rect>`;x+=sx(v);});
  body+=`<text x="${x+6}" y="${y+13}" font-size="12" fill="${C.text}">${(r.total/1000).toFixed(1)} s</text>`;});
 body+=`<text x="16" y="${H-8}" font-size="11" fill="${C.sub}">Node ${'v22.23.5'}・中央値。合計は保存の確認（prepareCheckedWorldSave）全体の中央値。開く（openWorldSaveText）は「読み戻しの検証」とほぼ同じ処理。</text>`;
 await writeFile(`${OUT}/checked-save-parts.svg`,svg(W,H,body,'保存の確認の内訳（現行 6e0a97f と同じ src）'));}

// 2. the save-path prototypes (P1 dedupe within one read, P2 scanline raster): open and checked save, medians
{const d=JSON.parse(await readFile(`${A}/proto-save.json`,'utf8'));const vs=['base','P1P2','P5','P1P2P5'].filter(v=>d.variants.some(([n])=>n===v));
 const colors=[C.s1,C.s2,C.s3,C.s4],files=Object.keys(d.summary),groups=[];
 for(const f of files)for(const op of ['open','checked'])groups.push({label:`${f.split('/').at(-1).replace('.txt','')} ${op==='open'?'開く':'保存の確認'}`,vals:vs.map(v=>d.summary[f][v][`${op}Median`])});
 const W=900,L=200,R=80,top=70,bh=14,inner=2,gg=16,H=top+groups.length*(vs.length*(bh+inner)+gg)+50,max=Math.max(...groups.flatMap(g=>g.vals)),sx=v=>(W-L-R)*v/max;
 let body=legend(vs.map((v,i)=>[{base:'現行',P1P2:'P1+P2（重複除去＋走査線）',P5:'P5（経済の再検証の索引）',P1P2P5:'P1+P2+P5'}[v]??v,colors[i]]),16,52);
 let y=top;for(const g of groups){body+=`<text x="${L-8}" y="${y+(vs.length*(bh+inner))/2+4}" font-size="12" fill="${C.text}" text-anchor="end">${esc(g.label)}</text>`;
  g.vals.forEach((v,i)=>{body+=`<rect x="${L}" y="${y}" width="${Math.max(1,sx(v))}" height="${bh}" rx="2" fill="${colors[i]}"/><text x="${L+sx(v)+6}" y="${y+11}" font-size="11" fill="${C.text}">${(v/1000).toFixed(2)} s</text>`;y+=bh+inner;});y+=gg;}
 body+=`<text x="16" y="${H-12}" font-size="11" fill="${C.sub}">Node・各版を別プロセスで交互に ${d.rounds} 巡 × ${d.reps} 回。中央値。どの版も保存文字列は入力と同一、wire のハッシュも同一。</text>`;
 await writeFile(`${OUT}/save-prototypes.svg`,svg(W,H,body,'保存・復帰の試作と現行'));}
console.log('wrote',OUT);
