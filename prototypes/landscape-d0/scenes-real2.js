export async function scenes(m,env){return [30,330,1030,3030,4330,6030,9930].map(y=>({name:`real-0-${y}`,canvas:m.render(env,y,0,{real:true})}));}
