/**
 * Issue #40 D3e (first step): the four systems together on the D2c episode frame (review-only; definition set
 * `all-d3e`). The definitions are those of D3a–D3d, unchanged: none reads another's episodes, so each must run in the
 * integrated trial exactly as it ran alone (the audit checks it). No effect on the world.
 */
import {defineEpisodeSet} from './episode-d2c-review.js';
import {EPISODE_FOOD_D3A} from './episode-food-d3a-review.js';
import {EPISODE_TRADE_D3B} from './episode-trade-d3b-review.js';
import {EPISODE_RECOVERY_D3C} from './episode-recovery-d3c-review.js';
import {EPISODE_SOCIETY_D3D} from './episode-society-d3d-review.js';

export const EPISODE_ALL_D3E=defineEpisodeSet('all-d3e',[EPISODE_FOOD_D3A,EPISODE_TRADE_D3B,EPISODE_RECOVERY_D3C,EPISODE_SOCIETY_D3D].flatMap(set=>set.definitions));
