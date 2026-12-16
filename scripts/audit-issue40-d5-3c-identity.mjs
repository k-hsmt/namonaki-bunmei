// Issue #40 D5-3c-2 (docs/issue40-d5-3c-design.md §13.1, §14): differential audit of the reader before and after the
// performance changes. The same saves — valid ones and tampered ones whose payload hash is recomputed so that the checks
// behind the commitment run — are read by two builds, and the outcomes must be identical:
//   accepted: the save string written back from the restored world (prepareWorldSaveV11) and its wire hash;
//   rejected: the error message.
//   node scripts/audit-issue40-d5-3c-identity.mjs BEFORE_DIST [AFTER_DIST=dist] [OUT=artifacts/issue40-d5-3c/identity.json]
// BEFORE_DIST is a build of the source before D5-3c-2 (for example a worktree of 13cd5c1 after npm run build).
// CASES=quick limits the 10,000-year save to the valid case and two tampered ones.
import {readFile,writeFile,mkdir} from 'node:fs/promises';import path from 'node:path';import {createHash} from 'node:crypto';import {performance} from 'node:perf_hooks';
const [beforeDir,afterDir='dist',out='artifacts/issue40-d5-3c/identity.json']=process.argv.slice(2);
if(!beforeDir)throw Error('usage: BEFORE_DIST [AFTER_DIST] [OUT]');
const load=async dir=>{const imp=p=>import(path.join(path.resolve(dir),p));const v11=await imp('story/world-save-v11.js'),storage=await imp('story/production-storage.js'),wire=await imp('terrain/terrain-revision-wire-v1.js');return {v11,storage,wire};};
const before=await load(beforeDir),after=await load(afterDir);
const sha=s=>createHash('sha256').update(s).digest('hex').slice(0,16);
async function outcome(m,packet){const t0=performance.now();try{const w=await m.v11.readWorldSaveV11(structuredClone(packet));const text=JSON.stringify(await m.v11.prepareWorldSaveV11(m.v11.restoreWorldSaveV11(w)));return {result:'accepted',save:sha(text),bytes:text.length,ms:Math.round(performance.now()-t0)};}catch(e){return {result:'rejected',message:String(e?.message??e),ms:Math.round(performance.now()-t0)};}}
async function resealed(m,packet,change){const d=structuredClone(packet);change(d);const {payloadHash:_,...content}=d;d.payloadHash=await m.wire.terrainRevisionHash(content);return d;}
const firstRegion=h=>h.findIndex(r=>r.tag==='地域');
const TAMPER={
 'decline record forged (人口の減少)':d=>{const s=d.world.state,y=s.year-(s.pending?1:0);s.history.push({id:`${y}-${s.history.length}`,year:y,tag:'地域',title:'川辺に人が住まなくなる',body:'川辺に残っていた1人が、この年のうちにいなくなった。移り住んだ記録はない。',causes:['人口の減少'],important:true});},
 'decline record forged (other cause)':d=>{const s=d.world.state,y=s.year-(s.pending?1:0);s.history.push({id:`${y}-${s.history.length}`,year:y,tag:'地域',title:'丘陵に人が住まなくなる',body:'x',causes:['住む人の減少','隣の地区への移住'],important:true});},
 'a 地域 record duplicated':d=>{const h=d.world.state.history,i=h.findLastIndex(r=>r.tag==='地域');if(i<0)throw Error('no 地域 record');const r=structuredClone(h[i]);h.splice(i+1,0,r);h.forEach((x,k)=>{x.id=x.year+'-'+k;});},
 'first 地域 record cause changed':d=>{const h=d.world.state.history,i=firstRegion(h);if(i<0)throw Error('no 地域 record');h[i].causes=['人口の減少'];},
 'terrain physics one cell changed':d=>{const rows=d.world.initialTerrain.record.sites['river-bank'].physics.rows,y=rows.findIndex((r,i)=>i>=120&&r.length>1),run=rows[y][0];rows[y].splice(0,1,[1,run[1],run[2],run[3],run[4]===0?1:run[4]-1],...(run[0]>1?[[run[0]-1,...run.slice(1)]]:[]));},
 'terrain shape vertex moved by half a cell':d=>{const s=d.world.initialTerrain.record.sites['hill-side'].shapes.find(s=>s.polygon.length>3);s.polygon[1]=[s.polygon[1][0]+.5,s.polygon[1][1]];},
 'river reach changed':d=>{const h=d.world.initialTerrain.hydrology;const k=Object.keys(h).find(k=>Array.isArray(h[k])&&h[k].length);if(!k)throw Error('no reach list');h[k]=h[k].slice(1);},
 'land history event removed':d=>{d.world.landHistory.events.splice(1,1);},
 'state year changed':d=>{d.world.state.year+=1;},
};
const WORLDS=[['seed3-3000','tests/fixtures/issue40-d5-2c-v11/seed3-3000.txt'],['seed3-pending','tests/fixtures/issue40-d5-2c-v11/seed3-pending.txt'],['seed3-10000','tests/fixtures/issue40-d5-2c-v11/seed3-10000.txt']];
const rows=[];let differences=0;
for(const [name,file] of WORLDS){const text=await readFile(file,'utf8'),packet=await after.storage.openWorldSaveText(text),packetBefore=await before.storage.openWorldSaveText(text);
 if(JSON.stringify(packet)!==JSON.stringify(packetBefore))throw Error('the two builds decode the file differently: '+name);
 const cases=[['valid',null],...Object.entries(TAMPER)].filter(([c])=>process.env.CASES!=='quick'||name!=='seed3-10000'||['valid','decline record forged (人口の減少)','terrain physics one cell changed'].includes(c));
 for(const [label,change] of cases){
  let pb,pa;try{pb=change?await resealed(before,packet,change):packet;pa=change?await resealed(after,packet,change):packet;}catch(e){rows.push({world:name,case:label,skipped:String(e.message)});continue;}
  if(JSON.stringify(pb)!==JSON.stringify(pa))throw Error('the two builds reseal differently');
  const b=await outcome(before,pb),a=await outcome(after,pa);if(!change)a.equalsInput=a.save===sha(JSON.stringify(packet));const same=b.result===a.result&&(b.result==='accepted'?b.save===a.save&&b.bytes===a.bytes:b.message===a.message);
  if(!same)differences++;rows.push({world:name,case:label,same,before:b,after:a});console.error(JSON.stringify(rows.at(-1)));
 }
}
const valid=rows.filter(r=>r.case==='valid');for(const r of valid)if(r.after.result!=='accepted'||!r.after.equalsInput)differences++;
await mkdir(path.dirname(out),{recursive:true});await writeFile(out,JSON.stringify({beforeDir,afterDir,differences,rows},null,1));
console.log(JSON.stringify({cases:rows.length,skipped:rows.filter(r=>r.skipped).length,differences}));
if(differences)process.exitCode=1;
