/**
 * Issue #40 D5-2a (docs/issue40-d5-design.md §23.3 S1・S2, §24.1): the civilization state as readers see it — the
 * state's types and the read-only functions on it. Nothing here changes a state, draws from an RNG or runs a rule.
 * The generation side (story/engine) uses the same definitions; it re-exports them for its callers.
 *
 *  - memoryOf: the state's memory as it is. A state without a valid memory (`legacies` object, `log` array) is refused;
 *    nothing is filled in (every state the production rule creates has one; the generated-state reader requires it).
 */
import type {PublicSpaceHistory} from './public-space-history.js';
import type {HousingHistory} from './housing-history.js';
import type {ObservationLedger} from './observations.js';
import type {RegionalEconomy} from './regional-economy.js';
import type {Society} from './society.js';
export type Trait = '川沿いの農耕'|'高原の放牧'|'沿岸の漁撈'|'森林の採集';
export type Dimension = 'population'|'food'|'cohesion'|'knowledge'|'exchange'|'culture';
export interface RecordEntry { id:string; year:number; tag:string; title:string; body:string; causes:string[]; kind?:string; buildingId?:string; publicSpaceId?:string; relatedIds?:string[]; important?:boolean; }
export interface Choice { label:string; description:string; impacts:Partial<Record<Dimension,number>>; consequence:string; }
export interface Decision { id:string; year:number; question:string; context:string; options:Choice[];
 /** Issue #40 D2b: the issue-based branch's receipt (story/civilization-decisions), under civilization-rule-v2. */
 review?:import('./civilization-decisions.js').ReviewDecision; }
export type LegacyKind = 'granary'|'waterworks'|'trade_network'|'archive'|'council'|'care'|'migration'|'fracture';
export interface Legacy {kind:LegacyKind; established:number; strength:number; lastChanged:number; origin:string;}
export type MemoryLog = {year:number;kind:LegacyKind;action:'formed'|'strengthened'|'weakened'|'lost';reason:string;strength:number;established:number};
export interface CivilizationMemory {legacies:Partial<Record<LegacyKind,Legacy>>;log:MemoryLog[];}
export interface CivilizationState { version:2|3|4; publicSpaces?:PublicSpaceHistory; housing?:HousingHistory & {readonly schemaVersion:1}; observation?:ObservationLedger; economy?:RegionalEconomy; society?:Society; memory?:CivilizationMemory; seed:number; rngState:number; year:number; name:string; homeland:string; trait:Trait; population:number; food:number; cohesion:number; knowledge:number; exchange:number; culture:number; drought:number; epidemic:number; lastKind:Record<string,number>; history:RecordEntry[]; pending:Decision|null; decisions:{year:number;label:string;templateId?:string;actionId?:string;chooser?:'people'|'observer'}[]; samples:{year:number;population:number}[]; lastDecisionId?:number; episodes?:import('./episodes.js').EpisodeStore; }

export function lastObservedYear(s:CivilizationState):number {
 return s.observation?.lastYear??s.observation?.legacy?.year??s.year;
}
/** The state's memory, read only. Throws when the state has none or it is malformed (never filled in). */
export function memoryOf(s:CivilizationState):CivilizationMemory {
 const m=s.memory;
 if(!m||typeof m!=='object'||!m.legacies||typeof m.legacies!=='object'||Array.isArray(m.legacies)||!Array.isArray(m.log))throw Error('The civilization state has no valid memory');
 return m;
}
const descriptions:Record<LegacyKind,string>={
 granary:'共同の穀物庫',waterworks:'水路と堤の管理',trade_network:'継続した交易網',
 archive:'記録の習慣',council:'寄り合いの制度',care:'看病と衛生の知恵',
 migration:'移住者との共生',fracture:'分かれた共同体の記憶'
};
export {descriptions as legacyNames};
export function legacyStrength(s:CivilizationState,k:LegacyKind):number{return memoryOf(s).legacies[k]?.strength??0;}
export function legacySummary(s:CivilizationState):{kind:LegacyKind;name:string;strength:number;established:number}[]{
 return Object.values(memoryOf(s).legacies).map(x=>({kind:x.kind,name:descriptions[x.kind],strength:x.strength,established:x.established})).sort((a,b)=>a.established-b.established);
}
