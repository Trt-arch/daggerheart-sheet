import { describe, expect, it } from 'vitest';
import { clickOwned, defaultSolid, effectiveSolid, markFirst, markedCount, ownedCount } from '../src/vitals';

const row = (n: number, owned: number) => Array.from({ length: n }, (_, i) => i < owned);

describe('Hit Point and Stress boxes', () => {
  it('counts owned boxes and marks', () => {
    expect(ownedCount(row(12, 6))).toBe(6);
    expect(markedCount([true, false, true])).toBe(2);
  });
  it('marks only owned boxes, in order', () => {
    expect(markFirst(row(12, 0), [true, false, true, true], 2).slice(0, 4)).toEqual([true, false, true, false]);
    expect(markedCount(markFirst(row(12, 0), row(12, 6), 99))).toBe(6);
  });
  it('clicking the last marked box removes it, otherwise marks up to the clicked one', () => {
    const solid = row(12, 6);
    expect(markedCount(clickOwned(row(12, 0), solid, 2))).toBe(3);
    expect(markedCount(clickOwned(markFirst(row(12, 0), solid, 3), solid, 2))).toBe(2);
  });
  it('gives the usual 6 boxes to a new character', () => {
    expect(ownedCount(defaultSolid(row(12, 0)))).toBe(6);
    expect(ownedCount(defaultSolid(row(12, 7)))).toBe(7);
  });
  it('turns the next dotted boxes into buff boxes for a positive effect', () => {
    const r = effectiveSolid(row(12, 6), 2);
    expect(ownedCount(r.owned)).toBe(8);
    expect(r.buff.slice(6, 8)).toEqual([true, true]);
  });
  it('permanent extra boxes (level-ups, cards) count but are not tinted as buffs', () => {
    const r = effectiveSolid(row(12, 6), 2, 1);
    expect(ownedCount(r.owned)).toBe(8);
    expect(r.buff.filter(Boolean).length).toBe(1);
  });
  it('crosses out the last solid boxes for a negative effect', () => {
    const r = effectiveSolid(row(12, 6), -2);
    expect(ownedCount(r.owned)).toBe(4);
    expect(r.cut.slice(4, 6)).toEqual([true, true]);
  });
});
