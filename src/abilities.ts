/** Finds the usable abilities in a domain card and what each one costs, rolls and damages. */
/** `onSuccess` costs are only paid when the ability's roll succeeds ("On a success, spend a Hope…"). */
export type AbilityCost = { kind: 'hope' | 'stress' | 'hp'; n: number; leading: boolean; onSuccess: boolean };
/** Something the ability gives back to you: "spend 3 Hope to clear 2 Armor Slots". Only what you clear on yourself is listed; allies are your table's business. */
export type AbilityClear = { kind: 'stress' | 'armor' | 'hp'; n: number };
export type AbilityDamage = { count: number; sides: number; flat: number; note: string; useProficiency: boolean };
/** How often an ability can be used: once per rest, per long rest, per day or per session. */
export type AbilityLimit = 'rest' | 'longRest' | 'day' | 'session';
export type Ability = {
  name: string; text: string; raw: string; costs: AbilityCost[]; /** What it clears on you when used. */ clears: AbilityClear[]; /** True when it also clears things on allies, which the sheet cannot do for you. */ clearsAllies?: boolean; spellcast: boolean; difficulty?: number; damage?: AbilityDamage; limit?: AbilityLimit;
};
/** What the roller shows after you click an ability. */
export type AbilityRequest = Ability & { key: number; card: string; cardId: string };

const plain = (text: string) => text.replace(/\*\*/g, '').replace(/(^|[\s(])_([^_\n]+)_/g, '$1$2');
const WORDS: Record<string, number> = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4 };
const amount = (word: string) => /^\d+$/.test(word) ? Number(word) : WORDS[word.toLowerCase()] ?? 1;

export function analyse(name: string, rawText: string): Ability {
  const text = plain(rawText).trim();
  const costs: AbilityCost[] = [];
  const hasRoll = /spellcast\s+roll/i.test(text);
  const successAt = hasRoll ? text.search(/\bon a (?:successful|success)\b|\bif (?:you|it) (?:succeed|succeeds)\b|\bon success\b/i) : -1;
  const add = (regex: RegExp, kind: AbilityCost['kind']) => {
    for (const match of text.matchAll(regex)) {
      const at = match.index ?? 99;
      const before = text.slice(Math.max(0, at - 32), at);
      if (/\b(must|they|them|target|adversary|creature|ally)\b/i.test(before) && !/\byou\b/i.test(before)) continue; // someone else pays
      const onSuccess = successAt >= 0 && at > successAt;
      if (costs.some((cost) => cost.kind === kind && cost.n === amount(match[1]) && cost.onSuccess === onSuccess)) continue;
      costs.push({ kind, n: amount(match[1]), onSuccess, leading: onSuccess ? at - successAt < 42 : at < 32 });
    }
  };
  add(/\bspend\s+(a|an|one|\d+)\s+hope\b/gi, 'hope');
  add(/\bmark\s+(a|an|one|\d+)\s+stress\b/gi, 'stress');
  add(/\bmark\s+(a|an|one|\d+)\s+hit\s+points?\b/gi, 'hp');
  // "Spend 3 Hope to clear 2 Armor Slots" / "clear a Hit Point on an ally": what comes back, and to whom
  const clears: AbilityClear[] = []; let clearsAllies = false;
  for (const sentence of text.split(/(?<=[.!?])\s+/)) {
    if (!/\bspend\b/i.test(sentence)) continue;
    const m = /\bclear(?:s)?\s+(a|an|one|two|three|four|\d+)\s+(?:additional\s+)?(armor slots?|stress|hit points?)/i.exec(sentence);
    if (!m) continue;
    const kind: AbilityClear['kind'] = /armor/i.test(m[2]) ? 'armor' : /stress/i.test(m[2]) ? 'stress' : 'hp';
    const others = /\b(ally|allies|them|target|they)\b/i.test(sentence);
    if (others && !/\byou and\b|\byourself\b/i.test(sentence)) { clearsAllies = true; continue; }
    if (others) clearsAllies = true;
    clears.push({ kind, n: amount(m[1]) });
  }
  const limit: AbilityLimit | undefined = /once per long rest/i.test(text) ? 'longRest'
    : /once per (?:short )?rest|once between rests/i.test(text) ? 'rest' : /once per day|once a day/i.test(text) ? 'day' : /once per session/i.test(text) ? 'session' : undefined;
  const spell = /spellcast\s+roll(?:\s*\((\d+)\))?/i.exec(text);
  const dmg = /(\d*)d(\d+)\s*(?:\+\s*(\d+))?\s*(physical|magic|phy|mag)?\s*damage/i.exec(text);
  return {
    name, text, raw: rawText.trim(), limit, costs, clears, clearsAllies, spellcast: !!spell, difficulty: spell?.[1] ? Number(spell[1]) : undefined,
    damage: dmg ? {
      count: dmg[1] ? Number(dmg[1]) : 1, sides: Number(dmg[2]), flat: dmg[3] ? Number(dmg[3]) : 0,
      note: dmg[4] ? (/^p/i.test(dmg[4]) ? 'physical' : 'magic') : '', useProficiency: /using your proficiency/i.test(text),
    } : undefined,
  };
}

type CardLike = {
  name: string; kind: string; description: string;
  catalogFeatures?: { name: string; text: string }[]; catalogSections?: { tier: string; features: { name: string; text: string }[] }[];
};

/**
 * The usable abilities on a card. Grimoires list several named spells (_Name:_ text); every other domain card is one
 * ability named after the card; class and subclass cards list their features.
 */
export function abilitiesOf(card: CardLike): Ability[] {
  if (card.kind === 'class' || card.kind === 'subclass') {
    const features = [...(card.catalogFeatures ?? []), ...(card.catalogSections ?? []).flatMap((section) => section.features)];
    return features.filter((feature) => feature.name.trim() && feature.text.trim()).map((feature) => analyse(feature.name.trim(), feature.text));
  }
  if ((card.kind !== 'domain' && card.kind !== 'ability') || !card.description.trim()) return [];
  const parts = card.description.split(/\n\s*\n/).map((part) => part.trim()).filter(Boolean);
  const named = parts.map((part) => /^_([^_\n]+?):?_\s*([\s\S]*)$/.exec(part));
  if (named.length > 1 && named.every(Boolean)) return named.map((m) => analyse(m![1].trim(), m![2]));
  return [analyse(card.name, card.description)];
}

/** After a rest, forget the "used" marks of abilities that come back (every rest: once per rest; long rest: also per long rest and per day). */
export function clearUsed<T extends CardLike & { usedAbilities?: string[] }>(cards: T[], rest: 'short' | 'long'): T[] {
  return cards.map((card) => {
    if (!card.usedAbilities?.length) return card;
    const back = new Set(abilitiesOf(card).filter((a) => a.limit === 'rest' || (rest === 'long' && (a.limit === 'longRest' || a.limit === 'day'))).map((a) => a.name));
    const remaining = card.usedAbilities.filter((name) => !back.has(name));
    return remaining.length === card.usedAbilities.length ? card : { ...card, usedAbilities: remaining };
  });
}
