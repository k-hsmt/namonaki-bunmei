// Issue #164 (D5-3b-0): a read-only replica of the architecture layer's births (production-v1 birthsFor / birthOf and
// changesFor / factsOf) that records, for every fallback stage, the candidate form, its envelope, the excess over the
// minimal form, and what each excess piece meets. It is built only from the exported functions of a built checkout
// (`dist`), so the same file runs against the tag of the D4a model and against the current production code.
// The replica is checked against the recorded ledger (`checkReplica`) before its traces are used.
// Nothing here changes a world; production code is not modified. Investigation only.

/** Loads the exported functions the replica needs from a built checkout. */
export async function loadArchitecture(dir){
 const m=async p=>import(dir+'/dist/'+p);
 const [prod,grammar,air,adapt,tech,change,rebuild,rev,phys,inter]=await Promise.all([
  m('architecture/production-v1.js'),m('architecture/grammar-v1.js'),m('architecture/airspace-v1.js'),m('architecture/adaptation-v1.js'),
  m('architecture/technology-v1.js'),m('architecture/change-v1.js'),m('architecture/rebuild-v1.js'),m('terrain/terrain-revision-v1.js'),
  m('terrain/owned-record-physics.js'),m('architecture/interaction-v1.js')]);
 return {prod,grammar,air,adapt,tech,change,rebuild,rev,phys,inter};
}
const SITES=['river-bank','hill-side','coast-inlet'];
const HAZARD_SITES={earthquake:['river-bank','hill-side','coast-inlet'],flood:['river-bank'],fire:['river-bank'],storm:['coast-inlet']};
const keyOf=c=>c.ref.kind==='facility'?'F:'+c.ref.id:'H:'+c.ref.blockId;
const overlap=(a,b)=>a.x0<b.x1&&b.x0<a.x1&&a.y0<b.y1&&b.y0<a.y1;

/** factsOf + changesFor of production-v1 (not exported there). */
export function changesFor(A,world,grammar,traditions,interaction){
 const r=world.review,siteOf=new Map();
 for(const p of r.placements)siteOf.set(p.objectId,p.site);
 for(const e of r.state.housing?.events??[])siteOf.set(e.blockId,e.after.siteId);
 const events=[];
 for(const c of A.prod.listConstructions(world))if(c.source.kind!=='rebuilt')events.push({site:c.ref.siteId,year:c.source.year,id:c.source.recordId??'',kind:'work'});
 for(const h of r.state.history){
  if((h.kind==='building-repaired'||h.kind==='housing-repaired'||h.kind==='building-reused')&&h.buildingId){const site=siteOf.get(h.buildingId);if(site)events.push({site,year:h.year,id:h.id,kind:'work'});}
  else if(h.kind&&HAZARD_SITES[h.kind])for(const site of HAZARD_SITES[h.kind])events.push({site,year:h.year,id:h.id,kind:'disaster'});
 }
 const P=A.change.CHANGE_PERIOD;
 const facts=(site,year)=>{const w=events.filter(e=>e.site===site&&e.year>year-P&&e.year<=year),work=w.filter(e=>e.kind==='work');
  return {experience:work.length,records:work.map(e=>e.id).filter(Boolean),disasters:w.filter(e=>e.kind==='disaster').length};};
 const seed=r.state.seed,confirmedThrough=interaction.confirmedThrough;
 const traditionChanges=A.change.traditionChangesFor({seed,confirmedThrough,grammar,initial:traditions,interaction,facts});
 const capabilityEvents=A.tech.capabilityEventsFor({seed,confirmedThrough,grammar,initial:traditions,changes:traditionChanges,interaction,facts,town:(s,y)=>A.prod.scaleAt(world,s,y)>=2});
 return {traditionChanges,capabilityEvents};
}
const AXES=['structure','wall','foundation','roofMaterial','window','entrance','palette','roofFamily','eaves','pitch','ornaments'];
const flat=t=>AXES.map(k=>k in t.choices?String(t.choices[k]):k==='ornaments'?[...t.shared.ornaments].sort().join('+'):String(t.shared[k]));

