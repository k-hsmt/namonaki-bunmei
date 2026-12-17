// D5-2b-1 prototype: find real records in the C worlds for each required screen case (no state is written).
// The chronicle entry (production inspect) moves the observation to the record's year, so a record opened from the
// chronicle is observed at Y = its year; that is the year used here. Output: artifacts/d5-2b-e1/scenes.json.
import {writeFile,mkdir} from 'node:fs/promises';
import {createCivilizationV2World,advanceCivilizationV2World} from '../../dist/story/civilization-rule-v2.js';
import {associationsE1} from '../../dist/story/association-e1.js';
import {architectureProductionSession} from '../../dist/story/world-session.js';
import {historicalSourceOf,historicalTargetsAt} from '../../dist/story/historical-records.js';
const YEARS=Number(process.env.E1_YEARS??3000);
const WORLDS=[[4,'tundra'],[3,'desert'],[6,'temperate_forest']];// seeds of reference C (see survey.mjs)
const out={years:YEARS,worlds:[]};
const rel=(v,id)=>{const own=v.series.find(s=>s.shortages.some(x=>x.id===id));if(own)return {role:'shortage',series:[own]};const c=v.series.filter(s=>s.citing.some(r=>r.id===id));return c.length?{role:'citing',series:c}:null;};
const kinds=s=>new Set(s.citing.map(r=>r.kind)).size;
for(const [seed,name] of WORLDS){
 const w=await advanceCivilizationV2World(await createCivilizationV2World(seed),YEARS,'automatic');const s=w.terrain.review.state,H=s.history;
 const found={};const cache=new Map();const at=Y=>{let v=cache.get(Y);if(!v){v=associationsE1(s,Y);cache.set(Y,v);}return v;};
 const pick=(key,r,extra)=>{if(!found[key])found[key]={id:r.id,year:r.year,title:r.title,index:H.indexOf(r)+1,...extra};};
 for(const r of H){
  if(r.year<200||r.year>YEARS-50)continue;const v=at(r.year),x=rel(v,r.id);if(!x)continue;const ser=x.series[0];
  const info={role:x.role,series:{first:ser.first,last:ser.last,shortages:ser.shortages.length,citing:new Set(ser.citing.map(c=>c.id)).size,citingKinds:kinds(ser),samePeriod:ser.uncitedSamePeriod.length,later:ser.laterUncited.length,episodes:ser.episodes.length}};
  if(x.role==='citing'&&info.series.citingKinds>=2&&info.series.samePeriod>=1&&info.series.episodes>=1&&info.series.shortages>=2)pick('citingRich',r,info);
  if(x.role==='shortage'&&info.series.citingKinds>=2&&info.series.samePeriod>=1&&info.series.episodes>=1)pick('shortageRich',r,info);
  if(x.role==='shortage'&&info.series.shortages===1&&info.series.citing===0&&info.series.samePeriod===0&&info.series.episodes===0)pick('sparse',r,info);
  if(x.role==='citing'&&x.series.length>=2)pick('citesTwoSeries',r,info);
 }
 // 「調べる」: a subject whose history links a citing record, observed at that record's year, on its site
 const source=historicalSourceOf(architectureProductionSession(w));
 for(const [site,siteId] of [[0,'river-bank'],[1,'hill-side'],[2,'coast-inlet']]){
  if(found.inspect)break;
  for(const Y of [...new Set(H.filter(r=>r.year>=300&&r.year<=YEARS-50).map(r=>r.year))]){
   const v=at(Y);let hit=null;
   for(const subj of historicalTargetsAt(source,siteId,Y))for(const c of subj.history){if(c.year!==Y||!c.linkedChronicleId)continue;const x=rel(v,c.linkedChronicleId);if(x&&x.role==='citing'){hit={subject:subj.title,site,linked:c.linkedChronicleId};break;}}
   if(hit){const r=H.find(q=>q.id===hit.linked);pick('inspect',r,{...hit});break;}
  }
 }
 // 「調べる」 in the present (Y = YEARS): a subject whose history links an older citing record (its later course shows)
 {const v=at(YEARS);outer:for(const [site,siteId] of [[0,'river-bank'],[1,'hill-side'],[2,'coast-inlet']])for(const subj of historicalTargetsAt(source,siteId,YEARS))for(const c of subj.history){
  if(!c.linkedChronicleId||c.year>YEARS-200||c.year<YEARS-1500)continue;const x=rel(v,c.linkedChronicleId);
  if(x&&x.role==='citing'&&x.series[0].laterUncited.length>=1){const r=H.find(q=>q.id===c.linkedChronicleId);pick('inspectPresent',r,{subject:subj.title,site,linked:r.id,observedYear:YEARS,later:x.series[0].laterUncited.length,next:x.series[0].nextSeriesFirst});break outer;}}}
 // present view: the latest record at some year is related (so a world advanced to that year shows it in the present)
 for(const r of [...H].reverse()){if(r.year>YEARS-100||r.year<1000)continue;if(H.filter(q=>q.year===r.year).at(-1)!==r)continue;const x=rel(at(r.year),r.id);if(x&&x.role==='citing'&&x.series[0].episodes.length){pick('presentCiting',r,{role:x.role,worldYears:r.year});break;}}
 out.worlds.push({seed,name,records:H.length,found});
 console.log(seed,name,JSON.stringify(found,null,0).slice(0,1500));
}
await mkdir('artifacts/d5-2b-e1',{recursive:true});await writeFile(`artifacts/d5-2b-e1/scenes-${YEARS}.json`,JSON.stringify(out,null,1));
