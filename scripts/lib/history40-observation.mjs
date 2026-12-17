/**
 * Issue #40 D3e stage 2: an independent check of the derived observation structure (review audit, tests).
 *
 * Written apart from story/episode-phases-d3e-review. Given a civilization, an observation year, and the phases and
 * links claimed for that year, it checks every claim against the confirmed transitions and the chronicle through that
 * year (and, when given, the economy captured each year), and that nothing is missing. Returns the problems.
 */
const OSC={food:new Set(['supply-relapsed','supply-recovering']),society:new Set(['burden-eased','burden-returned'])};
const END=new Set(['resolved','abandoned']);
const PLACES=['川辺','丘陵','入り江'];
const SPLIT=/^(川辺|丘陵|入り江)が別の寄り合いを持つ$/,REJOIN=/^(川辺|丘陵|入り江)が再び共同の寄り合いに加わる$/;
const OBJ={'building-damaged':1,'housing-damaged':1,'building-abandoned':1,'housing-ruined':1,'building-repaired':1,'housing-repaired':1,'building-reused':1};

/** The span label, written again from the episode's state. */
function label(kind,st,yearOf){
 switch(kind){
  case 'food':return st.response!=null?'responding':st.phase==='recovering'?'recovering':'unrecovered';
  case 'trade':return st.phase+(st.response!=null?'+response':'');
  case 'society':{const rejoinedSplits=new Set((st.rejoined??[]).map(id=>yearOf.rel(id)));return st.phase+((st.splits??[]).some(x=>!rejoinedSplits.has(x))?'+apart':'');}
  case 'recovery':{
   const os=Object.values(st.objects??{}),still=os.filter(o=>o.status==='damaged');
   if(still.length===0)return 'none-damaged';
   const latest=still.reduce((m,o)=>Math.max(m,yearOf.year(o.damage)),-Infinity);
   for(const o of os)if(o.status!=='damaged'&&yearOf.year(o.last)>latest)return 'awaiting-repair';
   return 'damage';}
 }
 return '?';
}

