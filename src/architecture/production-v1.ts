/**
 * Issue #35 D2-b1: the v9 architecture layer over an owned v8 terrain-production world
 * (architecture-production-world-v1). New worlds only (Human decision 3), introduced at year 0.
 *
 * - The v8 world is advanced exactly as before; architecture never feeds back into it (one-way), so
 *   social, economic, terrain and placement history stays byte-identical to plain v8 for the same seed.
 * - Every confirmed construction gets exactly one recorded birth style: each facility placement
 *   (field excluded; civic halls are facilities with a civic attribute) and each housing `built` /
 *   `expanded` event. Births are derived from the recorded v8 history and the terrain of the
 *   construction year, then stored; the reader recomputes all of them and rejects any difference.
 * - D2-b2: every birth also records its air-space envelope (architecture-envelope-v2, from the D2-c
 *   drawing geometry) and the fallback stage that made it fit. A construction is checked against the
 *   envelopes of constructions from EARLIER YEARS in its site, never the same year, so a construction
 *   added in an already recorded year (e.g. resolving a choice) cannot change an earlier record.
 *   Only the excess over the minimal form is tested (Human decision A), so the last stage always fits;
 *   a constraint HOLD still fails the advance closed and the old root is kept.
 * - Not connected to the common world-save dispatch, browser keys or UI (D2-d, together with D3).
 */
import type {TerrainProductionWorld} from '../terrain/terrain-production-types-v1.js';
import type {TerrainProductionSave} from '../terrain/terrain-production-wire-v1.js';
import {knownTerrainProductionWorldInternal} from '../terrain/terrain-production-owned-internal.js';
// The v8 producers are loaded only when a world advances (D2-d): reading a save must not load them.
const progression=()=>import('../terrain/terrain-production-progression-v1.js');
import {prepareTerrainProductionSave} from '../terrain/terrain-production-storage-v1.js';
import {validateTerrainProductionSave,restoreTerrainProductionSave} from '../terrain/terrain-production-history-v1.js';
import {terrainProductionMaxBytes} from '../terrain/terrain-production-contract-v1.js';
import {resolveTerrainAtYear,terrainSitePhysics} from '../terrain/terrain-revision-v1.js';
import {readOwnedRecordPhysics} from '../terrain/owned-record-physics.js';
import {measureSiteAdaptation,measurePlotAdaptation} from './adaptation-v1.js';
import {architecturePolicy,createWorldGrammar,createRegionalTradition,deriveBirthStyle,
 type ArchitectureSite,type WorldArchitecturalGrammar,type RegionalArchitecturalTradition,type BirthStyle,type BuildingRef,type BirthSource} from './grammar-v1.js';
import {ENVELOPE_ID,facilityAirspace,housingAirspace,airspaceConflict,minimalForm,withExcess,type AirspaceRect} from './airspace-v1.js';
import type {ResidentialBlock} from '../story/housing-history.js';
import {siteAt} from '../story/settlement-history.js';
/** `rebuild` (D4): the generation (2 = first rebuild), the chosen way, and the v8 ruin it recovered from. */
export type RecordedBirth=BirthStyle<AirspaceRect>&{readonly rebuild?:{readonly generation:number;readonly mode:RebuildMode;readonly changedAxes:number;readonly ruinRecordId:string}};
import {appendInteraction,emptyInteraction,verifyInteraction,interactionHash,type InteractionLedger} from './interaction-v1.js';
import type {InteractionCaptureInternal} from '../story/economy-observer.js';
import {TECHNOLOGY_ID,capabilityEventsFor,technologiesAt,type CapabilityEvent} from './technology-v1.js';
import {CHANGE_ID,CHANGE_PERIOD,traditionChangesFor,traditionAt,type TraditionChange,type WindowFacts} from './change-v1.js';
import type {Use} from './vocab-v1.js';
import {REBUILD_ID,chooseRebuildMode,type RebuildMode} from './rebuild-v1.js';

