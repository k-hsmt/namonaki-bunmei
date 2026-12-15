// Issue #164 (D5-3b-2): synthetic birth cases around the 4828 rebuild (tests/fixtures/issue164-4828.json), shared by
// tests/issue164-stage6.test.mjs and scripts/fixture-issue164-stage6.mjs (which froze the pre-stage-6 decisions).
// Each case is one birth input and the standing envelopes it is tested against. Synthetic inputs, not rules.
export function issue164Cases(fx){
 const base={...fx.input,grammar:fx.grammar},inh=fx.input.inherit,ground=fx.plotRect.y+fx.plotRect.depth;
 const standing=fx.standing.map(s=>s.rect),hall4264=fx.standing.map(s=>s.key==='F:coast-inlet-3'?fx.recorded.hall4264:s.rect);
 const blocker=(y1,x0=0,x1=320)=>({x0,x1,y0:0,y1,ground});
 const withInherit=features=>({...base,inherit:{...inh,features:{...inh.features,...features}}});
 const thatchE3={roofMaterial:'thatch',entrance:'E3',eaves:'deep',roofFamily:'R01',pitch:'high'};
 const out=[
  {name:'4828',input:base,earlier:standing},
  {name:'4828 hall as in 4264',input:base,earlier:hall4264},
  {name:'4828 nothing standing',input:base,earlier:[]},
  {name:'4828 one storey inherited',input:withInherit({storeys:1}),earlier:standing},
  {name:'4828 mode current',input:{...base,inherit:{...inh,mode:'current'}},earlier:standing},
  {name:'4828 mode mixed',input:{...base,inherit:{...inh,mode:'mixed'}},earlier:standing},
  {name:'4828 new building (no inheritance)',input:{...base,inherit:undefined,source:{...base.source,kind:'built'}},earlier:standing},
  {name:'stage 3 fits (blocker above y95)',input:base,earlier:[blocker(95,60,100)]},
  {name:'only the minimal form fits (blocker above y106)',input:base,earlier:[blocker(106,60,100)]},
  {name:'thatch+E3 one storey, all air taken',input:withInherit({...thatchE3,storeys:1}),earlier:[blocker(180)]},
  {name:'thatch+E3 two storeys, all air taken',input:withInherit({...thatchE3}),earlier:[blocker(180)]},
  {name:'thatch+E3 S01/F5 two storeys, all air taken',input:withInherit({...thatchE3,foundation:'F5',structure:'S01'}),earlier:[blocker(180)]},
  {name:'thatch+E3 S07/F5 two storeys, all air taken',input:withInherit({...thatchE3,foundation:'F5',structure:'S07'}),earlier:[blocker(180)]},
  {name:'hall two storeys, all air taken',input:{...withInherit({storeys:2}),use:'hall'},earlier:[blocker(180)]},
 ];
 for(let top=60;top<=120;top+=2)for(const [x0,x1] of [[0,320],[60,80],[80,100],[68,95]])
  out.push({name:`layout top ${top} x ${x0}-${x1}`,input:base,earlier:[blocker(top,x0,x1)]});
 return out.map(c=>c.input.inherit===undefined?{...c,input:(({inherit:_i,...rest})=>rest)(c.input)}:c);
}
