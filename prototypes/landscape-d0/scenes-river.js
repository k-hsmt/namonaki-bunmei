// 景観設計 D0: seed 255（温帯林）川辺の5つの時代＋「都市化しない道」。手動配置のモックアップ（生成結果ではない）。
// 地形・植生・季節・雲・動物はその年の本物。建物・道・畑・広場は手で置いた既存部品。
export async function scenes(m,env,only){
 const SITE=0,r=m.surface(env,3000,SITE);
 const wet=(x,y)=>x<0||x>=320||y<96||y>=180||r.surface[y*320+x]===2||r.surface[y*320+x]===3;
 const dep=y=>y<106?'far':y<132?'middle':'near',WD={far:5,middle:9,near:13};
 const hash=(...a)=>{let x=2166136261;for(const ch of a.join(',')){x^=ch.charCodeAt(0);x=Math.imul(x,16777619);}return (x>>>0)/4294967296;};
 const dry=(x0,x1,y0,y1)=>{for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++)if(wet(x,y))return false;return true;};
 // the world's own styles (recorded births), and era variants made from them
 const sp=(use,pred=()=>true)=>{const b=env.births.find(b=>b.use===use&&pred(b));return {use:b.use,...b.features};};
 const tc=m.target(document.createElement('canvas').getContext('2d'));
 const ok=s=>{try{m.H(s,10,10,'near')(tc);m.B(s,40,40)(tc);return true;}catch(e){console.log('spec rejected',e.message);return false;}};
 const v=(s,o)=>{const n={...s,...o};return ok(n)?n:s;};
 const S={
  hut:v(sp('house'),{structure:'S01',wall:'wattle',roofMaterial:'thatch',roofFamily:'R02',pitch:'high',foundation:'F1',storeys:1,ornaments:[]}),
  cottage:v(sp('house'),{structure:'S02',wall:'plank',roofMaterial:'thatch',roofFamily:'R01',pitch:'mid',foundation:'F1',storeys:1}),
  house:sp('house'),row:sp('rowhouse'),row2:sp('rowhouse',b=>b.features.storeys===2),court2:sp('courtyard',b=>b.features.storeys===2),
  hall:sp('hall'),granary:sp('granary'),workshop:sp('workshop'),market:sp('market'),
 };
 S.newHouse=v(S.house,{roofMaterial:'slate',palette:'P03'});S.newRow2=v(S.row2,{roofMaterial:'slate',palette:'P03'});S.newCourt2=v(S.court2,{roofMaterial:'slate',palette:'P03'});
 S.newHall=v(S.hall,{roofMaterial:'slate',palette:'P03'});S.newMarket=v(S.market,{roofMaterial:'slate',palette:'P03'});S.farm=v(S.house,{roofMaterial:'thatch',pitch:'high',roofFamily:'R02'});
 // ---- ground painting (on dry ground only) ----
 const R=(c,x,y,w,h,col)=>{c.fillStyle=col;c.fillRect(Math.round(x),Math.round(y),Math.round(w),Math.round(h));};
 const P=(c,x,y,w,h,col)=>{c.fillStyle=col;for(let yy=Math.round(y);yy<Math.round(y+h);yy++)for(let xx=Math.round(x);xx<Math.round(x+w);xx++)if(!wet(xx,yy))c.fillRect(xx,yy,1,1);};
 const field=(c,x,y,w,h,kind='crop')=>{
  const soil=kind==='fallow'?'#8f9372':kind==='hay'?'#a7a070':'#ad996e',rows=kind==='crop'?'#6f8250':kind==='young'?'#93a060':kind==='hay'?'#c2b27a':'#7f8a63';
  P(c,x,y,w,h,soil);const step=y<106?3:y<132?4:5;
  for(let xx=x+1;xx<x+w-1;xx+=step)P(c,xx,y+1,Math.max(1,step-2),h-2,rows);
  if(kind==='fallow')for(let i=0;i<w*h/10;i++){const px=x+Math.floor(hash('f',x,y,i)*w),py=y+Math.floor(hash('g',x,y,i)*h);P(c,px,py,2,1,'#6d8559');P(c,px,py-1,1,1,'#7f9866');}
  P(c,x,y+h-1,w,1,'#8c7d5d');
 };
 const street=(c,x0,x1,y,th,kind='paved')=>{
  const col={paved:'#c1b28d',dirt:'#b3a37f',faded:'#9da481',track:'#ae9f78'}[kind],edge={paved:'#978a6d',dirt:'#9c8d6c',faded:'#8d9876',track:'#958866'}[kind];
  if(kind==='faded'){for(let x=x0;x<x1;x++)if(hash('cm',x,y)<.72)P(c,x,y,1,th,col);P(c,x0,y+th,x1-x0,1,edge);return;}
  P(c,x0,y,x1-x0,th,col);P(c,x0,y+th,x1-x0,1,edge);
  if(kind==='paved')for(let x=x0+2;x<x1;x+=5)P(c,x,y+1,1,1,'#ab9d7a');
 };
 const lane=(c,pts,th,kind='dirt')=>{const col={paved:'#c1b28d',dirt:'#b3a37f',faded:'#9da481',track:'#ae9f78'}[kind];
  for(let i=0;i+1<pts.length;i++){const [x0,y0]=pts[i],[x1,y1]=pts[i+1],n=Math.max(Math.abs(x1-x0),Math.abs(y1-y0));
   for(let k=0;k<=n;k++){const x=Math.round(x0+(x1-x0)*k/n),y=Math.round(y0+(y1-y0)*k/n);if(kind==='faded'&&hash('ln',x,y)>.7)continue;P(c,x-Math.floor(th/2),y,th,1,col);}}};
 const plaza=(c,x,y,w,h,kind='paved')=>{
  if(kind==='green'){P(c,x,y,w,h,'#b4a57f');for(let i=0;i<w*h/8;i++)P(c,x+Math.floor(hash('pg',x,i)*w),y+Math.floor(hash('ph',y,i)*h),1,1,'#8f9a69');return;}
  if(kind==='overgrown'){P(c,x,y,w,h,'#9fa182');for(let xx=x;xx<x+w;xx+=4)for(let yy=y;yy<y+h;yy+=3)if(hash('og',xx,yy)<.6)P(c,xx+(yy%2),yy,2,1,'#7a8d64');P(c,x,y,w,1,'#8d8b72');P(c,x,y+h-1,w,1,'#8d8b72');return;}
  P(c,x,y,w,h,'#c6b791');for(let xx=x+1;xx<x+w-1;xx+=4)for(let yy=y+1;yy<y+h-1;yy+=3)P(c,xx+(yy%2)*2,yy,1,1,'#ae9f7c');
  P(c,x,y,w,1,'#9e9073');P(c,x,y+h-1,w,1,'#9e9073');
 };
 const garden=(c,x,y,w,h)=>{P(c,x,y,w,h,'#9c9568');for(let xx=x+1;xx<x+w-1;xx+=3)P(c,xx,y+1,1,h-2,'#73874f');};
 const embank=(c,x0,x1,y0,y1,kind='stone')=>{for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){if(wet(x,y))continue;
  if(wet(x-1,y)||wet(x+1,y)||wet(x,y+1)){R(c,x,y,1,1,kind==='stone'?((x+y)%3?'#9b9585':'#7b7668'):'#8f927a');}
  else if(wet(x-2,y)||wet(x+2,y))R(c,x,y,1,1,kind==='stone'?'#b2ab97':'#a2a383');}};
 const foundation=(c,x,y,w,h=3)=>{R(c,x-w/2,y-1,w,1,'#8f8b7b');R(c,x-w/2,y-h,1,h,'#8f8b7b');R(c,x+w/2-1,y-h,1,h,'#8f8b7b');R(c,x-w/2+1,y-h,Math.max(1,w/3),1,'#a19c8a');};
 // ---- standing things ----
 const era=()=>({items:[],clear:[],thin:[],people:[],grounds:[]});
 const home=(E,spec,x,y,o={})=>{const d=o.depth??dep(y),f=m.H(spec,x,y,d);if(!o.ruin){E.items.push({x,y,depth:d,draw:m.now(f)});return;}
  E.items.push({x,y,depth:d,draw:m.weathered(env,`h${x},${y}`,spec,f,o.ruin[0],o.ruin[1])});};
 const big=(E,spec,x,y,size,o={})=>{const f=m.B(spec,x,y,size);if(!o.ruin){E.items.push({x,y,depth:dep(y),draw:m.now(f)});return;}
  E.items.push({x,y,depth:dep(y),draw:m.weathered(env,`b${x},${y}`,spec,f,o.ruin[0],o.ruin[1])});};
 const row=(E,spec,x0,x1,y,o={})=>{const d=dep(y),w=WD[d],gap=o.gap??2;const placed=[];
  for(let x=x0+Math.ceil(w/2);x<=x1-Math.ceil(w/2);x+=w+gap+(o.loose?Math.floor(hash('g',x,y)*o.loose):0)){
   if(o.skip&&hash(o.seed??'r',x,y)<o.skip)continue;if(!dry(Math.floor(x-w/2)-1,Math.ceil(x+w/2)+1,y-2,y+1))continue;
   const s=typeof spec==='function'?spec(x):spec;if(!s)continue;const ru=typeof o.ruin==='function'?o.ruin(x):o.ruin;
   if(ru==='gone'){E.grounds.push(c=>foundation(c,x,y,w));continue;}
   const yy=o.jitter?y+Math.round(hash('j',x,y)*2*o.jitter-o.jitter):y;home(E,s,x,yy,{ruin:ru});placed.push(x);}
  return placed;};
 const tree=(E,x,y,k=.7)=>E.items.push({x,y,depth:dep(y),draw:m.tree(x,y,k)});
 const fire=(E,x,y)=>E.items.push({x,y,depth:dep(y),draw:c=>{R(c,x-2,y-1,5,1,'#5d5044');R(c,x-1,y-4,3,3,'#c97b4f');R(c,x,y-6,1,3,'#e6bf72');R(c,x+1,y-9,1,2,'#c9c3b2');R(c,x,y-12,1,2,'#d7d2c4');}});
 const boat=(E,x,y)=>E.items.push({x,y,depth:dep(y),draw:c=>{R(c,x-4,y-1,9,1,'#5e4a3c');R(c,x-3,y,7,1,'#4b3d33');R(c,x,y-5,1,4,'#6b5a49');}});
 const rack=(E,x,y)=>E.items.push({x,y,depth:dep(y),draw:c=>{R(c,x-3,y-5,1,5,'#6b5a49');R(c,x+3,y-5,1,5,'#6b5a49');R(c,x-3,y-5,7,1,'#6b5a49');R(c,x-2,y-4,2,2,'#a58f62');R(c,x+1,y-4,2,2,'#8f7a55');}});
 const stumps=(E,x,y)=>E.items.push({x,y,depth:dep(y),draw:c=>{R(c,x,y-3,2,4,'#5f4c3d');R(c,x+5,y-2,2,3,'#5f4c3d');}});
 const quay=(c,x0,x1,y)=>{P(c,x0,y,x1-x0,2,'#b7ae98');for(let x=x0;x<x1;x+=3)R(c,x,y+2,1,1,'#7d7768');};
 const folk=(E,pts)=>E.people.push(...pts);
 const scene=(E,extra)=>({items:E.items,clear:E.clear,thin:E.thin,people:E.people,ground:c=>{for(const g of E.grounds)g(c);},...extra});
 const out=[];const want=n=>!only||only.includes(n);

 // ===== 1. 黎明（30年）: 森の中の小さな暮らし =====
 if(want('1')){const E=era();
  E.clear.push([168,104,50,20]);
  E.grounds.push(c=>{plaza(c,174,110,34,10,'green');lane(c,[[176,117],[165,118]],2,'dirt');garden(c,204,118,10,4);});
  home(E,S.hut,180,113);home(E,S.hut,193,110);home(E,S.hut,204,116);rack(E,172,116);fire(E,190,118);boat(E,154,124);
  folk(E,[[186,120],[196,121],[167,119]]);
  out.push({name:'mock-river-1-dawn',canvas:m.render(env,30,SITE,scene(E,{fauna:true}))});}

 // ===== 2. 定住（300年）: 渡し場の村 =====
 if(want('2')){const E=era();
  E.clear.push([176,100,80,42],[226,96,94,12],[256,108,64,22],[262,136,58,30],[148,136,44,14],[82,122,30,12]);
  E.grounds.push(c=>{
   field(c,228,97,40,5);field(c,272,99,46,5,'young');field(c,258,110,40,8);field(c,264,124,52,9,'hay');field(c,268,140,50,10);field(c,276,156,44,12,'young');
   plaza(c,196,114,28,9,'green');lane(c,[[196,118],[163,116]],2);lane(c,[[224,120],[262,128]],2);lane(c,[[214,123],[226,140],[262,160]],2);lane(c,[[226,112],[240,104],[272,101]],1);
   garden(c,184,124,10,4);garden(c,236,128,10,4);field(c,86,128,22,6,'young');
  });
  E.keepKinds=['bridge'];
  big(E,S.hall,210,113,{width:20});
  for(const [x,y] of [[188,110],[198,108],[229,110],[239,111],[183,121],[244,121],[190,130],[201,131],[221,131],[232,133],[211,139],[246,140],[252,111]])home(E,S.cottage,x,y);
  big(E,S.granary,268,120,{width:14});home(E,S.cottage,98,126);rack(E,110,128);
  folk(E,[[205,121],[213,122],[182,117],[236,126],[248,150],[270,129],[96,130],[160,140]]);
  out.push({name:'mock-river-2-village',canvas:m.render(env,330,SITE,scene(E,{keepKinds:['bridge']}))});}

 // shared town plan of the developed era (also the base the decline and the revival work from)
 const town=(E,mode)=>{ // mode: 'dev' | 'decline' | 'revival'
  const dec=mode==='decline',rev=mode==='revival';
  const pick=(x,y,list)=>list[Math.floor(hash('pk',x,y)*list.length)];
  const R2=rev?S.newRow2:S.row2,C2=rev?S.newCourt2:S.court2,HS=rev?S.newHouse:S.house,RW=rev?S.newHouse:S.row;
  E.grounds.push(c=>{
   embank(c,128,320,96,179,'stone');
   street(c,160,320,105,2,dec?'dirt':'paved');
   lane(c,[[163,116],[178,121],[200,124],[320,125]],3,'paved');
   lane(c,[[178,129],[205,141],[235,159],[262,177]],2,dec?'faded':'dirt');
   lane(c,[[246,127],[252,150],[266,178]],2,dec?'faded':'paved');
   street(c,212,320,141,3,dec?'dirt':'paved');lane(c,[[238,157],[320,157]],2,dec?'faded':'dirt');
   plaza(c,196,112,36,11,'paved');quay(c,180,204,130);
   if(dec){plaza(c,262,128,20,8,'overgrown');garden(c,290,130,16,5);}else{garden(c,262,130,16,5);garden(c,286,131,18,5);garden(c,240,146,14,6);garden(c,270,162,16,6);}
  });
  E.clear.push([160,104,160,3],[160,120,160,7],[196,112,36,12],[210,140,110,5]);
  const cut=(x,ranges)=>ranges.some(([a,b])=>x>=a&&x<=b);
  row(E,x=>cut(x,[[288,316]])?null:pick(x,103,[R2,RW,R2,HS]),160,320,103,{gap:1,skip:.12,seed:'a1',ruin:x=>dec&&x>244&&hash('r1',x)<.7?[90,40]:null});
  row(E,x=>cut(x,[[288,316]])?null:pick(x,99,[RW,HS]),160,320,99,{gap:1,skip:dec?.6:.4,seed:'a2'});
  row(E,x=>cut(x,[[246,274]])?null:pick(x,118,[C2,R2,C2]),234,320,118,{gap:2,skip:.08,seed:'b1'});
  row(E,R2,172,196,121,{gap:1});
  row(E,x=>pick(x,138,[R2,C2,HS,R2]),208,320,138,{gap:2,skip:.15,seed:'d1',ruin:x=>dec&&x>270?(hash('r2',x)<.5?[80,null]:[100,50]):null});
  row(E,x=>pick(x,154,[HS,R2]),238,320,154,{gap:3,skip:.25,seed:'e1',ruin:x=>dec?(hash('r3',x)<.4?'gone':[120,70]):rev&&hash('v3',x)<.4?'gone':null});
  row(E,HS,266,320,172,{gap:4,skip:.3,seed:'f1',ruin:x=>dec?(hash('r4',x)<.6?'gone':[140,100]):rev&&hash('v4',x)<.5?'gone':null});
  if(rev){big(E,S.hall,203,112,{width:14},{ruin:[400,'settled']});big(E,S.newHall,224,112,{width:22});big(E,S.newMarket,260,124,{width:22});}
  else{big(E,S.hall,214,112,{width:30});big(E,S.market,260,124,{width:22});}
  big(E,S.granary,302,105,{width:22},dec?{ruin:[120,70]}:{});
  if(!dec)for(const [x,y] of [[186,129],[234,129],[288,145]])tree(E,x,y,.55);
 };
 const leftDistrict=(E,mode)=>{const dec=mode==='decline';
  const ru=(seed,p)=>dec?(x=>{const q=hash(seed,x);return q<p*.5?'gone':q<p?[90,25+Math.floor(hash(seed+'b',x)*20)]:[60+Math.floor(hash(seed+'a',x)*40),null];}):undefined;
  E.grounds.push(c=>{
   const k=dec?'faded':'paved',k2=dec?'faded':'dirt';
   lane(c,[[148,116],[138,118],[90,117],[40,119],[0,118]],3,k);lane(c,[[128,133],[80,134],[30,132],[0,133]],3,k2);
   lane(c,[[104,150],[60,151],[0,150]],2,k2);lane(c,[[70,108],[66,140],[60,178]],2,k2);
   const f=dec?'fallow':null;field(c,2,97,62,4,f??'crop');field(c,68,98,70,4,f??'young');field(c,4,102,56,4,f??'hay');
   if(!dec){garden(c,10,121,16,5);garden(c,84,121,14,5);garden(c,40,137,16,6);garden(c,90,138,12,5);}
   embank(c,0,140,108,179);
  });
  if(!dec)E.clear.push([0,96,140,10],[0,116,140,5],[0,132,130,5],[0,149,104,4]);
  const mix=(seed)=>x=>hash(seed,x)<.5?S.row:S.house;
  row(E,mix('l1'),0,136,115,{gap:2,skip:.15,jitter:1,loose:5,seed:'l1',ruin:ru('q1',.5)});
  row(E,S.house,0,130,108,{gap:3,skip:.45,jitter:1,loose:5,seed:'l0',ruin:ru('q0',.6)});
  row(E,mix('l2'),0,128,131,{gap:2,skip:.25,jitter:1,loose:5,seed:'l2',ruin:ru('q2',.55)});
  row(E,S.house,0,104,148,{gap:3,skip:.3,jitter:1,loose:5,seed:'l3',ruin:ru('q3',.7)});
  row(E,S.house,0,78,166,{gap:4,skip:.35,jitter:1,loose:5,seed:'l4',ruin:dec?'gone':undefined});
 };

 // ===== 3. 発展（3000年）: 橋を挟んだ町 =====
 if(want('3')){const E=era();
  E.thin.push([156,96,164,84,.82],[0,96,140,80,.6]);E.clear.push([140,127,62,14]);
  town(E,'dev');leftDistrict(E,'dev');
  E.grounds.push(c=>{lane(c,[[138,118],[148,116]],3,'paved');garden(c,144,130,20,6);garden(c,168,134,18,5);});
  folk(E,[[204,121],[212,120],[222,122],[190,126],[240,127],[260,128],[280,126],[300,126],[250,143],[275,142],[300,159],[170,106],[230,106],[30,120],[60,120],[90,118],[120,119],[50,135],[100,135],[40,152],[66,140],[150,117],[156,134],[186,131]]);
  out.push({name:'mock-river-3-town',canvas:m.render(env,3030,SITE,scene(E,{keepKinds:['bridge']}))});}

 // ===== 4. 衰退（4313年）: 縮む町、残る痕跡 =====
 if(want('4')){const E=era();
  E.thin.push([156,96,100,34,.85],[256,96,64,34,.6],[200,130,120,50,.4],[0,96,140,84,.3]);
  town(E,'decline');leftDistrict(E,'decline');
  folk(E,[[208,121],[220,120],[244,127],[268,127],[230,106],[290,142]]);
  out.push({name:'mock-river-4-decline',canvas:m.render(env,4330,SITE,scene(E,{keepKinds:['bridge'],ruinKinds:['bridge'],reclaim:true}))});}

 // ===== 5. 再興（10000年）: 古い町割りの上の新しい暮らし =====
 if(want('5')){const E=era();
  E.thin.push([156,96,164,34,.85],[200,130,120,50,.6]);E.clear.push([0,96,140,56]);
  town(E,'revival');
  E.grounds.push(c=>{
   // the old grid becomes fields and farm tracks; foundations show at the field edges
   field(c,2,97,62,4,'hay');field(c,68,98,70,4,'crop');field(c,4,102,56,4,'young');
   field(c,2,109,60,6);field(c,66,109,70,6,'young');field(c,2,124,58,7,'hay');field(c,64,124,64,7);field(c,2,139,62,8,'young');field(c,70,139,36,8,'hay');
   lane(c,[[148,116],[138,118],[90,117],[40,119],[0,118]],3,'track');lane(c,[[128,133],[80,134],[30,132],[0,133]],2,'track');
   lane(c,[[104,150],[60,151],[0,150]],2,'faded');lane(c,[[70,108],[66,140],[60,178]],2,'track');
   for(const x of [8,30,52,96,118])foundation(c,x,123,9);for(const x of [14,40,84])foundation(c,x,139,9,2);
   embank(c,0,140,108,179);
  });
  home(E,S.farm,76,115);big(E,S.granary,90,116,{width:12});home(E,S.farm,20,131);home(E,S.farm,110,131);
  big(E,S.hall,36,148,{width:14},{ruin:[900,'settled']});
  folk(E,[[206,121],[216,122],[230,121],[246,127],[270,127],[296,126],[258,143],[284,142],[170,106],[250,106],[80,119],[30,120],[100,135],[150,117]]);
  out.push({name:'mock-river-5-revival',canvas:m.render(env,9930,SITE,scene(E,{keepKinds:['bridge'],reclaim:true}))});}

 // ===== 3b. 都市化しない道（3000年）: 畑と屋敷林の農村 =====
 if(want('3b')){const E=era();
  
  const strips=[[2,98,60,4,'crop'],[66,99,70,4,'hay'],[162,98,60,4,'young'],[226,97,90,5,'crop'],[2,104,64,5,'young'],[70,105,62,5,'crop'],[166,106,70,6,'hay'],[240,106,78,6,'young'],
    [2,112,56,7,'hay'],[62,113,72,7,'crop'],[176,116,60,8,'crop'],[244,116,76,8,'young'],[2,124,60,8,'crop'],[66,125,62,8,'young'],[190,130,60,9,'hay'],[256,130,64,9,'crop'],
    [2,138,52,10,'young'],[58,138,52,10,'hay'],[206,144,56,10,'crop'],[266,144,54,10,'hay'],[2,154,48,11,'crop'],[240,160,80,11,'young'],[150,148,40,10,'hay'],[130,162,60,12,'crop']];
  for(const [x,y,w,h] of strips)E.clear.push([x,y-2,w,h+2]);E.clear.push([166,106,30,14],[0,117,140,4],[163,118,157,7]);
  E.grounds.push(c=>{
   for(const [x,y,w,h,k] of strips)field(c,x,y,w,h,k);
   lane(c,[[163,116],[200,122],[320,124]],2,'dirt');lane(c,[[138,118],[60,120],[0,121]],2,'dirt');lane(c,[[150,117],[150,96]],1,'dirt');
   plaza(c,170,110,22,7,'green');
  });
  for(const [x,y] of [[30,121],[100,122],[40,151],[90,136],[230,113],[296,127],[290,158],[176,158],[214,141]]){home(E,S.farm,x,y);home(E,S.cottage,x+11,y+1);}
  big(E,S.hall,182,110,{width:16});big(E,S.granary,200,112,{width:12});
  folk(E,[[176,118],[186,119],[40,128],[120,129],[260,140],[230,150],[60,160]]);
  out.push({name:'mock-river-3b-rural',canvas:m.render(env,3030,SITE,scene(E,{keepKinds:['bridge']}))});}
 return out;}
