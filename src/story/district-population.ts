/**
 * Issue #40 D4b: review-only population of the districts from their own food supply (ruleId population-d4b-review).
 * Never used by a production entry; a trial passes a setting through the review event policy. Design: D4b §3 and §7.
 *
 * P1  each district grows or shrinks by g = clamp(a × (c − c0) − e, −0.025, +0.012): c is the district's food coverage
 *     confirmed in the year before, e the epidemic's 0.0012 (the same order as production's civilization-wide rate: the
 *     terms first, then the bounds). A district of 0 stays 0. The civilization is the sum of its districts; the floor 60
 *     is added to the most populated inhabited district only. Before the first confirmed year nothing grows.
 *     With c0 = 1.00 the coverage (at most 1) never makes people grow: only events and choices do.
 * P2  the harvest of each district × (0.85 + 0.30 × K/100), K the knowledge confirmed in the year before.
 * P3  the civilization's food moves 10% a year toward clamp(100 × C − 20 + 40 × R, 0, 100): C the districts' coverage
 *     (each the mean of its last five confirmed years) weighted by their people at the end of the year before; R the
 *     districts' stores over their people at the end of the year before (0..0.25). Rain, knowledge, pressure and the
 *     institutions' terms are not used. Events and choices still change the food.
 * P4  a district with 0 < people < 20 moves wholly to its inhabited neighbour with the higher coverage (never the last
 *     inhabited district; nothing when no neighbour is inhabited). An empty district is settled again from an inhabited
 *     neighbour whose coverage (5-year mean) is under 0.95, when the empty district's yield × the year's harvest factor is
 *     at least 1 (never its own coverage of an empty district): n = min(floor(people × 0.01), 120), only when n ≥ 20 and
 *     the empty district's land takes n (D4b-2 review). Emptying needs a neighbour with room for everybody. A district already moving this year (any move) is not used; each district at most once.
 * Trial values (D4b Human review Q7); final values in D4c.
 */
