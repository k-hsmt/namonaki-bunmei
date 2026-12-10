/**
 * Issue #40 D5-3a (docs/issue40-d5-design.md §20.3, §21): world save v11, the save of a civilization-rule-v2 world.
 *
 * One packet (no nested v10 → v9 → v8 packets). It is a state save, not a replay: it carries the confirmed state, the
 * history the readers need, the RNG states and a pending choice. Its parts keep the shapes the existing proofs read
 * (the terrain production world's wire, checked by verifyTerrainEvolutionInternal, and the architecture interaction).
 *
 *   {format:'namonaki-world-save', version:11, schemaVersion:1, civilizationRule:'civilization-rule-v2',
 *    world:{…the terrain production world's wire without format/version/schemaVersion…},
 *    interaction:{…the architecture interaction ledger…},
 *    derivedHashes:{rule:'derived-sha256-canonical-v1', climate, flora, architecture},
 *    payloadHash}
 *
 * Rebuilt on load, never stored: the climate (from the seed), the initial local flora (from the seed, the climate and
 * the initial terrain) and the architecture ledger (from the terrain world and the interaction). `derivedHashes` holds
 * a SHA-256 of each rebuilt value as it was when saved; a different rebuild (a changed rebuild rule) is refused. A hash
 * cannot give the former value back: it only detects a change.
 *
 * Hashes: SHA-256 of the canonical JSON (terrainRevisionCanonical: keys sorted, JSON numbers, no undefined) of the
 * value's JSON form. payloadHash covers every other field of the packet (derivedHashes included).
 */
import {CIVILIZATION_RULE_V2_READER,CIVILIZATION_RULE_V2_ID} from './civilization-rule-id.js';
import {reviewProductivity} from './land-productivity.js';
import {validateCivilizationV2State} from './civilization-state-v2.js';
import {DECISION_CATALOG,weightedIndex} from './civilization-decision-catalog.js';
import {siteNames} from './society-names.js';
import {worldSaveV11PacketsInternal,knownWorldSaveV11} from './world-save-v11-registry.js';
import {assertJsonWire,wireObject,sameWire} from './generated-state-review.js';
import {terrainRevisionHash,terrainRevisionCanonical} from '../terrain/terrain-revision-wire-v1.js';
import {terrainProductionWireInternal} from '../terrain/terrain-production-wire-v1.js';
import {terrainProductionMaxBytes} from '../terrain/terrain-production-contract-v1.js';
import {verifyTerrainEvolutionInternal} from '../terrain/terrain-evolution-proof-internal.js';
import {terrainProductionProfile} from '../terrain/terrain-profile-internal.js';
import {ownTerrainProductionWorldInternal} from '../terrain/terrain-production-owned-internal.js';
import type {TerrainProductionWorld} from '../terrain/terrain-production-types-v1.js';
import {knownArchitectureWorld,restoreArchitectureWorldInternal,type ArchitectureProductionWorld} from '../architecture/production-v1.js';
import type {InteractionLedger} from '../architecture/interaction-v1.js';
import {worldClimate,worldFlora} from '../climate/climate-world-v1.js';

import {WORLD_SAVE_V11_KEY} from './save-slot-keys.js';
export {WORLD_SAVE_V11_KEY};
export const WORLD_SAVE_V11_MAX_BYTES=terrainProductionMaxBytes;
export const DERIVED_HASH_RULE='derived-sha256-canonical-v1' as const;
type WorldBody=Omit<ReturnType<typeof terrainProductionWireInternal>,'format'|'version'|'schemaVersion'>;
export interface DerivedHashes {readonly rule:typeof DERIVED_HASH_RULE;readonly climate:string;readonly flora:string;readonly architecture:string}
export interface WorldSaveV11 {
 readonly format:'namonaki-world-save';readonly version:11;readonly schemaVersion:1;
 readonly civilizationRule:typeof CIVILIZATION_RULE_V2_ID;
 readonly world:WorldBody;readonly interaction:InteractionLedger;readonly derivedHashes:DerivedHashes;readonly payloadHash:string;
}
/** The packet exceeds the 16MiB save limit. Nothing is written; the history is never shortened to fit. */
export class WorldSaveTooLargeError extends Error {constructor(bytes:number){super(`World save v11 is ${bytes} bytes (limit 16MiB)`);this.name='WorldSaveTooLargeError';}}
/** A save that names another civilization rule. */
export class UnknownCivilizationRuleError extends Error {constructor(rule:unknown){super(`World save v11 of an unknown civilization rule (${String(rule)})`);this.name='UnknownCivilizationRuleError';}}

