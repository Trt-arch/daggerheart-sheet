/**
 * Domain cards that change your numbers: Evasion, Armor Score, traits, damage thresholds (and the Proficiency / damage
 * they sometimes give). Each rule is written from the card's own text. A rule is either automatic (it applies while the card
 * is in your loadout and its condition holds) or has switches you turn on when you use it (Frenzy, Full Surge, ...), which
 * pay their cost on the sheet, can only be used once per rest if the card says so, and end by themselves at the right rest.
 */
export type Trait = 'Agility' | 'Strength' | 'Finesse' | 'Instinct' | 'Presence' | 'Knowledge';
export const FX_TRAITS: Trait[] = ['Agility', 'Strength', 'Finesse', 'Instinct', 'Presence', 'Knowledge'];
export type FxCost = { hope?: number; stress?: number; armor?: number };

export type FxMod = {
  evasion?: number; armor?: number; major?: number; severe?: number; traits?: Partial<Record<Trait, number>>;
  /** Added to your Proficiency for damage dice. */ prof?: number; /** Added to damage rolls. */ damage?: number; /** Added to attack rolls. */ attack?: number; /** Added to Spellcast Rolls. */ spell?: number;
  /** Extra Hit Point / Stress slots. */ hp?: number; stress?: number;
};
export type FxCtx = {
  traits: Record<Trait, number>; tier: number; armorWorn: boolean; stressMarked: number; stressSlots: number;
  domainCount: (domain: string) => number; baseMajor: number; baseSevere: number; baseArmor: number;
  /** Weapon Proficiency marked on the sheet. */ prof: number;
};
export type FxSwitch = {
  id: string; label: string; hint: string; pay?: FxCost; limit?: 'rest' | 'long';
  /** When it ends by itself. */ ends: 'rest' | 'long' | 'manual';
  /** A number the player gives (Hit Points marked ...), or a die rolled when it is switched on. */
  ask?: { label: string; min: number; max: number }; roll?: number; /** Only usable with this many cards of a domain in the loadout. */ needs?: { domain: string; n: number };
  mod: (amount: number, ctx: FxCtx) => FxMod;
};
export type FxRule = {
  /** Applies by itself; `on` says whether its condition holds right now. */
  passive?: (ctx: FxCtx) => { mod: FxMod; on: boolean; why: string };
  switches?: FxSwitch[];
  /** Vitality: pick two permanent benefits. */ vitality?: boolean;
};

const touched = (domain: string, mod: FxMod, why: string): FxRule => ({
  passive: (c) => { const n = c.domainCount(domain); return { on: n >= 4, mod: n >= 4 ? mod : {}, why: n >= 4 ? why : `needs 4 ${domain} cards in your loadout (you have ${n})` }; },
});
const BARE: Record<number, [number, number]> = { 1: [9, 19], 2: [11, 24], 3: [13, 31], 4: [15, 38] };

