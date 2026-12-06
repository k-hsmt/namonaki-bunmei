import {decisionTemplatesV1 as decisionTemplates} from './decision-templates-v1.js';
import {supportInputs,supportsOf} from './indicator-support-d4a-review.js';
import {districtGrowth,grown,applyFloor,supplyFoodTarget,knowledgeYield} from './population-d4b-review.js';
import {burdenOf,cohesionChangeD4c1,w1Factor,W1_KINDS} from './hardship-d4c1-review.js';
import {stepGrowthD4c2,resetGrowthD4c2} from './recovery-d4c2-review.js';
import {institutionInputsD4c3,supportsD4c3,ageingRuleD4c3,previousLossRecord,type AgeingDetail,type InstitutionSettingD4c3} from './institutions-d4c3-review.js';
import {beginEconomyCapture,frozenEconomyCapture,frozenCoupledReceiptCaptureInternal,frozenInteractionCaptureInternal,type CoupledReceiptObserverInternal,type EconomyObserver,type InteractionObserverInternal} from './economy-observer.js';
import {publicSpacesAt,overlapsPublicSpace,appendConfirmedPublicSpace,appendConfirmedPublicSpaceUse} from './public-space-history.js';
import {proposePublicSpaceProgression} from './public-space-progression.js';
import type {PublicSpaceHistory} from './public-space-history.js';
import {proposeHousingLifecycle,appendHousingLifecycle} from './housing-lifecycle.js';
import {proposeCivicConstruction} from './civic-progression.js';
import {appendConfirmedCivicConstruction} from './civic-architecture.js';
import {housingAt} from './housing-history.js';
import {proposeHousingConstruction} from './housing-progression.js';
import {facilityHousingConflicts,facilityCivicConflicts,existingGround} from '../scene/housing-ground.js';
import type {HousingHistory} from './housing-history.js';
import { hash01, SeededRng } from '../engine/rng.js';
import {checkCoupledModifier} from './coupled-economy-policy-internal.js';
import {checkEventPolicyInternal} from './event-policy-d2a-review.js';
import {commitEpisodeYear} from './episode-d2c-review.js';
import type {CandidateWeight} from './experience-weights-d3e-review.js';
import {DECISION_CATALOG,DECISION_POLICY_D2B_ID,proposeReviewDecision,autonomousWeights,weightedIndex} from './decision-policy-d2b-review.js';
import { changePopulation, initialPopulation, populationTotal, regions } from './population.js';
import { commitObservation, createMetricLedger, observationAt, type ConfirmedMetrics, type ObservationLedger } from './observations.js';
import { createRegionalEconomy, regionalHarvestFactors, tradeYearsFor, updateRegionalEconomy, type RegionalEconomy } from './regional-economy.js';
import { createSociety, practiceNames, siteNames, updateSociety, type Society } from './society.js';
import { createSettlementHistory, updateSettlements, siteAt } from './settlement-history.js';
export type Trait = '川沿いの農耕'|'高原の放牧'|'沿岸の漁撈'|'森林の採集';
export type Dimension = 'population'|'food'|'cohesion'|'knowledge'|'exchange'|'culture';
export interface RecordEntry { id:string; year:number; tag:string; title:string; body:string; causes:string[]; kind?:string; buildingId?:string; publicSpaceId?:string; relatedIds?:string[]; important?:boolean; }
export interface Choice { label:string; description:string; impacts:Partial<Record<Dimension,number>>; consequence:string; }
export interface Decision { id:string; year:number; question:string; context:string; options:Choice[];
 /** Issue #40 D2b: review-only (story/decision-policy-d2b-review). Never present in production. */
 review?:import('./decision-policy-d2b-review.js').ReviewDecision; }
export type LegacyKind = 'granary'|'waterworks'|'trade_network'|'archive'|'council'|'care'|'migration'|'fracture';
export interface Legacy {kind:LegacyKind; established:number; strength:number; lastChanged:number; origin:string;}
export type MemoryLog = {year:number;kind:LegacyKind;action:'formed'|'strengthened'|'weakened'|'lost';reason:string;strength:number;established:number};
export interface CivilizationMemory {legacies:Partial<Record<LegacyKind,Legacy>>;log:MemoryLog[];}
export interface CivilizationState { version:2|3|4; publicSpaces?:PublicSpaceHistory; housing?:HousingHistory & {readonly schemaVersion:1}; observation?:ObservationLedger; economy?:RegionalEconomy; society?:Society; memory?:CivilizationMemory; seed:number; rngState:number; year:number; name:string; homeland:string; trait:Trait; population:number; food:number; cohesion:number; knowledge:number; exchange:number; culture:number; drought:number; epidemic:number; lastKind:Record<string,number>; history:RecordEntry[]; pending:Decision|null; decisions:{year:number;label:string;templateId?:string;actionId?:string;chooser?:'people'|'observer'}[]; samples:{year:number;population:number}[]; lastDecisionId?:number; episodes?:import('./episode-d2c-review.js').EpisodeStore; }
/** Explicit land-only extension for independent generated-world trials.
 * Omitted by every existing game/legacy caller. Never inferred from a save version.
 */
export interface ReviewLandProgression {
 readonly mode:'generated-review-only'|'irrigation-coupled-review-only'|'irrigation-economic-production-v1'|'terrain-change-review-only'|'terrain-production-v1';readonly observeEconomy?:EconomyObserver;
 readonly captureCoupledReceiptInternal?:CoupledReceiptObserverInternal;
 /** Issue #35 D3-a: read-only interaction tap for the architecture layer (frozen copies, nothing persisted). */
 readonly observeInteractionInternal?:InteractionObserverInternal;
 /** Issue #40 D2a: review-only event policy (story/event-policy-d2a-review). Production never passes it. */
 readonly eventPolicyInternal?:import('./event-policy-d2a-review.js').EventPolicyInternal;
 /** Issue #40 D4b-2: review-only land of the districts (story/land-productivity-d4b2-review). Production never passes it. */
 readonly reviewProductivityInternal?:import('./land-productivity-d4b2-review.js').ReviewProductivity;
 readonly coupledEconomy?:()=>import('./coupled-economy-policy-internal.js').CoupledAnnualModifier;
 placeFacility:(state:CivilizationState,siteIndex:number,candidate:Readonly<import('./settlement-history.js').Building>)=>
  {status:'clear';x:number;y:number}|{status:'hold'};
 afterFacilities:(state:CivilizationState)=>void;
}
const clamp=(v:number,a:number,b:number)=>Math.min(b,Math.max(a,v));
const names=['アムラ','セイラ','ルグナ','オルフェ','サリュ','ナヴァ','イリス','ヘルメ','トルア','ヴェリ','ミルハ','シルダ'];
const places=['碧い大河の流域','石灰岩の高原','霧深い湾岸','北方の針葉樹林','季節風の吹く丘陵','内海に面した湿地','二つの山脈の谷間','乾燥した草原の縁'];
const traits:Trait[]=['川沿いの農耕','高原の放牧','沿岸の漁撈','森林の採集'];
function entry(s:CivilizationState,tag:string,title:string,body:string,causes:string[]=[],important=false,relatedIds?:string[],kind?:string,buildingId?:string):string {
 const id=`${s.year}-${s.history.length}`;
 s.history.push({id,year:s.year,tag,title,body,causes,important,...(relatedIds?.length?{relatedIds}:{}),...(kind?{kind}:{}),...(buildingId?{buildingId}:{})});
 return id;
}
export function createCivilization(seed:number):CivilizationState {
 const n=(seed>>>0)||1; const r=new SeededRng(n); const homeland=places[r.int(0,places.length-1)]!; const trait=traits[r.int(0,traits.length-1)]!;
 const s:CivilizationState={version:2,seed:n,rngState:r.state,year:0,name:names[r.int(0,names.length-1)]!+'の民',homeland,trait,population:r.int(1800,7000),food:r.int(50,76),cohesion:r.int(52,74),knowledge:r.int(5,16),exchange:r.int(9,29),culture:r.int(25,52),drought:0,epidemic:0,lastKind:{},history:[],pending:null,decisions:[],samples:[],lastDecisionId:-1,memory:{legacies:{},log:[]}};
 s.rngState=r.state; entry(s,'誕生',`${s.name}が生まれる`,`${homeland}に、いくつかの集落が形成された。人々は${trait}を暮らしの中心とし、まだ自分たちの行く末を知らない。`,['地形と生活様式が抽選された'],true); s.samples.push({year:0,population:s.population});
 s.version=3;
 s.observation={people:initialPopulation(s.population,false),blocks:[],lastYear:null,legacy:null,metrics:createMetricLedger()};
 s.observation.sites=createSettlementHistory(s.observation.people,0);
 commitObservation(s.observation,0,confirmedMetrics(s));
 return s;
}
export function migrateCivilization(s:CivilizationState):CivilizationState {
 if(s.version===3||s.version===4){
  if(!s.observation)throw Error('Missing observation ledger');
  return s;
 }
 const legacy={year:s.year,population:s.population,sampleCount:s.samples.length,
  historyCount:s.history.length,memoryCount:ensureMemory(s).log.length};
 s.observation={people:initialPopulation(s.population,true),blocks:[],lastYear:null,legacy};
 s.version=3;
 return s;
}
/** Issue #29 S1: the four civilization-wide values at the moment a year is confirmed (never a pending year's draft). */
const confirmedMetrics=(s:CivilizationState):ConfirmedMetrics=>[s.food,s.cohesion,s.knowledge,s.culture];
function setPopulation(s:CivilizationState,next:number):void {
 const ledger=s.observation!;
 changePopulation(ledger.people,next);
 s.population=populationTotal(ledger.people);
}
/**
 * Issue #40 D4b-2 (review-only, with P4): a district whose last people are gone without a move (its own decline: P1's
 * loss, or an event's loss shared among the districts) is recorded as emptied by decline, apart from P4's emptying by a
 * move. Its record is the one a resettlement cites.
 */