export const ARCHITECTURE_WORLD_FORMAT='architecture-production-world-v1';
const sites:readonly ArchitectureSite[]=['river-bank','hill-side','coast-inlet'];
export interface ArchitectureLedger {
 readonly format:'architecture-ledger-v1';readonly schemaVersion:7;readonly policy:typeof architecturePolicy;
 /** D2-b2: births carry their air-space envelope (schema 2; schema 1 of D2-b1 was never released). */
 readonly envelope:typeof ENVELOPE_ID;
 readonly grammar:WorldArchitecturalGrammar;readonly traditions:readonly RegionalArchitecturalTradition[];
 readonly births:readonly RecordedBirth[];
 /** D3-a (schema 3): inter-district interaction observed while v8 advanced. Checked, not recomputed, on load. */
 readonly interaction:InteractionLedger;
 /** D3-b (schema 4): tradition changes every 25 years (architecture-change-v1). Recomputed on load. */
 readonly change:typeof CHANGE_ID;readonly traditionChanges:readonly TraditionChange[];
 /** D3-c (schema 5): district capabilities (architecture-technology-v1). Recomputed on load. */
 readonly technology:typeof TECHNOLOGY_ID;readonly capabilityEvents:readonly CapabilityEvent[];
 /** D4 (schema 6): rebuilds at v8's recovery of ruins are births with source kind 'rebuilt' (architecture-rebuild-v1). */
 readonly rebuild:typeof REBUILD_ID;
 /** D5 (schema 7): heights by settlement scale and the real town condition for technology. */
 readonly streetscape:'architecture-scale-v1';
}
export interface ArchitectureProductionWorld {
 readonly format:typeof ARCHITECTURE_WORLD_FORMAT;readonly status:'production';
 readonly terrain:TerrainProductionWorld;readonly architecture:ArchitectureLedger;
}
export interface ArchitectureProductionSave {
 readonly format:'namonaki-world-save';readonly version:9;readonly schemaVersion:2;
 readonly world:TerrainProductionSave;readonly architecture:ArchitectureLedger;
 /** SHA-256 commitment over architecture.interaction (corruption check, like v8's payloadHash). */
 readonly interactionHash:string;
}

const fail=(m:string):never=>{throw Error('architecture production: '+m);};
const deepFreeze=<T>(o:T):T=>{if(o&&typeof o==='object'&&!Object.isFrozen(o)){Object.values(o).forEach(deepFreeze);Object.freeze(o);}return o;};
const worlds=new WeakSet<object>(),packets=new WeakMap<object,ArchitectureProductionWorld>();
function own(world:ArchitectureProductionWorld):ArchitectureProductionWorld {knownTerrainProductionWorldInternal(world.terrain);deepFreeze(world.architecture);Object.freeze(world);worlds.add(world);return world;}
export function knownArchitectureWorld(world:ArchitectureProductionWorld):void {if(!worlds.has(world))fail('use an owned or validated architecture world');}

// ---- what was built, from the recorded v8 history ----
const facilityUse:Readonly<Record<string,Use>>={house:'house',hall:'hall',granary:'granary',workshop:'workshop',market:'market',civic:'hall'};
const housingUse:Readonly<Record<string,Use>>={low:'house',terraced:'rowhouse',courtyard:'courtyard'};
type Plot={readonly x:number;readonly y:number;readonly width:number;readonly depth:number};
export interface Construction {readonly ref:BuildingRef;readonly source:BirthSource;readonly use:Use;readonly plot:Plot;readonly block?:ResidentialBlock;
 /** D4: for a rebuild, the v8 record of the fall into ruin. */
 readonly ruinRecordId?:string}
/**
 * Lists every construction in the recorded history, in the fixed processing order of design §5.3:
 * year → site → facility before housing → id → seq. Inconsistent records fail closed.
 */