export const POPULATION_D4B_ID='population-d4b-review' as const;
import type {LandSettingD4b2} from './land-productivity.js';
export interface PopulationSettingD4b extends LandSettingD4b2 {
 readonly id:string;
 /** P1: the districts' growth from their coverage (replaces the civilization-wide capacity, pressure and food rate) */
 readonly growth:boolean;
 /** with P1, keep the food drift's pressure term (cause analysis only, D4b Human review Q2) */
 readonly keepPressureFood:boolean;
 readonly c0:number;readonly a:number;
 readonly knowledgeYield:boolean;readonly foodFromSupply:boolean;readonly districts:boolean;
 /** famine's population loss applied (false: cause analysis only, D4b Human review Q4) */
 readonly famineEffect:boolean;
 /** the D4a indicator setting under it */
 readonly indicators:'xkc'|'xkc-nofloor-k';
 /**
  * A controlled case for the integration test only (D4b comparison review Q5), never a natural run: the harvest of
  * one district is 0 in the years [from, to) (its land yields nothing), so the district empties, stays empty, and can
  * be settled again once its land yields. Not counted in the natural comparisons.
  */
 readonly control?:{readonly districts:readonly number[];readonly from:number;readonly to:number};
 /** A controlled case only (D4b final review): the districts' routes are closed in the years [from, to) (no trade, no aid) */
 readonly isolate?:{readonly districts:readonly number[];readonly from:number;readonly to:number};
 /**
  * How a loss is made whole people. 'round' (the reviewed P1): round(people × (1 + g)); a district of 20 or fewer
  * never loses anyone at g ≥ −0.025 (20 × 0.975 = 19.5 rounds to 20), so P4's emptying under 20 cannot follow from
  * P1 (found by the controlled case). 'up' (the controlled case only, a candidate for review): a loss is rounded up,
  * people − ceil(people × −g); growth is rounded as before.
  */
 readonly lossRounding?:'round'|'up';
}
const S=(id:string,o:Partial<Omit<PopulationSettingD4b,'id'>>):PopulationSettingD4b=>Object.freeze({id,growth:true,keepPressureFood:false,c0:.95,a:.24,knowledgeYield:false,foodFromSupply:false,districts:false,famineEffect:true,indicators:'xkc',...o});
export const POPULATION_SETTINGS_D4B=Object.freeze({
 'p1':S('p1',{}),
 'p1-pressure':S('p1-pressure',{keepPressureFood:true}),
 'p1-c090':S('p1-c090',{c0:.90}),
 'p1-c100':S('p1-c100',{c0:1}),
 'p1-nofamine':S('p1-nofamine',{famineEffect:false}),
 'p1-nofloor':S('p1-nofloor',{indicators:'xkc-nofloor-k'}),
 'p2':S('p2',{knowledgeYield:true}),
 'p2-nofloor':S('p2-nofloor',{knowledgeYield:true,indicators:'xkc-nofloor-k'}),
 'p3':S('p3',{foodFromSupply:true}),
 'p3-nofloor':S('p3-nofloor',{foodFromSupply:true,indicators:'xkc-nofloor-k'}),
 'p4':S('p4',{districts:true}),
 'p1234':S('p1234',{knowledgeYield:true,foodFromSupply:true,districts:true}),
 // the base of the next comparison (D4b comparison review Q4: P1 + P3 + P4, without P2)
 'p134':S('p134',{foodFromSupply:true,districts:true}),
 // the controlled case of the integration test (not a natural run): the hills yield nothing in the years 300..899
 'p134-control-hills':S('p134-control-hills',{foodFromSupply:true,districts:true,control:Object.freeze({districts:Object.freeze([1]),from:300,to:900})}),
 // the same controlled case with a loss rounded up (to follow emptying, the long empty years and resettlement)
 'p134-control-hills-up':S('p134-control-hills-up',{foodFromSupply:true,districts:true,control:Object.freeze({districts:Object.freeze([1]),from:300,to:900}),lossRounding:'up'}),
 // the river (the only district with practices in these worlds, and the irrigation's district), the same way
 'p134-control-river-up':S('p134-control-river-up',{foodFromSupply:true,districts:true,control:Object.freeze({districts:Object.freeze([0]),from:300,to:900}),lossRounding:'up'}),
 // D4b-2 (Human review Q3, Q5; docs/issue40-d4b2-design.md): the land from the terrain (L1), and sensitivity only
 'p134-L1':S('p134-L1',{foodFromSupply:true,districts:true,land:'terrain-l1'}),
 'p134-L1-up':S('p134-L1-up',{foodFromSupply:true,districts:true,land:'terrain-l1',lossRounding:'up'}),
 'p134-S-world20':S('p134-S-world20',{foodFromSupply:true,districts:true,sensitivity:Object.freeze({world:.2})}),
 'p134-S-world40':S('p134-S-world40',{foodFromSupply:true,districts:true,sensitivity:Object.freeze({world:.4})}),
 'p134-S-district30':S('p134-S-district30',{foodFromSupply:true,districts:true,sensitivity:Object.freeze({district:.3})}),
 'p134-S-era':S('p134-S-era',{foodFromSupply:true,districts:true,sensitivity:Object.freeze({era:true})}),
 // D4b-2 final review Q2: the river and the hills both fail, so the hills (whose only neighbour is the river) find no
 // room anywhere: they empty by their own decline (the loss rounded up to the last person), not by a move
 'p134-control-hills-noroom-up':S('p134-control-hills-noroom-up',{foodFromSupply:true,districts:true,control:Object.freeze({districts:Object.freeze([0,1]),from:300,to:900}),lossRounding:'up'}),
 // Issue #144 stage 1 (docs/issue144-s1-productivity-design.md; D4b-2 final review: the base is p134-L1-up)
 'p134-L1-up-C1':S('p134-L1-up-C1',{foodFromSupply:true,districts:true,land:'terrain-l1',lossRounding:'up',climate:'s1'}),
 'p134-L1-up-C1q':S('p134-L1-up-C1q',{foodFromSupply:true,districts:true,land:'terrain-l1',lossRounding:'up',climate:'s1-q'}),
 'p134-L1-up-C1-sea':S('p134-L1-up-C1-sea',{foodFromSupply:true,districts:true,land:'terrain-l1',lossRounding:'up',climate:'s1-sea'}),
 // D4b final review: the adopted C1 with the hills cut off from any trade for 3000 years (run on a harsh world, where the
 // hills are small: tundra-7, seed 126)
 'p134-L1-up-C1-control-isolate-hills':S('p134-L1-up-C1-control-isolate-hills',{foodFromSupply:true,districts:true,land:'terrain-l1',lossRounding:'up',climate:'s1',isolate:Object.freeze({districts:Object.freeze([1]),from:300,to:3300})}),
 // Issue #144 stage 2 (docs/issue144-s2-climate-design.md): C2 replaces C1; s2-yield compares; s2-mean is ANALYSIS ONLY
 'p134-L1-up-C2':S('p134-L1-up-C2',{foodFromSupply:true,districts:true,land:'terrain-l1',lossRounding:'up',climate:'s2'}),
 'p134-L1-up-C2-half':S('p134-L1-up-C2-half',{foodFromSupply:true,districts:true,land:'terrain-l1',lossRounding:'up',climate:'s2-half'}),
 'p134-L1-up-C2-yield':S('p134-L1-up-C2-yield',{foodFromSupply:true,districts:true,land:'terrain-l1',lossRounding:'up',climate:'s2-yield'}),
 'p134-L1-up-C2-mean':S('p134-L1-up-C2-mean',{foodFromSupply:true,districts:true,land:'terrain-l1',lossRounding:'up',climate:'s2-mean'}),
 // the coast (D4b-2 review: the third district)
 'p134-control-coast-up':S('p134-control-coast-up',{foodFromSupply:true,districts:true,control:Object.freeze({districts:Object.freeze([2]),from:300,to:900}),lossRounding:'up'}),
 'p1234-nofloor':S('p1234-nofloor',{knowledgeYield:true,foodFromSupply:true,districts:true,indicators:'xkc-nofloor-k'}),
});
export type PopulationSettingName=keyof typeof POPULATION_SETTINGS_D4B;
/**
 * Issue #40 D5-1b (docs/issue40-d5-design.md §18; Human decision): the controlled cases of the integration tests on
 * civilization-rule-v2's own population setting (p134-L1-up-C2 plus one control each). Never a natural run, never passed by
 * a production entry: only the rule's test hook (story/civilization-rule, `populationControl`) selects one.
 */
const V2_POPULATION={foodFromSupply:true,districts:true,land:'terrain-l1',lossRounding:'up',climate:'s2'} as const;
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
/** P1: the people after a year's growth; a district of 0 stays 0 (no natural growth from nobody). */
export const grown=(people:number,g:number,lossRounding:'round'|'up'='round'):number=>people<=0?0:
 lossRounding==='up'&&g<0?Math.max(0,people-Math.ceil(people*-g-1e-9)):Math.max(0,Math.round(people*(1+g)));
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
/** P2: the knowledge factor of the harvest. */
export const knowledgeYield=(knowledge:number):number=>.85+.30*clamp(knowledge,0,100)/100;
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
