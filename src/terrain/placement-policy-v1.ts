/**
 * Issue #40 D5-2a S6 (docs/issue40-d5-design.md §23.3, §24.1): the recorded placement policies (their ids are written in
 * saves). Constants only: the save shapes read them without loading the old save module or the placement search.
 */
import {groundReviewLimits} from './ground-access-review.js';

export const compactPlacementPolicy=Object.freeze({id:'terrain-placement-v1' as const,reservationMode:'field-only' as const,limits:groundReviewLimits});
export const organicPlacementPolicy=Object.freeze({id:'terrain-placement-v2' as const,reservationMode:'field-only' as const,limits:groundReviewLimits});
export const productionPlacementPolicy=Object.freeze({id:'terrain-placement-v3' as const,reservationMode:'field-only' as const,limits:groundReviewLimits});