export function listConstructions(world:TerrainProductionWorld):Construction[] {
 const r=world.review,state=r.state,out:Construction[]=[];
 const observed=state.observation?.sites??fail('missing settlement ledger');
 // The v8 settlement ledger is ordered like story/population.ts `settlements` (river-bank, hill-side,
 // coast-inlet). Verify it from the ledger itself instead of assuming the index order.
 if(observed.length!==sites.length)fail('settlement ledger must have three sites');
 const ledgerSiteOf=(id:string)=>{const found=observed.map((l,i)=>l.buildingChanges.some(c=>c.building.id===id)?i:-1).filter(i=>i>=0);
  if(found.length>1)fail('building '+id+' appears in more than one site ledger');return found[0];};
 for(const p of r.placements){
  if(p.kind==='field')continue;
  const use=facilityUse[p.kind]??fail('unknown facility kind '+p.kind);
  const siteIndex=sites.indexOf(p.site as ArchitectureSite);if(siteIndex<0)fail('unknown site '+p.site);
  const ledger=ledgerSiteOf(p.objectId);
  if(ledger!==undefined&&ledger!==siteIndex)fail('facility '+p.objectId+' is placed in '+p.site+' but recorded in another site ledger');
  const first=observed[siteIndex]!.buildingChanges.find(c=>c.building.id===p.objectId);
  if(first&&first.year!==p.builtYear)fail('facility '+p.objectId+' first recorded in '+first.year+', placed in '+p.builtYear);
  let civic:{style:'great-hall'|'courtyard-hall';constructionRecordId:string}|undefined;
  if(p.kind==='civic'){
   const f=first?.building.civic??fail('civic placement without a civic hall '+p.objectId);
   if(f.constructionRecordId!==p.sourceRecordId)fail('civic construction source mismatch '+p.objectId);
   civic={style:f.architectureStyle,constructionRecordId:f.constructionRecordId};
  }
  out.push({ref:{kind:'facility',siteId:p.site as ArchitectureSite,id:p.objectId,...(civic?{civic}:{})},source:{kind:'built',year:p.builtYear,recordId:p.sourceRecordId},use,plot:p.plot});
 }
 // D4: a facility reused after ruin is rebuilt (v8 reuses only ruined facilities, ruined only by abandonment)
 const built=new Map(out.map(c=>[c.ref.kind==='facility'?c.ref.id:'',c]));
 const history=state.history??[],records=new Map(history.map(h=>[h.id,h]));
 for(const h of history){
  if(h.kind!=='building-reused')continue;
  // fields and bridges are reused too; only buildings with a recorded birth style are rebuilt
  const kind=observed.flatMap(l=>l.buildingChanges).find(c=>c.building.id===h.buildingId)?.building.kind;
  if(kind==='field'||kind==='bridge')continue;
  const original=built.get(h.buildingId??'')??fail('reused facility without a recorded construction '+h.buildingId);
  const ruin=records.get(h.relatedIds?.[0]??'');
  if(!ruin||ruin.kind!=='building-abandoned'||ruin.buildingId!==h.buildingId||ruin.year>=h.year)fail('reused facility '+h.buildingId+' without its abandonment record');
  if(h.year<=original.source.year)fail('facility '+h.buildingId+' reused before it was built');
  out.push({...original,source:{kind:'rebuilt',year:h.year,recordId:h.id},ruinRecordId:ruin!.id});
 }
 // Keyed by site and block so the check does not depend on block ids being unique across sites.
 const counts=new Map<string,number>(),conditions=new Map<string,string>();
 for(const e of state.housing?.events??[]){
  const blockKey0=e.after.siteId+'\u0000'+e.blockId,wasRuined=conditions.get(blockKey0)==='ruined';conditions.set(blockKey0,e.after.condition);
  // D4: a housing block repaired after ruin is rebuilt as a whole
  if(e.kind==='repaired'&&wasRuined){
   const ruin=[...history].reverse().find(h=>h.kind==='housing-ruined'&&h.buildingId===e.blockId&&h.year<e.year)??fail('rebuilt block '+e.blockId+' without its ruin record');
   const use=housingUse[e.after.styleId]??fail('unknown housing style '+e.after.styleId);
   if(!e.causeRecordId)fail('housing repair without its record '+e.blockId);
   out.push({ref:{kind:'housing',siteId:e.after.siteId,blockId:e.blockId,parts:{from:0,to:e.after.housingCount}},source:{kind:'rebuilt',year:e.year,seq:e.seq,recordId:e.causeRecordId!},use,plot:e.after.footprint,block:e.after,ruinRecordId:ruin.id});
   continue;
  }
  if(e.kind!=='built'&&e.kind!=='expanded'){continue;}
  if(e.after.blockId!==e.blockId)fail('housing event block mismatch '+e.blockId);
  const blockKey=e.after.siteId+'\u0000'+e.blockId,before=counts.get(blockKey)??0,after=e.after.housingCount;
  if(e.kind==='built'&&before!==0||e.kind==='expanded'&&(before===0||after<=before))fail('housing parts out of order for '+e.blockId);
  counts.set(blockKey,after);
  const use=housingUse[e.after.styleId]??fail('unknown housing style '+e.after.styleId);
  out.push({ref:{kind:'housing',siteId:e.after.siteId,blockId:e.blockId,parts:{from:before,to:after}},source:{kind:e.kind,year:e.year,seq:e.seq,...(e.causeRecordId?{recordId:e.causeRecordId}:{})},use,plot:e.after.footprint,block:e.after});
 }
 const key=(c:Construction)=>[c.source.year,sites.indexOf(c.ref.siteId),c.ref.kind==='facility'?0:1,c.ref.kind==='facility'?c.ref.id:c.ref.blockId,c.source.seq??0] as const;
 return out.sort((a,b)=>{const x=key(a),y=key(b);for(let i=0;i<x.length;i++){if(x[i]!==y[i])return x[i]!<y[i]!?-1:1;}return 0;});
}

