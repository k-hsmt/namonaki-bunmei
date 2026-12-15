// Issue #40 D5-3c-1 (docs/issue40-d5-3c-design.md §S3, instruction §7.1): what moving data to a Web Worker and back costs,
// in Chromium, for the v11 slot strings. A throw-away echo worker (Blob URL) receives and returns
//   string — the stored slot string (what a worker would read from),
//   packet — the decoded save packet as an object (structured clone),
//   result — a small result object (what a checking worker would return).
// Each is posted REPS times; the round trip and the main thread's own time in postMessage (sync) are recorded. Read-only.
//   node scripts/perf-issue40-d5-3c-transfer.mjs NAME=FILE ...  [REPS=10]
// Output: artifacts/issue40-d5-3c/transfer.json
import {spawn,execSync} from 'node:child_process';import {once} from 'node:events';import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {chromium} from 'playwright';
const PORT=process.env.PORT??'5463',REPS=Number(process.env.REPS??10);
const server=spawn(process.execPath,['scripts/serve.mjs'],{env:{...process.env,PORT},stdio:['ignore','pipe','inherit']});await once(server.stdout,'data');process.on('exit',()=>server.kill());
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH??'/opt/pw-browsers/chromium'});
const rows=[];
for(const arg of process.argv.slice(2)){const [name,file]=arg.split('=');const stored=await readFile(file,'utf8');
 const page=await browser.newPage();await page.route('**/transfer-harness',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><title>t</title>'}));
 await page.goto(`http://127.0.0.1:${PORT}/transfer-harness`);
 const r=await page.evaluate(async([stored,REPS])=>{
  const {decodeWorldSaveText}=await import('/story/world-save-envelope.js');const t0=performance.now();const {text}=await decodeWorldSaveText(stored);const decodeMs=performance.now()-t0;
  const t1=performance.now();const packet=JSON.parse(text);const parseMs=performance.now()-t1;
  const w=new Worker(URL.createObjectURL(new Blob(['onmessage=e=>postMessage(e.data)'],{type:'text/javascript'})));
  const trip=v=>new Promise(res=>{const s=performance.now();w.onmessage=()=>res({total:performance.now()-s,sync});w.postMessage(v);const sync=performance.now()-s;});
  const med=a=>{const s=[...a].sort((x,y)=>x-y);return +s[Math.floor(s.length/2)].toFixed(2);};
  const out={storedChars:stored.length,textChars:text.length,decodeMs:+decodeMs.toFixed(1),parseMs:+parseMs.toFixed(1)};
  for(const [k,v] of [['string',stored],['text',text],['packet',packet],['result',{ok:true,id:1,hash:'0'.repeat(64)}]]){await trip(v);const a=[],s=[];for(let i=0;i<REPS;i++){const x=await trip(v);a.push(x.total);s.push(x.sync);}out[k]={roundTripMedian:med(a),roundTripMax:+Math.max(...a).toFixed(2),postSyncMedian:med(s)};}
  w.terminate();return out;},[stored,REPS]);
 rows.push({name,file,...r});console.error(name,JSON.stringify(r));await page.close();}
await mkdir('artifacts/issue40-d5-3c',{recursive:true});
await writeFile('artifacts/issue40-d5-3c/transfer.json',JSON.stringify({chromium:browser.version(),commit:execSync('git rev-parse --short HEAD').toString().trim(),reps:REPS,rows},null,1));
await browser.close();process.exit(0);
