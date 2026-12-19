export async function scenes(m,env){
 const out=[];
 for(const site of [0,1,2]){
  const cv=m.render(env,3000,site,{fauna:false}),c=cv.getContext('2d'),r=m.surface(env,3000,site);
  // surface map: 2/3 water tints; grid every 20px
  const cv2=document.createElement('canvas');cv2.width=320;cv2.height=180;const g=cv2.getContext('2d');g.drawImage(cv,0,0);
  const kinds={};for(let i=0;i<57600;i++){kinds[r.surface[i]]=(kinds[r.surface[i]]??0)+1;}
  for(let y=0;y<180;y++)for(let x=0;x<320;x++){const v=r.surface[y*320+x];if(v===2||v===3){g.fillStyle=v===2?'rgba(0,80,255,.35)':'rgba(0,200,255,.35)';g.fillRect(x,y,1,1);}else if(r.grade[y*320+x]>2){g.fillStyle='rgba(255,0,0,.25)';g.fillRect(x,y,1,1);}}
  g.fillStyle='rgba(0,0,0,.5)';for(let x=0;x<320;x+=20)g.fillRect(x,0,1,180);for(let y=0;y<180;y+=20)g.fillRect(0,y,320,1);
  out.push({name:`base-${site}`,canvas:cv},{name:`grid-${site}`,canvas:cv2,info:kinds});
 }
 return out;}
