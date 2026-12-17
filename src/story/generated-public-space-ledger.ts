/**
 * Issue #40 D5-2a S6 (docs/issue40-d5-design.md §23.3, §24.1): the check of a saved public-space ledger and the context it
 * reads (occupancy, access, the nearest homes, the passage). Moved unchanged from generated-public-space-review.ts, which
 * keeps the proposal and the yearly advance; a save reader loads this module without the advance or the placement search.
 */
import {terrainForReviewAtInternal} from './terrain-review-binding-internal.js';
import {withGeneratedBridgeAccess} from './generated-bridge-history-review.js';
import type {RecordSite} from '../terrain/terrain-record-types.js';
import {decodeRecordPhysics} from '../terrain/terrain-record-raster-v1.js';
import {groundContextWindows,groundDistances,reviewGroundAccess,southEntrance,type GroundPlot} from '../terrain/ground-access-review.js';
import {selectReviewReservations,type TypedGroundOccupation} from '../terrain/facility-reservation-review.js';
import {publicSpacesAt,type PublicSpace,type PublicSpaceHistory} from './public-space-history.js';
import {housingAt} from './housing-history.js';
import {siteAt} from './settlement-history.js';
import {existingGround} from '../scene/housing-ground.js';
import type {GeneratedFacilityReview} from './generated-facility-review.js';
import type {RecordEntry} from './civilization-state-read.js';
import {validateCivicLedger} from './civic-architecture.js';