export const CARD_FX: Record<string, FxRule> = {
  Untouchable: { passive: (c) => ({ on: true, mod: { evasion: Math.floor(c.traits.Agility / 2) }, why: `half your Agility (${c.traits.Agility})` }) },
  'Fortified Armor': { passive: (c) => ({ on: c.armorWorn, mod: c.armorWorn ? { major: 2, severe: 2 } : {}, why: c.armorWorn ? 'wearing armor' : 'not wearing armor' }) },
  Armorer: { passive: (c) => ({ on: c.armorWorn, mod: c.armorWorn ? { armor: 1 } : {}, why: c.armorWorn ? 'wearing armor' : 'not wearing armor' }) },
  'Bare Bones': { passive: (c) => {
    const [maj, sev] = BARE[Math.min(4, Math.max(1, c.tier))];
    return c.armorWorn ? { on: false, mod: {}, why: 'you are wearing armor' }
      : { on: true, mod: { armor: 3 + c.traits.Strength - c.baseArmor, major: maj - c.baseMajor, severe: sev - c.baseSevere }, why: `no armor: Armor Score 3 + Strength, thresholds ${maj}/${sev}` };
  } },
  'Eldritch Flesh': { passive: (c) => ({ on: c.stressMarked > 0, mod: { major: c.stressMarked, severe: c.stressMarked }, why: `${c.stressMarked} Stress marked` }) },
  'Voice of Reason': { passive: (c) => { const all = c.stressSlots > 0 && c.stressMarked >= c.stressSlots; return { on: all, mod: all ? { prof: 1 } : {}, why: all ? 'all Stress marked' : 'when all your Stress is marked' }; } },
  'Body Basher': { passive: (c) => ({ on: true, mod: { damage: c.traits.Strength }, why: `melee weapon hits add your Strength (${c.traits.Strength}) to damage` }) },
  'Blade-touched': touched('Blade', { severe: 4, attack: 2 }, '4+ Blade cards: +4 Severe threshold, +2 to attack rolls'),
  'Splendor-touched': touched('Splendor', { severe: 3 }, '4+ Splendor cards: +3 Severe threshold'),
  'Valor-touched': touched('Valor', { armor: 1 }, '4+ Valor cards: +1 Armor Score'),
  'Bone-touched': touched('Bone', { traits: { Agility: 1 } }, '4+ Bone cards: +1 Agility'),
  'Arcana-touched': touched('Arcana', { spell: 1 }, '4+ Arcana cards: +1 to Spellcast Rolls'),
  'Sage-touched': { switches: (['Agility', 'Instinct'] as Trait[]).map((t) => ({ id: 'double-' + t, label: `Double ${t} for a roll`, hint: `Needs 4+ Sage cards in your loadout. Once per rest: choose before you roll`, limit: 'rest' as const, ends: 'manual' as const, needs: { domain: 'Sage', n: 4 },
    mod: (_n: number, c: FxCtx) => ({ traits: { [t]: c.traits[t] } }) })) },
  Shadowhunter: { switches: [{ id: 'dark', label: 'In low light or darkness', hint: '+1 Evasion (and advantage on attack rolls) while shrouded', ends: 'manual', mod: () => ({ evasion: 1 }) }] },
  'Gifted Tracker': { switches: [{ id: 'tracked', label: 'Facing creatures you tracked', hint: '+1 Evasion against them', ends: 'manual', mod: () => ({ evasion: 1 }) }] },
  Ferocity: { switches: [{ id: 'ferocity', label: 'Ferocity', hint: 'Spend 2 Hope: Evasion up by the Hit Points they marked, until after the next attack against you', pay: { hope: 2 }, ends: 'manual',
    ask: { label: 'Hit Points they marked', min: 1, max: 12 }, mod: (n) => ({ evasion: n }) }] },
  'I See It Coming': { switches: [{ id: 'd4', label: 'Ranged attack coming', hint: 'Mark a Stress, roll a d4: that much Evasion against the attack', pay: { stress: 1 }, ends: 'manual', roll: 4, mod: (n) => ({ evasion: n }) }] },
  'Deadly Focus': { switches: [{ id: 'focus', label: 'Focus on a target', hint: '+1 Proficiency until you attack another creature, defeat the target or the battle ends', limit: 'rest', ends: 'manual', mod: () => ({ prof: 1 }) }] },
  Frenzy: { switches: [{ id: 'frenzy', label: 'Go into a Frenzy', hint: '+10 damage and +8 Severe threshold; you cannot use Armor Slots until no adversaries are in sight', limit: 'long', ends: 'manual', mod: () => ({ severe: 8, damage: 10 }) }] },
  'Full Surge': { switches: [{ id: 'surge', label: 'Push to your limits', hint: 'Mark 3 Stress: +2 to all your traits until your next rest', pay: { stress: 3 }, limit: 'long', ends: 'rest',
    mod: () => ({ traits: Object.fromEntries(FX_TRAITS.map((t) => [t, 2])) as Partial<Record<Trait, number>> }) }] },
  Vitality: { vitality: true },
};

