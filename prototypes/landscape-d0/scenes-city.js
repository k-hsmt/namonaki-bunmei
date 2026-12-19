// 景観設計 D0-2: 文明の質的発展（レベル2〜5）、高度な都市の衰退と再興、640×360 の試し描き。
// すべて手動配置のモックアップ（生成結果ではない）。地形・植生・季節・雲・動物はその年の本物（seed 255 川辺）。
// 建物は既存の drawArchitecture / drawMiniature / 風化。レンガ色・多層の窓・塔・舗装・石橋・護岸・噴水・屋台は手描き。
export async function scenes(m,env,only){
 const SITE=0,r=m.surface(env,3000,SITE);
 const wet=(x,y)=>x<0||x>=320||y<96||y>=180||r.surface[y*320+x]===2||r.surface[y*320+x]===3;
 const hash=(...a)=>{let x=2166136261;for(const ch of a.join(',')){x^=ch.charCodeAt(0);x=Math.imul(x,16777619);}return (x>>>0)/4294967296;};
 const dry=(x0,x1,y0,y1)=>{for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++)if(wet(x,y))return false;return true;};
 const dep=y=>y<106?'far':y<132?'middle':'near';
 const base={use:'house',...env.births.find(b=>b.use==='house').features};
 const tc=m.target(document.createElement('canvas').getContext('2d'));
 const mk=(o)=>{const s={...base,ornaments:[],...o};try{m.B(s,40,40)(tc);return s;}catch(e){console.log('spec',JSON.stringify(o),e.message);return {...base,use:o.use??'house'};}};
 const world=u=>({use:u,...env.births.find(b=>b.use===u&&b.features.storeys===2)?.features??env.births.find(b=>b.use===u).features});
 // styles (one traditions palette per era; old ones stay in use)
 const S={
  timber:mk({structure:'S02',wall:'plank',roofMaterial:'shingle',roofFamily:'R01',pitch:'mid',foundation:'F1',storeys:1}),
  row1:world('rowhouse'),court1:world('courtyard'),house1:{use:'house',...env.births.find(b=>b.use==='house').features},hall1:world('hall'),market1:world('market'),granary1:world('granary'),
  brick:mk({structure:'S05',wall:'ashlar',roofMaterial:'tile',palette:'P02',storeys:2,roofFamily:'R01',pitch:'mid'}),
  brickHip:mk({structure:'S05',wall:'ashlar',roofMaterial:'tile',palette:'P02',storeys:2,roofFamily:'R03'}),
  stone:mk({structure:'S05',wall:'ashlar',roofMaterial:'slate',palette:'P03',storeys:2,roofFamily:'R03'}),
  stoneHall:mk({use:'hall',structure:'X2',wall:'ashlar',roofMaterial:'slate',palette:'P03',foundation:'F4',storeys:2}),
  flat:mk({structure:'S03',wall:'earth',roofMaterial:'plaster',roofFamily:'R05',foundation:'F1',palette:'P04',storeys:1}),
  terrace:mk({structure:'S05',wall:'ashlar',roofMaterial:'plaster',roofFamily:'R06',palette:'P04',storeys:2}),
  eave:mk({structure:'S06',wall:'mixed',roofMaterial:'tile',roofFamily:'R03',eaves:'deep',entrance:'E3',palette:'P01',storeys:2}),
  eave1:mk({structure:'S06',wall:'mixed',roofMaterial:'tile',roofFamily:'R03',eaves:'deep',entrance:'E3',palette:'P01',storeys:1,foundation:'F1'}),
  span:mk({use:'hall',structure:'X1',wall:'plank',roofMaterial:'tile',palette:'P01'}),
  glass:mk({use:'hall',structure:'X3',wall:'metal',roofMaterial:'glazed',roofFamily:'R05',foundation:'F6',palette:'P05',storeys:2}),
  comp:mk({use:'workshop',structure:'X3',wall:'composite',roofMaterial:'metal',roofFamily:'R05',foundation:'F6',palette:'P05',storeys:2}),
  thatch:mk({structure:'S01',wall:'wattle',roofMaterial:'thatch',roofFamily:'R02',pitch:'high',foundation:'F1',storeys:1,ornaments:[]}),
  newEarth:mk({structure:'S03',wall:'rammed',roofMaterial:'thatch',roofFamily:'R03',pitch:'high',foundation:'F1',palette:'P02',storeys:1}),
 };
 const LIFT={F1:0,F2:2,F3:2,F4:4,F5:6,F6:3};
 // brick: low-saturation light wall tones become fired brick (roof tile, timber and windows keep their colours)
 const brickCol=col=>{const n=parseInt(col.slice(1),16),R=n>>16,G=n>>8&255,B=n&255,mx=Math.max(R,G,B),mn=Math.min(R,G,B),l=(mx+mn)/510,s=mx===mn?0:(mx-mn)/(255-Math.abs(mx+mn-255));
  if(s>.28||l<.42||l>.85)return col;const k=l/.62;const f=v=>Math.max(0,Math.min(255,Math.round(v*k)));return '#'+[f(166),f(120),f(100)].map(v=>v.toString(16).padStart(2,'0')).join('');};
 const wrap=(t,map)=>({rect:(x,y,w,h,col)=>t.rect(x,y,w,h,map(col))});
 // ---- drawers in a scale K (1: 320×180, 2: 640×360). Coordinates are always the 320 ones. ----
 const bld=(spec,x,y,w,h,o={})=>(t,K)=>{const tt=o.brick?wrap(t,brickCol):t;
  if(K===1&&o.mini){m.H(spec,x,y,o.mini)(tt);return;}
  const hh=Math.max(8,h*K-(spec.storeys-1)*8);m.B(spec,x*K,y*K,{width:Math.min(120,Math.max(8,w*K)),height:Math.min(120,hh)})(tt);
  // extra floors: window rows and floor lines on tall walls (hand-drawn)
  if(o.floors>2){const lift=LIFT[spec.foundation]*1,top=y*K-lift-Math.max(8+(spec.storeys-1)*8,h*K),fh=Math.floor((y*K-lift-top)/o.floors);
   for(let f=1;f<o.floors;f++){const yy=top+f*fh;tt.rect(x*K-((w*K)>>1),yy,w*K,1,'#7a7366');for(let xx=x*K-((w*K)>>1)+2;xx<x*K+((w*K)>>1)-1;xx+=K===1?3:4)tt.rect(xx,yy+Math.max(2,fh>>1)-1,K,K===1?1:2,'#3e423d');}}};
 const pagoda=(spec,x,y,tiers,o={})=>(t,K)=>{let gy=y,w=o.w??22,h=o.h??12;const tt=o.brick?wrap(t,brickCol):t;
  for(let i=0;i<tiers;i++){const s=i?{...spec,foundation:'F1',storeys:1}:spec;m.B(s,x*K,gy*K,{width:Math.max(8,Math.round(w*K)),height:Math.max(8,Math.round(h*K))})(tt);gy-=h+(i?2:5);w=w*.78;h=Math.max(7,h*.82);}};
 const items=[];
 // ---- ground (device-pixel patterns: finer at K=2) ----
 const COL={dirt:['#b3a37f','#a39470'],brick:['#ad6f57','#9b6250','#c0846a'],sett:['#bab4a3','#9e988a','#c9c3b2'],faded:['#9da481','#7f9466'],slab:['#c9c1a8','#aea78f']};
 const pat=(kind,X,Y,K,wild=0)=>{
  if(wild&&hash('w',X>>1,Y>>1)<wild)return hash('w2',X,Y)<.5?'#7a9065':'#8fa173';
  const h=hash(kind,X,Y);
  switch(kind){
   case 'dirt':return h<.08?COL.dirt[1]:COL.dirt[0];
   case 'brick':if(K===1)return Y%2?COL.brick[1]:(h<.15?COL.brick[2]:COL.brick[0]);
    {const row=Y%3,off=Math.floor(Y/3)%2*3;if(row===2||(X+off)%6===5)return COL.brick[1];return h<.12?COL.brick[2]:COL.brick[0];}
   case 'sett':if(K===1)return (X%3===0&&Y%2===0)?COL.sett[1]:(h<.1?COL.sett[2]:COL.sett[0]);
    {const off=Math.floor(Y/3)%2*2;if(Y%3===2||(X+off)%4===3)return COL.sett[1];return h<.1?COL.sett[2]:COL.sett[0];}
   case 'slab':if(K===1)return (X%4===0||Y%3===0)?COL.slab[1]:COL.slab[0];return (X%8===0||Y%6===0)?COL.slab[1]:COL.slab[0];
   case 'faded':return h<.35?COL.faded[1]:COL.faded[0];
   case 'garden':return X%(3*K)===0?'#73874f':'#9c9568';
   case 'park':return h<.2?'#6f8a58':'#86995f';
   case 'water':return '#5e94a0';
  }};
 const fill=(c,K,x,y,w,h,kind,o={})=>{for(let Y=Math.round(y*K);Y<Math.round((y+h)*K);Y++)for(let X=Math.round(x*K);X<Math.round((x+w)*K);X++){
   if(!o.any&&wet(Math.floor(X/K),Math.floor(Y/K)))continue;const col=pat(kind,X,Y,K,o.wild??0);if(col){c.fillStyle=col;c.fillRect(X,Y,1,1);}}};
 const line=(c,K,pts,th,kind,o={})=>{for(let i=0;i+1<pts.length;i++){const [x0,y0]=pts[i],[x1,y1]=pts[i+1],n=Math.max(Math.abs(x1-x0),Math.abs(y1-y0))*K;
  for(let k=0;k<=n;k++){const X=(x0+(x1-x0)*k/n)*K,Y=(y0+(y1-y0)*k/n)*K;for(let dy=0;dy<th*K;dy++)for(let dx=-Math.floor(th*K/2);dx<Math.ceil(th*K/2);dx++){
   const XX=Math.round(X+dx),YY=Math.round(Y+dy);if(wet(Math.floor(XX/K),Math.floor(YY/K)))continue;const col=pat(kind,XX,YY,K,o.wild??0);c.fillStyle=col;c.fillRect(XX,YY,1,1);}}}};
 const edge=(c,K,x,y,w,col)=>{c.fillStyle=col;for(let X=x*K;X<(x+w)*K;X++)if(!wet(Math.floor(X/K),y))c.fillRect(X,y*K+K-1,1,1);};
 // embankment walls: dry pixels next to water get a cut-stone face (K=2: courses)
 const embank=(c,K,x0,x1,y0,y1,o={})=>{for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){if(wet(x,y))continue;const nw=wet(x-1,y)||wet(x+1,y)||wet(x,y+1);if(!nw)continue;
  for(let a=0;a<K;a++)for(let b=0;b<K;b++){const X=x*K+a,Y=y*K+b;c.fillStyle=o.wood?((X+Y)%3?'#8a6f55':'#6f5846'):o.ruin&&hash('er',x,y)<.25?'#7f9466':(K===2&&(Y%2===1||(X+(Y>>1))%4===0)?'#7c776a':'#a49e8c');c.fillRect(X,Y,1,1);}}};
 const G=[];const ground=f=>G.push(f);
 // ---- standing things (hand-drawn) ----
 const add=(x,y,d,o={})=>items.push({x,y,d,...o});
 const bridgeStone=(x0,x1,y,o={})=>add((x0+x1)>>1,y+2,(t,K)=>{const R=(a,b,w,h,c)=>t.rect(Math.round(a*K),Math.round(b*K),Math.max(1,Math.round(w*K)),Math.max(1,Math.round(h*K)),c);
  const n=o.arches??3,span=(x1-x0)/n;
  for(let i=0;i<n;i++){if(o.broken&&i===Math.floor(n/2))continue;const ax=x0+i*span;R(ax,y,span,3,'#a8a190');R(ax,y+3,span,1,'#8d8778');
   R(ax+1,y+1,span-2,1,'#bab3a1');R(ax+span*.2,y+3,span*.6,1.5,'#4d5b5e');if(K===2){for(let xx=ax;xx<ax+span;xx+=1.5)R(xx,y+.5,.5,.5,'#8f897a');}}
  if(!o.broken)R(x0,y-1,x1-x0,1,'#8f897a');else{R(x0+span*Math.floor(n/2)-1,y,1,3,'#8d8778');}
  if(o.timber){R(x0+span,y-1,span,1,'#7b5d46');R(x0+span,y,span,2,'#9a7856');}});
 const bridgeWood=(x0,x1,y)=>add((x0+x1)>>1,y+2,(t,K)=>{const R=(a,b,w,h,c)=>t.rect(Math.round(a*K),Math.round(b*K),Math.max(1,Math.round(w*K)),Math.max(1,Math.round(h*K)),c);
  R(x0,y,x1-x0,2,'#9e7e5b');R(x0,y-1,x1-x0,1,'#6f5846');for(let x=x0+2;x<x1;x+=5)R(x,y+2,1,2,'#5f4c3d');});
 const fountain=(x,y,o={})=>add(x,y,(t,K)=>{const R=(a,b,w,h,c)=>t.rect(Math.round(a*K),Math.round(b*K),Math.max(1,Math.round(w*K)),Math.max(1,Math.round(h*K)),c);
  R(x-5,y-2,11,2,'#a19b8a');R(x-4,y-3,9,1,o.dry?'#8a9a70':'#6fa4b0');R(x,y-6,1,3,'#9a9483');if(!o.dry){R(x,y-8,1,2,'#cfe2e4');R(x-1,y-7,1,1,'#cfe2e4');R(x+1,y-7,1,1,'#cfe2e4');}});
 const stall=(x,y,col)=>add(x,y,(t,K)=>{const R=(a,b,w,h,c)=>t.rect(Math.round(a*K),Math.round(b*K),Math.max(1,Math.round(w*K)),Math.max(1,Math.round(h*K)),c);
  R(x-3,y-5,7,2,col);if(K===2)for(let i=0;i<7;i+=2)R(x-3+i,y-5,1,2,'#e8dcc0');R(x-3,y-3,1,3,'#5f4c3d');R(x+3,y-3,1,3,'#5f4c3d');R(x-2,y-2,5,1,'#a58f62');});
 const tree=(x,y,k=.6)=>add(x,y,(t,K,c)=>{if(c)m.tree(x*K,y*K,k*K)(c);});
 const boat=(x,y)=>add(x,y,(t,K)=>{const R=(a,b,w,h,c)=>t.rect(Math.round(a*K),Math.round(b*K),Math.max(1,Math.round(w*K)),Math.max(1,Math.round(h*K)),c);R(x-4,y-1,9,1,'#5e4a3c');R(x-3,y,7,1,'#4b3d33');R(x,y-5,1,4,'#6b5a49');});
 const steps=(x,y)=>add(x,y,(t,K)=>{for(let i=0;i<3;i++)t.rect(Math.round((x-2+i)*K),Math.round((y-3+i)*K),Math.round(4*K),K,'#bdb6a3');});
 // building helpers with ruin options; ruin:[abandonedYears, ruinedYears|null|'settled'] or 'gone' (foundation only)
 const put=(spec,x,y,w,h,o={})=>{if(o.ruin==='gone'){ground((c,K)=>{c.fillStyle='#8f8b7b';c.fillRect(Math.round((x-w/2)*K),(y-1)*K,w*K,K);c.fillRect(Math.round((x-w/2)*K),(y-3)*K,K,2*K);c.fillRect(Math.round((x+w/2-1)*K),(y-3)*K,K,2*K);});return;}
  add(x,y,bld(spec,x,y,w,h,o),{ruin:o.ruin,spec,key:`${x},${y}`});};
 const putP=(spec,x,y,tiers,o={})=>add(x,y,pagoda(spec,x,y,tiers,o),{ruin:o.ruin,spec,key:`p${x},${y}`});
 // a street wall: contiguous buildings of varied width/height along a ground line
 const frontage=(x0,x1,y,choose,o={})=>{let x=x0;while(x<x1){const c=choose(x);if(!c){x+=o.step??6;continue;}
   const w=c.w;if(x+w>x1)break;const cx=Math.round(x+w/2);if(dry(x-1,x+w,y-2,y+1)){put(c.spec,cx,y,w,c.h,{...c,ruin:o.ruin?o.ruin(cx,c):c.ruin});}x+=w+(c.gap??o.gap??0);}};
 const pick=(arr,x,y,s='p')=>arr[Math.floor(hash(s,x,y)*arr.length)];
 const people=[];
 // ---- one scene from a level description ----
 function city(L){items.length=0;G.length=0;people.length=0;
  const lv=L.level,dec=L.mode==='decline',rev=L.mode==='revival';
  const main=dec?'sett':lv>=3?'sett':'brick',second=dec?'sett':lv>=3?'brick':lv>=2?'dirt':'dirt',wild=dec?.42:0;
  // streets and squares (right bank)
  ground((c,K)=>{
   embank(c,K,128,320,96,179,{ruin:dec});if(lv>=4||dec)embank(c,K,0,200,108,179,{ruin:dec});
   line(c,K,[[160,104],[320,104]],2,second,{wild});
   line(c,K,[[163,116],[178,121],[200,124],[320,125]],3,main,{wild});
   line(c,K,[[178,129],[205,141],[235,159],[262,177]],lv>=3?3:2,lv>=3||dec?'slab':'dirt',{wild:dec?.5:0});
   line(c,K,[[246,127],[252,150],[266,178]],2,second,{wild});
   line(c,K,[[212,141],[320,141]],3,second,{wild});line(c,K,[[238,157],[320,157]],2,lv>=4?'brick':'dirt',{wild:dec?.6:0});
   fill(c,K,194,111,40,12,lv>=3?'slab':'brick',{wild});
   if(lv>=3&&!rev)fill(c,K,254,128,24,9,dec?'park':'park');
   // left bank
   line(c,K,[[148,116],[138,118],[90,117],[40,119],[0,118]],3,lv>=3||dec?'brick':'dirt',{wild:dec?.5:0});
   line(c,K,[[128,133],[80,134],[30,132],[0,133]],2,lv>=4||dec?'brick':'dirt',{wild:dec?.6:0});
   line(c,K,[[104,150],[60,151],[0,150]],2,'dirt',{wild:dec?.7:0});line(c,K,[[70,108],[66,140],[60,178]],2,'dirt',{wild:dec?.7:0});
   if(lv>=4)fill(c,K,150,128,48,18,'park');
   if(lv>=4&&!dec&&!rev){line(c,K,[[158,140],[178,134],[192,142]],1,'slab');}
   fill(c,K,2,97,60,5,'garden');fill(c,K,66,98,70,5,'garden');
  });
  L.build(L);
  return items.slice();}

 // ---------- levels ----------
 const towns={
  // L2: brick paving on the main street and square; brick-and-tile houses appear among the timber town
  2:L=>{const old=x=>hash('o2',x)<.55;
   frontage(160,320,103,x=>x>=288&&x<=316?null:{spec:old(x)?S.row1:S.brick,w:6+Math.floor(hash('w',x)*3),h:6,mini:'far',brick:!old(x)},{gap:1});
   frontage(234,320,118,x=>x>=246&&x<=274?null:{spec:old(x)?S.court1:S.brickHip,w:old(x)?26:16+Math.floor(hash('w2',x)*6),h:old(x)?10:16,brick:!old(x)},{gap:1});
   frontage(168,196,121,x=>({spec:S.brick,w:14,h:15,brick:true}),{gap:0});
   frontage(208,320,138,x=>({spec:old(x)?S.row1:S.brick,w:old(x)?13:16+Math.floor(hash('w3',x)*6),h:old(x)?10:15,brick:!old(x),gap:old(x)?3:1}),{});
   frontage(238,320,154,x=>hash('s4',x)<.35?null:{spec:old(x)?S.house1:S.timber,w:13,h:10},{gap:4});
   frontage(266,320,172,x=>hash('s5',x)<.45?null:{spec:S.timber,w:13,h:10},{gap:6});
   put(S.hall1,214,112,30,16);put(S.market1,262,124,22,12);put(S.granary1,302,105,20,14);
   for(const [x,col] of [[200,'#b0553f'],[208,'#5f7f6a'],[226,'#c79a4a']])stall(x,121,col);
   // left bank: timber town, a few brick fronts on the main lane
   frontage(0,136,115,x=>hash('l1',x)<.25?null:hash('lb',x)<.2?{spec:S.brick,w:16,h:15,brick:true,gap:3}:{spec:pick([S.timber,S.house1,S.row1],x,5),w:11+Math.floor(hash('lw',x)*6),h:9+Math.floor(hash('lh',x)*3),gap:2+Math.floor(hash('lg',x)*7)},{});
   frontage(0,128,131,x=>hash('l2',x)<.35?null:{spec:pick([S.timber,S.house1],x,6),w:11+Math.floor(hash('lw2',x)*5),h:9,gap:3+Math.floor(hash('lg2',x)*8)},{});
   frontage(0,104,148,x=>hash('l3',x)<.4?null:{spec:S.house1,w:13,h:10},{gap:5});
   frontage(0,130,108,x=>hash('l0',x)<.45?null:{spec:S.timber,w:6,h:6,mini:'middle'},{gap:3});
   bridgeWood(136,166,113);stall(150,117,'#b0553f');boat(170,135);
   for(const [x,y] of [[186,129],[234,129],[288,145],[40,124],[96,124]])tree(x,y,.55);
   people.push([204,121],[212,120],[222,122],[190,126],[240,127],[260,128],[280,126],[300,126],[250,143],[275,142],[170,106],[230,106],[30,120],[60,120],[90,118],[120,119],[150,117],[156,134]);},
  // L3: stone setts, continuous blocks of 2–3 floors, a stone hall and fountain, stone bridge and quay walls
  3:L=>{const old=x=>hash('o3',x)<.3;
   frontage(160,320,103,x=>x>=286&&x<=318?null:{spec:old(x)?S.brick:S.stone,w:8+Math.floor(hash('w',x)*5),h:8+Math.floor(hash('h',x)*4),brick:old(x)},{gap:0});
   frontage(234,320,118,x=>x>=246&&x<=276?null:{spec:old(x)?S.brick:S.stone,w:18+Math.floor(hash('w2',x)*8),h:20+Math.floor(hash('h2',x)*6),floors:3,brick:old(x)},{gap:0});
   frontage(168,196,121,x=>({spec:S.brickHip,w:14,h:20,floors:3,brick:true}),{gap:0});
   frontage(208,320,138,x=>({spec:old(x)?S.row1:pick([S.brick,S.stone,S.brickHip],x,1),w:old(x)?13:16+Math.floor(hash('w3',x)*8),h:old(x)?10:17,brick:!old(x)&&hash('br',x)<.6,gap:old(x)?3:0}),{});
   frontage(238,320,154,x=>hash('s4',x)<.3?null:{spec:old(x)?S.timber:S.brick,w:13,h:old(x)?10:13,brick:!old(x)},{gap:3});
   frontage(266,320,172,x=>hash('s5',x)<.4?null:{spec:S.timber,w:13,h:10},{gap:5});
   put(S.stoneHall,214,112,32,18);put(S.market1,264,124,20,11);put(S.granary1,302,105,22,16);fountain(214,121);
   for(const [x,col] of [[198,'#b0553f'],[232,'#5f7f6a']])stall(x,122,col);
   frontage(0,136,115,x=>hash('l1',x)<.12?null:hash('lb',x)<.55?{spec:pick([S.brick,S.brickHip],x,7),w:16+Math.floor(hash('lw',x)*8),h:15+Math.floor(hash('lh',x)*4),brick:true,gap:hash('lg',x)<.5?0:3}:{spec:pick([S.timber,S.house1],x,8),w:12,h:10,gap:2},{});
   frontage(0,128,131,x=>hash('l2',x)<.3?null:hash('lc',x)<.3?{spec:S.brick,w:15,h:14,brick:true,gap:2}:{spec:pick([S.timber,S.house1,S.row1],x,9),w:11+Math.floor(hash('lw2',x)*5),h:9,gap:3+Math.floor(hash('lg2',x)*6)},{});
   frontage(0,104,148,x=>hash('l3',x)<.35?null:{spec:S.timber,w:13,h:10},{gap:4});
   frontage(0,130,108,x=>hash('l0',x)<.3?null:{spec:S.brick,w:7,h:7,mini:'middle',brick:true},{gap:2});
   bridgeStone(136,166,113);steps(186,131);steps(222,146);boat(176,136);boat(196,150);
   for(const [x,y] of [[182,129],[226,129],[244,129],[288,145],[312,145],[40,124],[96,124],[120,124]])tree(x,y,.55);
   people.push([204,121],[210,121],[222,122],[190,126],[240,127],[252,128],[262,128],[280,126],[300,126],[250,143],[262,143],[275,142],[290,159],[170,106],[200,106],[230,106],[30,120],[60,120],[90,118],[120,119],[150,116],[156,116],[188,132]);},
  // L4: mature city of several traditions: stone blocks of 3–4 floors, a tiered tower, a flat-roofed terrace quarter, a riverside park, two more bridges
  4:L=>{const old=x=>hash('o4',x)<.25;
   frontage(160,320,103,x=>x>=284&&x<=318?null:{spec:old(x)?S.brick:pick([S.stone,S.stone,S.brickHip],x,2),w:9+Math.floor(hash('w',x)*5),h:10+Math.floor(hash('h',x)*6),floors:3,brick:old(x)||hash('b4',x)<.3},{gap:0});
   frontage(234,320,118,x=>x>=246&&x<=276?null:{spec:old(x)?S.brick:S.stone,w:18+Math.floor(hash('w2',x)*8),h:26+Math.floor(hash('h2',x)*8),floors:4,brick:old(x)},{gap:0});
   frontage(168,196,121,x=>({spec:S.brickHip,w:14,h:20,floors:4,brick:true}),{gap:0});
   frontage(208,320,138,x=>({spec:old(x)?S.brick:pick([S.stone,S.brickHip,S.eave],x,3),w:16+Math.floor(hash('w3',x)*8),h:old(x)?15:20,floors:3,brick:old(x)||hash('br',x)<.35}),{gap:1});
   frontage(238,320,154,x=>hash('s4',x)<.3?null:{spec:pick([S.eave1,S.brick,S.timber],x,4),w:14,h:12,brick:hash('b5',x)<.3},{gap:4});
   frontage(266,320,172,x=>hash('s5',x)<.45?null:{spec:S.eave1,w:14,h:11},{gap:6});
   put(S.stoneHall,214,112,32,18);put(S.hall1,262,124,18,11);putP(S.eave,300,105,4,{w:22,h:12});fountain(214,121);
   // left bank: a flat-roofed terrace quarter (another tradition) beside the brick town
   frontage(0,136,115,x=>hash('l1',x)<.08?null:x<70?{spec:hash('lt',x)<.5?S.terrace:S.flat,w:12+Math.floor(hash('lw',x)*8),h:hash('lt',x)<.5?14:9}:{spec:S.brickHip,w:18,h:20,floors:3,brick:true},{gap:1});
   frontage(0,128,131,x=>hash('l2',x)<.2?null:x<70?{spec:S.flat,w:12+Math.floor(hash('lw2',x)*6),h:9}:{spec:S.brick,w:16,h:15,brick:true},{gap:2});
   frontage(0,104,148,x=>hash('l3',x)<.35?null:{spec:x<60?S.flat:S.timber,w:13,h:9},{gap:4});
   frontage(0,130,108,x=>hash('l0',x)<.2?null:{spec:x<70?S.flat:S.brick,w:8,h:7,mini:'middle',brick:x>=70},{gap:1});
   put(S.span,96,123,26,12);
   bridgeStone(136,166,113,{arches:3});bridgeStone(176,208,140,{arches:3});bridgeStone(114,146,139,{arches:3});
   steps(186,131);steps(222,146);steps(100,141);boat(176,128);boat(196,152);boat(126,150);
   for(const [x,y] of [[182,129],[226,129],[244,129],[288,145],[312,145],[40,124],[96,138],[156,134],[168,138],[184,142],[162,144],[176,146]])tree(x,y,.6);
   people.push([204,121],[210,121],[222,122],[190,126],[240,127],[252,128],[262,128],[280,126],[300,126],[250,143],[262,143],[275,142],[290,159],[170,106],[200,106],[230,106],[30,120],[50,120],[60,120],[90,118],[120,119],[150,116],[156,116],[188,132],[160,138],[174,141],[120,136],[30,136]);},
  // L5: the historic core is kept; new large-span and glass/composite buildings rise at the edges
  5:L=>{towns[4](L);
   // replace some of the outer front rows with new big buildings
   items.splice(0,items.length,...items.filter(it=>!(it.y===154||it.y===172)));
   put(S.glass,262,156,30,16);put(S.comp,300,156,22,22);put(S.span,296,175,36,12);
   put(S.comp,172,102,14,26);put(S.glass,40,148,40,16);}
 };

 const out=[],want=n=>!only||only.includes(n);
 // nature years (the world's own plants and season; the levels are illustrations, not the world's history)
 const make=(name,year,L,extra={})=>{const its=city(L);
  const toItem=it=>({x:it.x,y:it.y,depth:dep(it.y),draw:it.ruin?m.weathered(env,'d0-2:'+it.key,it.spec,t=>it.d(t,1),it.ruin[0],it.ruin[1]):(c=>it.d(m.target(c),1,c))});
  const grounds=G.slice(),scene={items:its.map(toItem),thin:extra.thin,clear:extra.clear,people:people.slice(),ground:c=>{for(const g of grounds)g(c,1);},reclaim:extra.reclaim,keepKinds:[]};
  out.push({name,canvas:m.render(env,year,SITE,scene)});return {its,grounds,scene};};

 const thinCity=[[156,96,164,50,.9],[200,146,120,34,.55],[0,96,140,40,.75],[0,136,110,44,.45]];
 if(want('L2'))make('city-L2',5030,{level:2,build:towns[2]},{thin:thinCity});
 if(want('L3'))make('city-L3',6530,{level:3,build:towns[3]},{thin:[[156,96,164,50,.92],[200,146,120,34,.6],[0,96,140,40,.82],[0,136,110,44,.5]]});
 let l4=null;if(want('L4')||want('hi'))l4=make('city-L4',8030,{level:4,build:towns[4]},{thin:[[156,96,164,50,.92],[200,146,120,34,.6],[0,96,140,40,.85],[0,136,110,44,.55],[148,126,52,20,.2]]});
 if(want('L5'))make('city-L5',9230,{level:5,build:towns[5]},{thin:[[156,96,164,50,.92],[200,146,120,34,.6],[0,96,140,40,.85],[0,136,110,44,.55],[148,126,52,20,.2]]});
 // decline of the advanced city: shells, roofless walls, setts with grass, the bridge's middle arch fallen; a few live in the core
 if(want('D')){make('city-decline',9530,{level:4,mode:'decline',build:L=>{towns[4](L);
   for(const it of items){if(!it.spec)continue;const q=hash('dc',it.key);
    if(it.x>196&&it.x<236&&it.y<=124)continue; // the stone hall stands, used again
    it.ruin=q<.18?[260,'settled']:q<.75?[320,120+Math.floor(hash('dr',it.key)*160)]:[160,null];}
   // the bridges: middle arches fallen
   for(let i=items.length-1;i>=0;i--)if(!items[i].spec&&items[i].y>=114&&items[i].y<=142&&[151,192,130].includes(items[i].x))items.splice(i,1);
   bridgeStone(136,166,113,{broken:true});bridgeStone(176,208,140,{broken:true});bridgeStone(114,146,139,{broken:true});
   items.splice(0,items.length,...items.filter(it=>it.spec||!it.d.toString().includes('m.tree')));
   for(const [x,col] of [[206,'#8f7a55']])stall(x,122,col);put(S.thatch,226,122,10,8);put(S.thatch,200,121,10,8);
   people.length=0;people.push([210,122],[218,121],[230,124],[196,124],[250,127]);}},
   {thin:[[194,110,42,14,.9],[156,96,164,84,.35],[0,96,140,84,.25]],reclaim:true});}
 // revival on the old city: the repaired bridge (timber deck on stone piers), old shells kept, a new earth-and-thatch tradition, fields in old blocks
 if(want('R')){make('city-revival',9930,{level:4,mode:'revival',build:L=>{towns[4](L);
   for(let i=items.length-1;i>=0;i--){const it=items[i];if(!it.spec)continue;const q=hash('rv',it.key);
    if(it.x>196&&it.x<236&&it.y<=124)continue;
    if(it.x<140&&it.y>=108){if(q<.6)items.splice(i,1);else it.ruin=[900,'settled'];continue;} // left bank: fields over the old blocks
    if(q<.35)it.ruin=[900,'settled'];else if(q<.75){items.splice(i,1);put(it.y<110?S.newEarth:pick([S.newEarth,S.eave1],it.x,9),it.x,it.y,Math.min(16,it.x%7+11),it.y<110?7:10,it.y<110?{mini:'far'}:{});}}
   for(let i=items.length-1;i>=0;i--)if(!items[i].spec&&[151,192,130].includes(items[i].x))items.splice(i,1);
   bridgeStone(136,166,113,{broken:true,timber:true});bridgeStone(176,208,140,{broken:true});bridgeStone(114,146,139,{broken:true});
   ground((c,K)=>{for(const [x,y,w,h,k] of [[2,110,60,5],[66,110,66,5],[2,122,58,8],[64,122,60,8],[2,137,60,9],[70,137,34,9]]){fill(c,K,x,y,w,h,'garden');}
    fill(c,K,150,128,48,18,'park');});
   people.length=0;people.push([204,121],[214,122],[226,122],[240,127],[262,128],[284,126],[250,143],[276,142],[170,106],[230,106],[40,119],[90,118],[120,134],[60,135]);}},
   {thin:[[156,96,164,40,.85],[200,130,120,50,.55],[0,96,140,60,.9]],reclaim:true});}

 // 640×360: the same mature city drawn with buildings and paving at twice the detail (terrain and plants are the 320 image enlarged)
 if(want('hi')&&l4){const {its,grounds,scene}=l4;
  const bg=m.render(env,8030,SITE,{...scene,items:scene.items.map(i=>({...i,draw:()=>{}})),ground:()=>{}});
  const cv=document.createElement('canvas');cv.width=640;cv.height=360;const c=cv.getContext('2d');c.imageSmoothingEnabled=false;c.drawImage(bg,0,0,640,360);
  for(const g of grounds)g(c,2);
  for(const it of [...its].sort((a,b)=>a.y-b.y))it.d(m.target(c),2,c);
  out.push({name:'city-L4-640',canvas:cv,scale:2});
  // and the 320 crop of the core, enlarged, for side-by-side
 }
 return out;}
