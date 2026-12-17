// Issue #40 D5-3c-0: summaries of a V8 CPU profile (Node inspector or Chrome DevTools Protocol, same format).
// self: time sampled in the function itself; total: time with the function anywhere on the stack (counted once per
// sample, so recursion is not double counted). Keys are "name file:line" with the file reduced to its last two parts.
// Sampling profiles are estimates (default interval ~1 ms in Node, 100 µs here when set by the caller).
const short=url=>url?url.split('/').slice(-2).join('/'):'(native)';
export const frameKey=f=>`${f.functionName||'(anonymous)'} ${short(f.url)}:${f.lineNumber+1}`;
export function summarizeProfile(profile,{top=40,match=null}={}){
 const byId=new Map(profile.nodes.map(n=>[n.id,n])),parent=new Map();
 for(const n of profile.nodes)for(const c of n.children??[])parent.set(c,n.id);
 const self=new Map(),total=new Map(),files=new Map();let sum=0;
 const deltas=profile.timeDeltas??[];
 profile.samples.forEach((id,i)=>{
  const dt=(deltas[i+1]??deltas[i]??0)/1000;sum+=dt;
  const node=byId.get(id),k=frameKey(node.callFrame);self.set(k,(self.get(k)??0)+dt);
  const file=short(node.callFrame.url);files.set(file,(files.get(file)??0)+dt);
  const seen=new Set();for(let cur=id;cur!==undefined;cur=parent.get(cur)){const key=frameKey(byId.get(cur).callFrame);if(seen.has(key))continue;seen.add(key);total.set(key,(total.get(key)??0)+dt);}
 });
 const rank=m=>[...m].sort((a,b)=>b[1]-a[1]).filter(([k])=>!match||match.test(k)).slice(0,top).map(([k,ms])=>({fn:k,ms:Math.round(ms*10)/10}));
 return {sampledMs:Math.round(sum),self:rank(self),total:rank(total),files:rank(files)};
}
