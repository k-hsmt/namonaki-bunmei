import type {SiteSnapshot,SiteObject} from './model.js';
import type {SceneComposition} from './composition.js';
type C=CanvasRenderingContext2D;
const P={sky:'#b3c2b4',skyBottom:'#dfd3b1',far:'#8b9c85',hill:'#73896e',ground:'#9a9a70',front:'#76805b',bank:'#9d926c',river:'#658f92',riverLight:'#a0b5a1',wood:'#70594b',roof:'#8c6655',stone:'#aaa18a',bright:'#e6d6b2',dark:'#454e48',grass:'#5d7954'};
function rect(c:C,x:number,y:number,w:number,h:number,col:string){c.fillStyle=col;c.fillRect(Math.round(x),Math.round(y),Math.round(w),Math.round(h));}
function poly(c:C,points:number[],col:string){c.fillStyle=col;c.beginPath();c.moveTo(points[0]!,points[1]!);for(let i=2;i<points.length;i+=2)c.lineTo(points[i]!,points[i+1]!);c.closePath();c.fill();}
/** H4-D1: 建設時の施設種別だけで輪郭を決める。規模・年・人口に依存しない。 */
/** H4-D4-C: 新築時に確定した公共施設だけを大きい建築として描く。
 * 実施設の独立した1件であり、住宅や規模分類から生成される飾りではない。
 */
export function drawCivicArchitecture(c:C,o:SiteObject):void{
 const civic=o.civic;
 if(!civic||o.kind!=='hall')return;
 const {x,y}=o;
 const court=civic.architectureStyle==='courtyard-hall';
 const half=court?28:22;
 if(o.condition==='ruined'){
  // 同じ様式を維持したまま、壁・屋根の一部が欠ける。
  rect(c,x-half-1,y-3,half*2+3,5,'#8b8874');
  rect(c,x-half-1,y-18,7,18,'#9b947c');
  rect(c,x+half-5,y-15,6,17,'#a79b80');
  if(court){
   rect(c,x-12,y-6,24,3,'#a39c83');
   rect(c,x-25,y-21,15,3,'#7c7464');
   rect(c,x+14,y-23,13,3,'#857767');
  }else{
   poly(c,[x-21,y-19,x-9,y-27,x-3,y-20],'#857867');
   rect(c,x+9,y-21,9,3,'#777064');
  }
  for(let k=-half+8;k<half;k+=11)rect(c,x+k,y+3,3,2,'#747e66');
  return;
 }
 const damaged=o.condition==='damaged';
 if(court){
  // 低い両翼棟と中央に開いた中庭。「大きい家」にならない空間的な抜け。
  rect(c,x-29,y-15,19,17,'#b0a18a');
  rect(c,x+11,y-15,19,17,'#b5a68b');
  poly(c,[x-32,y-15,x-20,y-29,x-7,y-15],'#80756a');
  poly(c,[x+8,y-15,x+20,y-30,x+33,y-15],'#80756a');
  // 奥の回廊と手前の回廊で中庭の空隙を囲む。
  rect(c,x-13,y-19,27,4,'#997f67');
  for(const dx of [-11,-4,4,11])rect(c,x+dx,y-14,2,6,'#c5ae8c');
  rect(c,x-11,y-8,23,10,'#b7a888');
  rect(c,x-10,y-7,21,7,'#a99c7f');
  rect(c,x-3,y-4,7,4,'#879777');
  rect(c,x-31,y+1,63,3,'#847765');
  rect(c,x-18,y-7,5,7,'#5d5d52');
  rect(c,x+14,y-7,5,7,'#5d5d52');
  // 手前の列柱を断続的にして中庭が原寸で見える余地を保つ。
  for(const dx of [-10,10])rect(c,x+dx,y-1,2,4,'#8e775e');
  if(damaged){rect(c,x+16,y-26,7,5,'#a29b83');rect(c,x-26,y-15,5,4,'#6c665b');}
 }else{
  // 大きな会堂：通常のhallより屋根高と列柱のスパンを大きく取る。
  rect(c,x-22,y-17,45,19,'#b7aa91');
  rect(c,x-24,y-21,49,5,'#8d7967');
  poly(c,[x-26,y-21,x,y-38,x+26,y-21],'#77756d');
  rect(c,x-26,y+1,53,3,'#8c7e68');
  for(const dx of [-18,-11,10,17])rect(c,x+dx,y-11,3,13,'#d0bfa0');
  rect(c,x-5,y-10,11,12,'#545b55');
  rect(c,x-4,y-12,9,2,'#8b806f');
  if(damaged){rect(c,x+12,y-31,8,5,'#aaa18a');rect(c,x-22,y-20,6,3,'#656960');}
 }
}
export function drawBuildingSprite(c:C,o:SiteObject,stone:boolean):void {
 const {x,y}=o;
 if(o.condition==='ruined'){
  // 廃墟でも元の種別を捨てず、輪郭の一部を残す。
  const wide=o.kind==='hall'?31:o.kind==='granary'?17:o.kind==='workshop'?25:21;
  const left=x-Math.floor(wide/2);
  rect(c,left,y-4,wide,6,'#978e78');
  rect(c,left,y-9,o.kind==='hall'?5:3,10,'#9e9680');
  rect(c,left+wide-4,y-11,4,12,P.stone);
  rect(c,left+5,y-6,Math.max(2,wide-12),3,'#6a7166');
  if(o.kind==='granary')for(const dx of [-5,3])rect(c,x+dx,y+2,3,3,P.wood);
  return;
 }
 const wall=stone?'#aea58e':'#ab9173';
 switch(o.kind){
  case 'hall':{
   // 広い間口・高い二段屋根・中央の入口（共同施設）。
   rect(c,x-17,y-14,35,16,'#b5a58a');
   rect(c,x-18,y-18,37,5,'#8d7564');
   poly(c,[x-20,y-18,x,y-31,x+20,y-18],'#77756b');
   rect(c,x-3,y-11,7,13,P.dark);
   for(const dx of [-13,10])rect(c,x+dx,y-9,4,5,'#d1bfa0');
   rect(c,x-20,y+1,41,2,'#897b65');
   break;
  }
  case 'granary':{
   // 高床・縦長・窓の少ない箱形。
   for(const dx of [-8,6])rect(c,x+dx,y-3,3,8,P.wood);
   rect(c,x-10,y-20,21,18,'#a99d7e');
   rect(c,x-12,y-22,25,4,'#746f62');
   poly(c,[x-13,y-22,x,y-30,x+14,y-22],'#84735e');
   rect(c,x-2,y-14,4,5,P.dark);
   rect(c,x-12,y+3,25,2,'#6b6457');
   break;
  }
  case 'workshop':{
   // 横長の作業場・低い張り出し屋根と煙突。
   rect(c,x-14,y-13,29,15,wall);
   poly(c,[x-16,y-13,x-2,y-22,x+17,y-13],'#8e6957');
   rect(c,x+9,y-28,5,14,'#929083');
   rect(c,x+10,y-30,3,2,'#c4b9a3');
   rect(c,x-17,y-8,10,4,'#a58a66');
   rect(c,x-16,y-4,2,7,P.wood);
   rect(c,x-7,y-4,2,7,P.wood);
   rect(c,x+2,y-6,7,8,'#615747');
   break;
  }
  case 'house':
  case 'ruin':
  default:{
   // 規模で変化しない小さな住宅。IDごとの安定した屋根の向き。
   let h=2166136261;
   for(const ch of o.id)h=Math.imul(h^ch.charCodeAt(0),16777619);
   const extended=(h>>>0)%3===0;
   const wide=extended?25:20;
   rect(c,x-Math.floor(wide/2),y-11,wide,13,wall);
   if(extended){
    rect(c,x-Math.floor(wide/2)-1,y-16,wide+2,5,'#886859');
    rect(c,x+4,y-19,6,3,'#a18b74');
   }else{
    poly(c,[x-12,y-11,x,y-21,x+12,y-11],P.roof);
   }
   rect(c,x-2,y-5,4,7,P.dark);
   rect(c,x-8,y-7,3,3,'#c6ba99');
   break;
  }
 }
}
/** H4-D7-A: 公共空地の歴史イベントが実在する場合に限る地表。
 * 住宅・会堂・川とは独立した「占有と利用状態」の表示である。
 * 自然進行での成立判定は後工程。既存の前庭や描画からは遡及作成しない。
 */
