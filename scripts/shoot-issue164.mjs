// Issue #164 (D5-3b-0 §6): the confirmed landscapes of the coast inlet in the D4a comparison model (seed 147, setting x),
// drawn by that model's own renderer (drawWorldSession of the tag issue40-d4-final) in the 320x180 observation window.
// Years: 4263 (before the first reuse), 4264 (first reuse), 4781 / 4782 (the hall coast-inlet-3 rebuilt two storeys
// high), 4827 (the last confirmed year). 4828 was never confirmed, so it has no landscape.
//   OLD=<built checkout of issue40-d4-final> node scripts/shoot-issue164.mjs   -> artifacts/issue164/landscape-<year>.png
// D5-3b-2: the same checkout with the production fix applied can be drawn past 4828:
//   OLD=<patched checkout> YEARS=4263,4264,...,4828,4829 OUT_DIR=artifacts/issue164/b2 node scripts/shoot-issue164.mjs
import {spawn} from 'node:child_process';import {once} from 'node:events';import {writeFile,mkdir} from 'node:fs/promises';import path from 'node:path';
import {chromium} from 'playwright';
const OLD=path.resolve(process.env.OLD??'');if(!process.env.OLD)throw Error('set OLD');
const PORT=process.env.PORT??'5441',POLICY='hardship-linked+decisions-d2b+episodes-all-d3e+indicators-d4a-x',YEARS=(process.env.YEARS??'4263,4264,4781,4782,4827').split(',').map(Number);
const OUT_DIR=process.env.OUT_DIR??'artifacts/issue164';
await mkdir(OUT_DIR,{recursive:true});
const server=spawn(process.execPath,['scripts/serve.mjs'],{cwd:OLD,env:{...process.env,PORT},stdio:['ignore','pipe','inherit']});await once(server.stdout,'data');
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH??'/opt/pw-browsers/chromium'});
try{
 const page=await browser.newPage();page.setDefaultTimeout(1800000);
 await page.route('**/__issue164__',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><meta charset="utf-8"><title>issue164</title>'}));
 await page.goto(`http://127.0.0.1:${PORT}/__issue164__`);
 const shots=await page.evaluate(async({POLICY,YEARS})=>{
  const R=await import('/story/review-save-d2b.js'),S=await import('/story/world-session.js');
  let w=await R.createReviewWorld(147,POLICY);const out={};
  for(const y of YEARS){w=await R.advanceReviewWorld(w,y-w.terrain.review.state.year,'automatic');
   const c=document.createElement('canvas');S.drawWorldSession(c,S.architectureProductionSession(w),y,2);
   out[y]={year:w.terrain.review.state.year,width:c.width,height:c.height,url:c.toDataURL('image/png')};}
  return out;},{POLICY,YEARS});
 for(const [y,s] of Object.entries(shots)){if(s.year!==Number(y))throw Error('year '+y+' reached '+s.year);
  await writeFile(`${OUT_DIR}/landscape-${y}.png`,Buffer.from(s.url.split(',')[1],'base64'));console.log(y,s.width+'x'+s.height);}
}finally{await browser.close();server.kill();}