/** D5: the district's settlement scale in `year`, from v8's observation ledger (0 hamlet .. 3 city). */
export function scaleAt(world:TerrainProductionWorld,site:ArchitectureSite,year:number):number {
 return siteAt(world.review.state.observation?.sites,sites.indexOf(site),year)?.scale??0;
}
function grammarAndTraditions(world:TerrainProductionWorld){
 const initial=world.terrainHistory.initial,grammar=createWorldGrammar(world.review.state.seed);
 const vegetation=world.vegetation??fail('missing initial vegetation');
 const traditions=sites.map(site=>createRegionalTradition(grammar,site,measureSiteAdaptation(readOwnedRecordPhysics(initial.sites[site].physics),vegetation.initial[site])));
 return {grammar,traditions};
}
function birthOf(world:TerrainProductionWorld,grammar:WorldArchitecturalGrammar,traditions:readonly RegionalArchitecturalTradition[],c:Construction,earlier:readonly AirspaceRect[],changes:readonly TraditionChange[],capabilities:readonly CapabilityEvent[],inherit?:{features:RecordedBirth['features'];mode:RebuildMode}):RecordedBirth {
 // D3-b: the tradition in force in the construction year, not the year-0 tradition.
 const initial=traditions[sites.indexOf(c.ref.siteId)]!,now=traditionAt(grammar,initial,changes,c.source.year);
 const tradition:RegionalArchitecturalTradition={...initial,choices:now.choices,shared:now.shared as WorldArchitecturalGrammar['shared']};
 // Design §5.2 input 2: the confirmed terrain of the construction year, never the latest terrain.
 const raster=readOwnedRecordPhysics(terrainSitePhysics(resolveTerrainAtYear(world.terrainHistory,c.source.year),c.ref.siteId));
 const decks=(world.review.bridgeReview?.bridges??[]).filter(b=>b.geometry.siteId===c.ref.siteId&&b.builtYear<=c.source.year).map(b=>b.geometry.deck);
 const civic=c.ref.kind==='facility'?c.ref.civic?.style:undefined;
 const rectOf=(spec:Parameters<typeof facilityAirspace>[0])=>c.ref.kind==='housing'?housingAirspace(spec,c.block??fail('housing construction without its block')):facilityAirspace(spec,c.plot,civic);
 // Human decision A on D2-b2: only the excess over the minimal form is tested.
 const measure=(spec:Parameters<typeof facilityAirspace>[0])=>withExcess(rectOf(spec),rectOf(minimalForm(spec)));
 const r=deriveBirthStyle({grammar,tradition,ref:c.ref,source:c.source,use:c.use,plot:measurePlotAdaptation(raster,c.plot),technologies:technologiesAt(capabilities,c.ref.siteId,c.source.year),scale:scaleAt(world,c.ref.siteId,c.source.year),...(inherit?{inherit}:{})},
  e=>airspaceConflict(e,{earlier,decks,raster,plot:c.plot})===null,measure);
 if(r.status!=='ok')return fail('birth HOLD ('+r.reason+') for '+JSON.stringify(c.ref)+': '+r.detail);
 return r;
}
/** Births in construction order. Each is checked against the envelopes of earlier years in its site. */
const AXES=['structure','wall','foundation','roofMaterial','window','entrance','palette','roofFamily','eaves','pitch','ornaments'] as const;
const flat=(t:ReturnType<typeof traditionAt>)=>AXES.map(k=>k in t.choices?String(t.choices[k as keyof typeof t.choices]):k==='ornaments'?[...t.shared.ornaments].sort().join('+'):String(t.shared[k as 'roofFamily'|'eaves'|'pitch']));
/**
 * Births in construction order. Each is checked against the envelopes of earlier years in its site that
 * are still standing: a rebuild (D4) ends its building's earlier generations, which then stop counting.
 */