function vacateByDecline(s:CivilizationState,i:number,people:number,path:'growth'|'event'):void {
 const name=siteNames[i]!,shortage=s.economy?.districts[i]?.shortageRecord;
 const id=entry(s,'地域',`${name}に人が住まなくなる`,`${name}に残っていた${people}人が、この年のうちにいなくなった。移り住んだ記録はない。`,
  path==='growth'?['人口の減少']:['人口の減少','この年の出来事'],true,shortage?[shortage]:[]);
 if(s.economy)s.economy.vacated={...s.economy.vacated,[i]:id};
}
function finishYear(s:CivilizationState,land?:ReviewLandProgression):void {
 if(land&&!['generated-review-only','irrigation-coupled-review-only','irrigation-economic-production-v1','terrain-change-review-only','terrain-production-v1'].includes(land.mode))throw Error('Unsupported land progression mode');
 if(land?.mode==='generated-review-only'&&land.coupledEconomy!==undefined)throw Error('Coupled economy requires a trial mode');
 const ledger=s.observation!;
 if(s.year===ledger.legacy?.year)return; // A choice already pending in the old save.
 const floodYear=s.lastKind.flood??-Infinity;
 const flood=s.year-floodYear<3?s.history.find(event=>event.year===floodYear&&event.kind==='flood'):undefined;
 const harvestFactors=regionalHarvestFactors(s.year,s.seed,s.drought);
 if(land?.mode==='irrigation-coupled-review-only'||land?.mode==='irrigation-economic-production-v1'||land?.mode==='terrain-change-review-only'||land?.mode==='terrain-production-v1'){
  if(typeof land.coupledEconomy!=='function')throw Error('Missing coupled annual modifier');
  const modifier=land.coupledEconomy();checkCoupledModifier(modifier,s.year);
  if((land.mode==='irrigation-economic-production-v1'||land.mode==='terrain-change-review-only'||land.mode==='terrain-production-v1')&&modifier.policy!=='combined')throw Error('Production requires combined economics');
  harvestFactors[0]=harvestFactors[0]!*(1+(modifier.gainBp-modifier.costBp)/10000);
 }
 // Issue #40 D4b (review-only): P2, the harvest × the knowledge confirmed in the year before (its own factor, after
 // the irrigation's; nothing else in the economy reads knowledge)
 const popSetting=land?.eventPolicyInternal?.population;
 if(popSetting?.knowledgeYield||land?.eventPolicyInternal?.institutions?.knowledgeYield){const k=ledger.metrics?.values[s.year-1]?.[2];if(k===undefined)throw Error('population policy: no confirmed knowledge of the year before');
  for(let i=0;i<harvestFactors.length;i++)harvestFactors[i]=harvestFactors[i]!*knowledgeYield(k);}
 // Issue #40 D4b (review-only controlled case, never a natural run): one district's land yields nothing for a while
 const control=popSetting?.control;if(control&&s.year>=control.from&&s.year<control.to)for(const d of control.districts)harvestFactors[d]=0;
 // Issue #40 D4b-2 (review-only): L2, #144's coefficient of each district's yield (1 in D4b-2), apart from the irrigation's
 const productivity=land?.reviewProductivityInternal,qYear=productivity?(productivity.qAt?productivity.qAt(s.year):productivity.q):null;if(qYear)for(let i=0;i<harvestFactors.length;i++)harvestFactors[i]=harvestFactors[i]!*qYear[i]!;
 s.economy??=createRegionalEconomy();
 // D4b-2 final review Q2: an event's loss shared among the districts can take a district's last people (no move)
 const justVacated:number[]=[];
 const prev=popSetting?.districts&&s.year>1&&ledger.lastYear===s.year-1?observationAt(ledger,s.year-1)?.residents:undefined;
 if(prev){
  const economy=s.economy,thisYear=(i:number)=>{const id=economy.vacated?.[i];return id!==undefined&&s.history.some(h=>h.id===id&&h.year===s.year);};
  for(let i=0;i<3;i++){
   if(prev[i]!.population>0&&ledger.people[i]===0&&!thisYear(i))vacateByDecline(s,i,prev[i]!.population,'event');
   if(ledger.people[i]===0&&thisYear(i))justVacated.push(i);}}
 const observer=land?.observeEconomy;if(observer!==undefined&&typeof observer!=='function')throw Error('Invalid economy observer');
 const receiptObserver=land?.captureCoupledReceiptInternal;if(receiptObserver!==undefined&&(land?.mode==='generated-review-only'||typeof receiptObserver!=='function'||observer!==undefined))throw Error('Private receipt capture requires an exclusive coupled writer');
 const beforePeople=receiptObserver?[...ledger.people]:undefined;
 const interactionObserver=land?.observeInteractionInternal;if(interactionObserver!==undefined&&typeof interactionObserver!=='function')throw Error('Invalid interaction observer');
 const before=observer?beginEconomyCapture(s.economy,ledger.people):undefined,records:import('./economy-observer.js').EconomyCapture['records'][number][]=[];
 const conditions={
  harvestFactors,blockedRegions:new Set([...(flood?['river']:[]),
   // Issue #40 D4b (review-only controlled case): districts cut off from every route for a while
   ...(popSetting?.isolate&&s.year>=popSetting.isolate.from&&s.year<popSetting.isolate.to?popSetting.isolate.districts.map(d=>regions[d]!.id):[])]),disruptionId:flood?.id,
  granaries:s.society?.sites.map(site=>site.practices.some(p=>p.kind==='granary'&&p.active)),
  ...(popSetting?.districts?{reviewDistrictMoves:true,reviewBusy:justVacated}:{}),
  ...(productivity?{reviewLand:{land:productivity.landAt(s.year),yield:productivity.yield}}:{}),
 };
 const totals=updateRegionalEconomy(s.economy,ledger.people,s.year,conditions,event=>{const id=entry(s,'地域',event.title,event.body,event.causes,true,event.relatedIds);if(observer||receiptObserver||interactionObserver)records.push({id,event});return id;},ledger.legacy?.year);
 if(interactionObserver)interactionObserver(frozenInteractionCaptureInternal(s.year,totals,s.economy.routes,records.map(r=>r.id),s.economy.districts));
 if(observer)observer(frozenEconomyCapture({year:s.year,drought:s.drought,before:before!,conditions:{...conditions,blockedRegions:[...conditions.blockedRegions]},after:{economy:s.economy,people:ledger.people},records,totals}));
 if(receiptObserver)receiptObserver(frozenCoupledReceiptCaptureInternal({year:s.year,drought:s.drought,before:{people:beforePeople!},conditions:{disruptionId:conditions.disruptionId,granaries:conditions.granaries,blockedRegions:[...conditions.blockedRegions]},records,totals}));
 const yearRecords:RecordEntry[]=[];
 for(let i=s.history.length-1;i>=0&&s.history[i]!.year===s.year;i--)yearRecords.push(s.history[i]!);
 const sources:Partial<Record<keyof typeof practiceNames,string>>={};
 for(const kind of Object.keys(practiceNames) as (keyof typeof practiceNames)[]){
  const origin=yearRecords.find(event=>event.kind===`legacy-formed-${kind}`);
  if(origin&&legacyStrength(s,kind)>0)sources[kind]=origin.id;
 }
 const coverage=s.economy.districts.map(district=>district.coverage.at(-1)??1);
 s.society??=createSociety();
 const record=(event:import('./society.js').SocialRecord)=>entry(s,'地域',event.title,event.body,event.causes,true,event.relatedIds,event.kind,event.buildingId);
 updateSociety(s.society,ledger.people,coverage,s.cohesion,s.year,sources,record,!!popSetting?.districts);
 ledger.sites??=createSettlementHistory(ledger.people,s.year);
 const local=regions.map((region,i)=>{
  const hazard=yearRecords.find(event=>event.kind==='earthquake'||(event.kind==='fire'&&i===0)||
   (event.kind==='flood'&&i===0)||(event.kind==='storm'&&i===2));
  return {population:ledger.people[i]!,coverage:coverage[i]!,shortageYears:s.economy!.districts[i]!.shortageYears,
   tradeYears:tradeYearsFor(s.economy!,region.id),
   hazard:hazard?.kind?{id:hazard.id,kind:hazard.kind}:undefined,
   shortageId:s.economy!.districts[i]!.shortageRecord??undefined};
 });
 // 確定済み住宅の敷地を後発施設が無断占有しないためのゲート。
 // 旧v2/v3には適用せず、既存セーブの再現結果を変更しない。
 const canBuild=s.version===4&&s.housing
  ?(siteIndex:number,candidate:import('./settlement-history.js').Building)=>{
    const siteId=(['river-bank','hill-side','coast-inlet'] as const)[siteIndex];
    if(!siteId)return false;
    const existing=housingAt(s.housing!,s.year,siteId).blocks;
    const site=ledger.sites?.[siteIndex]?.view;
    const communal=siteIndex===0?publicSpacesAt(s.publicSpaces,s.year).spaces:[];
    return facilityHousingConflicts(candidate,existing).length===0&&
      facilityCivicConflicts(candidate,site?.buildings??[]).length===0&&
      !overlapsPublicSpace(existingGround(candidate),communal);
   }
  :undefined;
 const landGate=land?(siteIndex:number,candidate:import('./settlement-history.js').Building)=>{
  const placement=land.placeFacility(s,siteIndex,Object.freeze({...candidate}));
  if(placement.status==='hold')return false;
  if(!Number.isSafeInteger(placement.x)||!Number.isSafeInteger(placement.y))throw Error('Invalid proposed facility anchor');
  candidate.x=placement.x;candidate.y=placement.y;return true;
 }:canBuild;
 // Issue #40 D4c-2 (review-only): a growth rule of the review policy's recovery setting; production passes none.
 const growthForm=land?.eventPolicyInternal?.recovery?.growth;
 const growth=growthForm&&growthForm!=='s0'?{form:growthForm,step:(site:import('./recovery-d4c2-review.js').GrowthRuleState,structural:boolean,contraction:boolean,c:number)=>stepGrowthD4c2(site,growthForm,structural,contraction,c),reset:resetGrowthD4c2}:undefined;
 updateSettlements(ledger.sites,s.society,local,s.year,record,landGate,growth);
 land?.afterFacilities(s);
 // 施設建設が確定した同一年の台帳を先に観測し、その後住宅候補を検査する。
 // 丘陵・入り江は地形未検証につき建設をHOLD。
 if(!land&&s.version===4&&s.housing){
  // H4-D4-B: 社会史・旧施設・住宅と河川の敷地が確定した後にだけ提案。
  // 未来の記録IDを予測して純粋な候補判定を行い、全ゲート成功時に
  // 施設台帳と歴史イベントを一括して確定する。乱数列・旧セーブは変更しない。
  const publicSpacePlots=publicSpacesAt(s.publicSpaces,s.year).spaces.map(p=>p.footprint);
  const anticipatedId=s.year+'-'+s.history.length;
  const civic=proposeCivicConstruction({
   siteIndex:0,year:s.year,seed:s.seed,history:ledger.sites,
   housing:s.housing,population:local[0]?.population??0,
   coverage:local[0]?.coverage??0,shortageYears:local[0]?.shortageYears??0,
   tradeYears:local[0]?.tradeYears??0,recordId:anticipatedId,publicSpacePlots,
  });
  if(civic.status==='built'){
   const event:RecordEntry={
    id:anticipatedId,year:s.year,tag:'地域',important:true,
    kind:'building-built',buildingId:civic.candidate.id,
    title:civic.candidate.civic.architectureStyle==='great-hall'
     ?'河畔に大きな共同会堂が建てられる':'河畔に中庭を囲む共同施設が建てられる',
    body:'寄り合いの営みと維持の余力が続き、使える土地に共同の建築が築かれた。',
    causes:['長く続いた寄り合い','維持するための食糧と交易','空いていた地表敷地'],
    relatedIds:[...new Set(civic.relatedIds)],
   };
   // appendが失敗しても、歴史イベントの片側だけを保存しない。
   const nextSites=appendConfirmedCivicConstruction({
    history:ledger.sites,siteIndex:0,year:s.year,
    candidate:civic.candidate,housingBlocks:housingAt(s.housing,s.year,'river-bank').blocks,
    records:[...s.history,event],
   });
   s.history.push(event);
   ledger.sites=nextSites;
  }
  const river=siteAt(ledger.sites,0,s.year);
  const proposal=proposeHousingConstruction({
   history:s.housing,year:s.year,seed:s.seed,siteIndex:0,
   population:local[0]?.population??0,buildings:river?.buildings??[],publicSpacePlots,
  });
  if(proposal.status==='built'){
   const event=proposal.event;
   const id=entry(s,'地域','河畔に住宅街区が築かれる',
    'それまでの土地の使い方を残しつつ、住まいが新しく建てられた。',
    ['住宅の必要性','確定済み施設と河川を避けた敷地'],true,
    undefined,'housing-built',event.blockId);
   s.housing={...s.housing,events:[...s.housing.events,{...event,causeRecordId:id}]};
  }
  // H3-Bは既存の住宅イベントだけを扱う。同年の建設街区は更新しない。
  // 住宅ストック・敷地と人口の計算は独立。確定記録があるときだけ履歴を追記。
  const life=proposeHousingLifecycle({
   history:s.housing,year:s.year,siteId:'river-bank',
   population:local[0]?.population??0,
   coverage:local[0]?.coverage??0,
   shortageYears:local[0]?.shortageYears??0,
   hazard:local[0]?.hazard,
  });
  if(life){
   const titles={
    underused:'住宅街区の利用が減る',vacated:'住宅街区が空き家になる',
    damaged:'住宅街区が損傷する',ruined:'住宅街区が廃墟となる',
    repaired:'住宅街区が修繕される',reused:'住宅街区が再利用される',reoccupied:'住宅街区に人が戻る',
    expanded:'住宅街区が増築される',built:'住宅街区が建設される',
   };
   const causes={
    hazard:'確定された災害', 'prolonged-shortage':'長期の生活基盤の不足',
    'repair-capacity':'修繕を支える環境の回復',
    reoccupation:'住まいを再利用する条件の回復',
   };
   const id=entry(s,'地域',titles[life.kind],
    '同じ場所に、以前からの住まいとその履歴が残っている。',
    [causes[life.reason]],true,
    life.causeRecordId?[life.causeRecordId]:undefined,
    'housing-'+life.kind,life.blockId);
   s.housing=appendHousingLifecycle(s.housing,s.year,life,id);
  }
  // D7-B: 当年の施設・住宅状態の後に判定し、土地と年代記を一括確定。
  // 台帳の無い旧保存では新たな追跡や過去の空地を推測しない。
  if(s.publicSpaces){
   const id=s.year+'-'+s.history.length;
   const communal=proposePublicSpaceProgression({year:s.year,siteIndex:0,seed:s.seed,
    spaces:s.publicSpaces,housing:s.housing,sites:ledger.sites,
    population:local[0]?.population??0,coverage:s.economy.districts[0]!.coverage,
    shortageYears:local[0]?.shortageYears??0,recordId:id,
    shortageRecordId:local[0]?.shortageId,
   });
   if(communal.status!=='hold'){
    const kind=communal.status;
    const reasons={
     'shared-use':'寄り合いと集会所の利用、近隣の住まい、維持の余力が続いた',
     'practice-lost':'寄り合いの担い手が途絶えた状態が8年続いた',
     'anchor-unavailable':'集会所を使えない状態が8年続いた',
     'homes-vacant':'利用中の住宅街区がない状態が8年続いた',
     'prolonged-shortage':'食糧不足が8年以上続き、維持余力が失われた',
     'use-returned':'寄り合いと集会所、住まいと維持の余力が回復した',
    };
    const event:RecordEntry={id,year:s.year,tag:'地域',important:true,
     kind:'public-space-'+kind,publicSpaceId:communal.space.id,
     title:kind==='established'?'河畔で寄り合いの空地が定められる':
      kind==='overgrown'?'寄り合いの空地が草に覆われ始める':'かつての寄り合いの空地が再び使われる',
     body:reasons[communal.reason]+'。土地の位置と、それまでの記録は残されている。',
     causes:[reasons[communal.reason]],relatedIds:[...communal.relatedIds],
    };
    const records=[...s.history,event];
    const next=kind==='established'?appendConfirmedPublicSpace({history:s.publicSpaces,
     year:s.year,candidate:communal.space,buildings:siteAt(ledger.sites,0,s.year)!.buildings,
     housingBlocks:housingAt(s.housing,s.year,'river-bank').blocks,records,
    }):appendConfirmedPublicSpaceUse({history:s.publicSpaces,year:s.year,
     spaceId:communal.space.id,kind,causeRecordId:id,records});
    s.history.push(event);s.publicSpaces=next;
   }
  }
 }
 commitObservation(ledger,s.year,confirmedMetrics(s));
 if(s.year%10===0)s.samples.push({year:s.year,population:s.population});
 // Issue #40 D2c: review-only episodes are committed once, after the year's ledgers (production never passes them).
 const episodes=land?.eventPolicyInternal?.episodes;if(episodes!==undefined)commitEpisodeYear(s,episodes);
}
export function lastObservedYear(s:CivilizationState):number {
 return s.observation?.lastYear??s.observation?.legacy?.year??s.year;
}
// Institutions and shared practices persist beyond the event that created them.
// Their strength changes slowly, affects later outcomes and can disappear.
export function ensureMemory(s:CivilizationState):CivilizationMemory {
 if(!s.memory||!s.memory.legacies||!Array.isArray(s.memory.log))s.memory={legacies:{},log:[]};
 return s.memory;
}
const descriptions:Record<LegacyKind,string>={
 granary:'共同の穀物庫',waterworks:'水路と堤の管理',trade_network:'継続した交易網',
 archive:'記録の習慣',council:'寄り合いの制度',care:'看病と衛生の知恵',
 migration:'移住者との共生',fracture:'分かれた共同体の記憶'
};
export {descriptions as legacyNames};
export function legacyStrength(s:CivilizationState,k:LegacyKind):number{return ensureMemory(s).legacies[k]?.strength??0;}
// Issue #40 D4c-3 (review-only I3): set for the year's step or the choice by the review policy; production leaves it off
let linkReformation=false;
// Issue #40 D4c-4 (review-only R0): `keepUnchanged` leaves the memory as it was when an existing institution's strength
// does not change (a choice's growth at 100): no log entry, no new lastChanged. Production never passes it.
function remember(s:CivilizationState,k:LegacyKind,delta:number,reason:string,keepUnchanged=false){
 const m=ensureMemory(s),before=m.legacies[k];const next=clamp((before?.strength??0)+delta,0,100);
 if(!before&&next===0)return;
 if(keepUnchanged&&before&&next===before.strength)return;
 const action:MemoryLog['action']=!before?'formed':next===0?'lost':next>before.strength?'strengthened':'weakened';
 if(next===0)delete m.legacies[k];else m.legacies[k]={kind:k,established:before?.established??s.year,strength:next,lastChanged:s.year,origin:before?.origin??reason};
 m.log.push({year:s.year,kind:k,action,reason,strength:next,established:before?.established??s.year});
 // Record major turning points, not every small adjustment.
 if(action==='formed'||action==='lost'){const previous=linkReformation&&action==='formed'?previousLossRecord(s.history,k,descriptions[k]):undefined;
  entry(s,'継承',action==='formed'?`${descriptions[k]}が根づく`:`${descriptions[k]}が失われる`,reason,[`長く続く暮らしの変化`],true,previous?[previous]:undefined,`legacy-${action}-${k}`);}
}
function recordLegacy(s:CivilizationState,kind:string,title:string){
 const mapping:Record<string,LegacyKind>={first_granary:'granary',first_port:'trade_network',first_archive:'archive',first_confederation:'council',first_fragment:'fracture',irrigation:'waterworks',dike:'waterworks',healing:'care',arrival:'migration',trade:'trade_network',council:'council',split:'fracture',writing:'archive',well:'waterworks',bridge_repair:'waterworks',ferry:'trade_network',midwife:'care',tax:'council'};
 const k=mapping[kind];if(!k)return;
 const initial={granary:45,waterworks:28,trade_network:30,archive:36,council:32,care:25,migration:22,fracture:32}[k];
 const existing=legacyStrength(s,k);
 // Repeated practice reinforces existing institutions but not indefinitely.
 if(existing>0&&existing>=90)return;
 remember(s,k,existing?Math.min(9,100-existing):initial,`${title}。この経験が後の世代へ受け継がれた。`);
}
function ageLegacies(s:CivilizationState,rng:SeededRng,actual?:Partial<Record<LegacyKind,number>>,
 review?:{readonly setting:InstitutionSettingD4c3;readonly carriers:Parameters<typeof ageingRuleD4c3>[3]},details?:AgeingDetail[]){
 const m=ensureMemory(s);
 for(const k of Object.keys(m.legacies) as LegacyKind[]){
  const legacy=m.legacies[k]!;
  // One annual update. Fragile arrangements need continued support.
  // Issue #40 D4a: a review-only setting reads the support of four institutions from the actual state instead.
  const support=actual?.[k]!==undefined?actual[k]!:k==='granary'?s.food:k==='trade_network'?s.exchange:k==='archive'?s.knowledge:k==='council'?s.cohesion:k==='waterworks'?s.food:k==='care'?s.culture:k==='migration'?s.cohesion:100-s.cohesion;
  const stress=support<36?1.6:support<55?.55:.16;
  // Issue #40 D4c-3 (review-only): a setting may replace the chance and the loss; the draw is the same single rng.next()
  const rule=review?ageingRuleD4c3(review.setting,k,support,review.carriers,s.year):undefined;
  const chance=rule?rule.chance:.08+stress*.09,draw=rng.next(),before=legacy.strength;
  if(details)details.push({kind:k,before,support,carrier:rule?rule.carrier:null,chance,draw,loss:draw<chance?(rule?rule.loss:stress>1?2:1):0,after:draw<chance?Math.max(0,before-(rule?rule.loss:stress>1?2:1)):before,rule:rule?'review':'production'});
  if(draw<chance){const loss=rule?rule.loss:stress>1?2:1;const next=Math.max(0,legacy.strength-loss);legacy.strength=next;legacy.lastChanged=s.year;
   if(next>0)m.log.push({year:s.year,kind:k,action:'weakened',reason:'長年の維持と環境条件による変化',strength:next,established:legacy.established});
   if(next===0){delete m.legacies[k];m.log.push({year:s.year,kind:k,action:'lost',reason:`維持する人々が減り、${descriptions[k]}は次第に使われなくなった。`,strength:0,established:legacy.established});entry(s,'継承',`${descriptions[k]}が失われる`,'かつて受け継がれていた習慣や施設は、いまでは見られなくなった。',['維持する条件の変化'],true);}
  }
 }
}
export function legacySummary(s:CivilizationState):{kind:LegacyKind;name:string;strength:number;established:number}[]{
 return Object.values(ensureMemory(s).legacies).map(x=>({kind:x.kind,name:descriptions[x.kind],strength:x.strength,established:x.established})).sort((a,b)=>a.established-b.established);
}
export function chooseAutomatically(s:CivilizationState,land?:ReviewLandProgression):number {
 if(!s.pending)throw Error('No choice pending');
 // Issue #40 D2b: a review branch already holds the people's own choice (drawn when it was presented): no new draw.
 const review=s.pending.review;
 if(review){if(!land?.eventPolicyInternal?.decisions)throw Error('A review branch needs its review policy');choose(s,review.autonomousIndex,'auto',land);return review.autonomousIndex;}
 const rng=new SeededRng(s.rngState);const i=rng.int(0,s.pending.options.length-1);
 s.rngState=rng.state;choose(s,i,'auto',land);return i;
}
interface EventRule {kind:string; tag:string; weight:(s:CivilizationState)=>number; apply:(s:CivilizationState,r:SeededRng)=>[string,string,string[]]; important?:boolean; }
// Issue #40 D4a: a review-only audit tap on the changes of the five indicators, set only while a review policy with an
// indicator observer runs a year or a choice (reset at the start and the end of each; production never sets it).
let indicatorTap:{source:string;changes:import('./indicator-support-d4a-review.js').IndicatorChange[]}|undefined;
const tapChange=(source:string,k:Exclude<Dimension,'population'>,amount:number,before:number,after:number)=>{if(indicatorTap)indicatorTap.changes.push(Object.freeze({source,dimension:k,amount,before,after}));};
const bump=(s:CivilizationState,k:Dimension,amount:number)=>{
 if(k==='population')setPopulation(s,Math.max(60,Math.round(s.population*(1+amount))));
 else{const before=s[k];s[k]=clamp(s[k]+amount,0,100);if(indicatorTap)tapChange(indicatorTap.source,k,amount,before,s[k]);}
};
const rules:EventRule[]=[
 {kind:'flood',tag:'自然',weight:s=>s.trait==='川沿いの農耕'?8:3,apply:s=>{bump(s,'food',-13);bump(s,'population',-.022);return ['大河が堤を越える','数日続いた雨で低地が水に浸かった。失われた畑がある一方、水が引いた土地には新しい土が残った。',['河川に近い居住地','大雨による浸水']]}},
 {kind:'earthquake',tag:'自然',weight:()=>2.5,apply:s=>{bump(s,'cohesion',-8);bump(s,'population',-.018);return ['大地が揺れ、集落の一部が崩れる','揺れは短かったが、家屋と水路に被害を残した。人々は住む場所の安全を考え直し始めた。',['地殻活動（簡略化した確率モデル）']]}},
 {kind:'storm',tag:'自然',weight:s=>s.trait==='沿岸の漁撈'?8:4,apply:s=>{bump(s,'food',-8);return ['激しい嵐が季節を乱す','風雨によって食糧の蓄えと住まいの一部が失われた。再建は少しずつ進む。',['季節的な気象の変動']]}},
 {kind:'eruption',tag:'自然',weight:()=>.9,apply:s=>{bump(s,'food',-19);bump(s,'population',-.045);return ['遠くの山から灰が降る','数日間、空は薄暗かった。灰は畑を覆い、翌年の収穫にも影響が残った。',['火山活動を仮定した稀な出来事']]} ,important:true},
 {kind:'drought',tag:'自然',weight:s=>s.drought>2?11:3.5,apply:s=>{bump(s,'food',-12);bump(s,'cohesion',-3);return ['雨を待つ季節が続く','井戸は浅くなり、共同の貯蔵庫が開かれた。畑と家畜のどちらを優先するかで意見が分かれる。',['連続した少雨','貯蔵食糧への依存']]}},
 {kind:'harvest',tag:'暮らし',weight:s=>s.food<65?10:5,apply:s=>{bump(s,'food',13);return ['思いがけず豊作の年となる','季節の巡りが穏やかで、蓄えを増やすことができた。人々の暮らしに短い余裕が訪れた。',['降雨が比較的安定','食糧生産の年変動']]}},
 {kind:'famine',tag:'危機',weight:s=>s.food<35?15:0.2,apply:s=>{bump(s,'population',-.08);bump(s,'cohesion',-9);return ['飢えの季節が訪れる','食糧が足りず、幼い者や年長者から命を落とす人が出た。別の土地を目指す家族もいる。',['食糧備蓄の不足','社会の脆弱性']]} ,important:true},
 {kind:'disease',tag:'疫病',weight:s=>s.population>7000?6+s.exchange/30:2,apply:(s,r)=>{const loss=r.between(.025,.11)*(1+s.exchange/180);bump(s,'population',-loss);bump(s,'cohesion',-6);s.epidemic=5;return ['熱病が集落を巡る',`発熱を伴う病が広がった。看病と葬送が日常を変え、人々の往来もしばらく減った。`,['人口集中による接触機会','交流路を介した伝播の可能性']]} ,important:true},
 {kind:'healing',tag:'暮らし',weight:s=>s.epidemic>0?13:1,apply:s=>{bump(s,'cohesion',6);return ['病を見守る習わしが広まる','経験を語り継ぐ者が増え、病人を隔てて世話する工夫が生まれた。効果はまだ確かなものではない。',['過去の流行の記憶']]}},
 {kind:'migration',tag:'人々',weight:s=>s.food<45?11:4,apply:s=>{bump(s,'population',-.023);bump(s,'exchange',4);return ['一部の家族が新天地へ旅立つ','土地の負担と新しい暮らしへの期待から、幾つかの家族が遠くへ移った。彼らの消息はときおり届く。',['土地への人口圧力','移住という選択']]}},
 {kind:'arrival',tag:'人々',weight:s=>s.exchange>38?9:3,apply:s=>{bump(s,'population',.025);bump(s,'culture',5);return ['遠方から旅人が訪れる','異なる言葉と習慣を持つ一団が定住を望んだ。最初は距離があったが、次第に仕事を分かち合った。',['移住ネットワーク','社会的接触']]}},
 {kind:'trade',tag:'交流',weight:s=>s.exchange>25?12:5,apply:s=>{bump(s,'exchange',7);bump(s,'food',4);return ['物々交換の道が伸びる','山向こうの集落と品物が行き交い、ここにはない素材や食べ物が手に入るようになった。',['人の移動','余剰生産物の交換']]}},
 {kind:'isolation',tag:'交流',weight:s=>s.exchange>33?6:2,apply:s=>{bump(s,'exchange',-10);bump(s,'cohesion',2);return ['古い交易路が途絶える','遠くから届いていた品が来なくなった。集落は身近な資源を頼るようになった。',['交通や相手社会の変化']]}},
 {kind:'language',tag:'文化',weight:()=>5,apply:s=>{bump(s,'culture',8);return ['新しい言い回しが広がる','季節の祭りで歌われた言葉が、離れた集落にも伝わった。少しずつ共通の言葉が育ってゆく。',['集落間の交流','世代を越えた伝承']]}},
 {kind:'ritual',tag:'文化',weight:()=>5,apply:s=>{bump(s,'culture',7);bump(s,'cohesion',2);return ['祖先を偲ぶ祭りが始まる','死者の名を語る集まりが、年に一度の習わしになった。誰が始めたのかは、やがて忘れられた。',['社会的記憶','儀礼の共有']]}},
 {kind:'song',tag:'文化',weight:()=>6,apply:s=>{bump(s,'culture',6);return ['川辺の歌が幾世代も歌い継がれる','ある歌は広く知られるようになり、歌詞を変えながら遠くの村へ伝わった。',['口承文化の変化']]}},
 {kind:'craft',tag:'知恵',weight:()=>7,apply:s=>{bump(s,'knowledge',6);return ['道具づくりに新しい工夫が生まれる','木や石を扱う手順が少し変わり、仕事に必要な時間が減った。すべての集落に伝わるには時間がかかる。',['反復作業からの学習']]}},
 {kind:'irrigation',tag:'知恵',weight:s=>s.trait==='川沿いの農耕'?10:2,apply:s=>{bump(s,'knowledge',6);bump(s,'food',9);return ['水を分けるための溝が掘られる','いくつかの集落が協力し、畑へ水を引く仕組みを作った。維持のための取り決めも生まれた。',['河川へのアクセス','共同労働']]}},
 {kind:'navigation',tag:'知恵',weight:s=>s.trait==='沿岸の漁撈'?10:2,apply:s=>{bump(s,'knowledge',5);bump(s,'exchange',8);return ['遠い岬を越える航海が試みられる','風を読む経験が積み重なり、沿岸の移動は少しずつ遠くまで届くようになった。',['海岸生活','移動技術の伝承']]}},
 {kind:'writing',tag:'知恵',weight:s=>s.knowledge>35&&s.population>18000?7:0,apply:s=>{bump(s,'knowledge',12);bump(s,'culture',6);return ['数を記すしるしが使われ始める','収穫物と交換品の記録に、決まった印が使われるようになった。それは次第に言葉を表す仕組みへ変化するかもしれない。',['交易の管理','蓄積した知識']]} ,important:true},
 {kind:'council',tag:'社会',weight:s=>s.population>5000?7:2,apply:s=>{bump(s,'cohesion',7);return ['集落を越えた話し合いが始まる','用水と境界をめぐる争いを収めるため、人々は定期的に集まるようになった。',['共同資源の管理']]}},
 {kind:'dispute',tag:'社会',weight:s=>s.cohesion<55?10:3,apply:s=>{bump(s,'cohesion',-10);return ['土地の使い方をめぐって対立する','新しい畑を求める家族と古い習慣を守る家族の間で、長い話し合いが続いた。',['人口と土地への需要','意思決定の摩擦']]}},
 {kind:'reconciliation',tag:'社会',weight:s=>s.cohesion<42?15:2,apply:s=>{bump(s,'cohesion',9);return ['対立した集落が和解する','共同の祭りを機に、争っていた集落は再び行き来を始めた。',['分断による負担','交流の回復']]}},
 {kind:'split',tag:'社会',weight:s=>s.population>18000&&s.cohesion<32?20:0,apply:s=>{bump(s,'cohesion',8);bump(s,'population',-.065);bump(s,'culture',3);return ['人々は二つの道を選ぶ','長年の対立から、一部の集落が別の共同体として暮らし始めた。文化の一部は受け継がれ、別の習慣が生まれる。',['低下した社会的結束','集落間の対立']]} ,important:true},
 {kind:'fire',tag:'災厄',weight:s=>s.population>10000?5:3,apply:s=>{bump(s,'food',-6);bump(s,'knowledge',2);return ['大きな火災が住まいを焼く','乾いた季節の火が集落へ燃え移った。再建を通して住居の造りを改める人々もいた。',['可燃物の蓄積','乾燥した気候']]}},
 {kind:'garden',tag:'暮らし',weight:s=>s.food>45?6:3,apply:s=>{bump(s,'food',5);bump(s,'culture',3);return ['家々で小さな菜園が広まる','家の近くで育てる作物が増え、食卓に季節ごとの変化が生まれた。',['日々の試行錯誤']]}},
 {kind:'forest',tag:'自然',weight:s=>s.trait==='森林の採集'?10:2,apply:s=>{bump(s,'food',-5);bump(s,'knowledge',3);return ['森の姿が変わり始める','長年の伐採と火入れによって、集落を囲む植生が少しずつ変わった。',['人間活動による環境変化']]}},
 {kind:'market',tag:'交流',weight:s=>s.population>12000?7:1,apply:s=>{bump(s,'exchange',8);bump(s,'culture',4);return ['定期的な市が立つ','月に幾度か、離れた集落の人々が品物と噂話を持ち寄るようになった。',['人口集中','交換の反復']]}},
 {kind:'peace',tag:'暮らし',weight:()=>5,apply:s=>{bump(s,'cohesion',4);return ['特筆すべき争いのない時代が続く','子が大人となり、親の仕事を受け継いだ。歴史書にはわずかしか記されない、長い日常があった。',['比較的安定した社会環境']]}},
 {kind:'decline',tag:'人々',weight:s=>s.food<43&&s.cohesion<50?13:1,apply:s=>{bump(s,'population',-.045);return ['人の住まなくなった村が現れる','かつての道は草に覆われた。人々が去った理由は一つではなかった。',['生活基盤の変化','移住の蓄積']]}},
 {kind:'rebirth',tag:'人々',weight:s=>s.population<13000&&s.food>68?12:2,apply:s=>{bump(s,'population',.055);bump(s,'cohesion',5);return ['忘れられた土地に人が戻る','離れていた家族の子孫が再び暮らし始めた。古い石積みは、新しい家の一部となった。',['利用可能な土地','生計の回復']]}},
];
// Rare or threshold-driven turning points are recorded once, rather than recurring forever.
const turningPoints:EventRule[]=[
 {kind:'first_granary',tag:'制度',weight:s=>s.population>6500&&s.food>48?18:0,apply:s=>{bump(s,'food',8);return ['共同の穀物庫が築かれる','豊かな季節の余剰を集め、飢えた家へ分ける場所が生まれた。管理をめぐる新しい役目も生まれる。',['余剰生産','食糧の共同管理']]}},
 {kind:'first_port',tag:'交流',weight:s=>s.exchange>45?15:0,apply:s=>{bump(s,'exchange',7);return ['川辺に常設の交易所ができる','往来する旅人のために、荷を預かる家と舟着場が整えられた。知らない土地の物語が語られる。',['交易網の定着']]}},
 {kind:'first_archive',tag:'文化',weight:s=>s.knowledge>43&&s.culture>47?18:0,apply:s=>{bump(s,'culture',8);return ['記録を守る人々が現れる','季節の巡りや過去の飢饉を書き残す習わしが生まれた。記録は争いにも和解にも使われた。',['知識の蓄積','共同体の記憶']]}},
 {kind:'first_city',tag:'社会',weight:s=>s.population>28000&&s.food>43?18:0,apply:s=>{bump(s,'cohesion',-5);return ['村々の中心に大きな町が生まれる','住居と仕事場が密集し、人々は互いに知らない隣人と暮らすようになった。',['人口集中','役割の分化']]} ,important:true},
 {kind:'first_confederation',tag:'制度',weight:s=>s.population>18000&&s.cohesion>60?11:0,apply:s=>{bump(s,'cohesion',5);return ['集落の寄り合いが連合となる','それぞれの土地の決まりを残したまま、川と道の維持だけを共同で担うことになった。',['集落間の協力']]}},
 {kind:'first_fragment',tag:'社会',weight:s=>s.population>13000&&s.cohesion<28?15:0,apply:s=>{bump(s,'population',-.045);return ['長く続いた共同の決まりが解かれる','集落は互いに違う決まりで暮らし始めた。古い祭りだけはしばらく一緒に行われた。',['社会の分化']]} ,important:true},
 {kind:'first_terrace',tag:'知恵',weight:s=>s.knowledge>55?10:0,apply:s=>{bump(s,'food',8);return ['土地を幾段にも整える', '耕地に石を積み、雨の水をとどめる工夫が伝わった。維持するための労働も増えた。',['土地利用の変化']]}},
 {kind:'first_library',tag:'文化',weight:s=>s.knowledge>72?12:0,apply:s=>{bump(s,'culture',6);return ['物語と記録が集められる','長い歳月の出来事をまとめる人が現れた。記されなかった暮らしも数多くあった。',['記録の保存']]}},
];
const everydayVariants:{kind:string;tag:string;title:string;body:string;causes:string[];food?:number;cohesion?:number;culture?:number;exchange?:number;knowledge?:number;weight:(s:CivilizationState)=>number}[]=[
 {kind:'salt',tag:'交流',title:'塩を運ぶ道が定まる',body:'遠くの土地から塩が運ばれ、保存食の作り方が変わった。',causes:['交易路の形成'],exchange:3,weight:s=>s.exchange>25?5:1},
 {kind:'pottery',tag:'知恵',title:'器を焼く窯が改良される',body:'長く火を保つ方法が伝わり、丈夫な器が日常に増えた。',causes:['ものづくりの蓄積'],knowledge:3,weight:s=>s.knowledge>20?5:2},
 {kind:'midwife',tag:'暮らし',title:'出産を助ける経験が語り継がれる',body:'年長者の経験が家々へ伝わり、家族のあり方にも小さな変化が生まれた。',causes:['世代間の知識の伝承'],cohesion:2,weight:()=>4},
 {kind:'well',tag:'暮らし',title:'共同井戸が掘られる',body:'水を汲むための場所ができ、朝には自然と人が集まるようになった。',causes:['水の確保'],food:3,weight:s=>s.food<60?6:2},
 {kind:'new_crops',tag:'暮らし',title:'遠来の種が畑に根づく',body:'持ち込まれた種は最初こそ珍しがられたが、やがて土地の食卓になじんだ。',causes:['人と作物の移動'],food:5,weight:s=>s.exchange>40?6:1},
 {kind:'marriage',tag:'人々',title:'離れた集落同士の婚姻が増える',body:'親族のつながりが広がり、境界の意味が少しずつ変わった。',causes:['社会関係の拡大'],cohesion:3,weight:()=>4},
 {kind:'cold',tag:'自然',title:'厳しい冬が家々を試す',body:'薪が足りず、人々は集まって冬を越した。春にはいくつかの家が空になっていた。',causes:['寒冷な季節'],food:-4,weight:()=>3},
 {kind:'fish',tag:'暮らし',title:'川の漁に新しい網が使われる',body:'編み方を変えた網が広まり、浅瀬での漁の仕方が変わった。',causes:['生計の工夫'],knowledge:3,weight:s=>s.trait==='川沿いの農耕'?6:2},
 {kind:'funeral',tag:'文化',title:'墓地の場所をめぐり話し合う',body:'亡き人を葬る土地が狭くなり、人々は新しい場所を定めた。',causes:['人口と土地利用'],culture:4,weight:s=>s.population>9000?5:2},
 {kind:'dike',tag:'知恵',title:'川沿いに低い土手が築かれる',body:'毎年の増水を避けるため土を運び、農地を守ろうとした。',causes:['洪水の経験'],knowledge:3,weight:s=>s.trait==='川沿いの農耕'?6:2},
 {kind:'tax',tag:'制度',title:'共同作業の分担が記される',body:'誰が何日働いたかを記す決まりが生まれ、負担の公平さが話し合われた。',causes:['共同事業の複雑化'],cohesion:-2,weight:s=>s.population>12000?6:1},
 {kind:'pilgrim',tag:'文化',title:'遠くの祈りの場所へ向かう人が現れる',body:'人々は旅の途中で歌や物語を交換した。',causes:['文化的な往来'],culture:4,weight:s=>s.culture>40?5:2},
 {kind:'fishing_ban',tag:'社会',title:'川の一部で漁を休む決まりができる',body:'魚が減ったとの声を受け、季節ごとの禁漁が試された。',causes:['資源利用の調整'],cohesion:3,weight:()=>3},
 {kind:'apprentice',tag:'知恵',title:'職人たちが弟子を集める',body:'道具の扱い方を教える場ができ、技術が一族の外へ伝わった。',causes:['技能の継承'],knowledge:4,weight:s=>s.knowledge>38?6:2},
 {kind:'storyteller',tag:'文化',title:'旅する語り部が集落を訪れる',body:'遠くの話と土地の昔話が混じり、誰も由来を知らない物語が生まれた。',causes:['口承文化の交流'],culture:4,weight:()=>4},
 {kind:'landslide',tag:'自然',title:'丘の斜面が崩れる',body:'夜半に土砂が流れ、小道がふさがれた。人々は迂回路を探した。',causes:['斜面の不安定化'],food:-3,weight:()=>2},
 {kind:'abandon',tag:'人々',title:'遠い村で灯りが消える',body:'かつて人の住んだ場所が使われなくなり、草が道を覆った。',causes:['地域ごとの人口移動'],cohesion:-2,weight:s=>s.population>15000?5:2},
 {kind:'artisan',tag:'暮らし',title:'布の染め方が変わる',body:'新しい色の布が祭りに現れ、やがて普段着にも使われた。',causes:['工芸と習慣の変化'],culture:3,weight:s=>s.exchange>30?5:2},
 {kind:'ferry',tag:'交流',title:'渡し舟が定期的に出るようになる',body:'川向こうへの移動が日常になり、両岸のことばが似てきた。',causes:['水路交通の定着'],exchange:4,weight:()=>4},
];
for(const e of everydayVariants){rules.push({kind:e.kind,tag:e.tag,weight:e.weight,apply:s=>{for(const k of ['food','cohesion','culture','exchange','knowledge'] as const){const n=e[k];if(n!==undefined)bump(s,k,n);}return [e.title,e.body,e.causes];}});}
rules.push(...turningPoints);
function generateDecision(s:CivilizationState,r:SeededRng){let index=r.int(0,decisionTemplates.length-1);if(index===s.lastDecisionId)index=(index+1+r.int(0,decisionTemplates.length-2))%decisionTemplates.length;s.lastDecisionId=index;const t=decisionTemplates[index]!;s.pending={id:`choice-${s.year}`,year:s.year,question:t.question,context:`世界暦${s.year}年。${s.name}は${s.homeland}で暮らしている。どの道も、未来を約束するものではない。`,options:t.options};}
export function choose(s:CivilizationState,index:number,source:'manual'|'auto'='manual',land?:ReviewLandProgression){if(!s.pending)throw Error('No choice pending');const option=s.pending.options[index];if(!option)throw Error('Invalid choice'); migrateCivilization(s);
 const review=s.pending.review;if(review&&!land?.eventPolicyInternal?.decisions)throw Error('A review branch needs its review policy');
 const observeIndicators=land?.eventPolicyInternal?.observeIndicators;
 indicatorTap=observeIndicators?{source:'decision',changes:[]}:undefined;
 for(const [key,val] of Object.entries(option.impacts))bump(s,key as Dimension,val!);
 if(observeIndicators&&indicatorTap){const changes=Object.freeze(indicatorTap.changes);indicatorTap=undefined;observeIndicators(Object.freeze({kind:'choice',year:s.year,changes}));}
 indicatorTap=undefined;
 if(review){
  // Issue #40 D2b: the same action is processed the same way whoever chose it; only the record of the chooser differs.
  s.decisions.push({year:s.year,label:option.label,templateId:review.templateId,actionId:review.actionIds[index]!,chooser:source==='auto'?'people':'observer'});
  entry(s,'選択',option.label,option.consequence,[source==='auto'?'人々の判断に委ねられた選択':'観察者が選んだ一度きりの分岐'],true,review.sources.length?[...review.sources]:undefined);
 }else{s.decisions.push({year:s.year,label:option.label});entry(s,'選択',option.label,option.consequence,[source==='auto'?'偶然に委ねられた選択':'観察者が選んだ一度きりの分岐'],true);}
 const label=option.label;linkReformation=land?.eventPolicyInternal?.institutions?.links==='i3';const keep=land?.eventPolicyInternal?.memory?.unchanged==='skip';
 if(/蓄え|共同で分かち合う/.test(label))remember(s,'granary',18,`世界暦${s.year}年の選択から備蓄を共有する習慣が深まった。`,keep);
 if(/水路|橋|堤|再建/.test(label))remember(s,'waterworks',18,'共同作業の経験が次の世代へ伝わった。',keep);
 if(/記録|正本|両方を残す/.test(label))remember(s,'archive',16,'異なる記憶を残すという判断が伝承された。',keep);
 if(/迎え入れ|共に暮らす/.test(label))remember(s,'migration',25,'移住者を迎え入れた経験が地域の習慣になった。',keep);
 if(/交易|遠くの村/.test(label))remember(s,'trade_network',15,'遠方への往来が次世代まで続いた。',keep);
 if(/看病/.test(label))remember(s,'care',15,'病人を助けた記憶が残った。',keep);linkReformation=false;s.pending=null;finishYear(s,land);return s;}
