import { describe, expect, it } from 'vitest';
import { cardTotals, clearFxOnRest, loreMod, loreSlots, type FxCtx } from '../src/cardFx';

const ctx = (over: Partial<FxCtx> = {}): FxCtx => ({
  traits: { Agility: 3, Strength: 1, Finesse: 0, Instinct: 0, Presence: 0, Knowledge: 0 }, tier: 1, armorWorn: true, stressMarked: 0, stressSlots: 6,
  domainCount: () => 0, baseMajor: 5, baseSevere: 11, baseArmor: 3, prof: 1, ...over,
});
const domain = (name: string, fx?: Record<string, number>) => ({ name, kind: 'domain', location: 'inventory', fx });
const total = (cards: ReturnType<typeof domain>[], c = ctx()) => ({ evasion: 0, armor: 0, major: 0, severe: 0, damage: 0, attack: 0, prof: 0, spell: 0, ...cardTotals(cards, c).total });

describe('domain cards', () => {
  it('Untouchable gives half your Agility as Evasion', () => expect(total([domain('Untouchable')]).evasion).toBe(1));
  it('Fortified Armor needs armor', () => {
    expect(total([domain('Fortified Armor')])).toMatchObject({ major: 2, severe: 2 });
    expect(total([domain('Fortified Armor')], ctx({ armorWorn: false })).major).toBe(0);
  });
  it('Bare Bones replaces armor and thresholds when no armor is worn', () => {
    const t = total([domain('Bare Bones')], ctx({ armorWorn: false, baseArmor: 0, baseMajor: 0, baseSevere: 0 }));
    expect(t).toMatchObject({ armor: 4, major: 9, severe: 19 });
    expect(total([domain('Bare Bones')]).armor).toBe(0);
  });
  it('the Touched cards need four cards of their domain', () => {
    expect(total([domain('Blade-touched')], ctx({ domainCount: () => 3 })).severe).toBe(0);
    expect(total([domain('Blade-touched')], ctx({ domainCount: () => 4 }))).toMatchObject({ severe: 4, attack: 2 });
  });
  it('Frenzy adds damage and Severe threshold only while on', () => {
    expect(total([domain('Frenzy')]).damage).toBe(0);
    expect(total([domain('Frenzy', { frenzy: 1 })])).toMatchObject({ damage: 10, severe: 8 });
  });
  it('cards in the vault do nothing (except Vitality)', () => {
    expect(total([{ ...domain('Untouchable'), location: 'vault' }]).evasion).toBe(0);
  });
  it('rests turn off what ends there', () => {
    const cards = [domain('Full Surge', { surge: 1 }), domain('Frenzy', { frenzy: 1 })];
    expect(clearFxOnRest(cards, 'short')[0].fx).toEqual({});
    expect(clearFxOnRest(cards, 'long')[0].fx).toEqual({});
    expect(clearFxOnRest(cards, 'long')[1].fx).toEqual({ frenzy: 1 });
  });
});

describe('ancestry, community and subclass cards', () => {
  const card = (kind: string, name: string, features: { name: string; text: string }[], sections: { tier: string; features: { name: string; text: string }[] }[] = []) =>
    ({ kind, name, location: 'inventory', catalogFeatures: features, catalogSections: sections });
  const stalwart = card('subclass', 'Stalwart', [], [
    { tier: 'Foundation', features: [{ name: 'Unwavering', text: 'Gain a permanent +1 bonus to your damage thresholds.' }] },
    { tier: 'Specialization', features: [{ name: 'Unrelenting', text: 'Gain a permanent +2 bonus to your damage thresholds.' }] },
    { tier: 'Mastery', features: [{ name: 'Undaunted', text: 'Gain a permanent +3 bonus to your damage thresholds.' }] },
  ]);
  it('subclass features unlock by tier (Specialization at level 5, Mastery at level 8)', () => {
    expect(loreMod(stalwart, 1, 0).mod.major).toBe(1);
    expect(loreMod(stalwart, 2, 0).mod.major).toBe(1);
    expect(loreMod(stalwart, 3, 0).mod.major).toBe(3);
    expect(loreMod(stalwart, 4, 0).mod.major).toBe(6);
  });
  it('reads Evasion, Armor and threshold bonuses from the text', () => {
    expect(loreMod(card('ancestry', 'Simiah', [{ name: 'Nimble', text: 'Gain a permanent +1 bonus to your Evasion at character creation.' }]), 1, 0).mod.evasion).toBe(1);
    expect(loreMod(card('ancestry', 'Earthkin', [{ name: 'Stoneskin', text: 'Gain a permanent +1 bonus to your Armor Score and damage thresholds at character creation.' }]), 1, 0).mod)
      .toMatchObject({ armor: 1, major: 1, severe: 1 });
  });
  it('Galapa Shell adds your Proficiency to thresholds', () => {
    expect(loreMod(card('ancestry', 'Galapa', [{ name: 'Shell', text: 'Gain a bonus to your damage thresholds equal to your Proficiency.' }]), 1, 3).mod).toMatchObject({ major: 3, severe: 3 });
  });
  it('slots, and ignores conditional sentences', () => {
    const giant = card('ancestry', 'Giant', [{ name: 'Endurance', text: 'Gain an additional Hit Point slot at character creation.' }]);
    const human = card('ancestry', 'Human', [{ name: 'High Stamina', text: 'Gain an additional Stress slot at character creation.' }]);
    expect(loreSlots([giant, human], 1)).toEqual({ hp: 1, stress: 1 });
    expect(loreMod(card('subclass', 'X', [{ name: 'Y', text: 'When you are hurt, gain a permanent +2 bonus to your Evasion.' }]), 1, 0).mod.evasion ?? 0).toBe(0);
  });
});
