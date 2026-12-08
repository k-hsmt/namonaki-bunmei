/**
 * Issue #40 D4b: review-only population of the districts from their own food supply (ruleId population-d4b-review).
 * Never used by a production entry; a trial passes a setting through the review event policy. Design: D4b §3 and §7.
 *
 * P1  each district grows or shrinks by g = clamp(a × (c − c0) − e, −0.025, +0.012): c is the district's food coverage
 *     confirmed in the year before, e the epidemic's 0.0012 (the same order as production's civilization-wide rate: the
 *     terms first, then the bounds). A district of 0 stays 0. The civilization is the sum of its districts; the floor 60
 *     is added to the most populated inhabited district only. Before the first confirmed year nothing grows.
 *     With c0 = 1.00 the coverage (at most 1) never makes people grow: only events and choices do.
 * P3  the civilization's food moves 10% a year toward clamp(100 × C − 20 + 40 × R, 0, 100): C the districts' coverage
 *     (each the mean of its last five confirmed years) weighted by their people at the end of the year before; R the
 *     districts' stores over their people at the end of the year before (0..0.25). Rain, knowledge, pressure and the
 *     institutions' terms are not used. Events and choices still change the food.
 * P4  a district with 0 < people < 20 moves wholly to its inhabited neighbour with the higher coverage (never the last
 *     inhabited district; nothing when no neighbour is inhabited). An empty district is settled again from an inhabited
 *     neighbour whose coverage (5-year mean) is under 0.95, when the empty district's yield × the year's harvest factor is
 *     at least 1 (never its own coverage of an empty district): n = min(floor(people × 0.01), 120), only when n ≥ 20 and
 *     the empty district's land takes n (D4b-2 review). Emptying needs a neighbour with room for everybody. A district already moving this year (any move) is not used; each district at most once.
 * D5-1b: only p134-L1-up-C2 (civilization-rule-v2's population: P1 + P3 + P4, L1, C2, a loss rounded up) and its controlled
 * cases remain. P2 (the knowledge factor of the harvest), the cause-analysis switches (the pressure term kept, famine
 * without its loss), the rounded loss, the other c0 and floors, and the sensitivities were not adopted and were removed.
 */
export const POPULATION_D4B_ID='population-d4b-review' as const;
import type {LandSettingD4b2} from './land-productivity.js';
export interface PopulationSettingD4b extends LandSettingD4b2 {
 readonly id:string;
 /** P1: the districts' growth from their coverage (replaces the civilization-wide capacity, pressure and food rate) */
 readonly growth:boolean;
 readonly c0:number;readonly a:number;
 readonly foodFromSupply:boolean;readonly districts:boolean;
 /** the D4a indicator setting under it */
 readonly indicators:'xkc';
 /**
  * A controlled case for the integration test only (D4b comparison review Q5), never a natural run: the harvest of
  * one district is 0 in the years [from, to) (its land yields nothing), so the district empties, stays empty, and can
  * be settled again once its land yields. Not counted in the natural comparisons.
  */
 readonly control?:{readonly districts:readonly number[];readonly from:number;readonly to:number};
 /** A controlled case only (D4b final review): the districts' routes are closed in the years [from, to) (no trade, no aid) */
 readonly isolate?:{readonly districts:readonly number[];readonly from:number;readonly to:number};
}
const S=(id:string,o:Partial<Omit<PopulationSettingD4b,'id'>>):PopulationSettingD4b=>Object.freeze({id,growth:true,c0:.95,a:.24,foodFromSupply:false,districts:false,indicators:'xkc',...o});
/** civilization-rule-v2's population setting (D4b, D4b-2, #144 stage 2: P1 + P3 + P4, L1, C2; a loss rounded up). */
const V2_POPULATION={foodFromSupply:true,districts:true,land:'terrain-l1',climate:'s2'} as const;
export const POPULATION_SETTINGS_D4B=Object.freeze({
 'p134-L1-up-C2':S('p134-L1-up-C2',V2_POPULATION),
});
export type PopulationSettingName=keyof typeof POPULATION_SETTINGS_D4B;
/**
 * Issue #40 D5-1b (docs/issue40-d5-design.md §18; Human decision): the controlled cases of the integration tests on
 * civilization-rule-v2's own population setting (p134-L1-up-C2 plus one control each). Never a natural run, never passed by
 * a production entry: only the rule's test hook (story/civilization-rule, `populationControl`) selects one.
 */
const CONTROL=(districts:readonly number[],from:number,to:number)=>Object.freeze({districts:Object.freeze([...districts]),from,to});
export const POPULATION_CONTROLS_V2=Object.freeze({
 // one district yields nothing in the years 300..899
 'river':S('p134-L1-up-C2-control-river',{...V2_POPULATION,control:CONTROL([0],300,900)}),
 'hills':S('p134-L1-up-C2-control-hills',{...V2_POPULATION,control:CONTROL([1],300,900)}),
 'coast':S('p134-L1-up-C2-control-coast',{...V2_POPULATION,control:CONTROL([2],300,900)}),
 // the river and the hills both fail: the hills (whose only neighbour is the river) find no room and empty by decline
 'hills-noroom':S('p134-L1-up-C2-control-hills-noroom',{...V2_POPULATION,control:CONTROL([0,1],300,900)}),
 // the hills cut off from any trade for 3000 years
 'isolate-hills':S('p134-L1-up-C2-control-isolate-hills',{...V2_POPULATION,isolate:CONTROL([1],300,3300)}),
});
export type PopulationControlName=keyof typeof POPULATION_CONTROLS_V2;
export const isPopulationSetting=(x:unknown):x is PopulationSettingD4b=>Object.values(POPULATION_SETTINGS_D4B).includes(x as PopulationSettingD4b)||Object.values(POPULATION_CONTROLS_V2).includes(x as PopulationSettingD4b);

