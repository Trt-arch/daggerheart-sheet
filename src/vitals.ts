/** Health and Stress boxes: only the solid-bordered boxes belong to the character, so the limit is the number of solid boxes. */
export const ownedCount = (solid: boolean[]) => solid.filter(Boolean).length;
export const markedCount = (values: boolean[]) => values.filter(Boolean).length;
/** Marks the first `n` owned (solid) boxes and clears the rest. */
export const markFirst = (values: boolean[], solid: boolean[], n: number): boolean[] => {
  let left = Math.max(0, n);
  return values.map((_, i) => (solid[i] && left > 0 ? (left--, true) : false));
};
/** Clicking the k-th owned box (0-based) marks up to it; clicking the last marked one removes it. */
export const clickOwned = (values: boolean[], solid: boolean[], k: number): boolean[] =>
  markFirst(values, solid, markedCount(values) === k + 1 ? k : k + 1);
/** First 6 boxes solid when a character has none yet (the usual starting Hit Points and Stress). */
export const defaultSolid = (solid: boolean[]): boolean[] => (solid.some(Boolean) ? solid : solid.map((_, i) => i < 6));

/**
 * Boxes after temporary effects: a positive `extra` turns the next dotted boxes into buff boxes you can mark, a negative `extra`
 * crosses out your last solid boxes. `owned` is what you can mark right now.
 */
export function effectiveSolid(solid: boolean[], extra: number) {
  const buff = solid.map(() => false), cut = solid.map(() => false);
  if (extra > 0) { let n = extra; solid.forEach((v, i) => { if (!v && n > 0) { buff[i] = true; n--; } }); }
  if (extra < 0) { let n = -extra; for (let i = solid.length - 1; i >= 0 && n > 0; i--) if (solid[i]) { cut[i] = true; n--; } }
  return { owned: solid.map((v, i) => (v && !cut[i]) || buff[i]), buff, cut };
}
