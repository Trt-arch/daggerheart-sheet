export type LevelUpTierKey = 'tier2' | 'tier3' | 'tier4';
/** Number of ticked boxes per option id (e.g. { traits: 2, proficiency: 2 }). */
export type LevelUpTierProgress = { checks: Record<string, number> };
export type LevelUpProgress = Record<LevelUpTierKey, LevelUpTierProgress> & { /** Level-up chores already done, by id ("l5-exp"). */ done?: Record<string, boolean> };

export type LevelUpOption = {
  id: string;
  text: string;
  /** How many boxes the option has on the printed sheet. */
  boxes: number;
  /** Boxes are drawn joined (the option costs both picks), like on the printed sheet. */
  paired?: boolean;
};

export type LevelUpTierDefinition = {
  key: LevelUpTierKey;
  label: string;
  levels: string;
  header: string;
  chooseText: string;
  options: LevelUpOption[];
};

const BASE_OPTIONS = (domainCardText: string): LevelUpOption[] => [
  { id: 'traits', boxes: 3, text: 'Gain a +1 bonus to two unmarked character traits and mark them.' },
  { id: 'hp', boxes: 2, text: 'Permanently gain one Hit Point slot.' },
  { id: 'stress', boxes: 2, text: 'Permanently gain one Stress slot.' },
  { id: 'experiences', boxes: 1, text: 'Permanently gain a +1 bonus to two Experiences.' },
  { id: 'domain-card', boxes: 1, text: domainCardText },
  { id: 'evasion', boxes: 1, text: 'Permanently gain a +1 bonus to your Evasion.' },
];

const ADVANCED_OPTIONS: LevelUpOption[] = [
  { id: 'subclass-upgrade', boxes: 1, text: 'Take an upgraded subclass card. Then cross out the multiclass option for this tier.' },
  { id: 'proficiency', boxes: 2, paired: true, text: 'Increase your Proficiency by +1.' },
  { id: 'multiclass', boxes: 2, paired: true, text: 'Multiclass: Choose an additional class for your character, then cross out an unused “Take an upgraded subclass card” and the other multiclass option on this sheet.' },
];

export const LEVEL_UP_TIERS: LevelUpTierDefinition[] = [
  {
    key: 'tier2',
    label: 'TIER 2',
    levels: 'LEVELS 2–4',
    header: 'At level 2, gain an additional Experience at +2 and gain a +1 bonus to your Proficiency.',
    chooseText: 'Choose two options from the list below and mark them.',
    options: BASE_OPTIONS('Choose an additional domain card of your level or lower from a domain you have access to (up to level 4).'),
  },
  {
    key: 'tier3',
    label: 'TIER 3',
    levels: 'LEVELS 5–7',
    header: 'At level 5, gain an additional Experience at +2 and clear all marks on character traits. Then gain a +1 bonus to your Proficiency.',
    chooseText: 'Choose two options from the list below or any from the previous tier and mark them.',
    options: [...BASE_OPTIONS('Choose an additional domain card of your level or lower from a domain you have access to (up to level 7).'), ...ADVANCED_OPTIONS],
  },
  {
    key: 'tier4',
    label: 'TIER 4',
    levels: 'LEVELS 8–10',
    header: 'At level 8, gain an additional Experience at +2 and clear all marks on character traits. Then gain a +1 bonus to your Proficiency.',
    chooseText: 'Choose two options from the list below or any from the previous tier and mark them.',
    options: [...BASE_OPTIONS('Choose an additional domain card of your level or lower from a domain you have access to.'), ...ADVANCED_OPTIONS],
  },
];

export const LEVEL_UP_FOOTER =
  'Update your level and adjust your damage thresholds accordingly. Take an additional domain card of your level or lower from a domain you have access to.';

const OPTION_BY_ID = new Map(LEVEL_UP_TIERS.flatMap((tier) => tier.options).map((option) => [option.id, option]));

export const emptyLevelUpTier = (): LevelUpTierProgress => ({ checks: {} });

export function emptyLevelUpProgress(): LevelUpProgress {
  return { tier2: emptyLevelUpTier(), tier3: emptyLevelUpTier(), tier4: emptyLevelUpTier(), done: {} };
}