const fail=(message:string):never=>{throw Error('Invalid v11 world: '+message);};
const hex=(v:unknown):v is string=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v);
const wire=<T>(v:T):T=>JSON.parse(JSON.stringify(v)) as T;
const deepFreeze=<T>(o:T):T=>{if(o&&typeof o==='object'&&!Object.isFrozen(o)){Object.values(o).forEach(deepFreeze);Object.freeze(o);}return o;};
const bytesOf=(text:string)=>new TextEncoder().encode(text).length;
const packets=worldSaveV11PacketsInternal;
const KEYS=['format','version','schemaVersion','civilizationRule','world','interaction','derivedHashes','payloadHash'];
const BODY=['initialTerrain','progressionPolicy','rendererId','landHistory','state','vegetation','environment','irrigation','economicCoupling','terrainHistory','terrainDevelopment'];

/** The hash of a value as the save commits to it (its JSON form, canonical). */
export const canonicalHashInternal=(value:unknown)=>terrainRevisionHash(wire(value));
/** The rebuilt values' hashes of a world (§21.2). */
export async function derivedHashesOf(world:ArchitectureProductionWorld):Promise<DerivedHashes>{
 knownArchitectureWorld(world);
 return {rule:DERIVED_HASH_RULE,climate:await canonicalHashInternal(worldClimate(world)),flora:await canonicalHashInternal(worldFlora(world)),architecture:await canonicalHashInternal(world.architecture)};
}
const contentOf=(d:Record<string,unknown>)=>{const {payloadHash:_,...content}=d;return content;};

/** Writes the v11 packet of a production world. Refuses a world that is not civilization-rule-v2's. */
export async function prepareWorldSaveV11(world:ArchitectureProductionWorld):Promise<WorldSaveV11>{
 knownArchitectureWorld(world);
 const state=world.terrain.review.state;
 if(state.year>0&&state.episodes===undefined)throw Error('A world confirmed under the former civilization rule cannot be saved as v11');
 const {format:_,version:__,schemaVersion:___,...body}=terrainProductionWireInternal(world.terrain);
 const content=wire({format:'namonaki-world-save',version:11,schemaVersion:1,civilizationRule:CIVILIZATION_RULE_V2_ID,world:body,interaction:world.architecture.interaction,derivedHashes:await derivedHashesOf(world)});
 const packet={...content,payloadHash:await terrainRevisionHash(content)} as WorldSaveV11;
 const bytes=bytesOf(JSON.stringify(packet));if(bytes>WORLD_SAVE_V11_MAX_BYTES)throw new WorldSaveTooLargeError(bytes);
 packets.set(deepFreeze(packet),world);return packet;
}

/**
 * Reads a v11 packet (a JSON value). Every check runs on the value given; only a packet this module itself prepared
 * or validated (the same object) is returned as it is. Throws on the first problem; nothing is inferred.
 */
