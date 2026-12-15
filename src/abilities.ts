/** Finds the usable abilities in a domain card and what each one costs, rolls and damages. */
export type AbilityCost = { kind: 'hope' | 'stress' | 'hp'; n: number; leading: boolean };
export type AbilityDamage = { count: number; sides: number; flat: number; note: string; useProficiency: boolean };
export type Ability = {
  name: string; text: string; raw: string; costs: AbilityCost[]; spellcast: boolean; difficulty?: number; damage?: AbilityDamage;
};
/** What the roller shows after you click an ability. */
export type AbilityRequest = Ability & { key: number; card: string };

const plain = (text: string) => text.replace(/\*\*/g, '').replace(/(^|[\s(])_([^_\n]+)_/g, '$1$2');
const amount = (word: string) => /^\d+$/.test(word) ? Number(word) : 1;

export function analyse(name: string, rawText: string): Ability {
  const text = plain(rawText).trim();
  const costs: AbilityCost[] = [];
  const add = (regex: RegExp, kind: AbilityCost['kind']) => {
    for (const match of text.matchAll(regex)) {
      if (costs.some((cost) => cost.kind === kind && cost.n === amount(match[1]))) continue;
      costs.push({ kind, n: amount(match[1]), leading: (match.index ?? 99) < 32 });
    }
  };
  add(/\bspend\s+(a|an|one|\d+)\s+hope\b/gi, 'hope');
  add(/\bmark\s+(a|an|one|\d+)\s+stress\b/gi, 'stress');
  add(/\bmark\s+(a|an|one|\d+)\s+hit\s+points?\b/gi, 'hp');
  const spell = /spellcast\s+roll(?:\s*\((\d+)\))?/i.exec(text);
  const dmg = /(\d*)d(\d+)\s*(?:\+\s*(\d+))?\s*(physical|magic|phy|mag)?\s*damage/i.exec(text);
  return {
    name, text, raw: rawText.trim(), costs, spellcast: !!spell, difficulty: spell?.[1] ? Number(spell[1]) : undefined,
    damage: dmg ? {
      count: dmg[1] ? Number(dmg[1]) : 1, sides: Number(dmg[2]), flat: dmg[3] ? Number(dmg[3]) : 0,
      note: dmg[4] ? (/^p/i.test(dmg[4]) ? 'physical' : 'magic') : '', useProficiency: /using your proficiency/i.test(text),
    } : undefined,
  };
}

/** Grimoires list several named spells (_Name:_ text); every other domain card is one ability named after the card. */
export function abilitiesOf(card: { name: string; kind: string; description: string }): Ability[] {
  if (card.kind !== 'domain' || !card.description.trim()) return [];
  const parts = card.description.split(/\n\s*\n/).map((part) => part.trim()).filter(Boolean);
  const named = parts.map((part) => /^_([^_\n]+?):?_\s*([\s\S]*)$/.exec(part));
  if (named.length > 1 && named.every(Boolean)) return named.map((m) => analyse(m![1].trim(), m![2]));
  return [analyse(card.name, card.description)];
}
