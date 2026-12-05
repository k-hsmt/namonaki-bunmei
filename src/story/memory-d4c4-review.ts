/**
 * Issue #40 D4c-4 (review-only; docs/issue40-d4c4-design.md §8.1, Human review §12): R0. When a choice asks an
 * institution to grow and its strength does not change (it is at 100), the memory is left as it was: no log entry, no
 * new `lastChanged`. The choice itself (the decision, its chronicle record, the receipts) is kept as before.
 * Never used by a production entry; a trial passes the setting through the review event policy
 * (story/event-policy-d2a-review), and the engine hands it to remember() as an argument (no shared flag).
 */
export interface MemorySettingD4c4 {readonly id:'memory-d4c4-r0';readonly unchanged:'skip'}
export const MEMORY_SETTINGS_D4C4:Readonly<Record<'r0',MemorySettingD4c4>>=Object.freeze({
 r0:Object.freeze({id:'memory-d4c4-r0',unchanged:'skip'} as const),
});
export type MemorySettingName=keyof typeof MEMORY_SETTINGS_D4C4;
/** Only the settings defined here are accepted (a look-alike object is rejected). */
export function isMemorySetting(v:unknown):v is MemorySettingD4c4 {return Object.values(MEMORY_SETTINGS_D4C4).includes(v as MemorySettingD4c4);}
