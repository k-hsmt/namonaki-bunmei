/**
 * Issue #40 D5-2a (docs/issue40-d5-design.md §25): the v11 save a browser test puts in the production slot.
 * `storedWorld(seed, years)` advances a current world automatically and returns the checked stored text (the slot value);
 * `fileWorld` returns the JSON file of the same world. `openInPage` is the page-side source that opens the slot through
 * the production reader (no earlier-version entry).
 */
import {createNewArchitectureWorld} from '../../../dist/story/new-world.js';
import {advanceArchitectureWorld} from '../../../dist/architecture/production-v1.js';
import {prepareCheckedWorldSave} from '../../../dist/story/production-storage.js';
export const V11_KEY='namonaki-story-v11';
const cache=new Map();
export async function checkedWorld(seed,years){
 const key=seed+':'+years;if(!cache.has(key))cache.set(key,(async()=>{const created=await createNewArchitectureWorld(seed);
  return prepareCheckedWorldSave(years?await advanceArchitectureWorld(created.architecture,years,'automatic'):created.architecture);})());
 return cache.get(key);
}
export const storedWorld=async(seed,years)=>{const c=await checkedWorld(seed,years);if(!c.stored)throw Error('world too large for the slot');return c.stored;};
export const fileWorld=async(seed,years)=>(await checkedWorld(seed,years)).file;
/** Evaluated in the page: the session opened from the v11 slot. */
export async function openInPage(){
 const {openWorldSaveText}=await import('/story/production-storage.js');const {restoreWorldSaveV11}=await import('/story/world-save-v11.js');
 const {architectureProductionSession}=await import('/story/world-view.js');
 return architectureProductionSession(restoreWorldSaveV11(await openWorldSaveText(localStorage.getItem('namonaki-story-v11'))));
}
