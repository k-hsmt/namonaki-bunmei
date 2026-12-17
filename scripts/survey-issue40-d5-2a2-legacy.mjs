// Issue #40 D5-2a-2 (docs/issue40-d5-design.md §27): which top-level declarations of src/ are reached from the current
// entries, and which tests/scripts use declarations that are not. Read only; it does not build or run anything.
// Usage: node scripts/survey-issue40-d5-2a2-legacy.mjs OUT.json [COVERAGE...]
// COVERAGE: NODE_V8_COVERAGE directories of current runs, or the JSON of scripts/survey-issue40-d5-2a-coverage.mjs
// (browser). With them, every reached function declaration is also marked as executed or not by those runs: a reached
// but never executed function is a candidate dead branch (for example an old session kind behind a dispatch), to be
// read by hand; coverage proves execution, never the absence of a path that the runs did not take.
// Method (stated so a later comparison uses the same one):
// - A "unit" is one top-level statement of a src/*.ts file. An edge A->B exists when an identifier inside A resolves
//   (through import aliases and re-exports, with the TypeScript checker) to a declaration whose top-level statement is B.
//   Property accesses on a module value (e.g. `(await import('./x.js')).f`) resolve the same way, so dynamic imports count.
// - Edges are "runtime" unless every reference sits inside a type position; a "type" edge keeps a declaration needed
//   to compile but not to run. Reachability below follows both kinds and reports which kind first reached a unit.
// - When a unit is reached at runtime its module is loaded, so that module's side-effect statements are reached too.
// - Roots: every unit of main.ts and music-entry.ts (the production page), every export of the E1 modules (kept for
//   D5-2b), and the exports used by the current regression audits (references A/B/C, D1a-v2, the v11 save baseline)
//   and their helpers. Tests are not roots: whether a test is current is what the survey classifies.
import ts from 'typescript';import {readFileSync,writeFileSync,readdirSync,existsSync} from 'node:fs';import {dirname,join,relative,resolve} from 'node:path';import {fileURLToPath} from 'node:url';
const ROOT=fileURLToPath(new URL('..',import.meta.url)),SRC=join(ROOT,'src');
const out=process.argv[2];if(!out)throw Error('Usage: OUT.json');
const cfg=ts.getParsedCommandLineOfConfigFile(join(ROOT,'tsconfig.json'),{},{...ts.sys,onUnRecoverableConfigFileDiagnostic:d=>{throw Error(String(d.messageText));}});
const program=ts.createProgram(cfg.fileNames,cfg.options),checker=program.getTypeChecker();
const files=program.getSourceFiles().filter(f=>f.fileName.startsWith(SRC)&&!f.isDeclarationFile);
const rel=f=>relative(SRC,f).replaceAll('\\','/');
const units=[],unitOf=new Map(),fileUnits=new Map();
const declNames=s=>{const n=[];
 if((ts.isFunctionDeclaration(s)||ts.isClassDeclaration(s)||ts.isInterfaceDeclaration(s)||ts.isTypeAliasDeclaration(s)||ts.isEnumDeclaration(s)||ts.isModuleDeclaration(s))&&s.name)n.push(s.name.text);
 if(ts.isVariableStatement(s))for(const d of s.declarationList.declarations){const walk=b=>{if(ts.isIdentifier(b))n.push(b.text);else for(const e of b.elements)if(!ts.isOmittedExpression(e))walk(e.name);};walk(d.name);}
 return n;};