export function checkObservation(state,year,phases,links,captures=null){
 const problems=[],bad=m=>problems.push(m);
 const records=new Map(state.history.filter(r=>r.year<=year).map(r=>[r.id,r]));
 const yearOf={year:id=>records.get(id)?.year??Infinity,rel:id=>records.get(id)?.relatedIds?.[0]};
 // the episodes as observed in that year, from the transitions
 const eps=new Map();
 for(const t of state.episodes?.transitions??[]){if(t.year>year)continue;
  if(t.kind==='started')eps.set(t.episodeId,{id:t.episodeId,kind:t.episodeKind,start:t.year,end:null,status:'active',ts:[t]});
  else{const e=eps.get(t.episodeId);e.ts.push(t);if(END.has(t.kind)){e.end=t.year;e.status=t.kind;}}}
 const tById=new Map([...eps.values()].flatMap(e=>e.ts.map(t=>[t.id,t])));

 // phases: every transition in exactly one phase; boundaries open them, oscillations stay inside, the end closes
 const seen=new Map();
 for(const p of phases){
  const e=eps.get(p.episodeId);if(!e){bad(`phase of ${p.episodeId}: no such episode in ${year}`);continue;}
  if(p.kind!==e.kind)bad(`${p.episodeId}: phase kind`);
  if(p.from>year||p.to!==null&&p.to>year)bad(`${p.episodeId}@${p.from}: a phase beyond ${year}`);
  const open=tById.get(p.opening);
  if(!open||open.year!==p.from||p.transitions[0]!==p.opening)bad(`${p.episodeId}@${p.from}: the opening`);
  else if(OSC[e.kind]?.has(open.reason)&&e.ts[0]!==open)bad(`${p.episodeId}@${p.from}: opened by an oscillation`);
  let osc=0;
  p.transitions.forEach((id,k)=>{const t=tById.get(id);if(!t||t.episodeId!==p.episodeId){bad(`${p.episodeId}: transition ${id} is not its own`);return;}
   seen.set(id,(seen.get(id)??0)+1);
   if(k>0){if(END.has(t.kind)){if(k!==p.transitions.length-1||p.to!==t.year)bad(`${p.episodeId}: the end does not close the phase`);}
    else if(OSC[e.kind]?.has(t.reason))osc++;else bad(`${p.episodeId}: boundary ${id} inside a phase`);}});
  if(osc!==p.oscillations)bad(`${p.episodeId}@${p.from}: ${p.oscillations} oscillations claimed, ${osc} found`);
  const open_=p.transitions.map(id=>tById.get(id)).filter(t=>t&&!END.has(t.kind));
  if(p.spans.length!==open_.length)bad(`${p.episodeId}@${p.from}: spans`);
  p.spans.forEach((sp,k)=>{const t=open_[k];if(!t)return;
   if(sp.transition!==t.id||sp.from!==t.year)bad(`${p.episodeId}@${sp.from}: span not opened by its transition`);
   const want=label(e.kind,t.state,yearOf);if(sp.label!==want)bad(`${p.episodeId}@${sp.from}: label ${sp.label}, the state says ${want}`);
   const to=open_[k+1]?.year??p.to;if(sp.to!==to)bad(`${p.episodeId}@${sp.from}: span end`);});
  const lastT=e.ts.at(-1);if(p.to===null&&(e.end!==null||lastT&&!p.transitions.includes(lastT.id)))bad(`${p.episodeId}@${p.from}: open, but not the last phase of an active episode`);
 }
 for(const e of eps.values())for(const t of e.ts)if(seen.get(t.id)!==1)bad(`${t.id} is in ${seen.get(t.id)??0} phases`);

 // links: each claim from its sources, and none missing
 const key=l=>l.kind+'|'+[...l.episodes].sort().join(',')+'|'+[...l.records].sort().join(',')+'|'+l.year;
 const expected=new Map(),add=l=>expected.set(key(l),l);
 const list=[...eps.values()];
 const reach=e=>{const s=new Set();const st=e.ts[0];for(const x of st.evidence)if(x.type==='record'){s.add(x.id);for(const y of records.get(x.id)?.relatedIds??[])if(records.has(y))s.add(y);}return s;};
 const reaches=new Map(list.map(e=>[e.id,reach(e)]));
 for(let i=0;i<list.length;i++)for(let j=i+1;j<list.length;j++){const a=list[i],b=list[j];if(a.kind===b.kind)continue;
  const shared=[...reaches.get(a.id)].filter(x=>reaches.get(b.id).has(x));if(shared.length)add({kind:'common-origin',year:Math.max(a.start,b.start),episodes:[a.id,b.id],records:shared});}
 const resp=t=>t.kind==='response-started'||t.kind==='response-changed'||t.kind==='reassessed'&&String(t.reason).startsWith('more-');
 const byRecord=new Map();for(const e of list)for(const t of e.ts)if(resp(t))for(const x of t.evidence)if(x.type==='record'){
  const m=byRecord.get(x.id)??byRecord.set(x.id,new Map()).get(x.id);if(!m.has(e.kind))m.set(e.kind,{id:e.id,year:t.year});}
 for(const [id,m] of byRecord)if(m.size>1)add({kind:'common-response',year:Math.max(...[...m.values()].map(v=>v.year)),episodes:[...m.values()].map(v=>v.id),records:[id]});
 const supply=captures&&new Map(captures.map(c=>[c.year,c.economy.districts]));
 const splitOwner=new Map();
 for(const e of list)if(e.kind==='society')for(const t of e.ts)for(const x of t.evidence){const r=x.type==='record'&&records.get(x.id);if(r&&r.tag==='地域'&&SPLIT.test(r.title)&&!splitOwner.has(r.id))splitOwner.set(r.id,{e,year:t.year});}
 for(const [rid,{e,year:citedIn}] of splitOwner){
  const r=records.get(rid),m=SPLIT.exec(r.title);
  let shortage=null;for(const h of records.values())if(h.year<=r.year&&h.title===`${m[1]}の食糧不足が続く`&&(!shortage||h.year>=shortage.year))shortage=h;
  if(!shortage)continue;
  // in force: the captured shortage years of the district run back to the year the record was written (3 years in)
  if(supply){const d=supply.get(r.year)?.[PLACES.indexOf(m[1])];if(!d||d.shortageYears!==r.year-shortage.year+3)bad(`${r.id}: the shortage ${shortage.id} is not in force in ${r.year} (shortage years ${d?.shortageYears})`);}
  const food=list.find(f=>f.kind==='food'&&f.ts.some(ft=>ft.year<=r.year&&ft.evidence.some(y=>y.id===shortage.id)));
  add({kind:'contemporaneous',year:citedIn,episodes:food?[e.id,food.id]:[e.id],records:[r.id,shortage.id]});
 }
 const objectSeq=new Map();for(const r of records.values())if(OBJ[r.kind]&&r.buildingId){const k=r.kind.split('-')[0]+':'+r.buildingId;(objectSeq.get(k)??objectSeq.set(k,[]).get(k)).push(r);}
 for(const e of list){if(e.end===null)continue;const st=e.ts.at(-1).state;
  if(e.kind==='recovery'&&e.status==='abandoned')for(const [k,o] of Object.entries(st.objects??{})){if(o.status!=='ruined')continue;
   const rs=objectSeq.get(k)??[],i=rs.findIndex(r=>r.id===o.last),n=rs[i+1];
   if(i>=0&&n&&n.year>e.end&&(n.kind==='building-reused'||n.kind==='housing-repaired'))add({kind:'later',year:n.year,episodes:[e.id],records:[o.last,n.id]});}
  if(e.kind==='society')for(const sp of st.splits??[]){if((st.rejoined??[]).some(r=>yearOf.rel(r)===sp))continue;
   for(const r of records.values())if(r.year>e.end&&r.tag==='地域'&&REJOIN.test(r.title)&&r.relatedIds?.[0]===sp){add({kind:'later',year:r.year,episodes:[e.id],records:[sp,r.id]});break;}}
 }
 const claimed=new Set();
 for(const l of links){const k=key(l);if(claimed.has(k))bad(`link claimed twice: ${k}`);claimed.add(k);
  if(l.year>year||l.records.some(id=>!records.has(id)))bad(`link beyond ${year} or to an unknown record: ${k}`);
  else if(!expected.has(k))bad(`link not supported by its sources: ${k}`);}
 for(const k of expected.keys())if(!claimed.has(k))bad(`link missing: ${k}`);
 return problems;
}