export function drawConfirmedPublicSpaces(c:C,spaces:NonNullable<SiteSnapshot['publicSpaces']>):void{
 for(const p of [...spaces].sort((a,b)=>a.id.localeCompare(b.id))){
  const f=p.footprint,overgrown=p.condition==='overgrown';
  rect(c,f.x,f.y,f.width,f.depth,overgrown?'#8d9777':'#b7a987');
  rect(c,f.x+1,f.y+1,f.width-2,1,overgrown?'#7a8967':'#9d9076');
  rect(c,f.x+1,f.y+f.depth-2,f.width-2,1,overgrown?'#778a68':'#92886f');
  if(overgrown){
   // 人が去ったあとも地表占有と形を残し、植生にゆっくり覆われる。
   // 奥行き6pxの最小敷地でも、草の先端を隣の土地へ描かない。
   const grass=(x:number,y:number,width:number,height:number,color:string)=>{
    const w=Math.min(width,f.x+f.width-x),h=Math.min(height,f.y+f.depth-y);
    if(w>0&&h>0)rect(c,x,y,w,h,color);
   };
   for(let x=f.x+3;x<f.x+f.width-2;x+=7){
    grass(x,f.y+3+(x%2),3,2,'#718865');
    grass(x+1,f.y+5+(x%2),1,2,'#5f7c5b');
   }
  }else if(p.kind==='assembly-ground'){
   // 寄り合いの空地は舗装の少ない広場。中央に建物や人を捏造しない。
   for(let x=f.x+4;x<f.x+f.width-3;x+=9){
    rect(c,x,f.y+Math.floor(f.depth/2),4,1,'#a79a7e');
   }
   for(let y=f.y+3;y<f.y+f.depth-2;y+=6){
    rect(c,f.x+2,y,2,1,'#998e76');
    rect(c,f.x+f.width-4,y,2,1,'#998e76');
   }
  }else{
   // 市の余白。常設市場とは別の、使われる土間だけを表す。
   for(let y=f.y+3;y<f.y+f.depth-2;y+=4){
    for(let x=f.x+3+(y%2)*2;x<f.x+f.width-3;x+=7)
     rect(c,x,y,3,1,'#9c917b');
   }
  }
 }
}


