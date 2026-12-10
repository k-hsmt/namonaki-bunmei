/**
 * Issue #40 D5-2a: opens a v11 save text the way the production UI does, through the reader modules only (the slot frame
 * and the v11 reader). It loads no generation module and no earlier save module (tests/reader-isolation-d5-2a.test.mjs).
 */
import {openWorldSaveText} from '../../dist/story/production-storage.js';
import {restoreWorldSaveV11} from '../../dist/story/world-save-v11.js';
export const readText=async text=>restoreWorldSaveV11(await openWorldSaveText(text));
