import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {associationsE1,E1_GROUPING_YEARS} from '../dist/story/association-e1-review.js';
import {createReviewWorld,advanceReviewWorld,chooseReviewWorld} from '../dist/story/review-save-d2b.js';

// Issue #40 D4d E1 (docs/issue40-d4d-design.md §4, §9.6): observational associations of recurring shortages (review-only).
let n=0;
const rec=(year,title,extra={})=>({id:`${year}-${n++}`,year,tag:'地域',title,body:extra.body??'',causes:[],...extra});
const short=(year,site)=>rec(year,`${site}の食糧不足が続く`);
const state=(history,transitions=[],committedThrough=10000)=>({history,episodes:{committedThrough,transitions}});
const deepFreeze=o=>{if(o&&typeof o==='object'&&!Object.isFrozen(o)){Object.freeze(o);for(const v of Object.values(o))deepFreeze(v);}return o;};

test('the grouping G: 25 years apart joins the series, 26 years starts a new one', () => {
 assert.equal(E1_GROUPING_YEARS,25);
 const a=short(100,'川辺'),b=short(125,'川辺'),c=short(151,'川辺');
 const v=associationsE1(state([a,b,c]),200);
 assert.equal(v.series.length,2);
 assert.deepEqual(v.series[0].shortages.map(x=>x.year),[100,125]);
 assert.deepEqual(v.series[1].shortages.map(x=>x.year),[151]);
 assert.equal(v.series[0].nextSeriesFirst,151);assert.equal(v.series[0].open,false);
 assert.equal(v.series[1].yearsSinceLast,49);assert.equal(v.series[1].open,false);
 // within G of Y the last series is open (a later record could join it): a fact of Y, not a claim of continued shortage
 assert.equal(associationsE1(state([a,b,c]),170).series[1].open,true);
});

test('districts are kept apart; a migration title names the destination, the body the origin', () => {
 const r=short(100,'川辺'),h=short(100,'丘陵'),h2=short(110,'丘陵');
 const mig=rec(110,'川辺へ住まいを移す人々',{body:'丘陵から、受け入れ余力のある川辺へ、この年は12人が移った。',relatedIds:[h2.id]});
 const v=associationsE1(state([r,h,h2,mig]),300);
 assert.equal(v.series.length,2);
 const river=v.series.find(s=>s.district===0),hill=v.series.find(s=>s.district===1);
 assert.deepEqual(hill.shortages.map(x=>x.id),[h.id,h2.id]);
 assert.equal(hill.citing.length,1);assert.equal(hill.citing[0].kind,'migration');
 assert.equal(hill.citing[0].district,1);assert.equal(hill.citing[0].destination,0);
 assert.equal(river.citing.length,0);assert.equal(river.uncitedSamePeriod.length,0);
});

test('several citations: every reference kept, distinct record ids counted, each series sees its own references', () => {
 const a=short(100,'川辺'),b=short(105,'川辺'),c=short(105,'入り江');
 const both=rec(106,'川辺で住宅街区の利用が減る',{kind:'housing-underused',buildingId:'river-residential-00001',relatedIds:[a.id,b.id]});
 const cross=rec(107,'各集落の判断に任せる',{tag:'選択',relatedIds:[b.id,c.id,'9-9']});
 const v=associationsE1(state([a,b,c,both,cross]),300);
 const river=v.series.find(s=>s.district===0),coast=v.series.find(s=>s.district===2);
 const h=river.citing.find(x=>x.id===both.id);assert.deepEqual(h.cites,[a.id,b.id]);
 assert.equal(river.citingCounts.housing,1);assert.equal(river.citingCounts.choice,1);
 assert.deepEqual(river.citing.find(x=>x.id===cross.id).cites,[b.id]);
 assert.deepEqual(coast.citing.find(x=>x.id===cross.id).cites,[c.id]);
 assert.deepEqual(coast.citing.find(x=>x.id===cross.id).relatedIds,[b.id,c.id,'9-9']);
 assert.equal(coast.citingCounts.choice,1);assert.equal(coast.citingCounts.housing,0);
});

