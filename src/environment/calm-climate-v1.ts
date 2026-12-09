/**
 * The calm climate controls (environment-coupled-v2), a pure function of the seed and the century. Kept apart from the
 * environment writer (Issue #40 D5-3a) so the v11 save reader can rebuild the climate deviation without loading it.
 */
import {terrainHash} from '../terrain/terrain-hash-v1.js';
import type {ClimateTarget} from './model-v1.js';
/** One 100-year excursion per 500-year era; the other controls stay near neutral.
 * Recorded controls, not rerolled observation. Indices are normalized, not °C/mm. */
export function calmClimateTarget(seed:number,year:number,start=0):ClimateTarget {
 if(!Number.isSafeInteger(year)||!Number.isSafeInteger(start)||start<0||year<start||year%100||start%100)throw Error('Invalid calm climate interval');
 const era=Math.floor((year-start)/500),phase=(year-start)%500,hash=(key:string)=>terrainHash(['environment-calm-v2',seed,era,key]);
 let humidity=hash('humidity')%9-4,temperature=hash('temperature')%9-4;
 if(phase===200){switch(hash('kind')%4){case 0:humidity=-(48+hash('strength')%9);break;case 1:humidity=48+hash('strength')%9;break;case 2:temperature=-(32+hash('strength')%9);break;case 3:temperature=32+hash('strength')%9;break;}}
 return {year,humidity,temperature};
}
