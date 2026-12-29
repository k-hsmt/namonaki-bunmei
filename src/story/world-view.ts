/**
 * Issue #40 D5-2a S5 (docs/issue40-d5-design.md §23.3, §24.1): observing and drawing a world session (the session types,
 * the owned-world checks, the scene, the painter, the streetscape, the chronicle notes, the flora). Moved unchanged from
 * world-session.ts, which keeps the advance and the choices; the pixel picking and the drawing read this module without
 * loading the progression. D5-2a-2: the fixed-terrain (legacy-fixed) session is removed.
 */
import type {TerrainProductionWorld} from '../terrain/terrain-production-types-v1.js';
import {knownTerrainProductionWorldInternal} from '../terrain/terrain-production-owned-internal.js';
import {observeTerrainProductionScene,terrainProductionUseAt} from '../scene/terrain-production-scene-v1.js';
import type {EconomicProductionWorld} from '../irrigation/economic-production-types-v1.js';
import {knownEconomicProductionWorldInternal} from '../irrigation/economic-production-owned-internal.js';
import {observeEconomicProductionScene} from '../scene/economic-production-scene-v1.js';
import type {GeneratedSceneObservation} from '../scene/generated-scene-review.js';
import {knownArchitectureWorld,type ArchitectureProductionWorld} from '../architecture/production-v1.js';
import {worldClimate,worldFlora} from '../climate/climate-world-v1.js';
import type {LocalFlora} from '../flora/local-flora-v1.js';
import {floraSiteAt,type FloraPatchView} from '../flora/flora-growth-v1.js';
import type {WorldClimateBaseline} from '../climate/initial-climate-v1.js';
import {createArchitecturePainter} from '../architecture/scene-v1.js';
import {ruinContextOf} from '../ruin/ruin-history-v1.js';
import {reclaimedPlants} from '../ruin/reclamation-scene-v1.js';
import {BIOME_SCENE} from '../flora/flora-scene-v1.js';
import {classifyLayout,layoutLabel,layoutThresholds,type LayoutBuilding} from '../architecture/layout-v1.js';
import {readOwnedRecordPhysics} from '../terrain/owned-record-physics.js';
import type {GeneratedStructurePainter} from '../scene/draw-generated-review.js';
import type {SceneFloraSource} from '../scene/flora-draw.js';
import {seasonalViewOf,seasonPhaseOfYear} from '../season/season-presentation-v1.js';
import {assertProductionBoundary} from './trial-boundary.js';
import type {CivilizationState} from './civilization-state-read.js';
import type {GeneratedBridgeReview} from './generated-bridge-review.js';
import type {SiteSnapshot} from '../scene/model.js';
import {observeGeneratedSceneReview} from '../scene/generated-scene-review.js';
import {drawGeneratedSceneReview} from '../scene/draw-generated-review.js';
import {prepareFaunaOverlay,faunaSceneOf} from '../fauna/fauna-overlay-v1.js';
import {townscapeScene,townscapeSummaryOf,TIER_NAMES} from '../townscape/townscape.js';
export type BaselineGeneratedSession={mode:'generated';review:GeneratedBridgeReview;state:CivilizationState};
export type EconomicGeneratedSession={mode:'generated';review:EconomicProductionWorld;state:CivilizationState};
export type TerrainGeneratedSession={mode:'generated';review:TerrainProductionWorld;state:CivilizationState};
/**
 * Issue #35 D2-d/D3 (v9): the owned v8 world stays in `review`, so every v8 observation, control and
 * limit applies unchanged; `architecture` adds the recorded birth styles. Progression and persistence
 * always go through the v9 owner (checked before the v8 branch everywhere).
 */
export type ArchitectureGeneratedSession=TerrainGeneratedSession&{architecture:ArchitectureProductionWorld;
 /** Issue #47 B2a: the world's initial climate, a pure function of its seed; saved and checked in v10. */
 climate:WorldClimateBaseline;
 /** Issue #47 B2b: each patch's local habitat and initial plant community; saved and checked in v10. */
 flora:LocalFlora};