export function step(s:CivilizationState,land?:ReviewLandProgression){migrateCivilization(s);indicatorTap=undefined;if(s.pending)return s;const rng=new SeededRng(s.rngState);s.year++;
 const policy=land?.eventPolicyInternal;if(policy!==undefined)checkEventPolicyInternal(policy);
 // Issue #40 D4a: the review-only support, read from the state confirmed at the end of the previous year (nothing of this
 // year has changed it yet); no RNG. The inputs are also read for an observer alone (to measure the base). Production
 // passes no policy: nothing here runs.
 const indicators=policy?.indicators,supportIn=indicators||policy?.observeIndicators?supportInputs(s):null,support:{exchange?:number;knowledge?:number;culture?:number;legacy?:ReturnType<typeof supportsOf>['legacy']}=indicators&&supportIn?{...supportsOf(supportIn,indicators)}:{};
 // Issue #40 D4c-3 (review-only): the carriers and the supports of exchange and knowledge, from the same confirmed state
 const institutions=policy?.institutions,institutionIn=institutions||policy?.observeIndicators?institutionInputsD4c3(s):null;
 let knowledgeParts:ReturnType<typeof supportsD4c3>['knowledgeParts']|undefined;
 if(institutions&&indicators&&supportIn&&institutionIn){const d=supportsD4c3(supportIn,institutionIn,indicators,institutions);support.exchange=d.exchange;support.knowledge=d.knowledge;knowledgeParts=d.knowledgeParts;}
 const ageing:AgeingDetail[]|undefined=policy?.observeIndicators?[]:undefined;
 // Issue #40 D4c-3 stage C (observer only): the districts' strain and recovery counters confirmed at the end of last year
 const societyIn=policy?.observeIndicators&&s.society?Object.freeze({strain:s.society.sites.map(x=>x.strain),recovery:s.society.sites.map(x=>x.recovery),split:s.society.sites.map(x=>!!x.splitId)}):undefined;
 linkReformation=institutions?.links==='i3';
 // Issue #40 D4b: the districts' coverage and stores confirmed in the year before (review-only population setting)
 const population=policy?.population,coverageBefore=population&&s.economy?s.economy.districts.map(d=>d.coverage.at(-1)):undefined;
 // Issue #40 D4c-1 (review-only H2): the same supply read from the last confirmed year only, the food moving 30% a year
 const hardshipSetting=policy?.hardship,h2=hardshipSetting?.foodResponse==='h2';
 const supply=population?.foodFromSupply&&s.economy?supplyFoodTarget(s.economy.districts.map(d=>h2?d.coverage.slice(-1):d.coverage),s.observation!.people.slice(0,3),s.economy.districts.map(d=>d.reserve)):null;
 if(policy?.observeIndicators)indicatorTap={source:'annual',changes:[]};
 const rain=(rng.next()+rng.next()+rng.next())/3;const scarcity=rain<.29?1:0;s.drought=scarcity?s.drought+1:Math.max(0,s.drought-1);s.epidemic=Math.max(0,s.epidemic-1);
 ageLegacies(s,rng,support.legacy,institutions?{setting:institutions,carriers:institutionIn?.carriers??null}:undefined,ageing);
 const reserve=legacyStrength(s,'granary')/100;
 const waterways=legacyStrength(s,'waterworks')/100;
 const trade=legacyStrength(s,'trade_network')/100;
 const care=legacyStrength(s,'care')/100;
 const carrying=14000+s.knowledge*560+s.exchange*220+waterways*5500+trade*2500;const pressure=clamp((s.population-carrying)/Math.max(1,carrying),0,2); // the terms are named once (the same operations in the same order as one expression) so that a review copy of the
 // engine that patches one of them (D1b) finds it exactly once, and the D4b observer reads the same values
 const rainFood=(rain-.5)*9*(1-waterways*.26),knowledgeFood=(s.knowledge-35)*.025,pressureFood=pressure*2.6;
 const foodDrift=rainFood + knowledgeFood - pressureFood - .12 + waterways*.18 + reserve*(s.food<40?.28:0);
 // Issue #40 D4b: P3 moves the food toward the supply's target; P1 drops the pressure term (unless kept for analysis)
 const foodStep=population?.foodFromSupply?(supply?(h2?.3:.1)*(supply.target-s.food):0):population&&!population.keepPressureFood?foodDrift+pressureFood:foodDrift;
 {const before=s.food;s.food=clamp(s.food+foodStep,0,100);tapChange('annual','food',foodStep,before,s.food);}
 const g=(s.food-51)/4600 + .001 - pressure*.004 - (s.epidemic>0?.0012:0);
 // Issue #40 D4b: the terms of the year's food and population change, for a review-only observer (read only)
 const annualTerms=indicatorTap?Object.freeze({carrying,pressure,rain:rainFood,knowledge:knowledgeFood,pressureFood:-pressureFood,rest:foodDrift-rainFood-knowledgeFood+pressureFood,growth:clamp(g,-.025,.012),populationBefore:s.population}):undefined;
 let districtTerms:{coverage:readonly (number|undefined)[];growth:readonly number[];before:readonly number[];after:readonly number[];floorAdded:number;supply:typeof supply}|undefined;
 if(population){
  // P1: each district from its own coverage of the year before; the civilization is their sum (D4b §7.1)
  const people=s.observation!.people,before=people.slice(0,3),growth=before.map((_,i)=>districtGrowth(coverageBefore?.[i],population,s.epidemic>0));
  for(let i=0;i<3;i++)people[i]=grown(people[i]!,growth[i]!,population.lossRounding);
  const floorAdded=applyFloor(people,3);s.population=populationTotal(people);
  // D4b-2 final review Q2: a district emptied by its own decline (not by a move) is recorded as such
  if(population.districts)for(let i=0;i<3;i++)if(before[i]!>0&&people[i]===0)vacateByDecline(s,i,before[i]!,'growth');
  if(indicatorTap)districtTerms={coverage:coverageBefore??[],growth,before,after:people.slice(0,3),floorAdded,supply};
 }else setPopulation(s,Math.max(60,Math.round(s.population*(1+clamp(g,-.025,.012)))));
 {const before=s.cohesion,d=hardshipSetting?cohesionChangeD4c1(s,hardshipSetting):(s.food<30?-.25:.035)-(s.population>50000?.035:0);s.cohesion=clamp(s.cohesion+d,0,100);tapChange('annual','cohesion',d,before,s.cohesion);}
 // Issue #40 D4a (Human review Q4): a setting without the archive's bonus keeps the same single draw against .018.
 if(rng.next()<.018+(indicators&&!indicators.archiveBonus?0:legacyStrength(s,'archive')/5000)){const before=s.knowledge;s.knowledge=clamp(s.knowledge+.55,0,100);tapChange('annual','knowledge',.55,before,s.knowledge);}
 if(rng.next()<.016){const before=s.exchange;s.exchange=clamp(s.exchange+.4,0,100);tapChange('annual','exchange',.4,before,s.exchange);}
 // Issue #40 D4a: above its support an indicator falls by r × (value − support), once a year, here; no RNG.
 if(indicators)for(const k of ['exchange','knowledge','culture'] as const){const sup=support[k];if(sup===undefined)continue;
  const fall=indicators.rate*Math.max(0,s[k]-sup);if(fall>0){const before=s[k];s[k]=clamp(s[k]-fall,0,100);tapChange('support',k,-fall,before,s[k]);}}
 // A hazard is sampled conditionally; this is an explicitly illustrative fiction, not empirical calibration.
 // Issue #40 D2a: a review-only event policy (never passed by production) changes only the eligible candidates and the
 // yearly probability; the RNG draws stay the same. Without it, this is production's draw unchanged.
 const facts=policy?.facts(s),probability=policy?policy.drawProbability(s):(s.year<30?.12:.19);
 if(policy&&!(probability>=0&&probability<=1))throw Error('event policy: draw probability out of range');
 const receipt=policy?.observeDraw?{year:s.year,probability,inputs:{food:s.food,cohesion:s.cohesion,drought:s.drought,epidemic:s.epidemic},facts:facts!,drawn:false,candidates:0,selected:null as string|null,burden:(hardshipSetting||population?burdenOf(s)?.B??0:undefined) as number|undefined,w1:undefined as {burden:number;shareBefore:number;shareAfter:number;selectedWithout:string|null}|undefined,weights:undefined as readonly CandidateWeight[]|undefined,weightMs:undefined as number|undefined,selectedWithout:undefined as string|null|undefined}:undefined;
 if(rng.next()<probability){
  const candidates=policy?rules.filter(rule=>policy.eligible(rule.kind,facts!)):rules;
  const eligible=candidates.map(rule=>({rule,weight:(turningPoints.includes(rule)&&s.lastKind[rule.kind]!==undefined?0:rule.weight(s))*(s.year-(s.lastKind[rule.kind]??-100)>55?1:0.015)})).filter(x=>x.weight>0);
  // Issue #40 D3e stage 3A: a review-only weight policy scales the weights of the eligible pool (never lifts a 0);
  // the draw below stays one rng.next(). Production passes no policy.
  const unweighted=eligible.map(x=>x.weight);
  const weighted=policy?.weights?.factors(s,eligible.map(x=>({kind:x.rule.kind,weight:x.weight})),kind=>policy.eligible(kind,facts!));
  if(weighted){if(weighted.factors.length!==eligible.length)throw Error('event policy: weight factors');weighted.factors.forEach((f,i)=>{if(!(f>0&&Number.isFinite(f)))throw Error('event policy: invalid weight factor');eligible[i]!.weight*=f;});}
  // Issue #40 D4c-1 (review-only W1): the crisis candidates' relative weights × (1 + 2B); the probability is unchanged
  const beforeW1=eligible.map(x=>x.weight),burden=hardshipSetting?.weights==='w1'?burdenOf(s)?.B??0:null;
  if(burden!==null)eligible.forEach(x=>{x.weight*=w1Factor(x.rule.kind,burden);});
  const pick=(weights:readonly number[],value:number)=>{const sum=weights.reduce((a,w)=>a+w,0);let draw=value*sum;const i=weights.findIndex(w=>(draw-=w)<=0);return eligible[i<0?eligible.length-1:i]?.rule;};
  const value=rng.next(),selected=pick(eligible.map(x=>x.weight),value);
  if(receipt){receipt.drawn=true;receipt.candidates=eligible.length;receipt.selected=selected?.kind??null;
   // the same draw on the same pool, in the same order, without the weights (audit only: no draw, no write)
   if(weighted){receipt.weights=weighted.report;receipt.weightMs=weighted.ms;receipt.selectedWithout=pick(unweighted,value)?.kind??null;}
   if(burden!==null){const sum=(w:readonly number[])=>w.reduce((a,b)=>a+b,0),share=(w:readonly number[])=>eligible.reduce((a,x,i)=>a+(W1_KINDS.includes(x.rule.kind)?w[i]!:0),0)/Math.max(1e-12,sum(w));
    receipt.w1={burden,shareBefore:share(beforeW1),shareAfter:share(eligible.map(x=>x.weight)),selectedWithout:pick(beforeW1,value)?.kind??null};}}
  if(selected){
   const beforePopulation=s.population;const beforeFood=s.food,peopleBefore=population&&!population.famineEffect&&selected.kind==='famine'?[...s.observation!.people]:undefined;
   if(indicatorTap)indicatorTap.source='event:'+selected.kind;
   const [title,body,causes]=selected.apply(s,rng);
   // Shared practices moderate some crises, without guaranteeing a good outcome.
   if(['famine','drought','flood'].includes(selected.kind)){const before=s.food,d=(beforeFood-s.food)*reserve*.35;s.food=clamp(s.food+d,0,100);if(d)tapChange('event:'+selected.kind,'food',d,before,s.food);}
   if(['disease','famine'].includes(selected.kind))setPopulation(s,Math.round(s.population+(beforePopulation-s.population)*(selected.kind==='disease'?care*.40:reserve*.18)));
   // Issue #40 D4b (cause analysis, Human review Q4): famine drawn and recorded, without its loss of people
   if(peopleBefore){s.observation!.people.splice(0,peopleBefore.length,...peopleBefore);s.population=populationTotal(s.observation!.people);}
   if(['trade','arrival'].includes(selected.kind)&&trade>.35)bump(s,'culture',2);
   s.lastKind[selected.kind]=s.year;entry(s,selected.tag,title,body,causes,selected.important,undefined,selected.kind);
   recordLegacy(s,selected.kind,title);
  }
 }
 if(receipt)policy!.observeDraw!(Object.freeze({...receipt,inputs:Object.freeze(receipt.inputs)}));
 // Prompt about once a century, no more than 1 in 85 years.
 if(policy?.decisions){
  // Issue #40 D2b: a branch only for a confirmed issue (no yearly lottery); the people's own choice is drawn once, now.
  const proposal=proposeReviewDecision(s);
  if(proposal){const t=decisionTemplates[proposal.templateIndex]!,e=DECISION_CATALOG[proposal.templateIndex]!,base=autonomousWeights(s,proposal.templateIndex);
   // Issue #40 D3e stage 3B: a review-only choice weight policy scales the weights of the actions; the choice is still
   // one rng.next(), drawn now. Production passes no policy.
   const weighted=policy.choiceWeights?.factors(s,e.templateId,e.actionIds,base);
   if(weighted&&(weighted.factors.length!==base.length||weighted.factors.some(f=>!(f>0&&Number.isFinite(f)))))throw Error('event policy: invalid choice weight factor');
   const weights=weighted?base.map((w,i)=>w*weighted.factors[i]!):base,value=rng.next(),autonomousIndex=weightedIndex(value,weights);
   // Issue #40 D4c-5 (observer only): every review policy with branches may observe the choice; without B the factors are 1.
   // indexWithout: the same draw without the experience factors; indexWithoutInstitutions: without the institutions' weights.
   if(policy.observeChoice){const factors=weighted?weighted.factors:base.map(()=>1);
    // B off: what B would have given here (the same confirmed state, the same draw); read only, for the receipt
    const shadow=!weighted&&policy.shadowChoiceWeights?policy.shadowChoiceWeights.factors(s,e.templateId,e.actionIds,base):undefined;
    policy.observeChoice(Object.freeze({year:s.year,templateId:e.templateId,actionIds:Object.freeze([...e.actionIds]),base:Object.freeze([...base]),factors:Object.freeze([...factors]),
    weights:Object.freeze([...weights]),draw:value,autonomousIndex,indexWithout:weightedIndex(value,base),indexWithoutInstitutions:weightedIndex(value,factors),
    report:Object.freeze(weighted?weighted.report:[]),ms:weighted?weighted.ms:0,
    ...(shadow?{shadowB:Object.freeze({factors:Object.freeze([...shadow.factors]),report:Object.freeze(shadow.report),index:weightedIndex(value,base.map((w,i)=>w*shadow.factors[i]!))})}:{})}));}
   s.lastDecisionId=proposal.templateIndex;
   s.pending={id:`choice-${s.year}`,year:s.year,question:t.question,context:`世界暦${s.year}年。${s.name}は${s.homeland}で暮らしている。どの道も、未来を約束するものではない。`,options:t.options,
    review:{ruleId:DECISION_POLICY_D2B_ID,templateId:e.templateId,actionIds:[...e.actionIds],sources:[...proposal.facts.sources],evidence:[...proposal.facts.evidence],weights,autonomousIndex}};}
 }else{
 const last=s.decisions.length?s.decisions[s.decisions.length-1]!.year:0;
 if(s.year>=60&&s.year-last>=85&&rng.next()<.012)generateDecision(s,rng);
 }
 if(policy?.observeIndicators&&indicatorTap){const changes=Object.freeze(indicatorTap.changes);indicatorTap=undefined;
  policy.observeIndicators(Object.freeze({kind:'year',year:s.year,inputs:supportIn?Object.freeze(supportIn):null,supports:Object.freeze(support),changes,
   ...(ageing?{ageing:Object.freeze(ageing)}:{}),...(societyIn?{society:societyIn}:{}),...(institutionIn?{institutionInputs:institutionIn}:{}),...(knowledgeParts?{knowledgeParts}:{}),...(annualTerms?{annual:annualTerms}:{}),...(districtTerms?{districts:Object.freeze(districtTerms)}:{})}));}
 indicatorTap=undefined;linkReformation=false;
 if(!s.pending)finishYear(s,land);s.rngState=rng.state;return s;
}
export function advance(s:CivilizationState,years:number,land?:ReviewLandProgression){if(!Number.isInteger(years)||years<0||years>10000)throw Error('Invalid years');for(let i=0;i<years&&!s.pending;i++)step(s,land);return s;}
/** Issue #40 D2a: the kinds of the yearly event draw (read-only; used to check that every kind has a requirement). */
export function civilizationEventKindsInternal():readonly string[]{return rules.map(rule=>rule.kind);}
export function clone(s:CivilizationState):CivilizationState{return JSON.parse(JSON.stringify(s)) as CivilizationState;}
