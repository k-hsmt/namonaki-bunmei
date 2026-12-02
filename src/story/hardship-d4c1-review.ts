/**
 * Issue #40 D4c-1 (review-only; docs/issue40-d4c1-design.md §8.1): the districts' burden of life, the hardship that reads
 * it, the cohesion's yearly change and the relative weights of the crisis candidates. Never used by a production entry;
 * a trial passes a setting through the review event policy (story/event-policy-d2a-review), on a population setting.
 *
 * Every value is read from the state confirmed at the end of the year before (the regional economy's last coverage and
 * shortage years, the districts' people at the end of the year before); nothing is stored; no RNG is drawn.
 *  - burden of a district: b_i = d_i × (0.5 + 0.5 u_i), d_i = clamp((0.90 − c_i)/0.40, 0, 1), u_i = min(1, shortage
 *    years_i / 5); the civilization's B = Σ w_i b_i, w_i the district's share of the people (an empty district has none).
 *    The stores are not a factor (they are never positive in a year whose coverage is under 0.90: §8 Q1).
 *  - hardship (four quarters as production's): h0 food; h1 the burden in place of food (B ≥ 0.5: 1, ≥ 0.2: 0.5);
 *    h1-max the larger of the two; with cohesionTerm false the cohesion quarter is 0 (the divisor stays 4; analysis).
 *  - food (foodResponse h2): P3's C from the last confirmed coverage of each district (not the 5-year mean), and the
 *    food moves 30% of the gap a year (not 10%). The meaning of the food is the same; only its speed changes.
 *  - cohesion: c0 production's; c1n without the people term (analysis); c2b (food < 30 ? −0.25 : +0.035) − 0.10 × L,
 *    L the share of the people in districts whose shortage has lasted 5 years or more (the end of the year before).
 *  - weights w1: famine, migration and dispute × (1 + 2B); the probability and the eligibility are unchanged.
 * Trial values (Human review §8); final values in D4c-5.
 */
import type {CivilizationState} from './engine.js';
import {observationAt} from './observations.js';

export const HARDSHIP_D4C1_ID='hardship-d4c1-review' as const;
export interface HardshipSettingD4c1 {
 readonly id:string;
 readonly hardship:'h0'|'h1'|'h1-max';readonly cohesionTerm:boolean;
 readonly foodResponse:'p3'|'h2';readonly cohesion:'c0'|'c1n'|'c2b';readonly weights:'w0'|'w1';
}
const S=(id:string,o:Partial<Omit<HardshipSettingD4c1,'id'>>):HardshipSettingD4c1=>Object.freeze({id,hardship:'h0',cohesionTerm:true,foodResponse:'p3',cohesion:'c0',weights:'w0',...o});
export const HARDSHIP_SETTINGS_D4C1=Object.freeze({
 'c1n':S('c1n',{cohesion:'c1n'}),// analysis only
 'c2b-only':S('c2b-only',{cohesion:'c2b'}),
 'h1':S('h1',{hardship:'h1'}),
 'h1-max':S('h1-max',{hardship:'h1-max'}),
 'h2':S('h2',{foodResponse:'h2'}),
 'h1c':S('h1c',{hardship:'h1',cohesion:'c2b'}),
 'h1c-x':S('h1c-x',{hardship:'h1',cohesion:'c2b',cohesionTerm:false}),// analysis only
 'w1':S('w1',{weights:'w1'}),
 'h1w':S('h1w',{hardship:'h1',weights:'w1'}),
});
export type HardshipSettingName=keyof typeof HARDSHIP_SETTINGS_D4C1;
export const isHardshipSetting=(x:unknown):x is HardshipSettingD4c1=>Object.values(HARDSHIP_SETTINGS_D4C1).includes(x as HardshipSettingD4c1);
export const BURDEN=Object.freeze({threshold:.90,span:.40,years:5,floor:.5,one:.5,half:.2,longShortage:5,cohesionLoss:.10,w1:2});
export const W1_KINDS:readonly string[]=Object.freeze(['famine','migration','dispute']);
const clamp=(v:number,a:number,b:number)=>Math.min(b,Math.max(a,v));

/** The districts' burden (pure; the end of the year before). null before the economy's first confirmed year. */
export function burdenOf(s:CivilizationState):{readonly B:number;readonly districts:readonly number[];readonly longShare:number}|null {
 const e=s.economy,ledger=s.observation;if(!e||!ledger||s.year<2)return null;
 const at=observationAt(ledger,s.year-1);if(!at)return null;
 const people=at.residents.slice(0,3).map(x=>x.population),total=people.reduce((a,b)=>a+b,0);if(total<=0)return null;
 const b=e.districts.map((d,i)=>{if(!(people[i]!>0))return 0;const c=d.coverage.at(-1);if(c===undefined)return 0;
  const depth=clamp((BURDEN.threshold-c)/BURDEN.span,0,1),dur=Math.min(1,d.shortageYears/BURDEN.years);return depth*(BURDEN.floor+(1-BURDEN.floor)*dur);});
 const B=b.reduce((a,v,i)=>a+v*people[i]!/total,0),longShare=e.districts.reduce((a,d,i)=>a+(people[i]!>0&&d.shortageYears>=BURDEN.longShortage?people[i]!/total:0),0);
 return {B,districts:b,longShare};
}
const quarter=(v:number,one:number,half:number,low:boolean)=>low?(v<one?1:v<half?.5:0):(v>=one?1:v>=half?.5:0);
/** The hardship of a setting (0..1; the same four quarters as production's hardship). */
export function hardshipD4c1(s:CivilizationState,setting:HardshipSettingD4c1):number {
 const food=quarter(s.food,40,55,true),B=burdenOf(s)?.B??0,burden=quarter(B,BURDEN.one,BURDEN.half,false);
 const first=setting.hardship==='h0'?food:setting.hardship==='h1'?burden:Math.max(food,burden);
 const cohesion=setting.cohesionTerm?quarter(s.cohesion,40,55,true):0;
 return (first+cohesion+(s.drought>2?1:s.drought>0?.5:0)+(s.epidemic>0?1:0))/4;
}
/** The yearly cohesion change of a setting (before the bounds), the people over 50,000 as production reads them. */
export function cohesionChangeD4c1(s:CivilizationState,setting:HardshipSettingD4c1):number {
 const base=s.food<30?-.25:.035;
 if(setting.cohesion==='c0')return base-(s.population>50000?.035:0);
 if(setting.cohesion==='c1n')return base;
 return base-BURDEN.cohesionLoss*(burdenOf(s)?.longShare??0);
}
/** W1's factor of a candidate kind (1 for the others). */
export const w1Factor=(kind:string,B:number):number=>W1_KINDS.includes(kind)?1+BURDEN.w1*B:1;