function birthsFor(world:TerrainProductionWorld,grammar:WorldArchitecturalGrammar,traditions:readonly RegionalArchitecturalTradition[],changes:readonly TraditionChange[],capabilities:readonly CapabilityEvent[]):RecordedBirth[] {
 const out:RecordedBirth[]=[],bySite=new Map<string,{key:string;year:number;rect:AirspaceRect;alive:boolean}[]>();
 const base=new Map<string,RecordedBirth>(),generations=new Map<string,number>();
 for(const c of listConstructions(world)){
  const site=bySite.get(c.ref.siteId)??[],key=c.ref.kind==='facility'?'F:'+c.ref.id:'H:'+c.ref.blockId;
  let inherit:{features:RecordedBirth['features'];mode:RebuildMode}|undefined,meta:RecordedBirth['rebuild'];
  if(c.source.kind==='rebuilt'){
   const prev=base.get(key)??fail('rebuild without a previous generation '+key);
   const initial=traditions[sites.indexOf(c.ref.siteId)]!,before=flat(traditionAt(grammar,initial,changes,prev.source.year)),now=flat(traditionAt(grammar,initial,changes,c.source.year));
   const changedAxes=before.filter((v,i)=>v!==now[i]).length,generation=(generations.get(key)??1)+1;
   const mode=chooseRebuildMode(world.review.state.seed,key,c.source.year,changedAxes);
   inherit={features:prev.features,mode};meta={generation,mode,changedAxes,ruinRecordId:c.ruinRecordId??fail('rebuild without its ruin record')};
   generations.set(key,generation);
  }
  const earlier=site.filter(x=>x.alive&&x.year<c.source.year&&!(inherit&&x.key===key)).map(x=>x.rect);
  const born=birthOf(world,grammar,traditions,c,earlier,changes,capabilities,inherit),b:RecordedBirth=meta?{...born,rebuild:meta}:born;
  if(inherit)for(const x of site)if(x.key===key)x.alive=false;
  site.push({key,year:c.source.year,rect:b.envelope,alive:true});bySite.set(c.ref.siteId,site);out.push(b);
  // the generation a later rebuild inherits from: a facility's latest birth, a block's birth of part 0
  if(c.ref.kind==='facility'||c.ref.parts.from===0)base.set(key,b);
 }
 return out;
}
/** The complete ledger the recorded v8 history implies. Pure in the v8 world; used by the writer and the reader. */
/** Hazards that reach each district, as v8's housing lifecycle applies them. */
const hazardSites:Readonly<Record<string,readonly ArchitectureSite[]>>={earthquake:['river-bank','hill-side','coast-inlet'],flood:['river-bank'],fire:['river-bank'],storm:['coast-inlet']};
/** Window facts per district from confirmed v8 records: constructions, repairs and disasters. */
function factsOf(world:TerrainProductionWorld):(site:ArchitectureSite,year:number)=>WindowFacts {
 const r=world.review,siteOf=new Map<string,ArchitectureSite>();
 for(const p of r.placements)siteOf.set(p.objectId,p.site as ArchitectureSite);
 for(const e of r.state.housing?.events??[])siteOf.set(e.blockId,e.after.siteId);
 const events:{site:ArchitectureSite;year:number;id:string;kind:'work'|'disaster'}[]=[];
 for(const c of listConstructions(world))if(c.source.kind!=='rebuilt')events.push({site:c.ref.siteId,year:c.source.year,id:c.source.recordId??'',kind:'work'});
 // repairs and (D4) reuse of ruined facilities, i.e. rebuilds, are building work too
 for(const h of r.state.history){
  if((h.kind==='building-repaired'||h.kind==='housing-repaired'||h.kind==='building-reused')&&h.buildingId){const site=siteOf.get(h.buildingId);if(site)events.push({site,year:h.year,id:h.id,kind:'work'});}
  else if(h.kind&&hazardSites[h.kind])for(const site of hazardSites[h.kind]!)events.push({site,year:h.year,id:h.id,kind:'disaster'});
 }
 return (site,year)=>{
  const inWindow=events.filter(e=>e.site===site&&e.year>year-CHANGE_PERIOD&&e.year<=year);
  const work=inWindow.filter(e=>e.kind==='work');
  return {experience:work.length,records:work.map(e=>e.id).filter(Boolean),disasters:inWindow.filter(e=>e.kind==='disaster').length};
 };
}
/** Tradition changes (D3-b) and capability events (D3-c) implied by the confirmed records. */
function changesFor(world:TerrainProductionWorld,grammar:WorldArchitecturalGrammar,traditions:readonly RegionalArchitecturalTradition[],interaction:InteractionLedger):{traditionChanges:TraditionChange[];capabilityEvents:CapabilityEvent[]} {
 const seed=world.review.state.seed,confirmedThrough=interaction.confirmedThrough,facts=factsOf(world);
 const traditionChanges=traditionChangesFor({seed,confirmedThrough,grammar,initial:traditions,interaction,facts});
 // town condition (design §3.3; D5 Human decision #4): the district is a town or a city in that year
 const capabilityEvents=capabilityEventsFor({seed,confirmedThrough,grammar,initial:traditions,changes:traditionChanges,interaction,facts,town:(site,year)=>scaleAt(world,site,year)>=2});
 return {traditionChanges,capabilityEvents};
}
/**
 * The ledger the recorded v8 history implies, with the given observed interaction (which cannot be
 * recomputed from the v8 world). Omitted, an empty interaction is used: callers that compare births only.
 */
