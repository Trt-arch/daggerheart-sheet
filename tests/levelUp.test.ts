import { describe, expect, it } from 'vitest';
import { emptyLevelUpProgress, levelChores, levelFx, normalizeLevelUpProgress, pendingChores } from '../src/levelUp';

describe('level and level-up sheet', () => {
  it('adds the level to thresholds and Proficiency at levels 2, 5 and 8', () => {
    const p = emptyLevelUpProgress();
    expect(levelFx(p, 1)).toMatchObject({ thresholds: 1, prof: 0 });
    expect(levelFx(p, 2).prof).toBe(1);
    expect(levelFx(p, 5)).toMatchObject({ thresholds: 5, prof: 2 });
    expect(levelFx(p, 10)).toMatchObject({ thresholds: 10, prof: 3 });
  });
  it('counts each ticked option', () => {
    const p = emptyLevelUpProgress();
    p.tier2.checks = { evasion: 1, hp: 1, stress: 2 };
    p.tier3.checks = { evasion: 1, proficiency: 2 };
    expect(levelFx(p, 5)).toMatchObject({ evasion: 2, hp: 1, stress: 2, prof: 3 });
  });
  it('a half-ticked Proficiency option does not count yet', () => {
    const p = emptyLevelUpProgress();
    p.tier3.checks = { proficiency: 1 };
    expect(levelFx(p, 5).prof).toBe(2);
  });
  it('repairs odd saved data', () => {
    const p = normalizeLevelUpProgress({ tier2: { checks: { hp: 99, nonsense: 3 } } });
    expect(p.tier2.checks).toEqual({ hp: 2 });
  });
  it('asks for a new Experience at levels 2, 5 and 8, and for clearing trait marks from level 5', () => {
    expect(levelChores(1)).toEqual([]);
    expect(levelChores(2).map((c) => c.id)).toEqual(['l2-exp']);
    expect(levelChores(5).map((c) => c.id)).toEqual(['l2-exp', 'l5-exp', 'l5-traits']);
    expect(levelChores(8)).toHaveLength(5);
  });
  it('remembers finished chores', () => {
    const p = normalizeLevelUpProgress({ done: { 'l2-exp': true, junk: 'yes' } });
    expect(pendingChores(p, 5).map((c) => c.id)).toEqual(['l5-exp', 'l5-traits']);
  });
});