const kindOf=s=>ts.isImportDeclaration(s)||ts.isImportEqualsDeclaration(s)?'import':ts.isExportDeclaration(s)?'reexport':declNames(s).length?'decl':'init';
for(const sf of files){const list=[];for(const s of sf.statements){const u={id:units.length,file:rel(sf.fileName),names:declNames(s),kind:kindOf(s),node:s,line:sf.getLineAndCharacterOfPosition(s.getStart()).line+1,exported:!!(ts.getCombinedModifierFlags(s.kind===ts.SyntaxKind.VariableStatement?s.declarationList.declarations[0]:s)&ts.ModifierFlags.Export)};units.push(u);unitOf.set(s,u);list.push(u);}fileUnits.set(rel(sf.fileName),list);}
const topOf=n=>{while(n&&n.parent&&!ts.isSourceFile(n.parent))n=n.parent;return n&&unitOf.get(n);};
const resolveSym=s=>{let k=0;while(s&&(s.flags&ts.SymbolFlags.Alias)&&k++<20){try{s=checker.getAliasedSymbol(s);}catch{break;}}return s;};
const inType=n=>{for(let p=n.parent;p&&!ts.isSourceFile(p);p=p.parent){if(ts.isTypeNode(p)||ts.isInterfaceDeclaration(p)||ts.isTypeAliasDeclaration(p))return true;if(ts.isExpressionWithTypeArguments(p)&&p.parent&&ts.isHeritageClause(p.parent)&&p.parent.token===ts.SyntaxKind.ImplementsKeyword)return true;if(ts.isStatement(p)||ts.isExpression(p)&&!ts.isIdentifier(p))break;}return false;};
const edges=new Map();// id -> Map(targetId -> 'runtime'|'type')
const add=(a,b,k)=>{if(a===b)return;let m=edges.get(a);if(!m)edges.set(a,m=new Map());if(m.get(b)!=='runtime')m.set(b,k);};
for(const u of units){if(u.kind==='import')continue;
 const link=(sym,n)=>{// every declaration along the alias chain: a re-export statement in between is needed too
  const kind=u.kind==='reexport'?'runtime':inType(n)?'type':'runtime';let k=0;
  while(sym&&k++<20){for(const d of sym.declarations??[]){if(!d.getSourceFile().fileName.startsWith(SRC))continue;const t=topOf(d);if(t&&t.kind!=='import')add(u.id,t.id,kind);}
   if(!(sym.flags&ts.SymbolFlags.Alias))break;let next;try{next=checker.getImmediateAliasedSymbol(sym)??checker.getAliasedSymbol(sym);}catch{break;}if(next===sym)break;sym=next;}};
 const visit=n=>{
  // a destructured module value (`.then(({f})=>…)`, `const {f}=await import(…)`) names the module's export
  if(ts.isBindingElement(n)&&ts.isObjectBindingPattern(n.parent)){const key=n.propertyName??n.name;if(ts.isIdentifier(key)){const p=checker.getTypeAtLocation(n.parent).getProperty(key.text);if(p)link(p,n);}}
  if(ts.isShorthandPropertyAssignment(n))link(checker.getShorthandAssignmentValueSymbol(n),n.name);// `{f}` in an object literal uses the value f
  if(ts.isIdentifier(n)||ts.isPrivateIdentifier(n))link(checker.getSymbolAtLocation(n),n);ts.forEachChild(n,visit);};
 visit(u.node);}
// export name -> unit ids, per module (through re-exports)
const exportsOf=new Map();
const exportUnits=(file,name)=>{if(!exportsOf.has(file)){const sf=files.find(f=>rel(f.fileName)===file),m=new Map();const ms=sf&&checker.getSymbolAtLocation(sf);
  for(const e of ms?checker.getExportsOfModule(ms):[]){const ids=new Set();for(const d of resolveSym(e).declarations??[]){if(!d.getSourceFile().fileName.startsWith(SRC))continue;const t=topOf(d);if(t)ids.add(t.id);}m.set(e.name,[...ids]);}exportsOf.set(file,m);}
 return exportsOf.get(file).get(name);};
// imports in .mjs files (tests, scripts): named, namespace, destructured dynamic, and X.name uses of a namespace
const SRCDIRS=readdirSync(SRC,{withFileTypes:true}).filter(d=>d.isDirectory()).map(d=>d.name);
const modOf=spec=>{const m=spec.match(new RegExp(`(?:^|/)((?:${SRCDIRS.join('|')})/[\\w.-]+|main|music-entry|music)\\.js$`));if(!m)return null;const f=m[1]+'.ts';return existsSync(join(SRC,f))?f:null;};
function mjsUses(path){const t=readFileSync(path,'utf8'),uses=new Map(),addU=(f,n)=>{if(!uses.has(f))uses.set(f,new Set());uses.get(f).add(n);};
 const names=b=>b.split(',').map(x=>x.trim().split(/\s+as\s+|\s*:\s*/)[0].trim()).filter(x=>/^\w+$/.test(x));
 const str=`['"\`]([^'"\`]+\\.js)['"\`]`;
 for(const m of t.matchAll(new RegExp(`import\\s*\\{([^}]*)\\}\\s*from\\s*${str}`,'g'))){const f=modOf(m[2]);if(f)for(const n of names(m[1]))addU(f,n);}
 for(const m of t.matchAll(new RegExp(`\\{([^{}]*)\\}\\s*=\\s*await\\s+import\\(\\s*(?:\\w+\\s*\\+\\s*)?${str}\\s*\\)`,'g'))){const f=modOf(m[2]);if(f)for(const n of names(m[1]))addU(f,n);}
 const ns=[...t.matchAll(new RegExp(`import\\s*\\*\\s*as\\s*(\\w+)\\s*from\\s*${str}`,'g')),...t.matchAll(new RegExp(`(?:const|let|var)\\s+(\\w+)\\s*=\\s*await\\s+import\\(\\s*(?:\\w+\\s*\\+\\s*)?${str}\\s*\\)`,'g'))];
 for(const m of ns){const f=modOf(m[2]);if(!f)continue;let any=false;for(const u of t.matchAll(new RegExp(`\\b${m[1]}\\.(\\w+)`,'g'))){addU(f,u[1]);any=true;}if(!any)addU(f,'*');}
 // any other mention of a dist module (page.evaluate strings, route patterns): whole-module use, reported separately
 const loose=new Set();for(const m of t.matchAll(new RegExp(str,'g'))){const f=modOf(m[1]);if(f&&!uses.has(f))loose.add(f);}
 return {uses,loose:[...loose]};}