/**
 * birthsFor with traces. `trace(c)` selects the constructions to trace. `variant` (investigation only) may change the
 * inputs of one construction: {earlier(c,list)->list, inherit(c,inherit)->inherit, scale(c,s)->s, extraStage:true}.
 * A construction that does not fit is returned with status 'hold' (the production code throws there).
 */
export function tracedBirths(A,world,ledgerLike,{trace=()=>false,variant={},stopAtHold=true}={}){
 const {grammar,traditions,traditionChanges:changes,capabilityEvents:capabilities}=ledgerLike;
 const out=[],bySite=new Map(),base=new Map(),generations=new Map();
 for(const c of A.prod.listConstructions(world)){
  const site=bySite.get(c.ref.siteId)??[],key=keyOf(c);
  let inherit,meta;
  if(c.source.kind==='rebuilt'){
   const prev=base.get(key);if(!prev)throw Error('rebuild without a previous generation '+key);
   const initial=traditions[SITES.indexOf(c.ref.siteId)],before=flat(A.change.traditionAt(grammar,initial,changes,prev.source.year)),now=flat(A.change.traditionAt(grammar,initial,changes,c.source.year));
   const changedAxes=before.filter((v,i)=>v!==now[i]).length,generation=(generations.get(key)??1)+1;
   const mode=A.rebuild.chooseRebuildMode(world.review.state.seed,key,c.source.year,changedAxes);
   inherit={features:prev.features,mode};meta={generation,mode,changedAxes,ruinRecordId:c.ruinRecordId};
   generations.set(key,generation);
  }
  const standing=site.filter(x=>x.alive&&x.year<c.source.year&&!(inherit&&x.key===key));
  const T=trace(c)?[]:null;
  const born=birthOf(A,world,grammar,traditions,c,variant.earlier?variant.earlier(c,standing):standing,changes,capabilities,variant.inherit?variant.inherit(c,inherit):inherit,T,variant);
  const b=meta?{...born,rebuild:meta}:born;
  if(T)b.trace=T;
  out.push(b);
  if(born.status!=='ok'){if(stopAtHold)return out;continue;}
  if(inherit)for(const x of site)if(x.key===key)x.alive=false;
  site.push({key,year:c.source.year,ref:c.ref,rect:born.envelope,alive:true});bySite.set(c.ref.siteId,site);
  if(c.ref.kind==='facility'||c.ref.parts.from===0)base.set(key,b);
 }
 return out;
}
function birthOf(A,world,grammar,traditions,c,standing,changes,capabilities,inherit,T,variant){
 const initial=traditions[SITES.indexOf(c.ref.siteId)],now=A.change.traditionAt(grammar,initial,changes,c.source.year);
 const tradition={...initial,choices:now.choices,shared:now.shared};
 const raster=A.phys.readOwnedRecordPhysics(A.rev.terrainSitePhysics(A.rev.resolveTerrainAtYear(world.terrainHistory,c.source.year),c.ref.siteId));
 const decks=(world.review.bridgeReview?.bridges??[]).filter(b=>b.geometry.siteId===c.ref.siteId&&b.builtYear<=c.source.year).map(b=>b.geometry.deck);
 const civic=c.ref.kind==='facility'?c.ref.civic?.style:undefined;
 const rectOf=spec=>c.ref.kind==='housing'?A.air.housingAirspace(spec,c.block):A.air.facilityAirspace(spec,c.plot,civic);
 const earlier=standing.map(x=>x.rect);
 const hitsOf=e=>{const hits=[];for(const p of e.excess??[e]){if(p.y1<=p.y0)continue;
  for(const o of standing)if(Math.abs(o.rect.ground-e.ground)<=A.air.DEPTH_BAND&&overlap(p,o.rect))hits.push({with:o.key,year:o.year,rect:o.rect,piece:p,
   area:{x0:Math.max(p.x0,o.rect.x0),x1:Math.min(p.x1,o.rect.x1),y0:Math.max(p.y0,o.rect.y0),y1:Math.min(p.y1,o.rect.y1)}});}
  return hits;};
 const measure=spec=>{const rect=rectOf(spec),minimal=rectOf(A.air.minimalForm(spec)),e=A.air.withExcess(rect,minimal);
  if(T)T.push({spec:{...spec,ornaments:[...(spec.ornaments??[])]},minimalSpec:A.air.minimalForm(spec),rect,minimal,excess:e.excess,why:null,hits:[]});return e;};
 const fits=e=>{const why=A.air.airspaceConflict(e,{earlier,decks,raster,plot:c.plot});if(T){const t=T[T.length-1];t.why=why;t.hits=why==='neighbour'?hitsOf(e):[];}return why===null;};
 const scale=variant.scale?variant.scale(c,A.prod.scaleAt(world,c.ref.siteId,c.source.year)):A.prod.scaleAt(world,c.ref.siteId,c.source.year);
 const input={grammar,tradition,ref:c.ref,source:c.source,use:c.use,plot:A.adapt.measurePlotAdaptation(raster,c.plot),technologies:A.tech.technologiesAt(capabilities,c.ref.siteId,c.source.year),scale,...(inherit?{inherit}:{})};
 const r=A.grammar.deriveBirthStyle(input,fits,measure);
 const info={ref:c.ref,source:c.source,plot:c.plot,use:c.use,scale,inherit:inherit??null,standing:standing.map(x=>({key:x.key,year:x.year,rect:x.rect}))};
 if(T)info.input={...input,grammar:undefined,decks,plotRect:c.plot};
 // the stage-5 form of this birth: the chain itself run with every stage refused (so its repair and the storey given up
 // for the town's scale apply as they would); what is left there over the minimal form is what "the last stage always
 // fits" would have to tolerate (investigation measure, no effect on the birth)
 // (D5-3b-2: the chain now has a stage 6, so the form is taken where the chain asks for stage 5, not the last one measured)
 if(T&&r.status==='ok'){let last=null,pending=null;A.grammar.deriveBirthStyle(input,(_e,stage)=>{if(stage===5)last=pending;return false;},spec=>{pending={...spec};return A.air.withExcess(rectOf(spec),rectOf(A.air.minimalForm(spec)));});
  if(last){const e=A.air.withExcess(rectOf(last),rectOf(A.air.minimalForm(last)));info.residual=e.excess;info.residualHits=hitsOf(e);info.stage5={storeys:last.storeys,roofMaterial:last.roofMaterial,entrance:last.entrance};}}
 if(r.status==='ok')return {...r,...info};
 // investigation only (案 A′ of §14.8, on code without stage 6): one more stage, the minimal form of the last stage's spec
 if(variant.extraStage&&T&&T.length){
  const last=T[T.length-1].spec,m=A.air.minimalForm(last),e=measure(m);
  if(fits(e))return {status:'ok',ref:c.ref,source:c.source,use:c.use,features:m,envelope:e,envelopeStage:6,...info,extraStage:true};
 }
 return {...r,...info};
}
/** The recorded ledger and the replica agree on every birth (features, stage, envelope, substitutions, rebuild). */
export function checkReplica(A,world,ledger){
 const mine=tracedBirths(A,world,ledger),strip=b=>{const {plot:_p,scale:_s,inherit:_i,standing:_st,trace:_t,...rest}=b;return rest;};
 const a=ledger.births.map(b=>JSON.stringify(b)),b=mine.map(x=>JSON.stringify(strip(x)));
 const bad=a.findIndex((x,i)=>x!==b[i]);
 return {births:a.length,replica:b.length,firstDifference:bad<0&&a.length===b.length?null:bad};
}
