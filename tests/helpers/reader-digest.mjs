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
