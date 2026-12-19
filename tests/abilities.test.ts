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

import { splitFeatures } from '../src/abilities';
describe('custom card feature text', () => {
  it('sorts text into named features', () => {
    const f = splitFeatures('Flame Step: Move to a point within Far range.\nSpend a Hope: clear a Stress.\n**Ember Skin.** Gain +1 Armor.\n_Cooldown:_ once per rest');
    expect(f?.map((x) => x.name)).toEqual(['Flame Step', 'Ember Skin', 'Cooldown']);
    expect(f?.[0].text).toContain('Spend a Hope: clear a Stress.'); // a sentence with a colon is not a title
  });
  it('returns null without feature names', () => { expect(splitFeatures('Just some words.\nMore words.')).toBeNull(); });
});

import { reflow } from '../src/abilities';
describe('pasted text with hard line breaks', () => {
  it('joins wrapped lines, keeps paragraphs and list items', () => {
    const t = 'Gastando 1 de Esperança, você pode\nprever o resultado.\n- Em um adversário: Preveja\nde maneira resumida\n- Em um aliado: o alvo rola\n\nSegundo parágrafo\ncontinua.';
    expect(reflow(t)).toBe('Gastando 1 de Esperança, você pode prever o resultado.\n- Em um adversário: Preveja de maneira resumida\n- Em um aliado: o alvo rola\n\nSegundo parágrafo continua.');
  });
});