export const P4=Object.freeze({emptyBelow:20,settleBelow:.95,settleShare:.01,settleMin:20,settleMax:120,keep:20});
export const EPIDEMIC=.0012,FLOOR=60;
const clamp=(v:number,a:number,b:number)=>Math.min(b,Math.max(a,v));

/** P1: a district's growth rate from its coverage of the year before (undefined: no confirmed year yet → 0). */
export function districtGrowth(coverage:number|undefined,setting:PopulationSettingD4b,epidemic:boolean):number {
 if(coverage===undefined)return 0;
 return clamp(setting.a*(coverage-setting.c0)-(epidemic?EPIDEMIC:0),-.025,.012);
}
/**
 * P1: the people after a year's growth; a district of 0 stays 0 (no natural growth from nobody). A loss is rounded up,
 * people − ceil(people × −g) (D4b-2: with round(people × (1 + g)) a district of 20 or fewer never lost anyone at
 * g ≥ −0.025, so P4's emptying under 20 could not follow from P1); growth is rounded.
 */
export const grown=(people:number,g:number):number=>people<=0?0:
 g<0?Math.max(0,people-Math.ceil(people*-g-1e-9)):Math.max(0,Math.round(people*(1+g)));
/** P1: the floor 60 of the civilization, added to the most populated inhabited district only. Returns what was added. */
export function applyFloor(people:number[],districts:number):number {
 const total=people.slice(0,districts).reduce((a,b)=>a+b,0);if(total>=FLOOR)return 0;
 let at=-1;for(let i=0;i<districts;i++)if(people[i]!>0&&(at<0||people[i]!>people[at]!))at=i;
 // D4b final review: nobody anywhere is unreachable, and refused rather than refilled. The civilization has at least 60
 // at the start of a year (this floor, and production's floor of 60 on every event and choice); a year's growth takes
 // at most ceil(n × 0.025) ≤ n/40 + 1 from a district of n, so some district of at least 20 keeps at least 19; P4 never
 // empties the last inhabited district. The extinction of the whole civilization is Issue #41's.
 if(at<0)throw Error('population: no inhabited district to hold the floor (unreachable; extinction is Issue #41)');
 people[at]!+=FLOOR-total;return FLOOR-total;
}
/** P3: the target of the civilization's food from the districts' supply. */
export function supplyFoodTarget(windows:readonly (readonly number[])[],people:readonly number[],reserves:readonly number[]):{target:number;coverage:number;reserveShare:number}|null {
 const total=people.reduce((a,b)=>a+b,0);if(total<=0||windows.some(w=>w.length===0))return null;
 const mean=(a:readonly number[])=>a.reduce((x,y)=>x+y,0)/a.length;
 const coverage=windows.reduce((a,w,i)=>a+mean(w)*people[i]!,0)/total,reserveShare=reserves.reduce((a,b)=>a+b,0)/total;
 return {target:clamp(100*coverage-20+40*reserveShare,0,100),coverage,reserveShare};
}
export interface DistrictMove {readonly from:number;readonly to:number;readonly amount:number;readonly kind:'emptied'|'resettled'}
/**
 * P4: the emptying and resettlement moves of a year (pure). `coverage` is each district's 5-year mean, `settle` each
 * district's yield × this year's harvest factor, `busy` the districts already moving this year, `room` what each
 * district can still take this year (its balance after the year's ordinary moves: the same "room to receive" the
 * ordinary moves read), `land` each district's land (the people it can feed at a factor of 1).
 * D4b-2 Human review: emptying needs a neighbour with room for everybody; resettlement moves n = min(floor(1% of the
 * source), 120) people and only when n ≥ 20 (so a source of under 2000 never sends anyone) and the empty land can take
 * them; no district moves twice in a year and nothing moved this year moves again (no chain).
 */
export function districtMoves(people:readonly number[],coverage:readonly number[],settle:readonly number[],neighbours:readonly (readonly number[])[],busy:ReadonlySet<number>,
 room:readonly number[],land:readonly number[]):DistrictMove[] {
 const used=new Set(busy),moves:DistrictMove[]=[];
 for(let i=0;i<people.length;i++){
  if(used.has(i)||!(people[i]!>0&&people[i]!<P4.emptyBelow))continue;
  const to=neighbours[i]!.filter(j=>!used.has(j)&&people[j]!>0&&room[j]!>=people[i]!).sort((a,b)=>coverage[b]!-coverage[a]!||a-b)[0];
  if(to===undefined)continue;// nobody inhabited with room to take them (or the last inhabited district): not forced
  moves.push({from:i,to,amount:people[i]!,kind:'emptied'});used.add(i);used.add(to);
 }
 for(let e=0;e<people.length;e++){
  if(used.has(e)||people[e]!==0||!(settle[e]!>=1))continue;
  const s=neighbours[e]!.filter(j=>!used.has(j)&&people[j]!>0&&coverage[j]!<P4.settleBelow).sort((a,b)=>coverage[a]!-coverage[b]!||a-b)[0];
  if(s===undefined)continue;
  const n=Math.min(Math.floor(people[s]!*P4.settleShare),P4.settleMax);
  if(n<P4.settleMin||n>land[e]!||people[s]!-n<P4.keep)continue;// too few to move, more than the land takes, or the source would empty
  moves.push({from:s,to:e,amount:n,kind:'resettled'});used.add(s);used.add(e);
 }
 return moves;
}