export type WorldSession=BaselineGeneratedSession|EconomicGeneratedSession|TerrainGeneratedSession|ArchitectureGeneratedSession;
function architecture(session:WorldSession):session is ArchitectureGeneratedSession {
 if(!('architecture' in session)||!session.architecture)return false;
 knownArchitectureWorld(session.architecture);
 if(session.review!==session.architecture.terrain||session.state!==session.architecture.terrain.review.state)throw Error('Architecture session differs from its owned world');return true;
}
export function architectureProductionSession(world:ArchitectureProductionWorld):ArchitectureGeneratedSession{knownArchitectureWorld(world);return {mode:'generated',review:world.terrain,state:world.terrain.review.state,architecture:world,climate:worldClimate(world),flora:worldFlora(world)};}
const painters=new WeakMap<ArchitectureProductionWorld,GeneratedStructurePainter>();
/**
 * D5 (Human decisions #2, #3): the district's layout in `year` as text for the observation panel, e.g.
 * 「水辺沿いに並ぶ町」. Classified from what stands there (architecture-layout-v1); read-only.
 * Undefined for sessions without the architecture record.
 */
export function worldStreetscapeAt(session:WorldSession,year:number,siteIndex:number):string|undefined{
 if(!architecture(session))return undefined;
 // Issue #122: the river bank is drawn as the townscape; its caption names the townscape's stage
 if(siteIndex===0){const t=townscapeSummaryOf(session,observeGeneratedWorldSession(session,year,siteIndex));
  if(t)return t.lots||t.ruins?[TIER_NAMES[t.tier],...((t.districts??1)>1?[`街区${t.districts}`]:[]),`${t.lots}軒`,...(t.ruins?[`空き家・廃墟${t.ruins}軒`]:[])].join('・'):undefined;}
 const o=observeGeneratedWorldSession(session,year,siteIndex),siteId=(['river-bank','hill-side','coast-inlet'] as const)[siteIndex]!;
 const births=session.architecture.architecture.births.filter(b=>b.ref.siteId===siteId&&b.source.year<=year);
 const foundation=(id:string)=>births.filter(b=>(b.ref.kind==='facility'?b.ref.id:b.ref.blockId)===id).at(-1)?.features.foundation;
 const kinds:Readonly<Record<string,LayoutBuilding['kind']>>={house:'house',hall:'hall',market:'market',workshop:'workshop',granary:'granary'};
 const buildings:LayoutBuilding[]=[];
 for(const b of o.snapshot.objects)if(b.condition!=='ruined'&&kinds[b.kind]){const f=foundation(b.id);buildings.push({x:b.x,y:b.y,kind:kinds[b.kind]!,...(f?{foundation:f}:{})});}
 for(const b of o.composition.residentialBlocks??[])if(b.condition!=='ruined'){const f=b.footprint,fd=foundation(b.blockId);
  buildings.push({x:f.x+f.width/2,y:f.y+f.depth/2,kind:'block',courtyard:b.roofParts.some(p=>p.styleId==='courtyard'),...(fd?{foundation:fd}:{})});}
 for(const p of o.snapshot.publicSpaces??[])buildings.push({x:p.footprint.x+p.footprint.width/2,y:p.footprint.y+p.footprint.depth/2,kind:'public'});
 const raster=readOwnedRecordPhysics(o.ground.terrain.sites[o.ground.site].physics);
 // search as far as the classifier looks (layoutThresholds.waterReach); farther water counts as none
 const reach=layoutThresholds.waterReach+1;
 const waterDistance=(x:number,y:number)=>{let best=Infinity;for(let dy=-reach;dy<=reach;dy++)for(let dx=-reach;dx<=reach;dx++){const px=Math.round(x)+dx,py=Math.round(y)+dy;
  if(px<0||px>=320||py<0||py>=180)continue;const s=raster.surface[py*320+px];if(s===2||s===3)best=Math.min(best,Math.hypot(dx,dy));}return best;};
 return layoutLabel(classifyLayout({buildings,waterDistance}),o.composition.scale);
}
/** D4-c: a chronicle line for a v9 rebuild, shown right after the v8 record it rebuilt at. */
export interface ArchitectureChronicleNote {readonly afterRecordId:string;readonly year:number;readonly title:string}
const notes=new WeakMap<ArchitectureProductionWorld,readonly ArchitectureChronicleNote[]>();
const modeText:Readonly<Record<string,string>>={old:'もとの様式で',current:'その時の様式で',mixed:'もとの造りに、その時の様式を合わせて'};
const techText:Readonly<Record<string,string>>={'timber-span':'大スパンの木造で','masonry-arch':'石造とアーチで','metal-glass':'金属とガラスで'};
/** Read-only: v9 rebuild lines for the chronicle (empty for other sessions). */
export function worldArchitectureChronicle(session:WorldSession):readonly ArchitectureChronicleNote[]{
 if(!architecture(session))return [];
 const world=session.architecture,cached=notes.get(world);if(cached)return cached;
 const titles=new Map(world.terrain.review.state.history.map(h=>[h.id,h.title]));
 const list=world.architecture.births.filter(b=>b.rebuild&&b.source.recordId).map(b=>{
  const base=(titles.get(b.source.recordId!)??'建物').replace(/が(再利用|修繕)される$/,'')+'が建て直される';
  const mode=b.adjustments.find(x=>/^rebuild:(old|current|mixed)$/.test(x))?.slice(8)??'current',tech=b.adjustments.find(x=>x.startsWith('technology:'))?.slice(11);
  return {afterRecordId:b.source.recordId!,year:b.source.year,title:`${base}（${modeText[mode]}${tech&&techText[tech]?'、'+techText[tech]:''}）`};
 });
 notes.set(world,list);return list;
}
/** Read-only: the painter draws recorded birth styles and never changes the record (D2 §6.4). */
/** The recorded-style painter of a v9 session (undefined otherwise). Read-only; used by every scene painter. */
/**
 * Issue #47 B2c: plant development of one site in a confirmed year (appearance only; nothing civilisational
 * reads it). Undefined for sessions without the climate record.
 */
