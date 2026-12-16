/**
 * Issue #40 D5-3c-2d (design §15.5): the size of the R1 key the scene player keeps (one key, the latest shown) and the memory
 * held and allocated while it is made, for saved worlds. Node with --expose-gc; the key is built as SceneMotionPlayer.show()
 * builds it. Usage: node --expose-gc scripts/measure-issue40-d5-3c-r1-key.mjs NAME=save.json ...
 */
import {readFile} from 'node:fs/promises';
import {openWorldSaveText} from '../dist/story/production-storage.js';
import {restoreWorldSaveV11} from '../dist/story/world-save-v11.js';
import {architectureProductionSession,observeGeneratedWorldSession,worldStructurePainter} from '../dist/story/world-view.js';
import {sceneMotionVisualKey} from '../dist/scene/motion-frame.js';
import {lastObservedYear} from '../dist/story/civilization-state-read.js';
const used=()=>{globalThis.gc();globalThis.gc();return process.memoryUsage().heapUsed;};// --expose-gc
const rows=[];
for(const [name,file] of process.argv.slice(2).map(a=>a.split('='))){
 const world=architectureProductionSession(restoreWorldSaveV11(await openWorldSaveText(await readFile(file,'utf8'))));
 const year=lastObservedYear(world.state),painter=worldStructurePainter(world);
 for(const site of [0,1,2]){
  const observation=observeGeneratedWorldSession(world,year,site);
  const parts=()=>[sceneMotionVisualKey(observation)+(painter?.flora?(f=>JSON.stringify([f.views.map(v=>v?.stage??-1),f.season??null]))(painter.flora(observation)):''),null,painter?.faunaKey?.(observation)??'',painter?.layerKey?.(year)??''];
  parts();// warm
  const before=used();let peak;const t0=performance.now();
  const p=parts();const key=p[0]+p[2]+'\u0000'+p[3];const ms=performance.now()-t0;
  peak=process.memoryUsage().heapUsed-before;// allocated while making it (before collection; transient)
  // a key of Latin-1 characters only takes one byte a character in V8 (twoByte false); the held size after collection is
  // within the collector's noise here, so it is not reported
  rows.push({name,year,site,keyChars:key.length,twoByte:/[^\x00-\xff]/.test(key),layerKeyChars:p[3].length,allocatedBytes:peak,ms:Math.round(ms*10)/10});
  void key;
 }
}
console.table(rows);
