/**
 * Issue #47 B2: the world's initial climate and local flora, pure functions of the world (the seed, and for the flora
 * also the climate and the initial terrain record). The v11 save stores and re-derives them (story/world-save-v11).
 * Issue #40 D5-2a-2: the v10 save (prepare/validate/restore) is removed; v10 saves are only exported raw or deleted.
 */
import type {ArchitectureProductionWorld} from '../architecture/production-v1.js';
import {generateClimateBaseline,type WorldClimateBaseline} from './initial-climate-v1.js';
import {createLocalFlora,type LocalFlora} from '../flora/local-flora-v1.js';

export function worldSeed(world:ArchitectureProductionWorld):number {return world.terrain.review.state.seed;}
/** The canonical climate of a world: regenerated from its seed, never stored separately in memory. */
export function worldClimate(world:ArchitectureProductionWorld):WorldClimateBaseline {return generateClimateBaseline(worldSeed(world));}
/** The initial terrain record (year 0, before any earthwork), the input of the local flora. */
const initialTerrain=(world:ArchitectureProductionWorld)=>world.terrain.review.terrain;
const floras=new WeakMap<object,LocalFlora>();
/** The canonical local flora of a world, cached per initial terrain record (it never changes for a world). */
export function worldFlora(world:ArchitectureProductionWorld):LocalFlora {
 const terrain=initialTerrain(world);let flora=floras.get(terrain);
 if(!flora){flora=createLocalFlora(worldSeed(world),worldClimate(world),terrain);if(Object.isFrozen(terrain))floras.set(terrain,flora);}
 return flora;
}