export const VITALITY = [
  { id: 'stress', label: 'One Stress slot' }, { id: 'hp', label: 'One Hit Point slot' }, { id: 'thr', label: '+2 to your damage thresholds' },
];

type LoreFeature = { name: string; text: string };
type FxCard = { name: string; kind: string; location?: string; fx?: Record<string, number>; catalogFeatures?: LoreFeature[]; catalogSections?: { tier: string; features: LoreFeature[] }[] };
const LORE_KINDS = new Set(['ancestry', 'community', 'subclass']);
const TIER_NEEDED: Record<string, number> = { foundation: 1, specialization: 3, mastery: 4 };
const strip = (v: string) => v.replace(/\*\*(.+?)\*\*/g, '$1').replace(/(^|[\s(])_(.+?)_(?=[\s).,;:!?]|$)/g, '$1$2');

/**
 * Ancestry, community and subclass cards also change your numbers: "Gain a permanent +1 bonus to your Evasion", "an additional Hit Point slot",
 * "a bonus to your damage thresholds equal to your Proficiency". Those sentences are read straight from the card text (so homebrew cards work too);
 * sentences that depend on a moment ("when", "while", "once per rest") are left to the player. Subclass abilities count from their tier.
 */
export function loreMod(card: FxCard, tier: number, prof: number): { mod: FxMod; lines: string[] } {
  let mod: FxMod = {};
  const lines: string[] = [];
  if (!LORE_KINDS.has(card.kind)) return { mod, lines };
  const feats: LoreFeature[] = [...(card.catalogFeatures ?? [])];
  for (const sec of card.catalogSections ?? []) if ((TIER_NEEDED[sec.tier.trim().toLowerCase()] ?? 1) <= tier) feats.push(...sec.features);
  for (const f of feats) {
    for (const sentence of strip(f.text).split(/(?<=[.!?])\s+/)) {
      if (/\b(when|while|if|once|until|during|whenever)\b/i.test(sentence)) continue;
      let m: FxMod = {};
      const eq = /bonus to your damage thresholds equal to your Proficiency/i.test(sentence);
      const perm = /permanent \+(\d+) bonus to (?:your )?([^.]*)/i.exec(sentence);
      if (eq) m = { major: prof, severe: prof };
      else if (perm) {
        const n = Number(perm[1]), t = perm[2];
        if (/damage thresholds/i.test(t)) { m.major = n; m.severe = n; } else if (/severe/i.test(t)) m.severe = n; else if (/major/i.test(t)) m.major = n;
        if (/evasion/i.test(t)) m.evasion = n;
        if (/armor score/i.test(t)) m.armor = n;
        if (/proficiency/i.test(t)) m.prof = n;
        const traits = FX_TRAITS.filter((x) => new RegExp('\\b' + x + '\\b', 'i').test(t));
        if (traits.length) m.traits = Object.fromEntries(traits.map((x) => [x, n])) as Partial<Record<Trait, number>>;
      } else if (/additional Hit Point slot/i.test(sentence)) m = { hp: 1 };
      else if (/additional Stress slot/i.test(sentence)) m = { stress: 1 };
      else continue;
      if (describeMod(m)) { mod = add(mod, m); lines.push(f.name); }
    }
  }
  return { mod, lines };
}
/** Hit Point and Stress slots from these cards, kept apart so the sheet can size its boxes before the other bonuses are worked out. */
export function loreSlots(cards: FxCard[], tier: number): { hp: number; stress: number } {
  let hp = 0, stress = 0;
  for (const c of cards) { if ((c.location ?? 'inventory') !== 'inventory') continue; const { mod } = loreMod(c, tier, 0); hp += mod.hp ?? 0; stress += mod.stress ?? 0; }
  return { hp, stress };
}
export type FxItem = { name: string; label: string; mod: FxMod };

