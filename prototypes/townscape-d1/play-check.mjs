// Issue #122: 実際のゲーム画面で、新しい世界を始めて進め、川辺の街並みが育つかを確かめる（手動の確認用）。
// node prototypes/townscape-d1/play-check.mjs [steps=40]
// 進めるたびに川辺の説明と画面を記録し、最後に記録ファイルへ書き出して開き直し、同じ年の絵が同じかを比べる。
import {writeFile,mkdir} from 'node:fs/promises';import {spawn} from 'node:child_process';import {once} from 'node:events';
const {chromium}=await import('playwright');const PORT=process.env.PORT??'5414',STEPS=Number(process.argv[2]??40);
const OUT='artifacts/townscape-d1/play';await mkdir(OUT,{recursive:true});
const server=spawn(process.execPath,['scripts/serve.mjs'],{env:{...process.env,PORT},stdio:['ignore','pipe','inherit']});await once(server.stdout,'data');
const browser=await chromium.launch({executablePath:'/opt/pw-browsers/chromium'});
const errors=[];
const shot=async(page,name)=>{const url=await page.evaluate(()=>{const c=document.getElementById('scene'),u=document.createElement('canvas');u.width=640;u.height=360;const x=u.getContext('2d');x.imageSmoothingEnabled=false;x.drawImage(c,0,0,640,360);return u.toDataURL('image/png');});
 await writeFile(`${OUT}/${name}.png`,Buffer.from(url.split(',')[1],'base64'));};
const pixels=page=>page.evaluate(()=>Array.from(document.getElementById('scene').getContext('2d').getImageData(0,0,320,180).data).join(','));
try{
 const page=await browser.newPage({viewport:{width:1100,height:900},reducedMotion:'reduce',acceptDownloads:true});
 page.on('pageerror',e=>errors.push(e.message));
 await page.goto(`http://127.0.0.1:${PORT}/index.html`);await page.waitForSelector('#step:not([disabled])',{timeout:120000});
 const log=[];
 for(let i=0;i<=STEPS;i++){
  if(i){const year=await page.locator('#year').textContent();await page.click('#step');
   // a step ends at the next year, or at a choice (then the first option is taken)
   await page.waitForFunction(y=>!document.getElementById('choice').hidden||document.getElementById('year').textContent!==y&&!document.getElementById('step').disabled,year,{timeout:120000});
   if(await page.locator('#choice').isVisible()){await page.locator('#choice button').first().click();await page.waitForSelector('#step:not([disabled])',{timeout:120000});}}
  const info=await page.evaluate(()=>({year:document.getElementById('year').textContent,town:document.getElementById('site-streetscape').textContent}));
  log.push(info);if(i%5===0){await shot(page,`step-${String(i).padStart(3,'0')}`);console.log(JSON.stringify(info));}
 }
 // save to a file and open it again: the same year draws the same
 const before=await pixels(page),year=await page.locator('#year').textContent();
 const [dl]=await Promise.all([page.waitForEvent('download'),page.click('#export')]);const file=`${OUT}/world.txt`;await dl.saveAs(file);
 const page2=await browser.newPage({viewport:{width:1100,height:900},reducedMotion:'reduce'});page2.on('pageerror',e=>errors.push(e.message));
 await page2.goto(`http://127.0.0.1:${PORT}/index.html`);await page2.waitForFunction(()=>!document.getElementById('import').disabled,null,{timeout:120000});
 await page2.setInputFiles('#import-file',file);
 await page2.waitForFunction(()=>document.getElementById('feedback').textContent.includes('記録ファイルを開きました'),null,{timeout:120000});
 const after=await pixels(page2),year2=await page2.locator('#year').textContent();
 console.log(JSON.stringify({steps:STEPS,year,year2,sameAfterReopen:before===after,pageErrors:errors}));
 await writeFile(`${OUT}/log.json`,JSON.stringify(log,null,1));
}finally{await browser.close();server.kill();}
process.exit(errors.length?1:0);