export function worldFloraAt(session:WorldSession,year:number,siteIndex:number):readonly (FloraPatchView|null)[]|undefined{
 if(!architecture(session))return undefined;
 const site=(['river-bank','hill-side','coast-inlet'] as const)[siteIndex];if(!site)throw Error('Invalid flora site');
 const observation=observeGeneratedWorldSession(session,year,siteIndex);
 return floraSiteAt({seed:session.state.seed,climate:session.climate,flora:session.flora,environment:session.review.environment!,year,site,vegetation:observation.ground.vegetation??[]});
}
/** Issue #37 D2: the weathering context of an architecture world (confirmed timelines, climate, cover colours). */
export function worldRuinContext(world:ArchitectureProductionWorld){const climate=worldClimate(world);return ruinContextOf(world.terrain.review.state,climate,BIOME_SCENE[climate.dominantBiome].soil);}
export function worldStructurePainter(session:WorldSession):GeneratedStructurePainter|undefined{return architecture(session)?painterOf(session.architecture):undefined;}
/** Recorded birth styles plus the world's flora (Issue #47 B2d), season (Issue #36 D2) and animals (Issue #38 D2) of each observed year and site, cached per observation. */
function painterOf(world:ArchitectureProductionWorld):GeneratedStructurePainter{
 let p=painters.get(world);if(p)return p;
 const climate=worldClimate(world),flora=worldFlora(world),seen=new WeakMap<GeneratedSceneObservation,SceneFloraSource>();
 // Issue #37 D2: vacant and ruined buildings weather by the confirmed history and the world's climate.
 const ruins=worldRuinContext(world);
 p={...createArchitecturePainter(world.architecture.births,ruins),flora:o=>{let f=seen.get(o);if(!f){
  const seed=world.terrain.review.state.seed,patches=flora.sites[o.ground.site],views=floraSiteAt({seed,climate,flora,environment:world.terrain.environment!,year:o.snapshot.year,site:o.ground.site,vegetation:o.ground.vegetation??[]});
  f={seed,patches,views,
   // Issue #36 D2: the season of the observed confirmed year (appearance only; derived, never saved).
   season:seasonalViewOf(seasonPhaseOfYear(o.snapshot.year),climate),
   // Issue #37 D3: plants take root again on abandoned ground (appearance only; derived, never saved).
   reclaim:planted=>reclaimedPlants(o,{seed,patches,views},ruins.timelines,planted)};
  seen.set(o,f);}return f;},
  // Issue #38 D2: the animals of the observed confirmed year (appearance only; derived from the year, never saved).
  fauna:(o,layers)=>prepareFaunaOverlay(o,p,layers,faunaOf(o)),faunaKey:o=>faunaOf(o)?.key??'none'};
 const planned=new WeakMap<GeneratedSceneObservation,ReturnType<typeof faunaSceneOf>>();
 const faunaOf=(o:GeneratedSceneObservation)=>{if(!planned.has(o))planned.set(o,faunaSceneOf(o,p));return planned.get(o)!;};
 painters.set(world,p);return p;
}
function terrain(session:WorldSession):session is TerrainGeneratedSession {
 if(session.mode!=='generated'||session.review.format!=='terrain-production-world-v1')return false;
 knownTerrainProductionWorldInternal(session.review);if(session.state!==session.review.review.state)throw Error('Terrain session state differs from its owned world');return true;
}
export function terrainProductionSession(review:TerrainProductionWorld):TerrainGeneratedSession{knownTerrainProductionWorldInternal(review);return {mode:'generated',review,state:review.review.state};}
function economic(session:WorldSession):session is EconomicGeneratedSession {
 if(session.mode!=='generated'||session.review.format!=='irrigation-economic-production-world-v1')return false;
 knownEconomicProductionWorldInternal(session.review);if(session.state!==session.review.review.state)throw Error('Economic session state differs from its owned world');return true;
}
export function economicProductionSession(review:EconomicProductionWorld):EconomicGeneratedSession{knownEconomicProductionWorldInternal(review);return {mode:'generated',review,state:review.review.state};}

