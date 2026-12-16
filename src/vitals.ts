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
