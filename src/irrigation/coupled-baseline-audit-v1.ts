/** The phase receipt of the land driver (C2 foundation). D5-2a-2: the standalone baseline audit is removed. */
import type {LandPhaseReceipt} from '../story/generated-land-batch-internal.js';

export interface BaselinePhaseReceipt extends LandPhaseReceipt {readonly draws:number}
