/**
 * Issue #40 D5-3a: the v11 packets this page prepared or read, with their worlds. Kept apart from the v11 reader so the
 * common save module can recognize a v11 packet without loading the civilization rule (older readers stay isolated).
 */
import type {WorldSaveV11,restoreWorldSaveV11} from './world-save-v11.js';
export const worldSaveV11PacketsInternal=new WeakMap<object,ReturnType<typeof restoreWorldSaveV11>>();
export function knownWorldSaveV11(raw:unknown):raw is WorldSaveV11 {return !!raw&&typeof raw==='object'&&worldSaveV11PacketsInternal.has(raw);}
