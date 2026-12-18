import { describe, expect, it } from 'vitest';
import { analyse } from '../src/abilities';

describe('Hope-spend abilities that clear marks', () => {
  it('reads "spend 3 Hope to clear 2 Armor Slots"', () => {
    const a = analyse('Frontline Tank', '**Spend 3 Hope** to clear 2 Armor Slots.');
    expect(a.costs).toMatchObject([{ kind: 'hope', n: 3 }]);
    expect(a.clears).toEqual([{ kind: 'armor', n: 2 }]);
  });
  it('reads Stress and words for numbers', () => {
    expect(analyse('Deadly Determination', 'Spend 3 Hope to clear 2 Stress.').clears).toEqual([{ kind: 'stress', n: 2 }]);
    expect(analyse('x', 'Spend a Hope to clear a Hit Point.').clears).toEqual([{ kind: 'hp', n: 1 }]);
  });
  it('leaves clears on allies to the table', () => {
    const a = analyse('Life Support', 'Spend 3 Hope to clear a Hit Point on an ally within Close range.');
    expect(a.clears).toEqual([]);
    expect(a.clearsAllies).toBe(true);
  });
});