const listMjs=d=>existsSync(d)?readdirSync(d).filter(f=>f.endsWith('.mjs')).map(f=>join(d,f)):[];
const testFiles=[...listMjs(join(ROOT,'tests')),...listMjs(join(ROOT,'tests/browser')),...listMjs(join(ROOT,'tests/helpers')),...listMjs(join(ROOT,'tests/browser/helpers'))];
const scriptFiles=listMjs(join(ROOT,'scripts'));
// roots
const CURRENT_AUDITS=['scripts/audit-issue40-d5-reference.mjs','scripts/audit-issue40-d1a-v2.mjs','scripts/audit-issue40-d5-3a-save.mjs'];
const localImports=p=>[...readFileSync(p,'utf8').matchAll(/from\s*'(\.{1,2}\/[^']+\.mjs)'|import\(\s*'(\.{1,2}\/[^']+\.mjs)'\s*\)/g)].map(m=>resolve(dirname(p),m[1]??m[2]));
const auditClosure=new Set();{const st=CURRENT_AUDITS.map(f=>join(ROOT,f));while(st.length){const f=st.pop();if(auditClosure.has(f)||!existsSync(f))continue;auditClosure.add(f);st.push(...localImports(f));}}
const E1=['story/association-e1.ts','story/episode-phases-d3e-review.ts'];
const roots=new Map();// id -> reason
const root=(id,why)=>{if(!roots.has(id))roots.set(id,why);};
for(const f of ['main.ts','music-entry.ts'])for(const u of fileUnits.get(f)??[])if(u.kind!=='import')root(u.id,'production:'+f);
for(const f of E1)for(const u of fileUnits.get(f)??[])if(u.exported||u.kind==='reexport')root(u.id,'E1:'+f);
const unresolved=[];
for(const p of auditClosure){const {uses}=mjsUses(p);for(const [f,ns] of uses)for(const n of ns){if(n==='*'){for(const u of fileUnits.get(f))if(u.exported)root(u.id,'audit:'+relative(ROOT,p));continue;}const ids=exportUnits(f,n);if(!ids){unresolved.push([relative(ROOT,p),f,n]);continue;}for(const id of ids)root(id,'audit:'+relative(ROOT,p));}}
// reachability: runtime first, then type-only additions
const reach=new Map();// id -> 'runtime'|'type'
const run=(start,kind,followType)=>{const st=[...start];while(st.length){const id=st.pop();if(reach.has(id)&&(reach.get(id)==='runtime'||kind==='type'))continue;reach.set(id,kind);
  if(kind==='runtime')for(const u of fileUnits.get(units[id].file))if(u.kind==='init'&&!reach.has(u.id))st.push(u.id);
  for(const [t,k] of edges.get(id)??[])if(k==='runtime'||followType)st.push(t);}};
run([...roots.keys()],'runtime',false);
{const st=[];for(const id of reach.keys())for(const [t] of edges.get(id)??[])if(!reach.has(t))st.push(t);// declarations needed only to compile what is reached
 while(st.length){const id=st.pop();if(reach.has(id))continue;reach.set(id,'type');for(const [t] of edges.get(id)??[])if(!reach.has(t))st.push(t);}}
// which root group reaches each unit at runtime (production page, E1, current audits)
const groupReach=g=>{const seen=new Set(),st=[...roots].filter(([,w])=>w.startsWith(g)).map(([id])=>id);while(st.length){const id=st.pop();if(seen.has(id))continue;seen.add(id);for(const u of fileUnits.get(units[id].file))if(u.kind==='init')st.push(u.id);for(const [t,k] of edges.get(id)??[])if(k==='runtime')st.push(t);}return seen;};
const G={production:groupReach('production:'),e1:groupReach('E1:'),audit:groupReach('audit:')};
// per-file summary
const byFile={};
for(const [f,list] of fileUnits){const ds=list.filter(u=>u.kind==='decl'||u.kind==='init'||u.kind==='reexport');const r=ds.filter(u=>reach.get(u.id)==='runtime'),ty=ds.filter(u=>reach.get(u.id)==='type'),no=ds.filter(u=>!reach.has(u.id));
 byFile[f]={units:ds.length,runtime:r.length,typeOnly:ty.length,unreached:no.length,byProduction:ds.filter(u=>G.production.has(u.id)).length,byE1:ds.filter(u=>G.e1.has(u.id)).length,byAudit:ds.filter(u=>G.audit.has(u.id)).length,unreachedNames:no.map(u=>u.names.length?u.names.join('/'):`${u.kind}@${u.line}`),typeOnlyNames:ty.map(u=>u.names.join('/'))};}