export function expectedArchitectureLedger(world:TerrainProductionWorld,interaction:InteractionLedger=emptyInteraction(world.review.state.year)):ArchitectureLedger {
 knownTerrainProductionWorldInternal(world);
 const {grammar,traditions}=grammarAndTraditions(world);
 const {traditionChanges,capabilityEvents}=changesFor(world,grammar,traditions,interaction);
 return {format:'architecture-ledger-v1',schemaVersion:7,policy:architecturePolicy,envelope:ENVELOPE_ID,grammar,traditions,
  births:birthsFor(world,grammar,traditions,traditionChanges,capabilityEvents),interaction,change:CHANGE_ID,traditionChanges,technology:TECHNOLOGY_ID,capabilityEvents,rebuild:REBUILD_ID,streetscape:'architecture-scale-v1'};
}
const sameLedger=(a:ArchitectureLedger,b:ArchitectureLedger)=>JSON.stringify(a)===JSON.stringify(b);

// ---- lifecycle ----
/** New worlds only: the owned v8 world must still be at year 0 with nothing pending. */
export function introduceArchitectureProduction(terrain:TerrainProductionWorld):ArchitectureProductionWorld {
 knownTerrainProductionWorldInternal(terrain);
 if(terrain.review.state.year!==0||terrain.review.state.pending||terrain.terrainDevelopment.introducedYear!==0)fail('architecture starts only with a new world at year 0');
 return own({format:ARCHITECTURE_WORLD_FORMAT,status:'production',terrain,architecture:expectedArchitectureLedger(terrain,emptyInteraction(0))});
}
/**
 * Design §5.3 update boundary: take the next v8 world as an immutable candidate, append births for
 * every new construction, and publish one new root. Any failure throws and the caller keeps the old root.
 */
