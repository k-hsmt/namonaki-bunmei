/**
 * Issue #40 D5-2a S1: the irrigation sources of a v5/v6 generated world save (the old save module's restore). Moved
 * unchanged from sources-v1.ts so that the sources read from a world (the v11 reader's path) do not load the old save
 * module.
 */
import {restoreGeneratedWorld,type GeneratedWorldSave} from '../story/world-save.js';
import {freezeReview} from './wire-v1.js';
import {irrigationSourcesFromWorld} from './sources-v1.js';
export function irrigationSources(base:GeneratedWorldSave){
 return irrigationSourcesFromWorld(freezeReview(restoreGeneratedWorld(base)));
}
