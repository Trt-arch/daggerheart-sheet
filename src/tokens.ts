/**
 * Cards that talk about tokens ("place a number of tokens equal to your Spellcast trait on this card ...") get a token counter.
 * The rules are read from the card's own text, so editing the text changes how the counter works.
 */
type Trait = 'Agility' | 'Strength' | 'Finesse' | 'Instinct' | 'Presence' | 'Knowledge';
const TRAIT_NAMES: Trait[] = ['Agility', 'Strength', 'Finesse', 'Instinct', 'Presence', 'Knowledge'];

export type TokenValue =
  | { kind: 'fixed'; n: number } | { kind: 'trait'; trait: Trait | 'spellcast'; min: number }
  | { kind: 'level' } | { kind: 'sage' } | { kind: 'one' } | { kind: 'ask'; label: string };
export type TokenRule = {
  place?: TokenValue; max?: TokenValue;
  /** When unspent tokens are cleared: end of session or scene (by hand), or when you rest. */
  clear?: 'session' | 'scene' | 'rest' | 'long';
  /** "After a long rest, place ..." happens by itself at a long rest. */
  autoLong: boolean;
  /** Tokens are placed when the ability is used successfully (a Spellcast Roll, a cost, a once-per-rest feature). */
  placeOnUse: boolean;
  /** "roll a d6 for each token spent" */
  dice?: { sides: number };
  /** "+1 bonus for each token spent" */
  bonus: boolean;
  hint: string;
};
export type TokenCtx = { traits: Record<Trait, string>; spellcast: Trait | ''; level: number; sageCount: number };
type CardText = {
  kind: string; description: string; feature?: string;
  catalogFeatures?: { name: string; text: string }[]; catalogSections?: { tier: string; features: { name: string; text: string }[] }[];
};

const TOKEN_KINDS = new Set(['domain', 'community', 'transformation', 'ability', 'class', 'subclass', 'ancestry']);
const plain = (t: string) => t.replace(/\*\*/g, '').replace(/(^|[\s(])_([^_\n]+)_/g, '$1$2');

export function tokenText(card: CardText): string {
  return plain([card.description, card.feature ?? '', ...(card.catalogFeatures ?? []).map((f) => f.text), ...(card.catalogSections ?? []).flatMap((s) => s.features.map((f) => f.text))].join('\n'));
}

function classify(phrase: string): TokenValue | undefined {
  const p = phrase.toLowerCase();
  const min = /minimum (\d+)/.exec(p);
  if (/your spellcast trait/.test(p)) return { kind: 'trait', trait: 'spellcast', min: min ? Number(min[1]) : 0 };
  const t = TRAIT_NAMES.find((name) => p.includes('your ' + name.toLowerCase()));
  if (t) return { kind: 'trait', trait: t, min: min ? Number(min[1]) : 0 };
  if (/your level/.test(p)) return { kind: 'level' };
  if (/sage domain cards/.test(p)) return { kind: 'sage' };
  if (/fear/.test(p)) return { kind: 'ask', label: 'Fear in the GM’s pool' };
  if (/hit points/.test(p)) return { kind: 'ask', label: 'Hit Points marked' };
  return { kind: 'ask', label: 'How many tokens' };
}

export function tokenRule(card: CardText): TokenRule | null {
  if (!TOKEN_KINDS.has(card.kind)) return null;
  const text = tokenText(card);
  if (!/\btokens?\b/i.test(text)) return null;
  let place: TokenValue | undefined;
  const equal = /place (?:a number of |a total of )?tokens?(?: on (?:this|your community) card)? equal to (?:the number of )?([^.;\n]+)/i.exec(text);
  if (equal) place = classify(equal[1]);
  else {
    const fixed = /place (\d+) tokens/i.exec(text);
    if (fixed) place = { kind: 'fixed', n: Number(fixed[1]) };
    else if (/place a token/i.test(text)) place = { kind: 'one' };
  }
  let max: TokenValue | undefined;
  const hold = /(?:hold|store)\s+(?:up to\s+)?(?:a number of tokens equal to\s+)?(?:your\s+)?(spellcast trait|level|\d+)/i.exec(text) ?? /\(up to your (spellcast trait)\)/i.exec(text);
  if (hold) { const w = hold[1].toLowerCase(); max = w === 'level' ? { kind: 'level' } : w === 'spellcast trait' ? { kind: 'trait', trait: 'spellcast', min: 0 } : { kind: 'fixed', n: Number(w) }; }
  const clear: TokenRule['clear'] = /when you take a long rest[^.]*clear/i.test(text) ? 'long'
    : /take a rest,?\s*clear/i.test(text) ? 'rest'
    : /at the end of (?:each|the|this) session[^.]*clear/i.test(text) ? 'session'
    : /at the end of (?:each|the|this) scene[^.]*clear/i.test(text) ? 'scene' : undefined;
  const autoLong = /after a long rest,?\s*place/i.test(text);
  const placeOnUse = !!place && place.kind !== 'ask' && !autoLong
    && /make a spellcast roll|once per (?:long )?rest|spend a hope|mark a stress/i.test(text)
    && !/beginning of a session|when you take magic damage|when you mark 1 or more hit points|when you succeed on an action roll|when you roll with fear/i.test(text);
  const diceMatch = /for each token|equal to the tokens you spent|that number of/i.test(text) ? /\b\d*d(\d+)s?\b/i.exec(text) : null;
  const bonus = /\+1 bonus[^.]*for each token/i.test(text);
  const hints = [
    autoLong ? 'Refilled at each long rest' : '',
    autoLong ? '' : clear === 'long' ? 'cleared by a long rest' : clear === 'rest' ? 'cleared when you rest' : clear === 'session' ? 'cleared at the end of the session' : clear === 'scene' ? 'cleared at the end of the scene' : '',
  ].filter(Boolean);
  return { place, max, clear, autoLong, placeOnUse, dice: diceMatch ? { sides: Number(diceMatch[1]) } : undefined, bonus, hint: hints.join(' · ') };
}

/** The number a rule's value comes to for this character, or null when it has to be asked. */
export function resolveToken(value: TokenValue | undefined, ctx: TokenCtx): number | null {
  if (!value) return null;
  if (value.kind === 'fixed') return value.n;
  if (value.kind === 'one') return 1;
  if (value.kind === 'level') return Math.max(1, ctx.level);
  if (value.kind === 'sage') return ctx.sageCount;
  if (value.kind === 'ask') return null;
  const trait = value.trait === 'spellcast' ? ctx.spellcast : value.trait;
  const n = trait ? Number(String(ctx.traits[trait]).trim().replace(/^\+/, '')) || 0 : 0;
  return Math.max(value.min, n);
}

/** After a rest: tokens that clear are cleared, and "after a long rest, place ..." cards are refilled. */
export function restTokens<T extends CardText & { tokens?: number; location?: string }>(cards: T[], kind: 'short' | 'long' | 'full', ctx: TokenCtx): T[] {
  return cards.map((card) => {
    if ((card.location ?? 'inventory') !== 'inventory' || card.tokens === undefined) {
      const rule0 = (card.location ?? 'inventory') === 'inventory' ? tokenRule(card) : null;
      if (!(rule0?.autoLong && kind !== 'short')) return card;
    }
    const rule = tokenRule(card);
    if (!rule) return card;
    const long = kind !== 'short';
    if (long && rule.autoLong) { const n = resolveToken(rule.place, ctx); return n === null ? card : { ...card, tokens: n }; }
    if ((rule.clear === 'rest') || (long && rule.clear === 'long')) return { ...card, tokens: 0 };
    return card;
  });
}
