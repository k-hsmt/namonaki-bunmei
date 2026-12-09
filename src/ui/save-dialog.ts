/**
 * Issue #40 D5-3a: the small confirmation dialog of the browser save (no save manager). One question at a time; the
 * answer is the chosen action's id, or 'cancel' when the dialog is closed.
 */
export interface SaveDialogAction {readonly id:string;readonly label:string;readonly primary?:boolean}
export interface SaveDialogRow {readonly label:string;readonly actions:readonly SaveDialogAction[]}

const dialog=()=>document.getElementById('save-dialog') as HTMLDialogElement;
function button(action:SaveDialogAction,done:(id:string)=>void):HTMLButtonElement {
 const b=document.createElement('button');b.type='button';b.className=action.primary?'outline':'textbutton';b.textContent=action.label;b.onclick=()=>done(action.id);return b;
}
/** Asks one question. Rows (optional) each carry their own actions (answered as `<row index>:<action id>`). */
export function askSaveDialog(question:{readonly title:string;readonly body:string;readonly rows?:readonly SaveDialogRow[];readonly actions:readonly SaveDialogAction[]}):Promise<string>{
 const d=dialog();
 return new Promise(resolve=>{
  let answered=false;const done=(id:string)=>{if(answered)return;answered=true;d.close();resolve(id);};
  (document.getElementById('save-dialog-title') as HTMLElement).textContent=question.title;
  (document.getElementById('save-dialog-body') as HTMLElement).textContent=question.body;
  const list=document.getElementById('save-dialog-list') as HTMLElement;list.replaceChildren();
  for(const [i,row] of (question.rows??[]).entries()){
   const li=document.createElement('li'),label=document.createElement('span');label.textContent=row.label;li.append(label);
   for(const a of row.actions)li.append(button(a,id=>done(`${i}:${id}`)));list.append(li);
  }
  list.hidden=!question.rows?.length;
  const actions=document.getElementById('save-dialog-actions') as HTMLElement;actions.replaceChildren(...question.actions.map(a=>button(a,done)));
  // A close event queued by the previous question's close() arrives after this showModal(): ignore it while open.
  d.onclose=()=>{if(!d.open)done('cancel');};d.showModal();
 });
}
/** About n bytes, in KiB or MiB (1024-based). */
export function sizeLabel(bytes:number):string {return bytes>=1024*1024?`${(bytes/1024/1024).toFixed(2)} MiB`:`${Math.max(1,Math.round(bytes/1024))} KiB`;}
