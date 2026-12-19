// 景観設計 D0 モックアップの実行器: node prototypes/landscape-d0/run.mjs <scenes.js> [world-id]
import {readFile,writeFile,mkdir,cp} from 'node:fs/promises';import {spawn} from 'node:child_process';import {once} from 'node:events';
const {chromium}=await import('playwright');const PORT=process.env.PORT??'5412';
const SCENES=process.argv[2],ID=process.argv[3]??'L1_temperate_forest-19',OUT='artifacts/landscape-d0';
await mkdir('dist/proto',{recursive:true});await mkdir(OUT,{recursive:true});
await cp(`artifacts/issue40-d5-4/gallery/saves/${ID}.txt`,'dist/proto/world.txt');
await cp('prototypes/landscape-d0/mock.js','dist/proto/mock.js');await cp(SCENES,'dist/proto/scenes.js');
await writeFile('dist/proto/blank.html','<!doctype html><meta charset=utf-8><body></body>');
const server=spawn(process.execPath,['scripts/serve.mjs'],{env:{...process.env,PORT},stdio:['ignore','pipe','inherit']});await once(server.stdout,'data');
const browser=await chromium.launch({executablePath:'/opt/pw-browsers/chromium'});const page=await browser.newPage();page.on('pageerror',e=>console.error('pageerror',e.message));page.on('console',m=>console.log('page:',m.text()));
try{
 await page.goto(`http://127.0.0.1:${PORT}/proto/blank.html`);
 const shots=await page.evaluate(async()=>{const m=await import('/proto/mock.js'),s=await import('/proto/scenes.js?'+Date.now());const env=await m.load('/proto/world.txt');
  const out=[];for(const sc of await s.scenes(m,env)){const cv=m.upscale(sc.canvas,sc.scale??4);out.push({name:sc.name,url:cv.toDataURL('image/png'),info:sc.info??null});}return out;});
 for(const s of shots){await writeFile(`${OUT}/${s.name}.png`,Buffer.from(s.url.split(',')[1],'base64'));console.log(s.name,s.info?JSON.stringify(s.info):'');}
}finally{await browser.close();server.kill();}
process.exit(0);
