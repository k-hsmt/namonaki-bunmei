/**
 * Issue #40 D5-3c-2 (S2a, docs/issue40-d5-3c-design.md §3.2.5): the pause the long reads take every 8 ms so that the
 * page can draw and take input. It used `await new Promise(r=>setTimeout(r,0))`; a nested setTimeout is clamped to at least
 * 4 ms, so a read of a 10,000-year save spent seconds waiting with nothing to do. This resolves on the next macrotask
 * instead: setImmediate where it exists (Node), otherwise a message on one shared MessageChannel (browsers). Each call is a
 * separate macrotask, so rendering and input are still given their turn between the slices (the browser schedules them
 * between tasks); the callers keep their 8 ms slices, their order and their results. Pending calls are resolved first in,
 * first out, and the channel holds nothing between calls.
 */
const waiting:(()=>void)[]=[];let channel:MessageChannel|undefined;
export function yieldToEventLoop():Promise<void> {
 const immediate=(globalThis as {setImmediate?:(f:()=>void)=>unknown}).setImmediate;
 if(typeof immediate==='function')return new Promise(resolve=>{immediate(resolve);});
 if(typeof MessageChannel!=='function')return new Promise(resolve=>{setTimeout(resolve,0);});
 if(!channel){channel=new MessageChannel();channel.port1.onmessage=()=>{waiting.shift()?.();};}
 const port=channel.port2;return new Promise(resolve=>{waiting.push(resolve);port.postMessage(0);});
}