const add = (a: FxMod, b: FxMod): FxMod => ({
  evasion: (a.evasion ?? 0) + (b.evasion ?? 0), armor: (a.armor ?? 0) + (b.armor ?? 0), major: (a.major ?? 0) + (b.major ?? 0), severe: (a.severe ?? 0) + (b.severe ?? 0),
  hp: (a.hp ?? 0) + (b.hp ?? 0), stress: (a.stress ?? 0) + (b.stress ?? 0), prof: (a.prof ?? 0) + (b.prof ?? 0), damage: (a.damage ?? 0) + (b.damage ?? 0), attack: (a.attack ?? 0) + (b.attack ?? 0), spell: (a.spell ?? 0) + (b.spell ?? 0),
  traits: Object.fromEntries(FX_TRAITS.map((t) => [t, (a.traits?.[t] ?? 0) + (b.traits?.[t] ?? 0)]).filter(([, v]) => v)) as Partial<Record<Trait, number>>,
});

/** Everything the cards give right now. Loadout (inventory) cards count; Vitality also counts from the vault, where it is placed for good. */
export function cardTotals(cards: FxCard[], ctx: FxCtx) {
  let total: FxMod = {};
  /** The part of `total` that is permanent (ancestry, community and subclass cards): base values, not buffs. */
  let base: FxMod = {};
  const items: FxItem[] = [];
  const push = (name: string, label: string, mod: FxMod) => { total = add(total, mod); items.push({ name, label, mod }); };
  for (const card of cards) {
    if (LORE_KINDS.has(card.kind)) {
      if ((card.location ?? 'inventory') === 'inventory') { const l = loreMod(card, ctx.tier, ctx.prof); if (describeMod(l.mod)) { push(card.name, l.lines.join(', '), l.mod); base = add(base, l.mod); } }
      continue;
    }
    if (card.kind !== 'domain') continue;
    const rule = CARD_FX[card.name];
    if (!rule) continue;
    const place = card.location ?? 'inventory';
    if (place !== 'inventory' && !(rule.vitality && place === 'vault')) continue;
    if (rule.passive) { const p = rule.passive(ctx); if (p.on) push(card.name, p.why, p.mod); }
    for (const s of rule.switches ?? []) { const amount = card.fx?.[s.id]; if (amount) push(card.name, s.label, s.mod(amount, ctx)); }
    if (rule.vitality && card.fx?.thr) push(card.name, '+2 damage thresholds', { major: 2, severe: 2 });
  }
  return { total, base, items };
}

/** After a rest: switches that end at that rest are turned off. */
export function clearFxOnRest<T extends FxCard>(cards: T[], kind: 'short' | 'long' | 'full'): T[] {
  return cards.map((card) => {
    const rule = CARD_FX[card.name];
    if (card.fx?.resplendent) { const { resplendent: _gone, ...rest } = card.fx; card = { ...card, fx: rest }; } // once per scene: ready again after a rest
    if (!rule?.switches || !card.fx) return card;
    const gone = rule.switches.filter((s) => card.fx![s.id] && (s.ends === 'rest' || (s.ends === 'long' && kind !== 'short'))).map((s) => s.id);
    if (!gone.length) return card;
    const fx = { ...card.fx }; gone.forEach((id) => delete fx[id]);
    return { ...card, fx };
  });
}

/** Human text for a mod ("+2 Evasion · +4 Severe"). */
export function describeMod(m: FxMod): string {
  const s = (n: number) => (n > 0 ? '+' : '−') + Math.abs(n);
  return [m.evasion && `${s(m.evasion)} Evasion`, m.armor && `${s(m.armor)} Armor`, m.major && `${s(m.major)} Major`, m.severe && `${s(m.severe)} Severe`,
    ...FX_TRAITS.filter((t) => m.traits?.[t]).map((t) => `${s(m.traits![t]!)} ${t}`), m.prof && `${s(m.prof)} Proficiency`, m.damage && `${s(m.damage)} damage`, m.attack && `${s(m.attack)} attack rolls`, m.spell && `${s(m.spell)} Spellcast`, m.hp && `${s(m.hp)} Hit Point slot`, m.stress && `${s(m.stress)} Stress slot`].filter(Boolean).join(' · ');
}