/**
 * Merges a full recomputation with the previous ledger. New constructions may sort between earlier
 * ones of the same year (e.g. when resolving a pending choice adds a construction in that year), so
 * the past is checked as a set: every earlier birth must reappear byte-identical, features included.
 * A full recomputation costs a few milliseconds (D2-b1 audit), so nothing is appended blindly.
 */
export function mergeBirths<B extends {readonly ref:BuildingRef;readonly source:BirthSource}>(previous:readonly B[],recomputed:readonly B[]):readonly B[] {
 const key=(b:B)=>JSON.stringify([b.ref,b.source]);
 const now=new Map(recomputed.map(b=>[key(b),JSON.stringify(b)]));
 if(now.size!==recomputed.length)fail('duplicate construction in the recorded history');
 for(const b of previous){
  const again=now.get(key(b));
  if(again===undefined)fail('a recorded construction disappeared: '+key(b));
  if(again!==JSON.stringify(b))fail('a recorded birth style changed: '+key(b));
 }
 return recomputed;
}
function next(previous:ArchitectureProductionWorld,terrain:TerrainProductionWorld,captures:readonly InteractionCaptureInternal[]):ArchitectureProductionWorld {
 if(terrain===previous.terrain)return previous;
 const old=previous.architecture,{grammar,traditions}=old;
 const interactionNow=appendInteraction(old.interaction,captures),{traditionChanges,capabilityEvents}=changesFor(terrain,grammar,traditions,interactionNow);
 // changes and capability events already recorded must reappear unchanged (decided only from confirmed years)
 if(JSON.stringify(traditionChanges.slice(0,old.traditionChanges.length))!==JSON.stringify(old.traditionChanges))fail('a recorded tradition change changed');
 if(JSON.stringify(capabilityEvents.slice(0,old.capabilityEvents.length))!==JSON.stringify(old.capabilityEvents))fail('a recorded capability event changed');
 const recomputed=birthsFor(terrain,grammar,traditions,traditionChanges,capabilityEvents);
 const interaction=interactionNow;verifyInteraction(interaction,terrain,0);
 return own({format:ARCHITECTURE_WORLD_FORMAT,status:'production',terrain,architecture:{...old,births:mergeBirths(old.births,recomputed),interaction,traditionChanges,capabilityEvents}});
}
/**
 * `observe` (Issue #40 D1b) is an optional read-only tap for audits: it receives each confirmed year's frozen
 * capture after the architecture layer has taken it. The world advanced is identical with or without it. `ruleHooks`
 * (Issue #40 D5-1b) are civilization-rule-v2's internal test hooks: read-only taps on its draws, branches and indicator
 * changes, or a controlled case of the tests (populationControl, which changes the world; see story/civilization-rule).
 */
export async function advanceArchitectureWorld(world:ArchitectureProductionWorld,years:number,choices:'stop'|'automatic'='stop',options:{readonly stopAtNewRecord?:boolean}={},observe?:(capture:InteractionCaptureInternal)=>void,ruleHooks?:import('../story/civilization-rule.js').CivilizationRuleHooksInternal):Promise<ArchitectureProductionWorld>{
 knownArchitectureWorld(world);if(observe!==undefined&&typeof observe!=='function')fail('invalid observer');const captures:InteractionCaptureInternal[]=[];
 const {advanceTerrainProductionWorld}=await progression();
 const result=next(world,await advanceTerrainProductionWorld(world.terrain,years,choices,options,c=>{captures.push(c);},ruleHooks),captures);
 if(observe)for(const c of captures)observe(c);
 return result;
}
export async function chooseArchitectureWorld(world:ArchitectureProductionWorld,index:number|'random',observe?:(capture:InteractionCaptureInternal)=>void,ruleHooks?:import('../story/civilization-rule.js').CivilizationRuleHooksInternal):Promise<ArchitectureProductionWorld>{
 if(observe!==undefined&&typeof observe!=='function')fail('invalid observer');
 knownArchitectureWorld(world);const captures:InteractionCaptureInternal[]=[];
 const {chooseTerrainProductionWorld}=await progression();
 const result=next(world,await chooseTerrainProductionWorld(world.terrain,index,undefined,c=>{captures.push(c);},ruleHooks),captures);
 if(observe)for(const c of captures)observe(c);
 return result;
}

