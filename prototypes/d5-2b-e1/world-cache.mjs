// Prototype helper: the v11 slot text of a world (seed, years 'automatic'), cached under artifacts/d5-2b-e1/worlds.
import {mkdir,readFile,writeFile} from 'node:fs/promises';import {existsSync} from 'node:fs';
import {createCivilizationV2World,advanceCivilizationV2World} from '../../dist/story/civilization-rule-v2.js';
import {prepareCheckedWorldSave} from '../../dist/story/production-storage.js';
export async function slotText(seed,years){
 const f=`artifacts/d5-2b-e1/worlds/${seed}-${years}.txt`;if(existsSync(f))return readFile(f,'utf8');
 const w=await advanceCivilizationV2World(await createCivilizationV2World(seed),years,'automatic');const c=await prepareCheckedWorldSave(w);
 if(!c.stored)throw Error('world too large for the slot');await mkdir('artifacts/d5-2b-e1/worlds',{recursive:true});await writeFile(f,c.stored);return c.stored;
}