const unreachedIds=new Set(units.filter(u=>(u.kind==='decl'||u.kind==='init'||u.kind==='reexport')&&!reach.has(u.id)).map(u=>u.id));
const classify=p=>{const {uses,loose}=mjsUses(p),legacy=[],current=[],unknown=[];
 for(const [f,ns] of uses)for(const n of ns){if(n==='*'){const un=(fileUnits.get(f)??[]).filter(u=>u.exported&&unreachedIds.has(u.id));(un.length?legacy:current).push(`${f}:*`);continue;}const ids=exportUnits(f,n);if(!ids||!ids.length){unknown.push(`${f}:${n}`);continue;}(ids.some(i=>unreachedIds.has(i))?legacy:current).push(`${f}:${n}`);}
 const looseLegacy=loose.filter(f=>byFile[f]&&byFile[f].runtime===0&&byFile[f].typeOnly===0);
 return {file:relative(ROOT,p),legacy:legacy.sort(),current:current.length,unknown,loose,looseLegacy};};
// runtime coverage: file (src-relative .ts) -> function names executed at least once
const executed=new Map(),covSources=[];
const mark=(file,name)=>{if(!executed.has(file))executed.set(file,new Set());executed.get(file).add(name);};
const distToSrc=url=>{const m=String(url).match(/\/(?:dist|releases\/[0-9a-f]+)\/(.+)\.js$/);return m&&existsSync(join(SRC,m[1]+'.ts'))?m[1]+'.ts':null;};
for(const c of process.argv.slice(3)){covSources.push(c);
 if(c.endsWith('.json')){const j=JSON.parse(readFileSync(c,'utf8'));for(const [k,v] of Object.entries(j)){if(k==='errors'||k==='done')continue;for(const [f,fns] of Object.entries(v)){const sf=distToSrc('/dist/'+f.replace(/^releases\/[0-9a-f]+\//,''));if(sf)for(const x of fns)mark(sf,x.split('×')[0]);}}continue;}
 for(const n of readdirSync(c).filter(n=>n.endsWith('.json'))){const j=JSON.parse(readFileSync(join(c,n),'utf8'));for(const r of j.result??[]){const sf=distToSrc(r.url);if(!sf)continue;for(const fn of r.functions)if(fn.functionName&&fn.ranges[0].count>0)mark(sf,fn.functionName);}}}
const fnUnit=u=>ts.isFunctionDeclaration(u.node)||ts.isVariableStatement(u.node)&&u.node.declarationList.declarations.some(d=>d.initializer&&(ts.isArrowFunction(d.initializer)||ts.isFunctionExpression(d.initializer)));
const reachedNotRun={};
if(covSources.length)for(const u of units)if(reach.get(u.id)==='runtime'&&fnUnit(u)&&!u.names.some(n=>executed.get(u.file)?.has(n)))(reachedNotRun[u.file]??=[]).push(u.names.join('/'));
const result={coverage:covSources.map(c=>relative(ROOT,c)),reachedNotRun,method:'see header of scripts/survey-issue40-d5-2a2-legacy.mjs',roots:{count:roots.size,auditScripts:[...auditClosure].map(p=>relative(ROOT,p)).sort(),unresolved},
 totals:{files:files.length,units:units.filter(u=>u.kind!=='import').length,runtime:[...reach.values()].filter(k=>k==='runtime').length,typeOnly:[...reach.values()].filter(k=>k==='type').length,unreached:unreachedIds.size},
 files:byFile,tests:testFiles.map(classify),scripts:scriptFiles.map(classify)};
writeFileSync(out,JSON.stringify(result,null,1));
const full=Object.entries(byFile).filter(([,v])=>v.runtime===0&&v.typeOnly===0).map(([f])=>f),part=Object.entries(byFile).filter(([,v])=>v.unreached&&(v.runtime||v.typeOnly)).map(([f,v])=>`${f}(${v.unreached}/${v.units})`);
console.log(JSON.stringify(result.totals));console.log('files with nothing reached',full.length);console.log('files partly unreached',part.length);
console.log('tests using unreached',result.tests.filter(t=>t.legacy.length||t.looseLegacy.length).length,'of',result.tests.length);console.log('scripts using unreached',result.scripts.filter(t=>t.legacy.length||t.looseLegacy.length).length,'of',result.scripts.length);
if(covSources.length)console.log('reached functions never executed by the coverage runs',Object.values(reachedNotRun).flat().length,'in',Object.keys(reachedNotRun).length,'files');
if(unresolved.length)console.log('unresolved audit imports',JSON.stringify(unresolved));
