import { describe, expect, it } from 'vitest';
import { resolveDamage, type DamageSetup } from '../src/TakeDamage';

const setup = (over: Partial<DamageSetup> = {}): DamageSetup => ({ major: 8, severe: 15, hpFree: 6, armorFree: 3, armorScore: 3, inShell: false, noArmor: false, unyielding: false, fragile: false, ...over });
const hit = (n: number, o: Partial<{ resist: boolean; direct: boolean; armor: boolean; kind: 'physical' | 'magic' }> = {}, s = setup()) =>
  resolveDamage(n, o.kind ?? 'physical', { resist: !!o.resist, direct: !!o.direct, armor: !!o.armor }, s);

describe('taking damage', () => {
  it('compares to the thresholds', () => {
    expect(hit(7).level).toBe(1);
    expect(hit(8).level).toBe(2);
    expect(hit(14).level).toBe(2);
    expect(hit(15).level).toBe(3);
    expect(hit(0).level).toBe(0);
  });
  it('an Armor Slot lowers the severity by one', () => {
    expect(hit(9, { armor: true }).level).toBe(1);
    expect(hit(5, { armor: true }).level).toBe(0);
  });
  it('no Armor Slot against direct damage, without free slots, or in a Frenzy', () => {
    expect(hit(9, { armor: true, direct: true }).level).toBe(2);
    expect(hit(9, { armor: true }, setup({ armorFree: 0 })).level).toBe(2);
    expect(hit(9, { armor: true }, setup({ noArmor: true })).level).toBe(2);
  });
  it('resistance halves the damage, rounded up', () => {
    expect(hit(16, { resist: true }).amount).toBe(8);
    expect(hit(9, { resist: true }).amount).toBe(5);
  });
  it('a shell absorbs physical damage only', () => {
    const s = setup({ inShell: true });
    expect(hit(11, {}, s).amount).toBe(8);
    expect(hit(11, { kind: 'magic' }, s).amount).toBe(11);
  });
});
