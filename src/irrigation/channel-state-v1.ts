/** Issue #40 D5-2a S1: the channel state of a year, read from the recorded events (moved unchanged from replay-v1.ts). */
import type {ChannelEvent,ChannelState} from './review-types-v1.js';
export function channelStateAt(events:readonly ChannelEvent[],year:number):ChannelState|null {let lo=0,hi=events.length;while(lo<hi){const m=(lo+hi)>>1;if(events[m]!.year<=year)lo=m+1;else hi=m;}return lo?events[lo-1]!.after:null;}
