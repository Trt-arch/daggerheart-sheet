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

/**
 * Cleans up text pasted from a PDF or a chat, where every line was cut at a fixed width: lines that belong to the same
 * sentence are joined, while blank lines (paragraphs) and list items ("- ", "• ", "1. ") stay on their own lines.
 */
export function reflow(text: string): string {
  const out: string[] = [];
  for (const raw of text.replace(/\r/g, '').split('\n')) {
    const line = raw.replace(/[ \t]+/g, ' ').trim();
    if (!line) { if (out.length && out[out.length - 1] !== '') out.push(''); continue; }
    const item = /^(?:[-*\u2022\u2013\u2014]\s+|\d{1,2}[.)]\s+)/.test(line);
    if (!item && out.length && out[out.length - 1] !== '') out[out.length - 1] += ' ' + line;
    else out.push(line);
  }
  while (out[out.length - 1] === '') out.pop();
  return out.join('\n').replace(/\n\n/g, '\n\n');
}

/**
 * Sorts free text typed into a custom card into named features: "Name: effect", "**Name:** effect" or "_Name:_ effect" at the
 * start of a line starts a feature; the lines after it belong to it. A plain "Name:" must look like a title (Title Case words),
 * so a sentence such as "Spend a Hope: clear a Stress" stays text. Returns null when no feature name is found.
 */
export function splitFeatures(text: string): { name: string; text: string }[] | null {
  const out: { name: string; text: string }[] = [];
  const head = /^\s*(?:[-*\u2022]\s+)?(?:(\*\*|_)\s*([^*_\n:]{2,48}?)\s*[:.]?\s*\1\s*[:.]?|([^*_\n:.]{2,48}?)\s*:)\s*(.*)$/;
  let named = 0;
  for (const line of text.replace(/\r/g, '').split('\n')) {
    const m = head.exec(line);
    const name = m ? (m[2] ?? m[3]).trim() : '';
    const wrapped = !!m?.[1];
    const words = name.split(/\s+/);
    const titled = !!name && !/^(spend|mark|clear|roll|gain|choose|make|when|if|you|once|place|take|deal|add|use|on|after|before|while)\b/i.test(name) && words.length <= 6 && words.every((w) => w.length <= 3 || /^[A-Z0-9]/.test(w));
    if (m && name && (wrapped || titled)) { out.push({ name, text: m[4].trim() }); named++; continue; }
    if (!line.trim()) continue;
    if (out.length) out[out.length - 1].text += (out[out.length - 1].text ? '\n' : '') + line.trim();
    else out.push({ name: '', text: line.trim() });
  }
  return named ? out.map((f) => ({ ...f, text: reflow(f.text) })) : null;
}

/** The named features of a custom card (its description and its additional feature text), or null when it has none. */
export function customFeatures(card: { catalogId?: string; catalogFeatures?: unknown[]; catalogSections?: unknown[]; description: string; feature?: string }) {
  if (card.catalogId || card.catalogFeatures?.length || card.catalogSections?.length) return null;
  return splitFeatures([card.description, card.feature].filter((t) => t?.trim()).join('\n'));
}

type CardLike = {
  catalogId?: string; feature?: string;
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
  const mine = customFeatures(card);
  if (mine) return mine.map((f) => analyse(f.name || card.name, f.text));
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
