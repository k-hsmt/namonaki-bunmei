// Issue #40 D5-3c-1 prototype P4 (docs/issue40-d5-3c-design.md, option "E1" of area E): associationsE1 with the record
// properties read once per derivation instead of once per series. NOT production code; src/ is unchanged.
//
// The production derivation (src/story/association-e1.ts) scans all records of year ≤ Y three times for every series
// (the records citing it, the uncited changes of the same period, the uncited later changes) and runs the district/kind
// regular expressions on each record each time. The prototype computes, within ONE call and from the same records:
//   - the district, kind and "cites a shortage" of each record once,
//   - for each shortage id, the positions of the records citing it (in record order),
//   - for each district, the positions of the uncited non-shortage records of that district (in record order).
// Every list is then built from these in the original record order with the same filters, so the result is the same value
// (checked by compare-e1.mjs: deep equality at many observed years). Nothing is kept between calls; G, the series
// definition and the year ≤ Y cut are unchanged.
export function makeIndexedE1({episodesAt,E1_GROUPING_YEARS,E1_SITE_NAMES}){
 const SITE_PREFIX=Object.freeze({river:0,hill:1,coast:2});
 const PUBLIC_SPACE=/^public-(river-bank|hill-side|coast-inlet)-/,PUBLIC_SITES=['river-bank','hill-side','coast-inlet'];
 const SITE='(川辺|丘陵|入り江)';
 const SHORTAGE=new RegExp(`^${SITE}の食糧不足が続く$`),MIGRATION=new RegExp(`^${SITE}へ住まいを移す人々$`),MIGRATION_FROM=new RegExp(`^${SITE}から、`);
 const SCALE=new RegExp(`^${SITE}が(.+)と呼ばれるようになる$`);
 const districtOf=r=>{let m;if((m=SHORTAGE.exec(r.title)))return E1_SITE_NAMES.indexOf(m[1]);
  if(MIGRATION.test(r.title)){m=MIGRATION_FROM.exec(r.body);return m?E1_SITE_NAMES.indexOf(m[1]):null;}
  if(r.buildingId&&/^(housing|building)-/.test(r.kind??'')){const p=SITE_PREFIX[r.buildingId.split('-')[0]];return p===undefined?null:p;}
  if(r.publicSpaceId&&/^public-space-/.test(r.kind??'')){m=PUBLIC_SPACE.exec(r.publicSpaceId);return m?PUBLIC_SITES.indexOf(m[1]):null;}
  if((m=SCALE.exec(r.title)))return E1_SITE_NAMES.indexOf(m[1]);return null;};
 const kindOf=r=>MIGRATION.test(r.title)?'migration':/^housing-/.test(r.kind??'')?'housing':/^building-/.test(r.kind??'')?'building':/^public-space-/.test(r.kind??'')?'public-space':r.tag==='選択'?'choice':SCALE.test(r.title)?'scale':'other';
 const view=(r,info,cites)=>{const m=MIGRATION.exec(r.title);return Object.freeze({id:r.id,year:r.year,kind:info.kind,title:r.title,recordKind:r.kind??null,district:info.district,
  ...(m?{destination:E1_SITE_NAMES.indexOf(m[1])}:{}),...(cites?{cites:Object.freeze([...cites])}:{}),relatedIds:Object.freeze([...(r.relatedIds??[])])});};
 const isChange=k=>k==='housing'||k==='building'||k==='public-space'||k==='scale';
 return function associationsE1Indexed(s,Y,G=E1_GROUPING_YEARS){
  if(!Number.isSafeInteger(Y)||Y<0)throw new RangeError('E1: the observed year');
  const recs=s.history.filter(r=>r.year<=Y);
  const isShort=recs.map(r=>SHORTAGE.test(r.title));
  const shortages=recs.filter((_,i)=>isShort[i]),shortageIds=new Set(shortages.map(r=>r.id));
  const info=recs.map(r=>({district:districtOf(r),kind:kindOf(r),cites:(r.relatedIds??[]).some(id=>shortageIds.has(id))}));
  const groups=[];
  for(const d of [0,1,2]){let cur=null;for(const r of shortages){if(districtOf(r)!==d)continue;if(cur&&r.year-cur[cur.length-1].year<=G)cur.push(r);else{cur=[r];groups.push({district:d,list:cur});}}}
  groups.sort((a,b)=>a.list[0].year-b.list[0].year||a.district-b.district);
  const through=s.episodes?Math.min(Y,s.episodes.committedThrough):null;const episodes=through===null?[]:episodesAt(s,through);
  const unclassified=new Set();recs.forEach((r,i)=>{if(info[i].cites&&info[i].kind!=='choice'&&info[i].district===null)unclassified.add(r.id);});
  // shortage id → positions of the records naming it; district → positions of its uncited non-shortage records
  const citedBy=new Map();recs.forEach((r,i)=>{for(const id of r.relatedIds??[])if(shortageIds.has(id)){let a=citedBy.get(id);if(!a)citedBy.set(id,a=[]);if(a[a.length-1]!==i)a.push(i);}});
  const plain=[[],[],[]];recs.forEach((r,i)=>{if(!isShort[i]&&!info[i].cites&&info[i].district!==null&&info[i].district>=0&&info[i].district<=2)plain[info[i].district].push(i);});
  const series=groups.map(({district,list})=>{
   const ids=new Set(list.map(r=>r.id)),first=list[0].year,last=list[list.length-1].year;
   const next=groups.find(g=>g.district===district&&g.list[0].year>last)?.list[0].year??null;const laterUntil=next===null?Y:next-1;
   const at=new Set();for(const id of ids)for(const i of citedBy.get(id)??[])at.add(i);
   const citing=[...at].sort((a,b)=>a-b).filter(i=>!ids.has(recs[i].id)).map(i=>view(recs[i],info[i],(recs[i].relatedIds??[]).filter(id=>ids.has(id))));
   const citingCounts={migration:0,housing:0,building:0,'public-space':0,choice:0,scale:0,other:0};for(const id of new Set(citing.map(r=>r.id)))citingCounts[citing.find(r=>r.id===id).kind]++;
   const uncited=(from,to,ok)=>plain[district].filter(i=>recs[i].year>=from&&recs[i].year<=to&&ok(info[i].kind)).map(i=>view(recs[i],info[i]));
   const uncitedSamePeriod=uncited(first,last,k=>k==='migration'||isChange(k)),laterUncited=uncited(last+1,laterUntil,isChange);
   const links=[];for(const e of episodes){const cited=new Set();for(const t of e.transitions)for(const x of t.evidence)if(x.type==='record'&&ids.has(x.id))cited.add(x.id);
    if(cited.size)links.push(Object.freeze({episodeId:e.id,kind:e.kind,status:e.status,citedShortages:Object.freeze([...cited].sort()),transitions:Object.freeze(e.transitions.map(t=>Object.freeze({id:t.id,year:t.year,kind:t.kind})))}));}
   const inEp=new Set(links.flatMap(l=>l.citedShortages));
   return Object.freeze({id:list[0].id,district,first,last,shortages:Object.freeze(list.map(r=>Object.freeze({id:r.id,year:r.year}))),citing:Object.freeze(citing),
    citingCounts:Object.freeze(citingCounts),uncitedSamePeriod:Object.freeze(uncitedSamePeriod),laterUncited:Object.freeze(laterUncited),laterUntil,
    yearsSinceLast:Y-last,nextSeriesFirst:next,open:next===null&&Y-last<=G,episodes:Object.freeze(links),shortagesInEpisodes:[...ids].filter(id=>inEp.has(id)).length});});
  return Object.freeze({year:Y,grouping:G,series:Object.freeze(series),unclassified:Object.freeze([...unclassified].sort())});
 };
}
