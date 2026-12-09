/**
 * Issue #144 stage 2 (civilization-rule-v2 since D5-1b): #34's long-term climate deviations of a world, year by year, rebuilt from its seed by
 * the environment writer's rule (environment-coupled-v2 calm controls from year 0: calmClimateTarget per century, and
 * the humidity and temperature move by 1 toward the century's control every second year). Pure; cached by prefix (a
 * year's value never depends on how far the series was asked). Imported only by the rule (story/civilization-rule): a save
 * reader never loads it (it reads a climate producer).
 */
import {calmClimateTarget} from '../environment/calm-climate-v1.js';
import type {ClimateTarget} from '../environment/model-v1.js';

const deviations=new Map<number,{humidity:number[];temperature:number[];targets:ClimateTarget[]}>();
export function climateDeviation(seed:number,year:number):{humidity:number;temperature:number} {
 if(!Number.isSafeInteger(year)||year<0)throw Error('climate deviation: invalid year');
 let d=deviations.get(seed);if(!d){d={humidity:[0],temperature:[0],targets:[calmClimateTarget(seed,0,0)]};deviations.set(seed,d);}
 for(let y=d.humidity.length;y<=year;y++){if(y%100===0)d.targets.push(calmClimateTarget(seed,y,0));const g=d.targets[Math.floor(y/100)]!;
  const h=d.humidity[y-1]!,te=d.temperature[y-1]!;d.humidity.push(y%2===0?h+Math.sign(g.humidity-h):h);d.temperature.push(y%2===0?te+Math.sign(g.temperature-te):te);}
 return {humidity:d.humidity[year]!,temperature:d.temperature[year]!};
}
