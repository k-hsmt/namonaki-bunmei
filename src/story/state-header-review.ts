/**
 * Issue #40 D5-2a (docs/issue40-d5-design.md §23.3 S1): the generated state's header check, a pure reader. It was in
 * story/legacy-terrain-save (the review-only v5 draft, which also advances the old engine); moved unchanged so the
 * state readers do not load the engine. Codes and messages are unchanged.
 */
export class LegacyDraftError extends Error {
 constructor(public readonly code:string,detail:string,options?:ErrorOptions){super(code+': '+detail,options);this.name='LegacyDraftError';}
}
export function failDraftInternal(code:string,detail:string):never{throw new LegacyDraftError(code,detail);}
function fail(code:string,detail:string):never{throw new LegacyDraftError(code,detail);}
export const isPlainObjectInternal=(x:unknown):x is Record<string,unknown>=>!!x&&typeof x==='object'&&!Array.isArray(x)&&[Object.prototype,null].includes(Object.getPrototypeOf(x));
const isObject:(x:unknown)=>x is Record<string,unknown>=isPlainObjectInternal;
export const isIntegerInternal=(x:unknown,min=0,max=Number.MAX_SAFE_INTEGER):x is number=>typeof x==='number'&&Number.isSafeInteger(x)&&x>=min&&x<=max;
const integer:(x:unknown,min?:number,max?:number)=>x is number=isIntegerInternal;
export function checkStateHeader(raw:unknown,versions:readonly number[]):asserts raw is Record<string,unknown>{
 if(!isObject(raw)||!versions.includes(raw.version as number)||typeof raw.version!=='number')fail('STATE_VERSION','numeric v2/v3/v4 required');
 if(!integer(raw.seed,0,0xffffffff)||!integer(raw.rngState,0,0xffffffff)||!integer(raw.year))fail('STATE_HEADER','seed/rng/year');
 for(const key of ['initialTerrain','terrain','placementPolicy','progressionPolicy','format'])if(Object.hasOwn(raw,key))fail('MIXED_STATE',key);
 for(const key of ['population','food','cohesion','knowledge','exchange','culture','drought','epidemic'])if(typeof raw[key]!=='number'||!Number.isFinite(raw[key]))fail('STATE_HEADER',key);
 for(const key of ['name','homeland','trait'])if(typeof raw[key]!=='string')fail('STATE_HEADER',key);
 if(!isObject(raw.lastKind)||Object.values(raw.lastKind).some(y=>!integer(y)||y>(raw.year as number)))fail('STATE_HEADER','lastKind');
 if(!Array.isArray(raw.history)||!Array.isArray(raw.samples)||!Array.isArray(raw.decisions))fail('STATE_HEADER','history/samples/decisions');
 for(const e of raw.history){
  if(!isObject(e)||!integer(e.year)||e.year>(raw.year as number)||!Array.isArray(e.causes)||e.causes.some(c=>typeof c!=='string'))fail('HISTORY','invalid entry');
  for(const key of ['id','tag','title','body'])if(typeof e[key]!=='string')fail('HISTORY',key);
 }
 for(const s of raw.samples)if(!isObject(s)||!integer(s.year)||s.year>(raw.year as number)||!integer(s.population))fail('HISTORY','invalid sample');
 for(const d of raw.decisions)if(!isObject(d)||!integer(d.year)||d.year>(raw.year as number)||typeof d.label!=='string')fail('HISTORY','invalid recorded choice');
 if(raw.pending!==null){
  const p=raw.pending;
  if(!isObject(p)||p.year!==raw.year||!Array.isArray(p.options)||p.options.length<1||p.options.length>32)fail('PENDING','invalid decision');
  for(const key of ['id','question','context'])if(typeof p[key]!=='string')fail('PENDING',key);
  for(const option of p.options){
   if(!isObject(option)||!isObject(option.impacts))fail('PENDING','invalid option');
   for(const key of ['label','description','consequence'])if(typeof option[key]!=='string')fail('PENDING',key);
   for(const [key,value] of Object.entries(option.impacts))if(!['population','food','cohesion','knowledge','exchange','culture'].includes(key)||typeof value!=='number'||!Number.isFinite(value))fail('PENDING','invalid impact');
  }
 }
 if(raw.version!==4&&Object.hasOwn(raw,'housing'))fail('MIXED_STATE','housing cannot be discarded by old-version migration');
 if(raw.version===2&&Object.hasOwn(raw,'observation'))fail('MIXED_STATE','v2 observation would be overwritten');
}
