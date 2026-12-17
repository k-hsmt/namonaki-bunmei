// Issue #40 D5-2b-1 (docs/issue40-d5-design.md §30.4): a survey for the E1 observation UI design. Prototype only: not part of
// the build, the tests or CI, and it changes nothing. It reads the production entry, E1 and the "調べる" source.
//
// For each world of reference C (3000 years 'automatic') and each observed year Y in YEARS, it classifies every chronicle record
// of year ≤ Y by its place in E1 at Y (a shortage record of a series, a record citing one, an uncited record of the same district
// and period, a later uncited change, or none), and does the same for the chronicle records linked from the "調べる" subjects of
// the three sites at Y. It also counts series by what they hold (citations, same-period records, later changes, episodes).
//   node prototypes/d5-2b-e1/survey.mjs [out.json]
import {writeFile,readFile} from 'node:fs/promises';
import {createCivilizationV2World,advanceCivilizationV2World} from '../../dist/story/civilization-rule-v2.js';
import {associationsE1} from '../../dist/story/association-e1.js';
import {architectureProductionSession} from '../../dist/story/world-session.js';
import {historicalSourceOf,historicalTargetsAt,historicalSubjectAt,historicalSiteIds} from '../../dist/story/historical-records.js';
const C=JSON.parse(await readFile('tests/fixtures/issue40-d5-reference/C.json','utf8')).conditions.cases;
const YEARS=[500,1000,2000,3000],out=[];
const classify=(v)=>{const m=new Map(),put=(id,k,sid)=>{const e=m.get(id)??{kinds:new Set(),series:new Set()};e.kinds.add(k);e.series.add(sid);m.set(id,e);};
 for(const s of v.series){for(const r of s.shortages)put(r.id,'shortage',s.id);for(const r of s.citing)put(r.id,'citing',s.id);for(const r of s.uncitedSamePeriod)put(r.id,'samePeriod',s.id);for(const r of s.laterUncited)put(r.id,'later',s.id);}
 return m;};
const top=e=>!e?'none':e.kinds.has('shortage')?'shortage':e.kinds.has('citing')?'citing':e.kinds.has('samePeriod')?'samePeriod':'later';
for(const c of C){
 let w=await createCivilizationV2World(c.seed);w=await advanceCivilizationV2World(w,3000,'automatic');const s=w.terrain.review.state,session=architectureProductionSession(w),source=historicalSourceOf(session);
 for(const Y of YEARS){
  const t0=performance.now(),v=associationsE1(s,Y),ms=performance.now()-t0,cls=classify(v);
  const recs=s.history.filter(r=>r.year<=Y),byKind={};const citingKinds={};
  for(const r of recs){const k=top(cls.get(r.id));byKind[k]=(byKind[k]??0)+1;if(k==='citing'){const kk=v.series.flatMap(x=>x.citing).find(x=>x.id===r.id).kind;citingKinds[kk]=(citingKinds[kk]??0)+1;}}
  const multi=[...cls.values()].filter(e=>e.series.size>1).length;
  const insp={subjects:0,withLinked:0,linked:0,byKind:{}};
  for(const site of historicalSiteIds)for(const t of historicalTargetsAt(source,site,Y)){insp.subjects++;const subj=historicalSubjectAt(source,t.ref,Y);const ids=[...new Set((subj.history??[]).map(ch=>ch.linkedChronicleId).filter(Boolean))];if(ids.length)insp.withLinked++;
   for(const id of ids){insp.linked++;const k=top(cls.get(id));insp.byKind[k]=(insp.byKind[k]??0)+1;}}
  const series={n:v.series.length,withCiting:v.series.filter(x=>x.citing.length).length,withSame:v.series.filter(x=>x.uncitedSamePeriod.length).length,withLater:v.series.filter(x=>x.laterUncited.length).length,withEpisode:v.series.filter(x=>x.episodes.length).length,
   bare:v.series.filter(x=>x.shortages.length===1&&!x.citing.length&&!x.uncitedSamePeriod.length&&!x.laterUncited.length&&!x.episodes.length).length,open:v.series.filter(x=>x.open).length,
   maxShortages:Math.max(0,...v.series.map(x=>x.shortages.length)),maxLater:Math.max(0,...v.series.map(x=>x.laterUncited.length)),
   citingAndEpisode:v.series.filter(x=>x.citing.length&&x.episodes.length).length,citingAndSame:v.series.filter(x=>x.citing.length&&x.uncitedSamePeriod.length).length};
  out.push({id:c.id,seed:c.seed,Y,records:recs.length,e1ms:Math.round(ms*10)/10,byKind,citingKinds,inMultipleSeries:multi,series,inspector:insp,unclassified:v.unclassified.length});
  console.log(c.id,Y,JSON.stringify(out.at(-1)));
 }
}
await writeFile(process.argv[2]??'artifacts/d5-2b-e1/survey.json',JSON.stringify(out,null,1));
