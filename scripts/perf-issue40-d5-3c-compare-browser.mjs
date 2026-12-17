// Issue #40 D5-3c-2c: the before/after table of scripts/perf-issue40-d5-3c-browser.mjs runs named before-<NAME> and after-<NAME>
// (the same session, the same machine, one after another). Medians (frame times, or totals for open/save/step).
//   node scripts/perf-issue40-d5-3c-compare-browser.mjs 3-1000 3-10000 ...      (prints a Markdown table)
import {readFile} from 'node:fs/promises';
const A='artifacts/issue40-d5-3c',read=async n=>JSON.parse(await readFile(`${A}/browser-normal-${n}.json`,'utf8'));
const pick={open:j=>j.openMs,load:j=>j.ops.load?.total.median,save:j=>j.ops.save?.total.median,'save frame gap':j=>j.ops.save?.longestFrameGap.median,step:j=>j.ops.step?.frame.median,
 'stop effect':j=>j.ops.autoplay?.stopFrameMs,'open-record':j=>j.ops['open-record']?.frame.median,'open-record sync':j=>j.ops['open-record']?.sync.median,'follow-citation':j=>j.ops['follow-citation']?.frame.median,
 'open-e1':j=>j.ops['open-e1']?.frame.median,'open-e1-recent':j=>j.ops['open-e1-recent']?.frame.median,'expand-all':j=>j.ops['expand-all']?.frame.median,
 'redraw-site':j=>j.ops['redraw-site']?.frame.median,'past-observe':j=>j.ops['past-observe']?.frame.median,'return-now':j=>j.ops['return-now']?.frame.median,'inspect-history':j=>j.ops['inspect-history']?.frame.median,
 'heap after 20 cycles (MiB)':j=>j.memory?.find?.(m=>m.cycle===20)?.usedMiB??j.memory?.cycles?.find?.(m=>m.cycle===20)?.usedMiB};
const names=process.argv.slice(2);
console.log('| 操作 | '+names.map(n=>`${n} 前 | ${n} 後 | 比`).join(' | ')+' |');console.log('|---|'+names.map(()=>'---|---|---').join('|')+'|');
const data=await Promise.all(names.map(async n=>[await read('before-'+n),await read('after-'+n)]));
for(const [k,f] of Object.entries(pick)){const cells=data.map(([b,a])=>{const x=f(b),y=f(a);if(x==null&&y==null)return '— | — | —';const r=x&&y!=null?(y/x).toFixed(2):'—';return `${x??'—'} | ${y??'—'} | ${r}`;});console.log(`| ${k} | ${cells.join(' | ')} |`);}