test('uncited records are listed apart; later changes stop before the next series and are not repeated', () => {
 const a=short(100,'丘陵'),b=short(200,'丘陵');
 const same=rec(100,'丘陵で住宅街区の利用が減る',{kind:'housing-underused',buildingId:'hill-residential-00002'});
 const later1=rec(150,'丘陵で住宅街区に再び人が住む',{kind:'housing-reoccupied',buildingId:'hill-residential-00002'});
 const later2=rec(230,'丘陵の畑が修繕される',{kind:'building-repaired',buildingId:'hill-side-1'});
 const other=rec(150,'川辺の畑が修繕される',{kind:'building-repaired',buildingId:'river-bank-1'});
 const v=associationsE1(state([a,same,later1,other,b,later2]),300);
 const [s1,s2]=v.series;
 assert.deepEqual(s1.citing,[]);
 assert.deepEqual(s1.uncitedSamePeriod.map(x=>x.id),[same.id]);
 assert.deepEqual(s1.laterUncited.map(x=>x.id),[later1.id]);assert.equal(s1.laterUntil,199);
 assert.deepEqual(s2.laterUncited.map(x=>x.id),[later2.id]);assert.equal(s2.laterUntil,300);
 // a cited record follows its citation, not the window
 const cited=rec(260,'丘陵で住宅街区の利用が減る',{kind:'housing-underused',buildingId:'hill-residential-00003',relatedIds:[a.id]});
 const w=associationsE1(state([a,same,later1,b,later2,cited]),300);
 assert.deepEqual(w.series[0].citing.map(x=>x.id),[cited.id]);
 assert.ok(!w.series[1].laterUncited.some(x=>x.id===cited.id));
});

test('records after Y are never read: the series of Y stays when it extends later', () => {
 const a=short(100,'川辺'),b=short(120,'川辺');
 const up=rec(130,'川辺で住宅街区の利用が減る',{kind:'housing-underused',buildingId:'river-residential-00001',relatedIds:[b.id]});
 const late=short(140,'川辺');
 const cite2=rec(141,'川辺で住宅街区の利用が減る',{kind:'housing-underused',buildingId:'river-residential-00002',relatedIds:[a.id]});
 const t=[{id:'food-100/0',episodeId:'food-100',episodeKind:'food',year:100,seq:0,kind:'started',evidence:[{type:'record',id:a.id}],state:{}},
  {id:'food-100/1',episodeId:'food-100',episodeKind:'food',year:140,seq:1,kind:'response-failed',evidence:[{type:'record',id:late.id}],state:{}}];
 const full=state([a,b,up,late,cite2],t),cut=state([a,b,up],t.slice(0,1),130);
 const x=associationsE1(full,130),y=associationsE1(cut,130);
 assert.deepEqual(x,y);
 assert.deepEqual(x.series[0].shortages.map(s=>s.year),[100,120]);
 assert.deepEqual(x.series[0].episodes[0].transitions.map(s=>s.year),[100]);
 assert.equal(x.series[0].shortagesInEpisodes,1);
 // at 145 the same series has grown: E1 of 130 did not move (it is derived again, never stored)
 assert.deepEqual(associationsE1(full,145).series[0].shortages.map(s=>s.year),[100,120,140]);
 assert.deepEqual(associationsE1(full,130),x);
});

test('a public space is placed by its structured id, never by its title', () => {
 const a=short(100,'入り江');
 const ps=rec(108,'川辺の寄り合いの空地が草に覆われ始める',{kind:'public-space-overgrown',publicSpaceId:'public-coast-inlet-assembly-500',relatedIds:['60-1',a.id]});
 const v=associationsE1(state([a,ps]),200);
 assert.equal(v.series[0].citing[0].kind,'public-space');assert.equal(v.series[0].citing[0].district,2);
 assert.equal(v.series[0].citingCounts['public-space'],1);assert.deepEqual(v.unclassified,[]);
});

test('unclassified records are reported, not guessed; the input is never changed', () => {
 const a=short(100,'入り江');
 const odd=rec(101,'橋が傷む',{kind:'building-damaged',buildingId:'bridge-0',relatedIds:[a.id]});
 const s=deepFreeze(state([a,odd]));const before=JSON.stringify(s);
 const v=associationsE1(s,200);
 assert.deepEqual(v.unclassified,[odd.id]);
 assert.equal(v.series[0].citing[0].district,null);
 assert.equal(JSON.stringify(s),before);
 assert.deepEqual(associationsE1(s,200),v);
});

test('a real review world: E1 of a past year from the later state equals E1 of the world stopped there; nothing changes', async () => {
 const P='hardship-linked+decisions-d2b+episodes-all-d3e+weights-d3e-a+population-d4b-p134-L1-up-C2+recovery-d4c2-rp-s1-hl1+institutions-d4c3-i3+memory-d4c4-r0';
 const go=async(w,to)=>{while(w.terrain.review.state.year<to||w.terrain.review.state.pending){const s=w.terrain.review.state;w=s.pending?await chooseReviewWorld(w,'random'):await advanceReviewWorld(w,to-s.year,'automatic');}return w;};
 const sha=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
 let w=await go(await createReviewWorld(3,P),700);
 const at700=associationsE1(w.terrain.review.state,700),h700=sha(w.terrain.review.state);
 assert.equal(sha(w.terrain.review.state),h700);
 w=await go(w,1200);
 const s=w.terrain.review.state,h=sha(s);
 assert.deepEqual(associationsE1(s,700),at700);
 assert.equal(sha(s),h);
 assert.ok(at700.series.length>0);
 // the same world advanced without E1 ends in the same state
 const u=await go(await createReviewWorld(3,P),1200);assert.equal(sha(u.terrain.review.state),h);
});
