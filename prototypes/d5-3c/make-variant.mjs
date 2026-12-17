// Issue #40 D5-3c-1: build a patched COPY of dist/ for prototype measurement (src/ and dist/ are not touched).
//   node prototypes/d5-3c/make-variant.mjs OUT_DIR P1|P2|P1P2
// P1 (an S1 candidate: duplicates removed) — one validation per input within one read (readWorldSaveV11): while a read runs, the validators below remember their
//      result for an input with exactly the same content (the JSON text of the input; for validateRiverReaches also the
//      identity of the already-validated terrain), and a validated save draft passed back to validateGeneratedSaveDraft is
//      returned as it is. The memory is created when the read starts and dropped when it ends (also on failure); nothing
//      outlives the read and nothing is trusted across reads. The prototype keeps the memory in a global (a production
//      design would pass a read context explicitly; with two reads interleaved at an await the prototype would share it).
// P2 (an S1 candidate: the same result computed with less work) — rasterizeRecordShapes computes the crossings of each row once (raster-scanline.mjs; identical results).
// P5 (an S1 candidate: the same result computed with less work) — the recorded-economy replay (verifyRecordedEconomyInternal)
//      looks, for every replayed year and district, for the district's emptying record with history.find over the whole
//      history (years × 3 × records). P5 groups the history once by (year, tag 地域, title), in history order, and runs the
//      unchanged find predicate over that group (every record the predicate accepts is in the group, in the same order): the same records are tested in the same order with the same predicate, so the
//      result (and any exception) is the same.
import {cp,readFile,writeFile,rm} from 'node:fs/promises';import path from 'node:path';
const [out,variant]=process.argv.slice(2);if(!out||!/^(P1)?(P2)?(P5)?$/.test(variant??'-'))throw Error('usage: OUT_DIR P1|P2|P5|P1P2|P1P2P5|...');
await rm(out,{recursive:true,force:true});await cp('dist',out,{recursive:true});
const edit=async(file,f)=>{const p=path.join(out,file),s=await readFile(p,'utf8'),t=f(s);if(t===s)throw Error('no change: '+file);await writeFile(p,t);};
const wrap=(s,sig,name,params,key)=>{const head=`export ${sig.startsWith('async')?'async ':''}function ${name}(${params}) {`;if(s.split(head).length!==2)throw Error('signature '+name);
 const call=`${sig.startsWith('async')?'await ':''}__orig_${name}(${params})`;
 return s.replace(head,`export ${sig.startsWith('async')?'async ':''}function ${name}(${params}) { const __s=globalThis.__d53cReadScope; if(!__s) return ${call}; const __k=${key}; if(__s.has(__k)) return __s.get(__k); const __v=${call}; __s.set(__k,__v); return __v; }\n${sig.startsWith('async')?'async ':''}function __orig_${name}(${params}) {`);};
const ID=`(o=>{const m=(globalThis.__d53cIds??=new WeakMap());if(!o||typeof o!=='object')return String(o);if(!m.has(o))m.set(o,globalThis.__d53cN=(globalThis.__d53cN??0)+1);return m.get(o);})`;
if(variant.includes('P1')){
 await edit('story/world-save-v11.js',s=>s.replace('export async function readWorldSaveV11(raw) {','export async function readWorldSaveV11(raw) { const __outer=globalThis.__d53cReadScope; if(__outer) return __orig_readWorldSaveV11(raw); globalThis.__d53cReadScope=new Map(); try { return await __orig_readWorldSaveV11(raw); } finally { globalThis.__d53cReadScope=undefined; } }\nasync function __orig_readWorldSaveV11(raw) {'));
 await edit('terrain/terrain-record.js',s=>wrap(s,'function','validateTerrainRecord','raw',"'T'+JSON.stringify(raw)"));
 await edit('terrain/river-reaches-review.js',s=>wrap(s,'function','validateRiverReaches','raw, t',`'R'+${ID}(t)+JSON.stringify(raw)`));
 await edit('story/production-origin-v6.js',s=>wrap(s,'async function','parseProductionV6Async','json',"'V6'+json"));
 await edit('story/generated-save-draft-review.js',s=>s.replace('export function validateGeneratedSaveDraft(raw) {',"const __d53cDrafts=new WeakSet();\nexport function validateGeneratedSaveDraft(raw) { if(globalThis.__d53cReadScope&&__d53cDrafts.has(raw)) return raw; const __v=__orig_validateGeneratedSaveDraft(raw); if(globalThis.__d53cReadScope&&__v&&typeof __v==='object')__d53cDrafts.add(__v); return __v; }\nfunction __orig_validateGeneratedSaveDraft(raw) {"));
}
if(variant.includes('P2')){
 const proto=await readFile(new URL('./raster-scanline.mjs',import.meta.url),'utf8');
 const fn=proto.slice(proto.indexOf('export function containsRow')).replace(/export function emptyRecordRaster[^\n]*\n/,'').replaceAll('containsRow(','__d53cRow(').replace('export function __d53cRow','function __d53cRow').replace('export function rasterizeRecordShapesScanline','function __rasterizeScanline');
 await edit('terrain/terrain-record-raster-v1.js',s=>s.replace('export function rasterizeRecordShapes(shapes, hillGrade) {',fn+'\nexport function rasterizeRecordShapes(shapes, hillGrade) { return __rasterizeScanline(shapes, hillGrade); }\nfunction __orig_rasterizeRecordShapes(shapes, hillGrade) {'));
}
if(variant.includes('P5')){
 await edit('irrigation/economic-proof-internal.js',s=>s
  .replace("    await drain(verifyRecordedEnvironmentInternal(world, (y, p) => {","    const __d53cGroups = new Map(); for (const h of world.review.state.history) if (h.tag === '地域') { const k = h.year + '\\u0000' + h.title; const g = __d53cGroups.get(k); if (g) g.push(h); else __d53cGroups.set(k, [h]); }\n    await drain(verifyRecordedEnvironmentInternal(world, (y, p) => {")
  .replace("const decline = world.review.state.history.find(h => h.year === r.year && h.tag === '地域' && h.title === `${v2.siteNames[i]}に人が住まなくなる` && h.causes[0] === '人口の減少');","const decline = (__d53cGroups.get(r.year + '\\u0000' + `${v2.siteNames[i]}に人が住まなくなる`) ?? []).find(h => h.year === r.year && h.tag === '地域' && h.title === `${v2.siteNames[i]}に人が住まなくなる` && h.causes[0] === '人口の減少');"));
}
console.log('variant',variant,'->',out);