export function generatedSession(review:GeneratedBridgeReview):BaselineGeneratedSession {assertProductionBoundary(review);
 if(review.review.reservationMode!=='field-only')throw Error('Unapproved session policy');return {mode:'generated',review,state:review.review.state};
}
export function observeWorldSession(session:WorldSession,year:number,siteIndex=0):SiteSnapshot {
 return observeGeneratedWorldSession(session,year,siteIndex).snapshot;
}
export function drawWorldSession(canvas:HTMLCanvasElement,session:WorldSession,year:number,siteIndex=0):SiteSnapshot {
 const {observation,painter}=observeWorldScene(session,year,siteIndex);drawGeneratedSceneReview(canvas,observation,undefined,undefined,painter);return observation.snapshot;
}
/**
 * The scene of a confirmed year and site as it is drawn: the observation and the world's painter, with the river-bank
 * townscape (Issue #122) applied. Every drawn view (moving, still, comparison, 調べる) starts from this.
 */
export function observeWorldScene(session:WorldSession,year:number,siteIndex=0):{observation:GeneratedSceneObservation;painter:GeneratedStructurePainter|undefined} {
 return townscapeScene(session,observeGeneratedWorldSession(session,year,siteIndex),worldStructurePainter(session));
}

export function observeGeneratedWorldSession(session:BaselineGeneratedSession|EconomicGeneratedSession|TerrainGeneratedSession,year:number,siteIndex=0):GeneratedSceneObservation{
 return terrain(session)?observeTerrainProductionScene(session.review,year,siteIndex):economic(session)?observeEconomicProductionScene(session.review,year,siteIndex):observeGeneratedSceneReview(session.review,year,siteIndex);
}

/** Observer metadata only, filtered to the requested confirmed year. */
export function worldTerrainDevelopmentAtYear(session:WorldSession,year:number){
 if(!terrain(session))return null;const w=session.review,t=w.terrainDevelopment;
 if(!Number.isSafeInteger(year)||year<0||year>t.confirmedThrough)throw Error('Unconfirmed terrain summary');
 const active=w.terrainHistory.events.filter(e=>e.effectiveYear<=year),next=w.terrainHistory.events.filter(e=>e.approvedYear<=year&&e.effectiveYear>year);
 return {introducedYear:t.introducedYear,activeCount:active.length,pendingCount:next.length,uses:active.length?terrainProductionUseAt(w,year):[]};
}

export {architecture as isArchitectureSessionInternal,terrain as isTerrainSessionInternal,economic as isEconomicSessionInternal};
/** Issue #122 (the river-bank townscape, appearance only): the same building and weathering drawers, through this gate. */
export {drawArchitecture} from '../architecture/draw-v1.js';
export type {RectTarget} from '../architecture/draw-v1.js';
export {drawMiniature} from '../architecture/miniature-v1.js';
export {drawWeatheredArchitecture,ruinAppearanceOf,settledRuinAppearance} from '../ruin/ruin-weathering-v1.js';