export async function validateWorldSaveV11(raw:unknown):Promise<WorldSaveV11>{
 if(raw&&typeof raw==='object'&&packets.has(raw))return raw as WorldSaveV11;
 return readWorldSaveV11(raw);
}
/** The same reader, never trusting an already validated object (used before a save is written). */
export async function readWorldSaveV11(raw:unknown):Promise<WorldSaveV11>{
 assertJsonWire(raw);
 const text=JSON.stringify(raw);if(bytesOf(text)>WORLD_SAVE_V11_MAX_BYTES)throw new WorldSaveTooLargeError(bytesOf(text));
 const d=wireObject(JSON.parse(text),KEYS);
 if(d.format!=='namonaki-world-save'||d.version!==11||d.schemaVersion!==1)fail('unknown contract');
 if(d.civilizationRule!==CIVILIZATION_RULE_V2_ID)throw new UnknownCivilizationRuleError(d.civilizationRule);
 const derived=wireObject(d.derivedHashes,['rule','climate','flora','architecture']);
 if(derived.rule!==DERIVED_HASH_RULE||![derived.climate,derived.flora,derived.architecture].every(hex))fail('unknown derived hashes');
 if(!hex(d.payloadHash)||await terrainRevisionHash(contentOf(d))!==d.payloadHash)fail('payload commitment does not match');
 // The world: the terrain production proof with the civilization-rule-v2 state reader.
 const body=wireObject(d.world,BODY,['environmentAppearance']),{terrainHistory,terrainDevelopment,...parts}=body;
 const proved=await verifyTerrainEvolutionInternal({format:'namonaki-world-save',schemaVersion:1,...parts},terrainHistory,terrainDevelopment,terrainProductionProfile,{readState:validateCivilizationV2State,choiceProtocol:'civilization-rule-v2',
  economy:review=>({...reviewProductivity(CIVILIZATION_RULE_V2_READER.population,review,CIVILIZATION_RULE_V2_READER.climateDeviation),siteNames}),
  choices:{catalog:template=>DECISION_CATALOG[template]??fail('Unknown decision template'),weightedIndex}});
 const terrain=ownTerrainProductionWorldInternal(proved as TerrainProductionWorld);
 const world=restoreArchitectureWorldInternal(terrain,deepFreeze(structuredClone(d.interaction)) as InteractionLedger);
 // The rebuilt values must be the ones that were saved.
 const rebuilt=await derivedHashesOf(world);
 for(const key of ['climate','flora','architecture'] as const)if(rebuilt[key]!==derived[key])fail(`the rebuilt ${key} differs from the saved world`);
 const packet=deepFreeze(d as unknown as WorldSaveV11);packets.set(packet,world);return packet;
}
export function restoreWorldSaveV11(packet:WorldSaveV11):ArchitectureProductionWorld {return packets.get(packet)??fail('use a validated v11 packet');}
export {knownWorldSaveV11};

/**
 * Compares a restored world with the world it was saved from: the save's content (state, RNG, history, pending choice,
 * regional economy, terrain, environment) and the rebuilt parts (architecture ledger, climate, flora). Throws with the
 * first differing part.
 */
export async function compareRestoredWorldInternal(original:ArchitectureProductionWorld,restored:ArchitectureProductionWorld):Promise<void>{
 knownArchitectureWorld(original);knownArchitectureWorld(restored);
 const a=original.terrain,b=restored.terrain;
 const parts:readonly [string,unknown,unknown][]=[
  ['state',a.review.state,b.review.state],['economicCoupling',a.economicCoupling,b.economicCoupling],['terrainHistory',a.terrainHistory,b.terrainHistory],
  ['terrainDevelopment',a.terrainDevelopment,b.terrainDevelopment],['environment',a.environment,b.environment],['vegetation',a.vegetation,b.vegetation],
  ['irrigation',a.irrigation,b.irrigation],['wire',terrainProductionWireInternal(a),terrainProductionWireInternal(b)],
  ['architecture',original.architecture,restored.architecture],['climate',worldClimate(original),worldClimate(restored)],['flora',worldFlora(original),worldFlora(restored)],
 ];
 for(const [name,x,y] of parts)if(terrainRevisionCanonical(wire(x??null))!==terrainRevisionCanonical(wire(y??null)))throw Error(`The restored world differs from the saved one (${name})`);
 if(!sameWire(wire(a.review.state.pending),wire(b.review.state.pending)))throw Error('The restored world differs from the saved one (pending)');
}