// ---- persistence (v9 envelope over a complete native v8 packet) ----
export async function prepareArchitectureSave(world:ArchitectureProductionWorld):Promise<ArchitectureProductionSave>{
 knownArchitectureWorld(world);
 const packet:ArchitectureProductionSave={format:'namonaki-world-save',version:9,schemaVersion:2,world:await prepareTerrainProductionSave(world.terrain),architecture:world.architecture,interactionHash:await interactionHash(world.architecture.interaction)};
 if(new TextEncoder().encode(JSON.stringify(packet)).length>terrainProductionMaxBytes)fail('save exceeds 16MiB');
 packets.set(deepFreeze(packet),world);return packet;
}
/** Native reader: validates the nested v8 packet with its own reader, then recomputes every birth. */
export async function validateArchitectureSave(raw:unknown):Promise<ArchitectureProductionSave>{
 if(raw&&typeof raw==='object'&&packets.has(raw))return raw as ArchitectureProductionSave;
 if(!raw||typeof raw!=='object'||Array.isArray(raw))fail('save must be an object');
 const d=JSON.parse(JSON.stringify(raw)) as Record<string,unknown>;
 if(new TextEncoder().encode(JSON.stringify(d)).length>terrainProductionMaxBytes)fail('save exceeds 16MiB');
 const keys=Object.keys(d).sort().join(',');
 if(keys!=='architecture,format,interactionHash,schemaVersion,version,world'||d.format!=='namonaki-world-save'||d.version!==9||d.schemaVersion!==2)fail('unknown v9 contract');
 const v8=await validateTerrainProductionSave(d.world),terrain=restoreTerrainProductionSave(v8);
 const saved=d.architecture as ArchitectureLedger,interaction=saved?.interaction??fail('missing interaction');
 if(typeof d.interactionHash!=='string'||await interactionHash(interaction)!==d.interactionHash)fail('interaction commitment does not match');
 verifyInteraction(interaction,terrain,0);
 const expected=expectedArchitectureLedger(terrain,interaction);
 if(!sameLedger(expected,saved))fail('recorded architecture does not match the history it claims');
 const world=own({format:ARCHITECTURE_WORLD_FORMAT,status:'production',terrain,architecture:expected});
 const packet=deepFreeze({format:'namonaki-world-save',version:9,schemaVersion:2,world:v8,architecture:expected,interactionHash:d.interactionHash} as ArchitectureProductionSave);
 packets.set(packet,world);return packet;
}
/**
 * Issue #40 D5-3a: the architecture world of a validated terrain world and its recorded interaction (the v11 reader).
 * The interaction is checked against the world (as v9 did); the ledger is the full recompute, never a stored copy.
 */
export function restoreArchitectureWorldInternal(terrain:TerrainProductionWorld,interaction:InteractionLedger):ArchitectureProductionWorld {
 knownTerrainProductionWorldInternal(terrain);verifyInteraction(interaction,terrain,0);
 return own({format:ARCHITECTURE_WORLD_FORMAT,status:'production',terrain,architecture:expectedArchitectureLedger(terrain,interaction)});
}
export function restoreArchitectureSave(packet:ArchitectureProductionSave):ArchitectureProductionWorld {return packets.get(packet)??fail('use a validated architecture packet');}
/** True only for packets this module prepared or validated (the common save envelope must not trust others). */
export function knownArchitecturePacket(raw:unknown):raw is ArchitectureProductionSave {return !!raw&&typeof raw==='object'&&packets.has(raw);}
