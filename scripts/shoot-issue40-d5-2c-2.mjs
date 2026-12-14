// Issue #40 D5-2c-2 (instructions §8): production screens before and after the display wording, on the same worlds,
// records and years, at a PC and a phone width. The page is the production build of ROOT (default: this checkout);
// "before" is a checkout of the commit before the change (ffb1928, same src/ as 23d8a55), built there.
// The worlds are the v11 saves recorded before the change (tests/fixtures/issue40-d5-2c-v11), put into the browser slot.
// Usage: npm run build && LABEL=after node scripts/shoot-issue40-d5-2c-2.mjs
//        (cd <before checkout> && npm run build) && ROOT=<before checkout> LABEL=before node scripts/shoot-issue40-d5-2c-2.mjs
// Output: artifacts/issue40-d5-2c-2-screens/<LABEL>/<case>-<pc|phone>.png and shots.json (case, file, record, year, commit).
import {spawn,execSync} from 'node:child_process';import {once} from 'node:events';import {readFile,writeFile,mkdir} from 'node:fs/promises';import path from 'node:path';
import {chromium} from 'playwright';
const ROOT=path.resolve(process.env.ROOT??'.'),LABEL=process.env.LABEL??'after',PORT=process.env.PORT??'5393';
const OUT=`artifacts/issue40-d5-2c-2-screens/${LABEL}`;await mkdir(OUT,{recursive:true});
const commit=execSync('git rev-parse --short HEAD',{cwd:ROOT}).toString().trim();
const fixture=name=>readFile(`tests/fixtures/issue40-d5-2c-v11/${name}.txt`,'utf8');
const server=spawn(process.execPath,['scripts/serve.mjs'],{cwd:ROOT,env:{...process.env,PORT},stdio:['ignore','pipe','inherit']});await once(server.stdout,'data');process.on('exit',()=>server.kill());
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH??'/opt/pw-browsers/chromium'});
const VIEWPORTS={pc:{width:1280,height:900},phone:{width:390,height:844}};
const SITES=['川辺','丘陵','入り江'];
const shots=[];
async function open(name,vp){
 const page=await browser.newPage({viewport:VIEWPORTS[vp],reducedMotion:'reduce',deviceScaleFactor:1});
 await page.addInitScript(t=>{if(!sessionStorage.getItem('s')){sessionStorage.setItem('s','1');localStorage.setItem('namonaki-story-v11',t);}},await fixture(name));
 await page.goto(`http://127.0.0.1:${PORT}/`);await page.waitForFunction(()=>!document.getElementById('save').disabled,null,{timeout:300000});return page;
}
async function goTo(page,id){
 if(!await page.locator(`#timeline li[data-record="${id}"]`).count())await page.click('#toggle-all');
 await page.click(`#timeline li[data-record="${id}"]`);await page.waitForTimeout(250);
}
const year=page=>page.evaluate(()=>Number(document.getElementById('rewind-label').textContent.split('/')[0].replace(/\D/g,'')));
async function shoot(page,el,c,vp,extra={}){
 const file=`${c.id}-${vp}.png`,loc=page.locator(el).first();
 // element screenshots: the page scrolls the element into view, also for the fixed E1 panel; the parts shown are what a reader sees
 await loc.scrollIntoViewIfNeeded();
 await loc.screenshot({path:`${OUT}/${file}`});
 shots.push({case:c.id,title:c.title,viewport:vp,file,world:c.world,seed:3,record:c.record??null,year:await year(page),site:c.site??null,commit,label:LABEL,synthetic:false,...extra});
}
const cases=[
 {id:'01-chronicle',title:'年代記',world:'seed3-3000',record:'347-103',run:async(p,c,vp)=>{await goTo(p,c.record);
  await p.evaluate(id=>document.querySelector(`#timeline li[data-record="${id}"]`).scrollIntoView({block:'center'}),c.record);
  const box=await p.locator(`#timeline li[data-record="${c.record}"]`).boundingBox(),t=await p.locator('#timeline').boundingBox();
  // bounding boxes are relative to the viewport; a full-page clip takes page coordinates, so add the page scroll
  const sy=await p.evaluate(()=>scrollY),y=Math.max(t.y,box.y-260);
  await p.screenshot({path:`${OUT}/${c.id}-${vp}.png`,fullPage:true,clip:{x:t.x,y:y+sy,width:t.width,height:Math.min(560,t.y+t.height-y)}});
  shots.push({case:c.id,title:c.title,viewport:vp,file:`${c.id}-${vp}.png`,world:c.world,seed:3,record:c.record,year:await year(p),site:null,commit,label:LABEL,synthetic:false});}},
 {id:'02-shortage',title:'不足の記録',world:'seed3-3000',record:'363-111'},
 {id:'03-use-increase',title:'住宅街区の利用の増加',world:'seed3-3000',record:'347-103'},
 {id:'04-vacant-reuse',title:'空き家だった住宅街区への居住',world:'seed3-3000',record:'407-148'},
 {id:'05-scale-up',title:'暮らしの規模の拡大',world:'seed3-3000',record:'355-107'},
 {id:'06-scale-down',title:'暮らしの規模の縮小',world:'seed3-3000',record:'742-314'},
 {id:'07-migration',title:'不足の期間中の記録を引用する移住（原因と引用の分離）',world:'seed3-3000',record:'320-89'},
 {id:'08-policy',title:'選択の後の方針の記録',world:'seed3-3000',record:'345-100'},
 {id:'09-e1-sparse',title:'E1（引用の少ない連なり）',world:'seed3-3000',record:'381-119',e1:true},
 {id:'10-e1-series',title:'E1（複数の連なり）',world:'seed3-3000',record:'1081-460',e1:true},
 {id:'11-inspect',title:'「調べる」の住宅の履歴（現在）',world:'seed3-3000',site:1,run:async(p,c,vp)=>{await inspectBlock(p);await shoot(p,'#inspector',c,vp,{block:'hill-residential-00001'});}},
 {id:'12-e1-period',title:'E1（意味のある長い期間。「調べる」から現在の年で開く）',world:'seed3-3000',site:1,run:async(p,c,vp)=>{await inspectBlock(p);
  const entry=p.locator('#inspector-history [data-e1-entry]').first();c.record=await entry.getAttribute('data-e1-entry');await entry.click();await p.waitForSelector('#e1-panel[open]');
  await shoot(p,'#e1-panel',c,vp,{entry:c.record});await p.keyboard.press('Escape');}},
 {id:'13-pending',title:'分かれ道（問いと選択肢）',world:'seed3-pending',run:async(p,c,vp)=>{await shoot(p,'.chapter-body',c,vp);}},
 {id:'14-past',title:'過去観測（10,000年の世界で、同じ記録・同じ年を見る。03 と同じ表示になること）',world:'seed3-10000',record:'347-103'},
 {id:'15-world-10000',title:'10,000年の世界（現在の記録と年代記）',world:'seed3-10000',run:async(p,c,vp)=>{await shoot(p,'.chapter-body',c,vp);}},
];
async function inspectBlock(p){
 await p.evaluate(()=>document.getElementById('return-now')?.click());
 if(await p.locator('#inspector').isHidden())await p.click('#inspect-toggle');
 await p.selectOption('#site-select','1');await p.evaluate(()=>{document.getElementById('inspector-records').open=true;});
 await p.locator('#inspector-visible button, #inspector-hidden button',{hasText:'丘陵の住宅街区（60年建設）'}).first().click();await p.waitForTimeout(200);
}
for(const vp of Object.keys(VIEWPORTS)){
 const pages=new Map();
 for(const c of cases){
  let p=pages.get(c.world);if(!p){p=await open(c.world,vp);pages.set(c.world,p);}
  if(c.run){await c.run(p,c,vp);continue;}
  await p.evaluate(()=>{if(document.getElementById('inspector')&&!document.getElementById('inspector').hidden)document.getElementById('inspect-toggle').click();});
  await goTo(p,c.record);
  if(c.e1){await p.click(`[data-e1-entry="card:${c.record}"]`);await p.waitForSelector('#e1-panel[open]');await shoot(p,'#e1-panel',c,vp);await p.keyboard.press('Escape');}
  else await shoot(p,'.chapter-body',c,vp);
 }
 for(const p of pages.values())await p.close();
}
await writeFile(`${OUT}/shots.json`,JSON.stringify({label:LABEL,commit,root:path.relative(process.cwd(),ROOT)||'.',shots},null,1));
await browser.close();server.kill();console.log(LABEL,commit,shots.length,'shots');
