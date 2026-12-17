/**
 * Issue #40 D5-3b-2 (Issue #164, Human decision Q6): the single definition of a birth's MINIMAL FORM.
 *
 * Human decision A on D2-b2 tests only the excess of a birth's air space over its minimal form, and the fallback
 * chain's last stage (stage 6, D5-3b-2) builds exactly this form. Both the air-space measure (airspace-v1) and the
 * birth grammar (grammar-v1) use this one definition, so the form the chain ends on and the form the measure exempts
 * cannot drift apart. The definition is unchanged from airspace-v1 (D5):
 *  - roof R05, normal eaves, low pitch; thatch becomes shingle;
 *  - a second storey of a non-hall building becomes one storey (it is added by the town's scale or inherited, and is
 *    not guaranteed by the plot); a hall keeps its storeys (architecture-use-rules-v1 makes them part of a hall);
 *  - entrance E3 (under deep eaves) becomes E1, or E5 on foundation F5;
 *  - every other axis (walls, structure, foundation, use, tradition, ornaments, palette) is kept.
 * Depends only on the vocabulary types: no grammar, drawing, scene, housing or progression module.
 */
import type {PartialSpec,Use} from './vocab-v1.js';

type Spec=PartialSpec&{readonly use:Use};
/** The axes the minimal form may change, in the order stage 6 records its substitutions. */
export const MINIMAL_FORM_AXES=['roofFamily','eaves','pitch','roofMaterial','storeys','entrance'] as const;
export type MinimalFormAxis=typeof MINIMAL_FORM_AXES[number];

export function minimalForm<T extends Spec>(spec:T):T {
 // D5: a second storey of a non-hall building is added by the town's scale, not guaranteed by the plot: it is tested
 return {...spec,roofFamily:'R05',eaves:'normal',pitch:'low',...(spec.roofMaterial==='thatch'?{roofMaterial:'shingle'}:{}),
  ...((spec.storeys??1)>1&&spec.use!=='hall'?{storeys:1}:{}),
  ...(spec.entrance==='E3'?{entrance:spec.foundation==='F5'?'E5':'E1'}:{})};
}
/** True when `spec` already is its own minimal form on every axis the minimal form may change. */
export function isMinimalForm(spec:Spec):boolean {
 const m=minimalForm(spec);
 return MINIMAL_FORM_AXES.every(axis=>spec[axis]===m[axis]);
}