/** Accepts the current shape and the older one ({ selectedOptions: string[] }) saved by earlier versions. */
export function normalizeLevelUpProgress(value: unknown): LevelUpProgress {
  const source = value && typeof value === 'object' ? value as Partial<Record<LevelUpTierKey, unknown>> : {};
  const normalizeTier = (candidate: unknown): LevelUpTierProgress => {
    const tier = candidate && typeof candidate === 'object' ? candidate as { checks?: unknown; selectedOptions?: unknown } : {};
    const checks: Record<string, number> = {};
    if (tier.checks && typeof tier.checks === 'object') {
      for (const [id, count] of Object.entries(tier.checks as Record<string, unknown>)) {
        const option = OPTION_BY_ID.get(id);
        if (!option || typeof count !== 'number' || !Number.isFinite(count)) continue;
        const clamped = Math.max(0, Math.min(option.boxes, Math.floor(count)));
        if (clamped > 0) checks[id] = clamped;
      }
    } else if (Array.isArray(tier.selectedOptions)) {
      for (const id of tier.selectedOptions) {
        const option = typeof id === 'string' ? OPTION_BY_ID.get(id) : undefined;
        if (option) checks[option.id] = option.paired ? option.boxes : 1;
      }
    }
    return { checks };
  };
  return {
    tier2: normalizeTier(source.tier2),
    tier3: normalizeTier(source.tier3),
    tier4: normalizeTier(source.tier4),
    done: Object.fromEntries(Object.entries((source as { done?: Record<string, unknown> }).done ?? {}).filter(([, v]) => v === true)) as Record<string, boolean>,
  };
}

const isUsed = (progress: LevelUpProgress, tier: LevelUpTierKey, optionId: string) => (progress[tier].checks[optionId] ?? 0) > 0;

/** An option the sheet tells you to cross out because of a subclass / multiclass choice. */
export function isCrossedOut(progress: LevelUpProgress, tier: LevelUpTierKey, optionId: string): boolean {
  if (optionId === 'multiclass') {
    if (isUsed(progress, tier, 'subclass-upgrade')) return true;
    if (tier === 'tier3') return isUsed(progress, 'tier4', 'multiclass');
    if (tier === 'tier4') return isUsed(progress, 'tier3', 'multiclass');
  }
  if (optionId === 'subclass-upgrade') return isUsed(progress, tier, 'multiclass');
  return false;
}

/** Click on box `index` (0-based) of an option: ticks up to it, or unticks from it. */
export function toggleBox(progress: LevelUpProgress, tier: LevelUpTierKey, option: LevelUpOption, index: number): LevelUpProgress {
  const current = progress[tier].checks[option.id] ?? 0;
  const next = current > index ? index : index + 1;
  const checks = { ...progress[tier].checks };
  if (next > 0) checks[option.id] = next; else delete checks[option.id];
  return { ...progress, [tier]: { checks } };
}

/** What your level and the level-up sheet give by themselves: the level is added to both thresholds, +1 Proficiency at levels 2, 5 and 8, and each ticked option. */
export function levelFx(progress: LevelUpProgress, level: number) {
  const lvl = Math.max(1, Math.min(10, Math.floor(level) || 1));
  const sum = (id: string) => (['tier2', 'tier3', 'tier4'] as LevelUpTierKey[]).reduce((n, t) => n + (progress[t].checks[id] ?? 0), 0);
  const profOptions = (['tier2', 'tier3', 'tier4'] as LevelUpTierKey[]).filter((t) => (progress[t].checks.proficiency ?? 0) >= 2).length;
  return {
    thresholds: lvl, evasion: sum('evasion'), hp: sum('hp'), stress: sum('stress'),
    /** Proficiency is 1 at level 1, 2 at levels 2-4, 3 at 5-7, 4 at 8-10, plus +1 for each completed Proficiency pick. */
    prof: lvl >= 1 ? 1 + [2, 5, 8].filter((l) => lvl >= l).length + profOptions : 0,
  };
}

export type LevelChore = { id: string; level: number; kind: 'experience' | 'traits'; text: string };
/** What the sheet asks you to do when you reach levels 2, 5 and 8: a new Experience at +2, and (from level 5) clearing the trait marks. */
export function levelChores(level: number): LevelChore[] {
  return [2, 5, 8].filter((l) => level >= l).flatMap((l): LevelChore[] => [
    { id: `l${l}-exp`, level: l, kind: 'experience', text: 'Gain an additional Experience at +2.' },
    ...(l >= 5 ? [{ id: `l${l}-traits`, level: l, kind: 'traits' as const, text: 'Clear all marks on your character traits.' }] : []),
  ]);
}
export const pendingChores = (progress: LevelUpProgress, level: number) => levelChores(level).filter((c) => !progress.done?.[c.id]);
