/**
 * Issue #40 D4b (review only): a supplementary probe of six worlds (seeds given) for base, xkc, p1, p3 and p1234 —
 * the spread of the civilization's food within a world (years 1001..5000), the year the population first comes within
 * 5% of its late (last 2000 years) mean, the spread of the districts' mean coverage, the share of years the population
 * fell, and the largest fall within 100 years (from year 1100). Usage: node scripts/audit-issue40-d4b-probe.mjs 3,20,45,92,11,18
 */
import {createReviewWorld,advanceReviewWorld,chooseReviewWorld} from '../dist/story/review-save-d2b.js';
import {populationTotalsBetween} from '../dist/story/observations.js';
const D3E='hardship-linked+decisions-d2b+episodes-all-d3e',H=5000;
const RUNS={base:D3E,xkc:D3E+'+indicators-d4a-xkc',p1:D3E+'+population-d4b-p1',p3:D3E+'+population-d4b-p3',p1234:D3E+'+population-d4b-p1234'};
const q=(a,p)=>{const b=[...a].sort((x,y)=>x-y);return b[Math.floor(p*(b.length-1))];},mean=a=>a.reduce((x,y)=>x+y,0)/a.length,sd=a=>{const m=mean(a);return Math.sqrt(mean(a.map(v=>(v-m)**2)));};
for(const seed of process.argv[2].split(',').map(Number))for(const [k,p] of Object.entries(RUNS)){
 const cap=[];let w=await createReviewWorld(seed,p);
 while(w.terrain.review.state.year<H||w.terrain.review.state.pending){const s=w.terrain.review.state;w=s.pending?await chooseReviewWorld(w,'random',{economy:x=>cap.push(x)}):await advanceReviewWorld(w,H-s.year,'automatic',{economy:x=>cap.push(x)});}
 const s=w.terrain.review.state,pop=populationTotalsBetween(s.observation,0,H).map(x=>x.population),food=s.observation.metrics.values.slice(1001,H+1).map(v=>v[0]);
 const late=mean(pop.slice(-2000)),conv=pop.findIndex(v=>Math.abs(v-late)/late<.05);
 const cov=cap.slice(1000).map(x=>mean(x.economy.districts.map(d=>d.coverage??1)));
 // year-over-year population changes after 1000: share of years falling, largest 100-year fall
 let falls=0,maxFall=0;for(let y=1001;y<=H;y++){if(pop[y]<pop[y-1])falls++;}for(let y=1100;y<=H;y++)maxFall=Math.max(maxFall,1-pop[y]/Math.max(...pop.slice(y-100,y)));
 console.log(JSON.stringify({seed,k,late:Math.round(late),conv,foodSd:+sd(food).toFixed(2),food10:+q(food,.1).toFixed(1),food90:+q(food,.9).toFixed(1),covSd:+sd(cov).toFixed(4),fallYears:+(falls/4000).toFixed(3),max100yFall:+maxFall.toFixed(3)}));
}
