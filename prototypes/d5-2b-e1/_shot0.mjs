import {spawn} from 'node:child_process';import {once} from 'node:events';import {chromium} from 'playwright';
import {slotText} from './world-cache.mjs';
process.chdir('/home/user/namonaki-bunmei');
const text=await slotText(4,3000);const server=spawn(process.execPath,['scripts/serve.mjs'],{env:{...process.env,PORT:'5360'},stdio:['ignore','pipe','inherit']});await once(server.stdout,'data');
const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
for(const [name,opt] of [['pc',{viewport:{width:1280,height:900}}],['phone',{viewport:{width:390,height:844},isMobile:true,deviceScaleFactor:2}]]){
 const p=await b.newPage({...opt,reducedMotion:'reduce'});await p.addInitScript(t=>{if(!sessionStorage.getItem('s')){sessionStorage.setItem('s','1');localStorage.setItem('namonaki-story-v11',t);}},text);
 await p.goto('http://127.0.0.1:5360/');await p.waitForFunction(()=>!document.getElementById('save').disabled,{timeout:120000});
 await p.screenshot({path:`/tmp/claude-0/-home-user-namonaki-bunmei/4b460d4e-886b-5131-b0be-1b08563a265c/scratchpad/cur-${name}.png`,fullPage:true});await p.close();}
await b.close();server.kill();
