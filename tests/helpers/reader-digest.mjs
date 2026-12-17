/**
 * Issue #40 D5-2a: a digest of what the readers show of a world (tests/reader-isolation-d5-2a.test.mjs): the past
 * observation (the targets of each site and the history of each target), the status and the graphs, the memory, and the
 * scene with its painter, at several confirmed years. It imports the reader modules only, so it can run where the
 * generation modules are blocked.
 */
import {createHash} from 'node:crypto';
import {historicalSourceOf,historicalTargetsAt,historicalSubjectAt,historicalSiteIds} from '../../dist/story/historical-records.js';
import {civilizationStatusView,metricSeries,recordMarkers} from '../../dist/story/civilization-status-view.js';
import {observeCivilizationMetrics,civilizationMetricKeys} from '../../dist/story/civilization-metrics.js';
import {lastObservedYear,memoryOf,legacySummary} from '../../dist/story/civilization-state-read.js';
import {associationsE1,e1RoleOf} from '../../dist/story/association-e1.js';
import {e1BackgroundView} from '../../dist/ui/e1-background-model.js';
import {architectureProductionSession,observeGeneratedWorldSession,worldStructurePainter,worldStreetscapeAt,worldArchitectureChronicle,worldFloraAt} from '../../dist/story/world-view.js';

const sha=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
export async function readerDigest(world){
 const session=architectureProductionSession(world),state=session.state,last=lastObservedYear(state);
 const years=[...new Set([0,Math.floor(last/4),Math.floor(last/2),last])];
 const source=historicalSourceOf(session),painter=worldStructurePainter(session);
 const out={last,years,targets:0,subjects:0,scenes:0,parts:{}};const part=(k,v)=>{out.parts[k]=sha(v);};
 for(const year of years){
  part('status:'+year,civilizationStatusView(state,year));
  part('metrics:'+year,observeCivilizationMetrics(state,year));
  for(const site of historicalSiteIds){
   const targets=historicalTargetsAt(source,site,year);out.targets+=targets.length;
   part('targets:'+site+':'+year,targets);
   const subjects=targets.map(t=>historicalSubjectAt(source,t.ref,year));out.subjects+=subjects.length;
   part('subjects:'+site+':'+year,subjects);
  }
  // D5-2b-2: 「この記録の背景」 — the entry of every record of year ≤ this year, and the background of each entry
  {const by=new Map(state.history.map(r=>[r.id,r])),v=associationsE1(state,year),views=[];
   for(const r of state.history){if(r.year>year)break;const role=e1RoleOf(r,year,id=>by.get(id));views.push([r.id,role,role?e1BackgroundView(v,r.id,state.history,last):null]);}
   out.e1Entries=(out.e1Entries??0)+views.filter(x=>x[1]).length;part('e1:'+year,views);}
  for(let i=0;i<3;i++){
   const o=observeGeneratedWorldSession(session,year,i);out.scenes++;
   part('scene:'+i+':'+year,{snapshot:o.snapshot,composition:o.composition});
   part('flora:'+i+':'+year,{views:painter.flora(o).views,season:painter.flora(o).season,fauna:painter.faunaKey(o),floraAt:worldFloraAt(session,year,i)});
   part('streetscape:'+i+':'+year,worldStreetscapeAt(session,year,i)??null);
  }
 }
 for(const key of civilizationMetricKeys)part('series:'+key,metricSeries(state,key,0,last));
 part('markers',recordMarkers(state,0,last));
 part('memory',{memory:memoryOf(state),summary:legacySummary(state)});
 part('chronicle',worldArchitectureChronicle(session));
 return out;
}
