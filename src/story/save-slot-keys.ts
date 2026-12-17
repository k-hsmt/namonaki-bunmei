/**
 * Issue #40 D5-2a S1 (docs/issue40-d5-design.md §23.3, §24.2): the browser slot keys of every save version, in one
 * module without dependencies. The v11 slot frame (production-storage.ts) lists the earlier slots by these keys only
 * (never parsing them); the modules that wrote them re-export the same constants.
 */
export const WORLD_SAVE_V11_KEY='namonaki-story-v11';
export const CLIMATE_WORLD_SAVE_KEY='namonaki-story-v10';
export const ARCHITECTURE_WORLD_SAVE_KEY='namonaki-story-v9';
export const TERRAIN_WORLD_SAVE_KEY='namonaki-story-v8';
export const ECONOMIC_WORLD_SAVE_KEY='namonaki-story-v7';
export const IRRIGATED_WORLD_SAVE_KEY='namonaki-story-v6';
export const WORLD_SAVE_KEY='namonaki-story-v5';
export const CURRENT_SAVE_KEY='namonaki-story-v4';
export const LEGACY_SAVE_KEYS=['namonaki-story-v3','namonaki-story-v2'] as const;
