/**
 * Issue #40 D5-2a S1: the check of a recorded irrigation decision receipt. Moved unchanged from history-v1.ts (the v1
 * irrigation review over an old world save) so that the production history reads it without the old save module.
 */
import {wireObject} from '../story/generated-state-review.js';
import type {ChannelAttempt} from './review-types-v1.js';
const reasons=['unsupported-site','unknown-history','unconfirmed-year','no-active-field','no-owned-intake','no-flat-route','occupied','access-loss','too-long','search-limit','awaiting-backfill'];
export function checkAttempt(a:unknown):ChannelAttempt {
 const q=wireObject(a,['year','cause','recordId','outcome','systemId','reason','metrics','diagnostics']);
 if(!Number.isSafeInteger(q.year)||typeof q.recordId!=='string'||!['built','maintained','repaired','hold'].includes(q.outcome as string)||q.systemId!==null&&typeof q.systemId!=='string'||q.reason!==null&&!reasons.includes(q.reason as string)||!Array.isArray(q.diagnostics)||q.diagnostics.length>1000)throw Error('Invalid irrigation decision receipt');
 if(q.metrics!==null){const m=wireObject(q.metrics,['searchStates','intakes','fields','candidates','accessChecks','walkVisits','accessRejected']);if(Object.values(m).some(n=>!Number.isSafeInteger(n)||Number(n)<0||Number(n)>20000000)||Number(m.searchStates)>250000||Number(m.candidates)>128||Number(m.accessChecks)>Number(m.candidates)||Number(m.accessRejected)>Number(m.accessChecks))throw Error('Invalid search receipt bounds');}
 for(const d of q.diagnostics){const x=wireObject(d,['year','causeRecordId','fieldId','reason','candidates']);if(x.year!==q.year||x.causeRecordId!==q.recordId||x.fieldId!==null&&typeof x.fieldId!=='string'||!reasons.includes(x.reason as string)||!Number.isSafeInteger(x.candidates)||Number(x.candidates)<0||Number(x.candidates)>128)throw Error('Invalid proposal diagnostic');}
 return a as ChannelAttempt;
}
