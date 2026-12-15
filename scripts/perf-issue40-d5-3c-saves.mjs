// Issue #40 D5-3c-0: the v11 slot strings the browser measurements open (production writer, checked like the save button).
//   node scripts/perf-issue40-d5-3c-saves.mjs SEED YEAR[,YEAR...]   -> artifacts/issue40-d5-3c/saves/<seed>-<year>.txt
// A world awaiting a choice is taken from the committed fixture tests/fixtures/issue40-d5-2c-v11/seed3-pending.txt.
import {writeFile,mkdir} from 'node:fs/promises';
const {createCivilizationV2World,advanceCivilizationV2World}=await import('../dist/story/civilization-rule-v2.js');
const {prepareCheckedWorldSave}=await import('../dist/story/production-storage.js');
const seed=Number(process.argv[2]),years=process.argv[3].split(',').map(Number),DIR='artifacts/issue40-d5-3c/saves';
await mkdir(DIR,{recursive:true});
let w=await createCivilizationV2World(seed),at=0;
for(const year of years){
 if(year>at)w=await advanceCivilizationV2World(w,year-at,'automatic');at=year;
 const c=await prepareCheckedWorldSave(w);if(!c.stored)throw Error('over 4 MiB');
 await writeFile(`${DIR}/${seed}-${year}.txt`,c.stored);
 console.log(seed,year,'records',w.terrain.review.state.history.length,'KiB',Math.round(Buffer.byteLength(c.stored)/1024));
}