export const sites:readonly RecordSite[]=['river-bank','hill-side','coast-inlet'];
export const at=(h:PublicSpaceHistory|undefined,year:number)=>publicSpacesAt(h,year,'generated-review-only');
export const overlap=(a:GroundPlot,b:GroundPlot)=>a.x<b.x+b.width&&a.x+a.width>b.x&&a.y<b.y+b.depth&&a.y+a.depth>b.y;
export function spaces(review:GeneratedFacilityReview,year:number){
 const h=review.state.publicSpaces;if(!h||h.introducedYear!==0||h.legacyUntracked)throw Error('Generated public space requires known year-zero history');
 const view=at(h,year);if(view.status!=='known')throw Error('Unknown public-space occupancy');return view.spaces;
}
export function context(review:GeneratedFacilityReview,site:RecordSite,year:number,prefix:PublicSpaceHistory){
 const homes=housingAt(review.state.housing,year,site);if(homes.status!=='known')throw Error('Unknown housing occupancy');
 const occupancy:TypedGroundOccupation[]=[...review.placements.filter(p=>p.site===site&&p.builtYear<=year).map(p=>({id:p.objectId,kind:p.kind,plot:p.plot,entrance:p.entrance})),
  ...homes.blocks.map(b=>({id:b.blockId,kind:'housing' as const,plot:b.footprint,entrance:southEntrance(b.footprint)})),
  ...at(prefix,year).spaces.filter(p=>p.siteId===site).map(p=>({id:p.id,kind:'public-space' as const,plot:p.footprint,entrance:southEntrance(p.footprint)}))];
 return withGeneratedBridgeAccess(review,{terrain:terrainForReviewAtInternal(review,year,site),site,year,confirmedYear:year,historyStatus:'known' as const,primaryRoot:review.plans[site].primaryRoot,occupancy,
  reservations:selectReviewReservations(review.plans[site],review.reservationMode,new Set(occupancy.map(p=>p.id)))});
}
export function nearestHomes(review:GeneratedFacilityReview,space:PublicSpace,year:number,prefix:PublicSpaceHistory){
 const ctx=context(review,space.siteId,year,prefix),homes=housingAt(review.state.housing,year,space.siteId).blocks.filter(b=>b.condition!=='ruined'&&b.use!=='vacant');
 const r=decodeRecordPhysics(terrainForReviewAtInternal(review,year,space.siteId).sites[space.siteId].physics),windows=groundContextWindows(r,ctx,[space.footprint]);
 const entry=southEntrance(space.footprint),distances=groundDistances(windows,entry);
 const ranked=homes.map(b=>{const p=southEntrance(b.footprint),d=distances[p[1]*320+p[0]];return {b,d:d===undefined||d<0?Infinity:d};})
  .sort((a,b)=>a.d-b.d||(a.b.blockId<b.b.blockId?-1:a.b.blockId>b.b.blockId?1:0));
 return {ctx,windows,entry,distances,distance:ranked[0]?.d??Infinity,nearest:ranked[0]?.b,homes};
}
export function passage(ground:GroundPlot,plot:GroundPlot):GroundPlot|null {
 const left=Math.max(ground.x,plot.x),right=Math.min(ground.x+ground.width,plot.x+plot.width),top=Math.max(ground.y,plot.y),bottom=Math.min(ground.y+ground.depth,plot.y+plot.depth);
 if(right-left>=2&&plot.y>=ground.y+ground.depth)return {x:left,y:ground.y+ground.depth,width:2,depth:plot.y-ground.y-ground.depth};
 if(bottom-top>=2&&plot.x+plot.width<=ground.x)return {x:plot.x+plot.width,y:top,width:ground.x-plot.x-plot.width,depth:2};
 if(bottom-top>=2&&plot.x>=ground.x+ground.width)return {x:ground.x+ground.width,y:top,width:plot.x-ground.x-ground.width,depth:2};
 return null;
}
export function passageClear(review:GeneratedFacilityReview,space:PublicSpace,ground:GroundPlot,ctx:ReturnType<typeof context>){
 const p=passage(ground,space.footprint);if(!p||p.width<2||p.depth<2||p.x<0||p.y<96||p.x+p.width>320||p.y+p.depth>180)return false;
 if(ctx.occupancy.some(o=>overlap(p,o.plot)))return false;
 const r=decodeRecordPhysics(ctx.terrain.sites[space.siteId].physics);
 for(let y=p.y;y<p.y+p.depth;y++)for(let x=p.x;x<p.x+p.width;x++){const i=y*320+x;if(r.surface[i]!==1||r.grade[i]!>1||r.bearing[i]!==0)return false;}
 return true;
}
export function validateGeneratedPublicSpaceLedger(review:GeneratedFacilityReview,confirmedYear:number){
 validateCivicLedger(review.state.observation?.sites,review.state.history,confirmedYear,'generated-review-only');
 const h=review.state.publicSpaces;spaces(review,confirmedYear);if(!h)return;
 if(Object.keys(h).some(k=>!['schemaVersion','introducedYear','legacyUntracked','events'].includes(k)))throw Error('Unknown public-space header');
 const records=new Map<string,RecordEntry>();for(const r of review.state.history){if(records.has(r.id))throw Error('Duplicate source record');records.set(r.id,r);}
 let prefix:PublicSpaceHistory={...h,events:[]};
 for(const e of h.events){
  if(e.year>confirmedYear||Object.keys(e).some(k=>!['year','seq','kind','spaceId','after','causeRecordId'].includes(k)))throw Error('Invalid public-space event');
  const source=records.get(e.causeRecordId);if(!source||source.year!==e.year||source.kind!=='public-space-'+e.kind||source.publicSpaceId!==e.spaceId)throw Error('Invalid public-space source');
  if(e.kind==='established'){
   const p=e.after,index=sites.indexOf(p.siteId),anchor=siteAt(review.state.observation?.sites,index,e.year)?.buildings.find(b=>b.id===p.anchorBuildingId);
   if(p.kind!=='assembly-ground'||p.id!=='public-'+p.siteId+'-assembly-'+e.year||!anchor||anchor.kind!=='hall'||anchor.civic||anchor.condition!=='intact')throw Error('Invalid public-space anchor');
   if(p.footprint.width!==24||p.footprint.depth!==10||p.footprint.x%2!==0||p.footprint.y%2!==0)throw Error('Invalid generated public-space grid or size');
   const ctx=context(review,p.siteId,e.year,prefix);
   if(reviewGroundAccess(ctx,'public-space',p.id,p.footprint).status!=='clear'||!passageClear(review,p,existingGround(anchor),ctx)||nearestHomes(review,p,e.year,prefix).distance>80)throw Error('Invalid public-space foundation');
  }
  prefix={...prefix,events:[...prefix.events,e]};at(prefix,e.year);
 }
}