/**
 * H4-B: 確定済み街区の敷地内にだけ、屋根をつなぐ生活面を描く。
 * 道路・公共施設の履歴を捏造しない。水辺や既存施設への重複は
 * 生成世界の地表の検証（generated-ground-review）に任せ、敷地外へ描画しない。
 */
export function drawHousingPlotSurface(c:C,scene:SceneComposition):void{
 for(const block of scene.residentialBlocks){
  const f=block.footprint;
  const x=Math.round(f.x),y=Math.round(f.y);
  const w=Math.round(f.width),h=Math.round(f.depth);
  if(w<2||h<2)continue;
  const abandoned=block.condition==='ruined'||block.use==='vacant';
  const path=abandoned?'#8b9077':block.use==='underused'?'#a49779':'#c0ae8c';
  const edge=abandoned?'#708264':'#817660';
  // 敷地の輪郭と一本の内側通路。規模の分類ではなく住宅の実在が条件。
  rect(c,x,y+h-2,w,1,edge);
  rect(c,x+1,y+h-4,Math.max(1,w-2),2,path);
  for(let dx=1;dx<w-1;dx+=5){
   rect(c,x+dx,y+h-1,2,1,edge);
  }
  if(block.roofPartCount>1&&h>=6){
   rect(c,x+1,y+1,Math.max(1,w-2),1,abandoned?'#778762':'#b2a184');
  }
 }
}

/** H1: 履歴由来の住宅部品だけを描画する。屋根部品は独立施設ではない。 */
export function drawResidentialRoofs(c:C,scene:SceneComposition,depth:'far'|'middle'|'near'):void {
 const roofs=scene.residentialBlocks.flatMap(b=>b.roofParts)
  .filter(p=>p.depth===depth).sort((a,b)=>a.y-b.y||a.x-b.x||a.partId.localeCompare(b.partId));
 for(const p of roofs){
  const width=depth==='far'?5:depth==='middle'?9:13;
  const height=depth==='far'?4:depth==='middle'?7:10;
  const x=p.x,y=p.y;
  if(p.condition==='ruined'){
   rect(c,x-width/2,y-2,width,2,'#857a66');
   rect(c,x-width/2,y-height+2,2,height-3,'#8b8677');
   rect(c,x+width/2-2,y-height+3,2,height-4,'#827a68');
   continue;
  }
  const wall=p.use==='vacant'?'#8b8e7d':p.condition==='damaged'?'#a29a80':'#b3a286';
  const roof=p.styleId==='terraced'?'#777e79':p.styleId==='courtyard'?'#9d7665':'#836657';
  rect(c,x-width/2,y-height+2,width,height-2,wall);
  if(p.styleId==='terraced'){
   // 連棟屋根：水平方向の屋根面と段差を強調する。
   rect(c,x-width/2-1,y-height,width+2,3,roof);
   rect(c,x-width/2,y-height-2,Math.max(3,width-2),2,'#a39c89');
   if(depth!=='far')rect(c,x+width/2-3,y-height+3,2,Math.max(2,height-4),'#82796a');
  }else if(p.styleId==='courtyard'){
   // 中庭型：緩い平屋根と中心の明るい抜け。
   rect(c,x-width/2-1,y-height,width+2,3,roof);
   if(width>=9)rect(c,x-2,y-height+1,4,2,'#c0ae91');
   rect(c,x-width/2,y-height-2,2,2,'#8a6e5b');
   rect(c,x+width/2-2,y-height-2,2,2,'#8a6e5b');
  }else{
   // 小屋型：同じ街区IDのまま切妻の高さに微差を持つ。
   poly(c,[x-width/2-1,y-height+2,x,y-height-3-(p.variant%2),x+width/2+1,y-height+2],roof);
   if(depth!=='far'&&p.variant===2)rect(c,x-1,y-height-4,2,2,'#a6957e');
  }
  if(depth!=='far'){
   rect(c,x-width/2+2,y-3,2,2,p.use==='vacant'?'#555a54':'#665849');
   if(p.condition==='damaged')rect(c,x-width/2,y-height+3,3,2,'#4d504b');
  }
 }
}
