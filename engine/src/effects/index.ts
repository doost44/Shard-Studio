import type { EffectDef } from '../nodes';
import { liquify, plane, stretch } from './warp';
import { slices, mosh, jpeg, rgbSplit } from './damage';
import { glaze, contours, crt } from './look';
import { saw, tear, grain } from './rough';

/** The ten techniques ported from a3-look-toolkit/distort.js, plus saw, tear and grain. */
export const EFFECTS: Record<string, EffectDef> = Object.fromEntries(
  [liquify, glaze, contours, slices, stretch, plane, mosh, jpeg, rgbSplit, crt, saw, tear, grain].map((e) => [e.id, e]),
);

export function registerEffect(def: EffectDef) {
  EFFECTS[def.id] = def;
}
