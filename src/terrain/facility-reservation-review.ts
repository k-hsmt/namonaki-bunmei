/**
 * Issue #40 D5-2a S6 (docs/issue40-d5-design.md §23.3, §24.1): the shape of a facility plan and the pure choices read from
 * it (which slots are reserved, the related entrances, the anchor). No search: the plan itself is made by
 * facility-plan-review.ts (planFacilitySitesReview), which a save reader never loads.
 */
import type {RecordPoint,RecordSite} from './terrain-record-types.js';
import type {GroundPurpose,GroundOccupation,GroundPlot} from './ground-access-review.js';
export type ReservationReviewMode='wide'|'field-only'|'none';
export interface ReviewFacilitySlot {readonly slot:number;readonly id:string;readonly kind:GroundPurpose|'bridge';readonly plot:GroundPlot|null;readonly reason:string|null}
export interface ReviewFacilityPlan {
 readonly status:'review-only';readonly site:RecordSite;readonly placementPolicy:null;
 readonly nucleus:RecordPoint;readonly primaryRoot:RecordPoint;readonly accessRoots:readonly RecordPoint[];
 readonly slots:readonly ReviewFacilitySlot[];
 readonly metrics:{readonly searches:number;readonly accessEvaluations:number;readonly scoreEvaluations:number};
}
export interface TypedGroundOccupation extends GroundOccupation {readonly kind:GroundPurpose|'bridge'}
/** Related targets must be confirmed occupation, never unbuilt reservations. */
export function reviewNeighborEntrances(purpose:GroundPurpose,occupancy:readonly TypedGroundOccupation[]):readonly RecordPoint[]{
 const kinds=purpose==='field'?['house']:purpose==='workshop'||purpose==='granary'?['field']:
  purpose==='civic'||purpose==='public-space'?['hall']:['house','housing'];
 return occupancy.filter(o=>kinds.includes(o.kind)).slice().sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0).map(o=>o.entrance);
}
export function selectReviewReservations(plan:ReviewFacilityPlan,mode:ReservationReviewMode,builtIds:ReadonlySet<string>=new Set()):readonly {id:string;plot:GroundPlot}[]{
 if(!['wide','field-only','none'].includes(mode))throw Error('Unknown reservation review mode');
 return plan.slots.filter(s=>s.slot>0&&s.kind!=='bridge'&&s.plot!==null&&!builtIds.has(s.id)&&
  (mode==='wide'||mode==='field-only'&&s.kind==='field')).map(s=>({id:s.id,plot:s.plot!}));
}
/** Existing anchor conventions are inverted in one place, without sprite bounds. */
export function reviewFacilityAnchor(kind:Exclude<GroundPurpose,'public-space'>,plot:GroundPlot):RecordPoint {
 return kind==='field'?[plot.x+13,plot.y+8]:kind==='civic'?[plot.x+Math.floor(plot.width/2),plot.y+plot.depth-5]:
  [plot.x+Math.floor(plot.width/2),plot.y+plot.depth-3];
}
