// Issue #122: 実際のゲーム画面に保存済みの世界を開き、同じ川辺を複数の年で撮る（本番の街並み）。
// node prototypes/townscape-d1/shots.mjs [world-id] [years,comma] [label=town]
// D1〜D3 の試作は本番実装で削除した。過去の試作の画像は artifacts/townscape-d1/<id>/d1|d2|d3-*.png に残る。
import {writeFile,mkdir} from 'node:fs/promises';import {spawn} from 'node:child_process';import {once} from 'node:events';
const {chromium}=await import('playwright');const PORT=process.env.PORT??'5413';
const ID=process.argv[2]??'L1_temperate_forest-19',YEARS=(process.argv[3]??'30,300,1000,2000,3000,4500,6000,8000,9900').split(',').map(Number),MODE=process.argv[4]??'town';
const OUT=`artifacts/townscape-d1/${ID}`;await mkdir(OUT,{recursive:true});
const server=spawn(process.execPath,['scripts/serve.mjs'],{env:{...process.env,PORT},stdio:['ignore','pipe','inherit']});await once(server.stdout,'data');
const browser=await chromium.launch({executablePath:'/opt/pw-browsers/chromium'});const page=await browser.newPage({viewport:{width:1100,height:900}});
page.on('pageerror',e=>console.error('pageerror',e.message));
try{
 await page.goto(`http://127.0.0.1:${PORT}/index.html`);await page.waitForSelector('#step:not([disabled])');
 await page.evaluate(()=>{localStorage.setItem('namonaki-scene-motion-v1','off');});
 await page.setInputFiles('#import-file',`artifacts/issue40-d5-4/gallery/saves/${ID}.txt`);
 await page.waitForFunction(()=>Number(document.getElementById('rewind-year').max)>100,null,{timeout:60000});
 for(const y of YEARS){
  const t0=Date.now();
  await page.evaluate(y=>{const r=document.getElementById('rewind-year');r.value=String(y);r.dispatchEvent(new Event('input',{bubbles:true}));r.dispatchEvent(new Event('change',{bubbles:true}));},y);
  await page.waitForTimeout(300);
  const info=await page.evaluate(()=>({year:document.getElementById('scene-year').textContent,note:document.getElementById('site-streetscape').textContent,res:document.getElementById('site-residents').textContent}));
  const url=await page.evaluate(()=>{const c=document.getElementById('scene'),u=document.createElement('canvas');u.width=1280;u.height=720;const x=u.getContext('2d');x.imageSmoothingEnabled=false;x.drawImage(c,0,0,1280,720);return u.toDataURL('image/png');});
  await writeFile(`${OUT}/${MODE}-y${String(y).padStart(5,'0')}.png`,Buffer.from(url.split(',')[1],'base64'));
  console.log(y,JSON.stringify(info),(Date.now()-t0)+'ms');
 }
}finally{await browser.close();server.kill();}
process.exit(0);
