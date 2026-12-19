import { Fragment, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import './styles.css';
import './characterMenu.css';
import LevelUpDrawer from './LevelUpDrawer';
import ConfirmButton from './ConfirmButton';
import PinnedDeck from './PinnedDeck';
import DiceRoller from './DiceRoller';
import RestPanel from './RestPanel';
import ChangeLog, { loadLog, saveLog, type LogEntry } from './ChangeLog';
import TakeDamage, { type DamageResult } from './TakeDamage';
import Effects, { EffectList, clearEffectsOnRest, effectTotals, type Effect } from './Effects';
import TokenBar from './TokenBar';
import { clickOwned, defaultSolid, effectiveSolid, markFirst, markedCount, ownedCount } from './vitals';
import { restTokens, tokenRule, resolveToken, type TokenCtx } from './tokens';
import { CARD_FX, cardTotals, clearFxOnRest, loreSlots, type FxCtx } from './cardFx';
import CardFx, { type FxHandlers } from './CardFx';
import Forms, { tierForLevel, beastEffect, companionStats, normalizeBeast, normalizeCompanion, type Beast, type Companion } from './Forms';
import BackupPanel from './BackupPanel';
import { canWrite, getHandle, grant, listSnapshots, saveSnapshot, writeFile, type FileHandle } from './backup';
import { abilitiesOf, analyse, customFeatures, reflow, clearUsed, type Ability, type AbilityLimit, type AbilityRequest } from './abilities';
import VitalsStrip from './VitalsStrip';
import JournalDrawer from './JournalDrawer';
import { BagIcon, ChestIcon, CoinsIcon } from './GoldIcons';
import { emptyJournal, normalizeJournal, type Journal } from './journal';
import './pinnedCards.css';
import './badges.css';
import './confirmButton.css';
import './readability.css';
import './goldRows.css';
import './designPass.css';
import './themes.css';
import './unstoppable.css';
import FireOverlay from './FireOverlay';
import { emptyLevelUpProgress, levelFx, normalizeLevelUpProgress, pendingChores, type LevelUpProgress } from './levelUp';

type Trait = 'Agility' | 'Strength' | 'Finesse' | 'Instinct' | 'Presence' | 'Knowledge';
type Weapon = { name: string; traitRange: string; damage: string; feature: string; primary: boolean; secondary: boolean };
type BaseCardCategory = 'domain' | 'class' | 'subclass' | 'ancestry' | 'community' | 'transformation' | 'weapon' | 'armor' | 'item' | 'consumable';
type InventoryCardKind = 'ability' | 'item' | 'artifact' | 'weapon' | BaseCardCategory;
type CardFeature = { name: string; text: string };
type CardSection = { tier: string; features: CardFeature[] };
type BaseCardDetail = { label: string; value: string };
type BaseCardSource = { book: string; page?: string };
type BaseCardEntry = {
  id: string;
  category: BaseCardCategory;
  name: string;
  description?: string;
  features?: CardFeature[];
  personalities?: string[];
  domain?: string;
  cardType?: string;
  level?: number;
  recallCost?: number;
  className?: string;
  domains?: string[];
  spellcastTrait?: string;
  sections?: CardSection[];
  details?: BaseCardDetail[];
  source?: BaseCardSource;
};
type BaseCardCatalog = {
  version: string;
  counts: Record<string, number>;
  source: { title: string; publisher: string; dataRepository: string; dataDirectory: string; srdUrl: string; license: string; licenseUrl: string; attribution: string };
  entries: BaseCardEntry[];
};
type CardPack = { id: string; name: string; credit?: string; entries: BaseCardEntry[] };
type InventoryCardLocation = 'inventory' | 'vault' | 'trash';
type InventoryCard = {
  id: string; kind: InventoryCardKind; location: InventoryCardLocation; name: string; subtitle: string; description: string;
  feature: string; traitRange: string; damage: string; quantity: string; equipped: boolean;
  catalogId?: string; catalogCategory?: BaseCardCategory; catalogFeatures?: CardFeature[];
  catalogSections?: CardSection[]; catalogDetails?: BaseCardDetail[]; catalogSource?: BaseCardSource;
  catalogMeta?: Omit<BaseCardEntry, 'id' | 'category' | 'name' | 'description' | 'features' | 'sections' | 'details' | 'source'>;
  artwork?: string;
  /** How the artwork sits in its frame: whole picture or filling the frame, plus zoom and offset (percent). */
  artFit?: 'contain' | 'cover'; artZoom?: number; artX?: number; artY?: number;
  /** Shown as a card on the main sheet (only while the card is in the inventory). */
  pinned?: boolean;
  /** Which weapon slot an equipped weapon card fills on the sheet. */
  equippedSlot?: 'primary' | 'secondary';
  /** Names of once-per-rest abilities on this card that have been used since the last rest. */
  usedAbilities?: string[];
  /** Tokens placed on the card (for cards whose text uses tokens). */
  tokens?: number;
  /** Switches turned on (Frenzy, Full Surge, ...) and permanent choices (Vitality), by id. */
  fx?: Record<string, number>;
};
type Character = {
  id: string; name: string; pronouns: string; heritage: string; classSubclass: string; level: string; evasion: string; armorValue: string;
  traits: Record<Trait, string>; traitMarks: Record<Trait, boolean>; /** The trait Spellcast Rolls use, chosen with the star on the sheet. */ spellcastTrait: Trait | ''; armorMarks: boolean[]; proficiency: boolean[];
  thresholds: { minor: string; major: string; severe: string };
  hp: boolean[]; hpSolid: boolean[]; hpSlots: number; stress: boolean[]; stressSolid: boolean[]; hope: boolean[]; hopeFeature: string;
  experiences: { name: string; modifier: string; /** Bonus handed out from level-ups and cards. */ extra?: number }[];
  gold: { handfuls: boolean[]; bags: boolean[]; chest: boolean };
  classFeature: string; primaryWeapon: Weapon; secondaryWeapon: Weapon;
  armor: { name: string; thresholds: string; score: string; feature: string };
  inventory: string[]; inventoryWeapons: Weapon[]; inventoryCards: InventoryCard[]; levelUp: LevelUpProgress; /** Guardian: the Unstoppable state. */ unstoppable?: { on: boolean; die: number; used: boolean }; journal: Journal;
  /** Order of the pinned cards on the sheet (card ids), and whether they are grouped by type. */
  pinnedOrder: string[]; pinnedGrouped: boolean; inventoryGrouped?: boolean; /** Character portrait (square WebP data URL). */ portrait?: string;
  /** Conditions and temporary effects (Hidden, a Shield spell, …) that may change Evasion and Armor. */ effects?: Effect[];
  /** A Druid's Beastform and a Ranger's companion; absent when the character has none. */ beast?: Beast | null; companion?: Companion | null;
};
type Store = { version: 1; activeId: string; characters: Character[] };

const KEY = 'daggerheart-sheet:v1';
const TRAITS: Trait[] = ['Agility', 'Strength', 'Finesse', 'Instinct', 'Presence', 'Knowledge'];
const CATEGORY_LABELS: Record<BaseCardCategory, string> = {
  domain: 'Domain cards', class: 'Classes', subclass: 'Subclasses', ancestry: 'Ancestries',
  community: 'Communities', transformation: 'Transformations', weapon: 'Weapons',
  armor: 'Armor', item: 'Items', consumable: 'Consumables',
};
/** Card type names as shown on a single card (the plural CATEGORY_LABELS are for tabs and counts). */
const CATEGORY_SINGULAR: Record<BaseCardCategory, string> = {
  domain: 'Domain card', class: 'Class', subclass: 'Subclass', ancestry: 'Ancestry', community: 'Community',
  transformation: 'Transformation', weapon: 'Weapon', armor: 'Armor', item: 'Item', consumable: 'Consumable',
};
const MOVES: Record<Trait, string> = {
  Agility: 'Sprint · Leap · Maneuver',
  Strength: 'Lift · Smash · Grapple',
  Finesse: 'Control · Hide · Tinker',
  Instinct: 'Perceive · Sense · Navigate',
  Presence: 'Charm · Perform · Deceive',
  Knowledge: 'Recall · Analyze · Comprehend',
};
const emptyWeapon = (): Weapon => ({ name: '', traitRange: '', damage: '', feature: '', primary: false, secondary: false });

function createInventoryCard(kind: InventoryCardKind, overrides: Partial<InventoryCard> = {}): InventoryCard {
  const defaults: Record<InventoryCardKind, string> = {
    ability: 'New ability', item: 'New item', artifact: 'New magical artifact', weapon: 'New weapon',
    domain: 'Domain card', class: 'Class', subclass: 'Subclass', ancestry: 'Ancestry', community: 'Community',
    transformation: 'Transformation', armor: 'Armor', consumable: 'Consumable',
  };
  return {
    id: crypto.randomUUID(), kind, location: 'inventory', name: defaults[kind], subtitle: '', description: '',
    feature: '', traitRange: '', damage: '', quantity: '1', equipped: false, ...overrides,
  };
}

/** Class, subclass, ancestry and community cards keep their features and stats in the inventory, but not the long lore intro. */
const LORE_CATEGORIES: ReadonlySet<string> = new Set(['class', 'subclass', 'ancestry', 'community']);
const isLoreCard = (card: Pick<InventoryCard, 'catalogId' | 'catalogCategory'>) =>
  !!card.catalogId && !!card.catalogCategory && LORE_CATEGORIES.has(card.catalogCategory);

/** Homebrew class and subclass cards keep only their abilities: backstory, connections, questions and notes about intent are dropped. */
const FLAVOR_NAME = /^(new domain card type|intended flavou?r|background questions?|connections?|class items?|notes?)\b/i;
const isHomebrew = (book?: string) => /homebrew/i.test(book ?? '');
const stripFlavor = (features: CardFeature[]) => features.filter((f) => !FLAVOR_NAME.test(f.name.trim()));
function cleanHomebrewClass<T extends { category?: string; kind?: string; source?: { book: string }; catalogSource?: { book: string }; features?: CardFeature[]; catalogFeatures?: CardFeature[]; description?: string }>(item: T): T {
  const kind = item.category ?? item.kind;
  if ((kind !== 'class' && kind !== 'subclass') || !isHomebrew((item.source ?? item.catalogSource)?.book)) return item;
  return { ...item, description: '', ...(item.features ? { features: stripFlavor(item.features) } : {}), ...(item.catalogFeatures ? { catalogFeatures: stripFlavor(item.catalogFeatures) } : {}) };
}
const plainText = (v: string) => v.replace(/\*\*(.+?)\*\*/g, '$1').replace(/(^|[\s(])_(.+?)_(?=[\s).,;:!?]|$)/g, '$1$2').trim();
/** What an equipped class card writes into the sheet: its Hope feature, and its other abilities. */
function classSheetText(card: InventoryCard) {
  const feats = card.catalogFeatures ?? [];
  const line = (f: CardFeature, name: string) => plainText(name ? `${name}: ${f.text}` : f.text);
  const hope = feats.filter((f) => /^hope feature/i.test(f.name)).map((f) => line(f, f.name.replace(/^hope feature:?\s*/i, '').trim())).join('\n\n');
  const rest = feats.filter((f) => !/^hope feature/i.test(f.name) && f.text).map((f) => line(f, f.name)).join('\n\n');
  return { hope, rest };
}
/** The subclass abilities, in the order you gain them. */
function subclassSheetText(card: InventoryCard) {
  const tiers = (card.catalogSections ?? []).filter((t) => t.features.length).map((t) => `${t.tier.toUpperCase()}\n` + t.features.map((f) => plainText(`${f.name}: ${f.text}`)).join('\n'));
  const loose = (card.catalogFeatures ?? []).filter((f) => f.text).map((f) => plainText(`${f.name}: ${f.text}`));
  return [...loose, ...tiers].join('\n\n');
}

function inventoryCardFromBase(entry: BaseCardEntry): InventoryCard {
  let subtitle = '';
  if (entry.category === 'domain') subtitle = [entry.domain, entry.cardType, entry.level ? `Level ${entry.level}` : ''].filter(Boolean).join(' · ');
  if (entry.category === 'subclass') subtitle = [entry.className, entry.spellcastTrait ? `Spellcast: ${entry.spellcastTrait}` : ''].filter(Boolean).join(' · ');
  if (entry.category === 'class') subtitle = entry.details?.find((detail) => detail.label === 'Domains')?.value ?? '';
  return createInventoryCard(entry.category, {
    catalogId: entry.id,
    catalogCategory: entry.category,
    name: entry.name,
    subtitle,
    description: LORE_CATEGORIES.has(entry.category) ? '' : entry.description ?? '',
    feature: '',
    catalogFeatures: entry.features ?? [],
    catalogSections: entry.sections ?? [],
    catalogDetails: entry.details ?? [],
    catalogSource: entry.source,
    catalogMeta: {
      personalities: entry.personalities,
      domain: entry.domain,
      cardType: entry.cardType,
      level: entry.level,
      recallCost: entry.recallCost,
      className: entry.className,
      domains: entry.domains,
      spellcastTrait: entry.spellcastTrait,
    },
  });
}

const detailOf = (card: InventoryCard, label: string) =>
  card.catalogDetails?.find((detail) => detail.label.toLowerCase() === label.toLowerCase())?.value.trim() ?? '';
const featureText = (card: InventoryCard) => {
  const parts = (card.catalogFeatures ?? []).filter((f) => f.name || f.text).map((f) => f.name && f.text ? `${f.name}: ${f.text}` : f.name || f.text);
  if (card.feature.trim()) parts.push(card.feature.trim());
  if (!parts.length && card.description.trim()) parts.push(card.description.trim());
  return parts.join(' · ');
};
/** What a weapon card fills in on the sheet; every field stays editable there afterwards. */
function weaponFromCard(card: InventoryCard): Weapon {
  const trait = detailOf(card, 'Trait'), range = detailOf(card, 'Range'), damage = detailOf(card, 'Damage');
  return {
    ...emptyWeapon(), name: card.name,
    traitRange: [trait, range].filter(Boolean).join(' · ') || card.traitRange,
    damage: damage || card.damage, feature: featureText(card),
  };
}
/** The numbers an armor gives the sheet: "5 / 11" fills the Major and Severe thresholds, the base score fills the Armor Score. */
function armorNumbers(armor: Character['armor'], current: Pick<Character, 'thresholds' | 'armorValue'>): Partial<Character> {
  const patch: Partial<Character> = {};
  const t = /(\d+)\s*[\/,\-–]\s*(\d+)/.exec(armor.thresholds);
  if (t) patch.thresholds = { ...current.thresholds, major: t[1], severe: t[2] };
  const score = /^\s*\+?(\d+)\s*$/.exec(armor.score);
  if (score) patch.armorValue = score[1];
  return patch;
}
function armorFromCard(card: InventoryCard): Character['armor'] {
  return { name: card.name, thresholds: detailOf(card, 'Base thresholds'), score: detailOf(card, 'Base score'), feature: featureText(card) };
}

const withoutDetail = (details: BaseCardDetail[] | undefined, ...labels: string[]) =>
  (details ?? []).filter((d) => !labels.some((l) => l.toLowerCase() === d.label.toLowerCase()));
const setDetail = (details: BaseCardDetail[] | undefined, label: string, value: string) => {
  const list = details ?? [];
  return list.some((d) => d.label.toLowerCase() === label.toLowerCase())
    ? list.map((d) => d.label.toLowerCase() === label.toLowerCase() ? { ...d, value } : d)
    : [...list, { label, value }];
};
/** What an edit made in the sheet's weapon boxes changes on the equipped card, so the card keeps the player's changes. */
function cardPatchFromWeapon(card: InventoryCard, before: Weapon, after: Weapon): Partial<InventoryCard> {
  const patch: Partial<InventoryCard> = {};
  if (before.name !== after.name) patch.name = after.name;
  if (before.traitRange !== after.traitRange) { patch.traitRange = after.traitRange; patch.catalogDetails = withoutDetail(patch.catalogDetails ?? card.catalogDetails, 'Trait', 'Range'); }
  if (before.damage !== after.damage) { patch.damage = after.damage; patch.catalogDetails = withoutDetail(patch.catalogDetails ?? card.catalogDetails, 'Damage'); }
  if (before.feature !== after.feature) { patch.feature = after.feature; patch.catalogFeatures = []; patch.description = ''; }
  return patch;
}
function cardPatchFromArmor(card: InventoryCard, before: Character['armor'], after: Character['armor']): Partial<InventoryCard> {
  const patch: Partial<InventoryCard> = {};
  if (before.name !== after.name) patch.name = after.name;
  if (before.thresholds !== after.thresholds) patch.catalogDetails = setDetail(patch.catalogDetails ?? card.catalogDetails, 'Base thresholds', after.thresholds);
  if (before.score !== after.score) patch.catalogDetails = setDetail(patch.catalogDetails ?? card.catalogDetails, 'Base score', after.score);
  if (before.feature !== after.feature) { patch.feature = after.feature; patch.catalogFeatures = []; patch.description = ''; }
  return patch;
}
const TEXT_KEYS: (keyof InventoryCard)[] = ['name', 'traitRange', 'damage', 'feature', 'description', 'catalogFeatures', 'catalogDetails'];

const PACKS_KEY = 'daggerheart-sheet:packs';
const PACK_CATEGORIES: ReadonlySet<string> = new Set(['domain', 'class', 'subclass', 'ancestry', 'community', 'transformation', 'weapon', 'armor', 'item', 'consumable']);
const text = (value: unknown, max = 6000) => typeof value === 'string' ? value.slice(0, max) : undefined;
const textFeatures = (value: unknown): CardFeature[] => Array.isArray(value)
  ? value.filter((f) => f && typeof f === 'object').map((f) => ({ name: text((f as CardFeature).name, 200) ?? '', text: text((f as CardFeature).text) ?? '' })) : [];

/** Reads a card pack file (JSON) and keeps only the fields the card database understands. Returns null when it is not a pack. */
function parseCardPack(raw: unknown): CardPack | null {
  if (!raw || typeof raw !== 'object') return null;
  const data = raw as { name?: unknown; credit?: unknown; entries?: unknown };
  if (!Array.isArray(data.entries) || !data.entries.length) return null;
  const seen = new Set<string>();
  const entries: BaseCardEntry[] = [];
  for (const item of data.entries as Partial<BaseCardEntry>[]) {
    if (!item || typeof item !== 'object' || typeof item.id !== 'string' || typeof item.name !== 'string' || !PACK_CATEGORIES.has(String(item.category))) continue;
    if (seen.has(item.id)) continue;
    seen.add(item.id);
    entries.push({
      id: item.id.slice(0, 120), category: item.category as BaseCardCategory, name: item.name.slice(0, 200),
      description: text(item.description), features: textFeatures(item.features),
      sections: Array.isArray(item.sections) ? item.sections.filter((x) => x && typeof x.tier === 'string').map((x) => ({ tier: x.tier.slice(0, 80), features: textFeatures(x.features) })) : [],
      details: Array.isArray(item.details) ? item.details.filter((d) => d && typeof d.label === 'string' && typeof d.value === 'string').map((d) => ({ label: d.label.slice(0, 80), value: d.value.slice(0, 600) })) : [],
      domain: text(item.domain, 80), cardType: text(item.cardType, 80), className: text(item.className, 80), spellcastTrait: text(item.spellcastTrait, 80),
      level: typeof item.level === 'number' ? item.level : undefined, recallCost: typeof item.recallCost === 'number' ? item.recallCost : undefined,
      domains: Array.isArray(item.domains) ? item.domains.filter((d) => typeof d === 'string') : undefined,
      source: item.source && typeof item.source.book === 'string' ? { book: item.source.book.slice(0, 160) } : undefined,
    });
    entries[entries.length - 1] = cleanHomebrewClass(entries[entries.length - 1]);
  }
  if (!entries.length) return null;
  const name = text(data.name, 120)?.trim() || 'Card pack';
  return { id: 'pack-' + name.toLowerCase().replace(/[^a-z0-9]+/g, '-'), name, credit: text(data.credit, 400), entries };
}
function loadPacks(): CardPack[] {
  try {
    const parsed = JSON.parse(localStorage.getItem(PACKS_KEY) ?? '[]');
    return Array.isArray(parsed) ? parsed.map(parseCardPack).filter((pack): pack is CardPack => !!pack) : [];
  } catch { return []; }
}

function isInventoryCard(value: unknown): value is InventoryCard {
  if (!value || typeof value !== 'object') return false;
  const card = value as Partial<InventoryCard>;
  const validKind = ['ability', 'item', 'artifact', 'weapon', 'domain', 'class', 'subclass', 'ancestry', 'community', 'transformation', 'armor', 'consumable'].includes(String(card.kind));
  return typeof card.id === 'string' && validKind &&
    typeof card.name === 'string' && typeof card.subtitle === 'string' &&
    typeof card.description === 'string' && typeof card.feature === 'string' &&
    typeof card.traitRange === 'string' && typeof card.damage === 'string' &&
    typeof card.quantity === 'string' && typeof card.equipped === 'boolean' &&
    (card.location === undefined || ['inventory', 'vault', 'trash'].includes(String(card.location))) &&
    (card.catalogFeatures === undefined || (Array.isArray(card.catalogFeatures) && card.catalogFeatures.every((item) =>
      !!item && typeof item.name === 'string' && typeof item.text === 'string'))) &&
    (card.catalogSections === undefined || (Array.isArray(card.catalogSections) && card.catalogSections.every((section) =>
      !!section && typeof section.tier === 'string' && Array.isArray(section.features) &&
      section.features.every((item) => !!item && typeof item.name === 'string' && typeof item.text === 'string')))) &&
    (card.catalogDetails === undefined || (Array.isArray(card.catalogDetails) && card.catalogDetails.every((item) =>
      !!item && typeof item.label === 'string' && typeof item.value === 'string'))) &&
    (card.catalogSource === undefined || (!!card.catalogSource && typeof card.catalogSource.book === 'string' && (card.catalogSource.page === undefined || typeof card.catalogSource.page === 'string'))) &&
    (card.pinned === undefined || typeof card.pinned === 'boolean') &&
    (card.artwork === undefined || (typeof card.artwork === 'string' && card.artwork.startsWith('data:image/')));
}

function transformationFeaturesFromText(value: string): CardFeature[] {
  const section = value.split('TRANSFORMATION FEATURES')[1]?.split('TRANSFORMATION QUESTIONS')[0] ?? '';
  return section.split('\n\n').map((block) => block.trim()).filter(Boolean).flatMap((block) => {
    if (!block.startsWith('***')) return [];
    const divider = block.indexOf(':***');
    if (divider < 0) return [];
    return [{ name: block.slice(3, divider).trim(), text: block.slice(divider + 4).trim() }];
  }).filter((feature) => feature.name && feature.text);
}

function migrateInventoryCards(character: Character): InventoryCard[] {
  const existing = Array.isArray(character.inventoryCards)
    ? character.inventoryCards.filter(isInventoryCard).map(cleanHomebrewClass).map((card) => ({
        ...card,
        location: card.location ?? 'inventory',
        ...(isLoreCard(card) ? { description: '' } : {}),
        ...(card.kind === 'transformation' ? {
          description: '',
          catalogFeatures: card.catalogFeatures?.length
            ? card.catalogFeatures
            : transformationFeaturesFromText(card.description),
        } : {}),
      }))
    : [];
  const existingNames = new Set(existing.map((card) => card.name.trim().toLowerCase()));
  const items = (character.inventory ?? [])
    .filter((name) => typeof name === 'string' && name.trim().length > 0 && !existingNames.has(name.trim().toLowerCase()))
    .map((name) => createInventoryCard('item', { name, description: 'Imported from the previous inventory list.' }));
  const weapons = (character.inventoryWeapons ?? [])
    .filter((weapon) => [weapon.name, weapon.traitRange, weapon.damage, weapon.feature].some((value) => value.trim().length > 0))
    .filter((weapon) => !existing.some((card) => card.kind === 'weapon' && card.name === weapon.name))
    .map((weapon) => createInventoryCard('weapon', {
      name: weapon.name || 'Imported weapon',
      subtitle: 'Imported from the previous inventory',
      traitRange: weapon.traitRange,
      damage: weapon.damage,
      feature: weapon.feature,
      description: weapon.feature,
      equipped: weapon.primary || weapon.secondary,
    }));
  return [...existing, ...items, ...weapons];
}


/** Crops the image to a centred square and shrinks it to a small WebP for the character portrait. */
async function compressPortrait(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) throw new Error('Choose an image file.');
  if (file.size > 12 * 1024 * 1024) throw new Error('Choose an image smaller than 12 MB.');
  const bitmap = await createImageBitmap(file);
  const side = Math.min(bitmap.width, bitmap.height);
  const size = Math.min(360, side);
  const canvas = document.createElement('canvas');
  canvas.width = size; canvas.height = size;
  const context = canvas.getContext('2d');
  if (!context) { bitmap.close(); throw new Error('This browser could not prepare the image.'); }
  context.drawImage(bitmap, (bitmap.width - side) / 2, (bitmap.height - side) / 2, side, side, 0, 0, size, size);
  bitmap.close();
  for (const quality of [0.85, 0.75, 0.65, 0.5]) {
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/webp', quality));
    if (blob && blob.size <= 150 * 1024) {
      return await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(new Error('Could not read the image.'));
        reader.readAsDataURL(blob);
      });
    }
  }
  throw new Error('This image is too detailed to fit local storage. Try a smaller image.');
}

/** The card artwork in its square frame, with the player's fit / zoom / position. The editor preview uses the same component, so it matches the cards. */
function CardArt({ card, className = '' }: { card: Pick<InventoryCard, 'artwork' | 'artFit' | 'artZoom' | 'artX' | 'artY' | 'name'>; className?: string }) {
  if (!card.artwork) return null;
  const style = { objectFit: card.artFit ?? 'contain', transform: `translate(${card.artX ?? 0}%, ${card.artY ?? 0}%) scale(${card.artZoom ?? 1})` } as const;
  return <div className={'card-art-box ' + className}><img src={card.artwork} alt={card.name ? card.name + ' custom artwork' : 'Custom card artwork'} style={style} draggable={false} /></div>;
}

/** The artwork preview: drag the picture to move it inside the card's frame. */
function ArtDragPreview({ card, onMove, onZoom }: { card: InventoryCard; onMove: (x: number, y: number) => void; onZoom: (zoom: number) => void }) {
  const box = useRef<HTMLDivElement>(null);
  const live = useRef({ zoom: card.artZoom ?? 1, onZoom });
  live.current = { zoom: card.artZoom ?? 1, onZoom };
  // the scroll wheel over the picture zooms it (a non-passive listener, so the drawer does not scroll at the same time)
  useEffect(() => {
    const el = box.current; if (!el) return;
    const wheel = (e: WheelEvent) => { e.preventDefault(); const next = live.current.zoom * (e.deltaY < 0 ? 1.1 : 1 / 1.1); live.current.onZoom(Math.max(0.1, Math.min(5, Math.round(next * 100) / 100))); };
    el.addEventListener('wheel', wheel, { passive: false });
    return () => el.removeEventListener('wheel', wheel);
  }, []);
  const start = useRef<{ px: number; py: number; x: number; y: number; w: number; h: number } | null>(null);
  const clamp = (v: number) => Math.max(-100, Math.min(100, Math.round(v * 10) / 10));
  return <div className="card-art-drag" ref={box} title="Drag to move, scroll to zoom" role="img" aria-label="Artwork preview: drag to reposition"
    onPointerDown={(e) => { const r = e.currentTarget.getBoundingClientRect(); start.current = { px: e.clientX, py: e.clientY, x: card.artX ?? 0, y: card.artY ?? 0, w: r.width, h: r.height }; e.currentTarget.setPointerCapture(e.pointerId); }}
    onPointerMove={(e) => { const s0 = start.current; if (s0) onMove(clamp(s0.x + (e.clientX - s0.px) / s0.w * 100), clamp(s0.y + (e.clientY - s0.py) / s0.h * 100)); }}
    onPointerUp={() => { start.current = null; }} onPointerCancel={() => { start.current = null; }}>
    <CardArt card={card} className="card-art-live" />
  </div>;
}

async function compressCardArtwork(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) throw new Error('Choose an image file.');
  if (file.size > 12 * 1024 * 1024) throw new Error('Choose an image smaller than 12 MB.');

  const bitmap = await createImageBitmap(file);
  const maxWidth = 620;
  const maxHeight = 860;
  const scale = Math.min(1, maxWidth / bitmap.width, maxHeight / bitmap.height);
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const context = canvas.getContext('2d');
  if (!context) {
    bitmap.close();
    throw new Error('This browser could not prepare the image.');
  }
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();

  let blob: Blob | null = null;
  for (const quality of [0.82, 0.72, 0.62, 0.52]) {
    blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/webp', quality));
    if (blob && blob.size <= 220 * 1024) break;
  }
  if (!blob) throw new Error('The browser could not encode this image.');
  if (blob.size > 220 * 1024) throw new Error('This image is too detailed to fit local storage. Try a smaller image.');

  return await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => typeof reader.result === 'string' ? resolve(reader.result) : reject(new Error('Could not read the prepared image.'));
    reader.onerror = () => reject(new Error('Could not read the prepared image.'));
    reader.readAsDataURL(blob!);
  });
}

function newCharacter(name = 'Unnamed character'): Character {
  return {
    id: crypto.randomUUID(), name, pronouns: '', heritage: '', classSubclass: '',
    level: '', evasion: '', armorValue: '',
    traits: { Agility: '', Strength: '', Finesse: '', Instinct: '', Presence: '', Knowledge: '' },
    traitMarks: { Agility: false, Strength: false, Finesse: false, Instinct: false, Presence: false, Knowledge: false },
    spellcastTrait: '',
    armorMarks: Array(12).fill(false), proficiency: Array(6).fill(false),
    thresholds: { minor: '', major: '', severe: '' },
    hp: Array(12).fill(false), hpSolid: Array.from({ length: 12 }, (_, i) => i < 6), hpSlots: 12,
    stress: Array(12).fill(false), stressSolid: Array.from({ length: 12 }, (_, i) => i < 6), hope: Array(6).fill(false),
    hopeFeature: '', experiences: Array.from({ length: 5 }, () => ({ name: '', modifier: '' })),
    gold: { handfuls: Array(10).fill(false), bags: Array(10).fill(false), chest: false }, classFeature: '',
    primaryWeapon: emptyWeapon(), secondaryWeapon: emptyWeapon(),
    armor: { name: '', thresholds: '', score: '', feature: '' },
    inventory: Array(5).fill(''), inventoryWeapons: [emptyWeapon(), emptyWeapon()], inventoryCards: [], levelUp: emptyLevelUpProgress(), journal: emptyJournal(), pinnedOrder: [], pinnedGrouped: false,
  };
}

function freshStore(): Store {
  const character = newCharacter();
  return { version: 1, activeId: character.id, characters: [character] };
}

function loadStore(): Store {
  let raw: string | null = null;
  try { raw = localStorage.getItem(KEY); } catch { /* storage blocked */ }
  return parseStore(raw);
}

function parseStore(raw: string | null): Store {
  try {
    if (!raw) return freshStore();
    const parsed = JSON.parse(raw) as Partial<Store>;
    if (parsed.version !== 1 || !Array.isArray(parsed.characters) || !parsed.characters.length) return freshStore();
    const characters = parsed.characters.filter(isCharacter).map((item) => ({
      ...item,
      inventoryCards: migrateInventoryCards(item),
      traitMarks: Object.fromEntries(TRAITS.map((trait) => [trait, item.traitMarks?.[trait] ?? false])) as Record<Trait, boolean>,
      spellcastTrait: TRAITS.includes(item.spellcastTrait as Trait) ? item.spellcastTrait : '',
      armorMarks: Array.from({ length: 12 }, (_, index) => item.armorMarks[index] ?? false),
      hp: Array.from({ length: 12 }, (_, index) => item.hp[index] ?? false),
      hpSolid: defaultSolid(Array.from({ length: 12 }, (_, index) => item.hpSolid?.[index] ?? false)),
      hpSlots: 12,
      stress: Array.from({ length: 12 }, (_, index) => item.stress[index] ?? false),
      stressSolid: defaultSolid(Array.from({ length: 12 }, (_, index) => item.stressSolid?.[index] ?? false)),
      unstoppable: item.unstoppable && typeof item.unstoppable === 'object' ? { on: !!item.unstoppable.on, die: Math.max(1, Math.min(12, Number(item.unstoppable.die) || 1)), used: !!item.unstoppable.used } : undefined,
      levelUp: normalizeLevelUpProgress(item.levelUp),
      journal: normalizeJournal(item.journal),
      pinnedOrder: Array.isArray(item.pinnedOrder) ? item.pinnedOrder.filter((id): id is string => typeof id === 'string') : [],
      pinnedGrouped: item.pinnedGrouped === true,
      inventoryGrouped: item.inventoryGrouped === true,
      effects: Array.isArray(item.effects) ? item.effects.filter((e): e is Effect => !!e && typeof e.id === 'string' && typeof e.label === 'string').map((e) => ({ ...e, evasion: Number(e.evasion) || 0, armor: Number(e.armor) || 0, until: (e.until === 'short' || e.until === 'long' ? e.until : 'manual') as Effect['until'] })) : [],
      beast: normalizeBeast(item.beast), companion: normalizeCompanion(item.companion),
      portrait: typeof item.portrait === 'string' && item.portrait.startsWith('data:image/') ? item.portrait : undefined,
      gold: {
        ...item.gold,
        handfuls: Array.from({ length: 10 }, (_, index) => item.gold.handfuls[index] ?? false),
        bags: Array.from({ length: 10 }, (_, index) => item.gold.bags[index] ?? false),
      },
    }));
    if (!characters.length) return freshStore();
    const activeId = characters.some((item) => item.id === parsed.activeId) ? parsed.activeId! : characters[0].id;
    return { version: 1, activeId, characters };
  } catch (error) {
    console.warn('Saved character data could not be read.', error);
    return freshStore();
  }
}

function downloadJson(filename: string, data: unknown) {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url; anchor.download = filename; anchor.click();
  URL.revokeObjectURL(url);
}

function safeFilename(value: string) {
  return value.toLowerCase().trim().replace(/[^a-z0-9-_]+/g, '-').replace(/^-|-$/g, '') || 'character';
}

function Field({ label, value, onChange, type = 'text', className = '' }: {
  label: string; value: string; onChange: (value: string) => void; type?: string; className?: string;
}) {
  return <label className={`field ${className}`}><span>{label}</span>
    <input type={type} value={value} onChange={(event) => onChange(event.target.value)} /></label>;
}

/** A text field that grows with what is typed (a hidden copy of the text sets the width, so it works in every browser). */
function AutoField({ label, value, onChange, minChars = 10 }: { label: string; value: string; onChange: (value: string) => void; minChars?: number }) {
  return <label className="field auto-field"><span>{label}</span>
    <span className="autosize" data-value={value || ' '} style={{ ['--min' as string]: `${minChars}ch` }}>
      <input type="text" value={value} size={1} onChange={(event) => onChange(event.target.value)} />
    </span></label>;
}

/**
 * Feature text that reads like part of the sheet: each "Ability: text" paragraph shows the ability in bold and the rest as normal text.
 * Click it (or the pencil) to edit the raw text; it returns to the formatted view when you leave the box.
 */
function FeatureText({ label, value, onChange, center = false, placeholder }: { label: string; value: string; onChange: (value: string) => void; center?: boolean; placeholder: string }) {
  const [editing, setEditing] = useState(false);
  const area = useRef<HTMLTextAreaElement>(null);
  const fit = () => { const el = area.current; if (!el) return; el.style.height = 'auto'; el.style.height = `${el.scrollHeight + 2}px`; };
  useLayoutEffect(() => { if (editing) { fit(); area.current?.focus(); } }, [editing, value]);
  if (editing) {
    return <label className="field notes feature-edit"><span className="sr-only">{label}</span>
      <textarea ref={area} aria-label={label} className="auto-height" value={value} onChange={(event) => onChange(event.target.value)}
        onBlur={() => setEditing(false)} onKeyDown={(event) => { if (event.key === 'Escape') setEditing(false); }} /></label>;
  }
  const blocks = value.split(/\n{2,}/).map((block) => block.trim()).filter(Boolean);
  const body = blocks.flatMap((block, i) => block.split('\n').map((line, j) => {
    const text = line.trim();
    if (/^[A-Z][A-Z ]{3,}$/.test(text)) return <h4 key={`${i}-${j}`} className="feature-tier">{text.toLowerCase()}</h4>;
    const m = /^([^:\n]{1,70}):\s+([\s\S]*)$/.exec(text);
    return <p key={`${i}-${j}`}>{m ? <><strong>{m[1]}{/[.!?]$/.test(m[1]) ? "" : "."}</strong> {m[2]}</> : text}</p>;
  }));
  return <div className={'feature-read' + (center ? ' center' : '') + (value.trim() ? '' : ' empty')}>
    <div className="feature-body" role="button" tabIndex={0} aria-label={`${label}: click to edit`} title="Click to edit"
      onClick={() => setEditing(true)} onKeyDown={(event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); setEditing(true); } }}>
      {value.trim() ? body : <p className="feature-empty">{placeholder}</p>}
    </div>
  </div>;
}

/** A text box that grows to show everything typed in it. */
function Notes({ label, value, onChange, rows = 3 }: {
  label: string; value: string; onChange: (value: string) => void; rows?: number;
}) {
  const ref = useRef<HTMLTextAreaElement>(null);
  const fit = () => { const el = ref.current; if (!el) return; el.style.height = 'auto'; el.style.height = `${el.scrollHeight + 2}px`; };
  // refit when the text changes and when the box changes width (the layout reflows the lines)
  useLayoutEffect(fit, [value]);
  useEffect(() => {
    const el = ref.current; if (!el || typeof ResizeObserver === 'undefined') return;
    let width = el.clientWidth;
    const observer = new ResizeObserver(() => { if (el.clientWidth !== width) { width = el.clientWidth; fit(); } });
    observer.observe(el); return () => observer.disconnect();
  }, []);
  return <label className="field notes"><span>{label}</span>
    <textarea ref={ref} className="auto-height" rows={rows} value={value} onChange={(event) => onChange(event.target.value)} /></label>;
}

/** Progress style marking: marking a box fills every box before it; clicking the last marked box removes just that one. */
function fillTo(values: boolean[], index: number): boolean[] {
  const count = values.lastIndexOf(true) + 1;
  const next = index === count - 1 ? index : index + 1;
  return values.map((_, i) => i < next);
}

function Track({ label, values, onChange, shape = 'square', fill = false, inline = false }: {
  label: string; values: boolean[]; onChange: (values: boolean[]) => void; shape?: string;
  /** Progress style: marking a box also marks every box before it; clicking the last marked box removes it. */
  fill?: boolean;
  /** Hide the title above the boxes (the label is still used for screen readers). */
  inline?: boolean;
}) {
  const toggle = (index: number) => {
    if (!fill) { onChange(values.map((value, i) => i === index ? !value : value)); return; }
    onChange(fillTo(values, index));
  };
  return <div className={`track-wrap ${shape === 'shield' ? 'track-wrap-shields' : ''}`}>
    {!inline && <div className="track-title"><span>{label}</span></div>}
    <div className={`track track-${shape}`}>{values.map((marked, i) =>
      <button key={i} type="button" className={marked ? 'marked' : ''} aria-pressed={marked}
        aria-label={`${label} ${i + 1}`} onClick={() => toggle(i)}>
        {shape === 'shield' && <svg viewBox="0 0 24 28" aria-hidden="true">
          <path className="shield-shape" d="M12 1.5 21.5 5v8.2c0 6-4.1 10.4-9.5 13.3C6.6 23.6 2.5 19.2 2.5 13.2V5L12 1.5Z" />
          <path className="shield-detail" d="M12 5v16.7M5.4 8.2 12 10.5l6.6-2.3" />
        </svg>}
        {shape === 'hand' && <CoinsIcon />}
        {shape === 'bag' && <BagIcon />}
      </button>)}</div>
  </div>;
}

function ResourceTrack({ label, values, solid, boxes, onChange, onSolidChange }: {
  label: string;
  values: boolean[];
  solid: boolean[];
  /** What effects do right now: boxes you can mark, boxes gained (buff) and boxes crossed out (cut). */
  boxes: ReturnType<typeof effectiveSolid>;
  onChange: (values: boolean[]) => void;
  onSolidChange: (values: boolean[]) => void;
}) {
  const visibleSlots = values.length;
  // Only solid boxes are yours. Clicking one marks up to it; clicking the last marked one removes it.
  const toggleMark = (index: number) => {
    if (!boxes.owned[index]) return;
    onChange(clickOwned(values, boxes.owned, boxes.owned.slice(0, index).filter(Boolean).length));
  };
  const toggleOutline = (index: number) => {
    if (boxes.buff[index] || boxes.cut[index]) return;
    const nextSolid = solid.map((value, i) => i === index ? !value : value);
    onSolidChange(nextSolid);
    // losing a box you had marked keeps only as many marks as you still have boxes
    onChange(markFirst(values, nextSolid, Math.min(markedCount(values), ownedCount(nextSolid))));
  };

  return <div className="resource-track-row">
    <div className="resource-track-label">{label && <span>{label}</span>}</div>
    <div
      className="resource-track-cells"
      style={{ gridTemplateColumns: `repeat(${visibleSlots}, minmax(0, 1fr))` }}
    >
      {Array.from({ length: visibleSlots }, (_, index) => {
        const marked = values[index] ?? false;
        const solidOutline = boxes.owned[index] ?? false, buff = boxes.buff[index], cut = boxes.cut[index];
        return <button
          key={index}
          type="button"
          className={`resource-cell ${marked ? 'marked' : ''} ${solidOutline ? 'solid-outline' : 'dotted-outline'}${buff ? ' buff-box' : ''}${cut ? ' cut-box' : ''}`}
          aria-pressed={marked}
          aria-label={`${label} box ${index + 1}. Left click to mark up to this box; right click to toggle solid outline.`}
          title={cut ? 'Crossed out by an effect for now.' : buff ? 'An extra box from an effect: left-click to mark it.' : solidOutline ? 'Left-click to mark up to here. Right-click to give up this box.' : 'Not yours yet. Right-click to add this box.'}
          onClick={() => toggleMark(index)}
          onContextMenu={(event) => { event.preventDefault(); toggleOutline(index); }}
        />;
      })}
    </div>
  </div>;
}

/** A number box that shows base + bonus; typing edits the base so the bonus stays on top. */
function shownNumber(base: string, delta: number, signed: boolean) {
  if (!delta) return base;
  const n = (Number(base.trim().replace(/^\+/, '')) || 0) + delta;
  return signed && n > 0 ? '+' + n : String(n);
}
function baseFromShown(typed: string, delta: number, signed: boolean) {
  const clean = signed ? typed.replace(/[^\d+-]/g, '').replace(/(?!^)[+-]/g, '') : typed.replace(/\D/g, '');
  if (!delta) return clean;
  if (!/\d/.test(clean)) return '';
  const b = Number(clean.replace(/^\+/, '')) - delta;
  return signed && b > 0 ? '+' + b : String(b);
}

/** A green arrow up (bonus) or red arrow down (penalty), centred over a number, with the amount it adds or takes away. */
/** A bonus or penalty is shown by colouring the number itself: green for a buff, red for a debuff (hover for the amount). */
const buffProps = (delta: number, what: string) => delta ? { className: delta > 0 ? 'buffed' : 'debuffed', title: `${what}: ${delta > 0 ? '+' : '−'}${Math.abs(delta)} from your Beastform / effects` } : {};

function StatWidget({ label, value, onChange, kind, delta = 0, plain = 0 }: {
  label: string; value: string; onChange: (value: string) => void; kind: 'evasion' | 'armor'; delta?: number; /** Part of delta that is permanent (level-ups), shown in the number but not tinted. */ plain?: number;
}) {
  return <div className={`stat-widget stat-${kind}`}>
    <div className="stat-art">
      <svg viewBox="0 0 100 94" role="img" aria-label={kind === 'evasion' ? 'Evasion symbol' : 'Armor shield'}>
        {kind === 'evasion' ? <>
          <circle className="bd-fill" cx="50" cy="47" r="36" />
          <circle className="bd-rim" cx="50" cy="47" r="36" />
          <circle className="bd-line" cx="50" cy="47" r="29" />
          <path className="bd-shine" d="M24 38c5-13 16-20 28-20" />
          <path className="bd-wind" d="M3 36h14M0 47h12M3 58h14M97 36H83M100 47H88M97 58H83" />
        </> : <>
          <path className="bd-fill" d="M50 4c11 6 26 8 40 8v34c0 22-16 38-40 46C26 84 10 68 10 46V12c14 0 29-2 40-8Z" />
          <path className="bd-rim" d="M50 4c11 6 26 8 40 8v34c0 22-16 38-40 46C26 84 10 68 10 46V12c14 0 29-2 40-8Z" />
          <path className="bd-line" d="M50 12c9 5 20 7 31 7v27c0 17-12 30-31 37-19-7-31-20-31-37V19c11 0 22-2 31-7Z" />
          <path className="bd-shine" d="M22 22c10 0 20-2 28-6" />
        </>}
      </svg>
      <input aria-label={label} {...buffProps(delta - plain, label)} inputMode="numeric" value={shownNumber(value, delta, false)} onChange={(event) => onChange(baseFromShown(event.target.value, delta, false))} />
    </div>
    <span className="stat-ribbon">{label}</span>
  </div>;
}

function DamageThresholds({ thresholds, onChange, delta: deltas = { major: 0, severe: 0 }, plain = { major: 0, severe: 0 } }: {
  thresholds: Character['thresholds']; delta?: { major: number; severe: number }; /** Your level and permanent card bonuses: part of the number, not a buff. */ plain?: { major: number; severe: number };
  onChange: (key: keyof Character['thresholds'], value: string) => void;
}) {
  const levels = [
    { key: 'minor' as const, title: <>MINOR<br />DAMAGE</>, instruction: 'Mark 1 HP' },
    { key: 'major' as const, title: <>MAJOR<br />DAMAGE</>, instruction: 'Mark 2 HP' },
    { key: 'severe' as const, title: <>SEVERE<br />DAMAGE</>, instruction: 'Mark 3 HP' },
  ];
  return <div className="damage-thresholds">
    <p className="damage-hint">Type your armor's base thresholds. Your level is added for you.</p>
    <div className="damage-flow">
      {levels.map((level, index) => (
        <Fragment key={level.key}>
          <div className="damage-step">
            <div className="damage-banner"><strong>{level.title}</strong></div>
            <span className="damage-instruction">{level.instruction}</span>
          </div>
          {index < 2 && (
            <label className="damage-number-box">
              <input type="text" inputMode="numeric" pattern="[0-9]*"
                aria-label={`${index === 0 ? 'Major' : 'Severe'} damage threshold`} {...buffProps(deltas[index === 0 ? 'major' : 'severe'] - plain[index === 0 ? 'major' : 'severe'], index === 0 ? 'Major threshold' : 'Severe threshold')}
                value={shownNumber(thresholds[index === 0 ? 'major' : 'severe'], deltas[index === 0 ? 'major' : 'severe'], false)}
                onChange={(event) => onChange(index === 0 ? 'major' : 'severe', baseFromShown(event.target.value, deltas[index === 0 ? 'major' : 'severe'], false))} />
            </label>
          )}
        </Fragment>
      ))}
    </div>
  </div>;
}

function CardText({ value }: { value: string }) {
  const parts = value.split(/(\*\*[^*]+\*\*|_[^_\n]+_)/g);
  return <>{parts.map((part, index) => {
    const markdownBold = part.startsWith('**') && part.endsWith('**');
    const labelBold = part.startsWith('_') && part.endsWith('_');
    if (markdownBold || labelBold) {
      return <strong key={index}>{markdownBold ? part.slice(2, -2) : part.slice(1, -1)}</strong>;
    }
    return part;
  })}</>;
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return <section className="panel"><h2>{title}</h2>{children}</section>;
}

function WeaponEditor({ title, weapon, onChange, showFlags = false }: {
  title: string; weapon: Weapon; onChange: (weapon: Weapon) => void; showFlags?: boolean;
}) {
  const edit = (key: keyof Weapon, value: string | boolean) => onChange({ ...weapon, [key]: value } as Weapon);
  return <div className="weapon-block"><div className="weapon-heading"><h3>{title}</h3>{showFlags && <div className="weapon-flags"><label><input type="checkbox" checked={weapon.primary} onChange={(e) => edit('primary', e.target.checked)} /> Primary</label><label><input type="checkbox" checked={weapon.secondary} onChange={(e) => edit('secondary', e.target.checked)} /> Secondary</label></div>}</div>
    <div className="weapon-fields">
      <Field label="Name" value={weapon.name} onChange={(v) => edit('name', v)} />
      <Field label="Trait & range" value={weapon.traitRange} onChange={(v) => edit('traitRange', v)} />
      <Field label="Damage dice & type" value={weapon.damage} onChange={(v) => edit('damage', v)} />
    </div>
    <Notes label="Feature" value={weapon.feature} onChange={(v) => edit('feature', v)} rows={2} />
  </div>;
}

/** The equipped weapon or armor card shown to the left of its boxes on the sheet. */
function EquippedCard({ card, empty, onOpen, onUnequip, kind, onAttack }: { card?: InventoryCard; empty: string; onOpen: () => void; onUnequip: (card: InventoryCard) => void; kind: 'weapon' | 'armor'; onAttack?: () => void }) {
  if (!card) return <button type="button" className={`equipped-card empty is-${kind}`} onClick={onOpen}>{empty}</button>;
  return <div className={`equipped-card is-${kind}` + (card.artwork ? ' has-art' : '')}>
    <span className="equipped-mark" aria-hidden="true" />
    {card.artwork && <CardArt card={card} className="equipped-art" />}
    <h4 className="equipped-name">{card.name || 'Untitled card'}</h4>
    {kind === 'weapon' && onAttack && <button type="button" className="equipped-attack" onClick={onAttack} title="Attack: roll Duality with this weapon, then Hit or Miss">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.8 20.2 8v8L12 21.2 3.8 16V8zM12 2.8v6.4M3.8 8l8.2 1.2L20.2 8M12 9.2 8.4 16.4h7.2z" /></svg>Attack</button>}
  </div>;
}

/** Classes for a card in the inventory or pinned deck; domain cards also get their domain, which picks their icon and colour. */
function cardClassName(card: InventoryCard) {
  const domain = card.kind === 'domain' ? (card.catalogMeta?.domain ?? '').toLowerCase().replace(/[^a-z]/g, '') : '';
  const klass = card.kind === 'class' ? card.name : card.kind === 'subclass' ? (card.catalogMeta?.className ?? '') : '';
  const slug = klass.toLowerCase().replace(/[^a-z]/g, '');
  return 'inventory-card inventory-card-' + card.kind + (card.catalogId ? ' inventory-card-catalog' : '') + (domain ? ' domain-' + domain : '') + (slug ? ' class-' + slug : '') + (card.kind === 'subclass' && card.catalogId ? ' sub-' + card.name.toLowerCase().replace(/[^a-z]/g, '') : '');
}

function cardTypeLabelFor(card: InventoryCard): string {
  return card.catalogCategory
    ? CATEGORY_SINGULAR[card.catalogCategory].toUpperCase()
    : card.kind === 'ability' ? 'ABILITY' : card.kind === 'item' ? 'ITEM' : card.kind === 'artifact' ? 'MAGICAL ARTIFACT' : CATEGORY_SINGULAR[card.kind as BaseCardCategory]?.toUpperCase() ?? card.kind.toUpperCase();
}

/** The read-only face of a card; shared by the inventory drawer and the pinned cards on the sheet. */
const LIMIT_LABEL: Record<AbilityLimit, string> = { rest: 'Once per rest', longRest: 'Once per long rest', day: 'Once per day', session: 'Once per session' };
type AbilityHandlers = {
  onAbility?: (card: InventoryCard, ability: Ability) => void;
  onToggleUsed?: (card: InventoryCard, name: string, used: boolean) => void;
};

function AbilityHead({ card, ability, label, onAbility, onToggleUsed }: { card: InventoryCard; ability: Ability; label: string } & AbilityHandlers) {
  const used = !!card.usedAbilities?.includes(ability.name);
  return <div className="ability-head">
    <button type="button" className={'ability-roll' + (used ? ' used' : '')} draggable={false} onClick={(event) => { event.stopPropagation(); onAbility?.(card, ability); }}
      title={'Roll or use ' + ability.name + ' with the dice roller'}>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.8 20.2 8v8L12 21.2 3.8 16V8zM12 2.8v6.4M3.8 8l8.2 1.2L20.2 8M12 9.2 8.4 16.4h7.2z" /></svg>
      {label}
    </button>
    {ability.limit && onToggleUsed && <button type="button" className={'ability-used' + (used ? ' on' : '')} aria-pressed={used} draggable={false}
      title={used ? 'Used. A rest makes it ready again (click to undo)' : 'Click to mark as used'}
      onClick={(event) => { event.stopPropagation(); onToggleUsed(card, ability.name, !used); }}>
      {used ? 'Used' : LIMIT_LABEL[ability.limit]}
    </button>}
  </div>;
}

function AbilityList({ card, onAbility, onToggleUsed }: { card: InventoryCard } & AbilityHandlers) {
  const abilities = abilitiesOf(card);
  const several = abilities.length > 1;
  return <div className="ability-list">{abilities.map((ability, index) => <div className="ability" key={index}>
    <AbilityHead card={card} ability={ability} label={several ? ability.name : 'Use this ability'} onAbility={onAbility} onToggleUsed={onToggleUsed} />
    <p className="base-card-description"><CardText value={several ? ability.raw : card.catalogId ? card.description : reflow(card.description)} /></p>
  </div>)}</div>;
}

/** A class or subclass feature; its name rolls or uses it when the card can open the dice roller. */
function FeatureBlock({ card, feature, onAbility, onToggleUsed }: { card: InventoryCard; feature: CardFeature } & AbilityHandlers) {
  const usable = onAbility && feature.name.trim() && feature.text.trim();
  return <div className="base-card-feature">
    {usable
      ? <AbilityHead card={card} ability={analyse(feature.name.trim(), feature.text)} label={feature.name} onAbility={onAbility} onToggleUsed={onToggleUsed} />
      : feature.name && <strong>{feature.name}</strong>}
    {feature.text && <p><CardText value={feature.text} /></p>}
  </div>;
}

function CardFace({ card, part = 'all', onAbility, onToggleUsed, tokens, fx: fxProps }: { card: InventoryCard; part?: 'all' | 'summary' | 'rest'; fx?: FxHandlers; tokens?: { ctx: TokenCtx; onChange: (id: string, n: number) => void } } & AbilityHandlers) {
  const cardTypeLabel = cardTypeLabelFor(card);
  const showTop = part !== 'rest';
  const showMore = part !== 'summary';
  const hasMore = !!(card.description || card.catalogFeatures?.length || card.catalogSections?.length || card.feature || card.catalogSource || ((card.kind === 'weapon' || card.kind === 'armor') && card.equipped));
  if (part === 'rest' && !hasMore) return null;
  return (
  <div className={'inventory-card-content' + (card.artwork ? ' has-custom-artwork' : '')}>
    {showTop && (card.artwork ? (
      <div className="inventory-card-art-frame">
        <CardArt card={card} />
        <div className="inventory-card-art-heading">
          <span className="inventory-card-art-category">{cardTypeLabel}</span>
          <h3>{card.name || 'Untitled card'}</h3>
          {card.subtitle && <span className="inventory-card-art-subtitle">{card.subtitle}</span>}
        </div>
      </div>
    ) : (
      <>
        <h3 className="inventory-card-catalog-title">{card.name || 'Untitled card'}</h3>
        {card.subtitle && <div className="base-card-meta">{card.subtitle}</div>}
      </>
    ))}
    {showTop && tokens && (card.location ?? 'inventory') === 'inventory' && (() => { const rule = tokenRule(card); return rule ? <TokenBar cardId={card.id} count={card.tokens ?? 0} rule={rule} ctx={tokens.ctx} onChange={tokens.onChange} /> : null; })()}
    {showTop && fxProps && (card.location ?? 'inventory') !== 'trash' && <CardFx card={card} {...fxProps} />}
    {showTop && part === 'summary' && card.kind !== 'domain' && !!card.catalogDetails?.length && (card.kind === 'weapon' || card.kind === 'armor'
      ? <div className="base-card-meta base-card-compact">{card.catalogDetails.map((d) => d.value).filter(Boolean).join(' · ')}</div>
      : card.catalogDetails.map((detail, index) => <div className="base-card-detail" key={detail.label + '-' + index}><strong>{detail.label}:</strong> {detail.value}</div>))}
    {part === 'rest' && (card.kind === 'weapon' || card.kind === 'armor') && card.catalogDetails?.map((detail, index) => <div className="base-card-detail" key={detail.label + '-' + index}><strong>{detail.label}:</strong> {detail.value}</div>)}
    {showTop && part === 'all' && card.catalogDetails?.map((detail, index) => <div className="base-card-detail" key={detail.label + '-' + index}><strong>{detail.label}:</strong> {detail.value}</div>)}
    {showMore && customFeatures(card) && customFeatures(card)!.map((feature, index) => <FeatureBlock key={'cf' + index} card={card} feature={feature} onAbility={card.kind === 'domain' || card.kind === 'ability' ? onAbility : undefined} onToggleUsed={onToggleUsed} />)}
    {showMore && !customFeatures(card) && card.description && !((card.kind === 'weapon' || card.kind === 'armor') && card.catalogFeatures?.length) && ((card.kind === 'domain' || card.kind === 'ability') && onAbility && abilitiesOf(card).length
      ? <AbilityList card={card} onAbility={onAbility} onToggleUsed={onToggleUsed} />
      : <p className="base-card-description"><CardText value={card.catalogId ? card.description : reflow(card.description)} /></p>)}
    {showTop && card.catalogMeta?.personalities?.length ? <div className="base-card-tags">{card.catalogMeta.personalities.map((tag) => <span key={tag}>{tag}</span>)}</div> : null}
    {showMore && card.catalogFeatures?.map((feature, index) => (card.kind === 'class' || card.kind === 'subclass')
      ? <FeatureBlock key={index} card={card} feature={feature} onAbility={onAbility} onToggleUsed={onToggleUsed} />
      : <div className="base-card-feature" key={index}>
        {feature.name && <strong>{feature.name}</strong>}{feature.text && <p><CardText value={feature.text} /></p>}
      </div>)}
    {showMore && card.catalogSections?.map((section) => <div className="base-card-tier" key={section.tier}>
      <h5>{section.tier}</h5>
      {section.features.map((feature, index) => (card.kind === 'subclass'
        ? <FeatureBlock key={index} card={card} feature={feature} onAbility={onAbility} onToggleUsed={onToggleUsed} />
        : <div className="base-card-feature" key={index}>
          {feature.name && <strong>{feature.name}</strong>}{feature.text && <p><CardText value={feature.text} /></p>}
        </div>))}
    </div>)}
    {showTop && card.kind === 'domain' && card.catalogMeta?.recallCost !== undefined && <div className="base-card-footnote">Recall cost: {card.catalogMeta.recallCost}</div>}
    {showTop && (card.kind === 'weapon' || card.kind === 'item' || card.kind === 'consumable') && !(card.kind === 'weapon' && card.catalogDetails?.some((d) => /^(trait|range|damage)$/i.test(d.label))) && (
      <div className="base-card-detail">
        {card.kind === 'weapon' && <>{card.traitRange && <span>{card.traitRange} · </span>}{card.damage}</>}
        {(card.kind === 'item' || card.kind === 'consumable') && 'Quantity: ' + card.quantity}
      </div>
    )}
    {showMore && !customFeatures(card) && card.feature && <div className="base-card-feature"><p><CardText value={card.catalogId ? card.feature : reflow(card.feature)} /></p></div>}
    {showMore && (card.kind === 'weapon' || card.kind === 'armor') && card.equipped && <div className="base-card-footnote">Equipped{card.kind === 'weapon' && card.equippedSlot ? ' · ' + card.equippedSlot : ''}</div>}
    {showMore && card.catalogSource && <div className="base-card-source">{card.catalogSource.book}</div>}
  </div>
  );
}

export default function App() {
  const [store, setStore] = useState<Store>(() => loadStore());
  const [saveState, setSaveState] = useState<'saved' | 'saving' | 'error'>('saved');
  const [tab, setTab] = useState<'core' | 'gear'>('core');
  const [levelUpOpen, setLevelUpOpen] = useState(false);
  const [journalOpen, setJournalOpen] = useState(false);
  const [rollerOpen, setRollerOpen] = useState(false);
  const [restOpen, setRestOpen] = useState(false);
  const [notice, setNotice] = useState<{ text: string; tone: 'ok' | 'error'; key: number } | null>(null);
  const tell = (text: string, tone: 'ok' | 'error' = 'ok') => setNotice({ text, tone, key: Date.now() });
  useEffect(() => {
    if (!notice) return;
    const id = window.setTimeout(() => setNotice(null), notice.tone === 'error' ? 7000 : 3500);
    return () => window.clearTimeout(id);
  }, [notice]);
  const [lastExport, setLastExport] = useState<number>(() => { try { return Number(localStorage.getItem('daggerheart-sheet:lastExport')) || 0; } catch { return 0; } });
  const [backupSnooze, setBackupSnooze] = useState<number>(() => { try { return Number(localStorage.getItem('daggerheart-sheet:backupSnooze')) || 0; } catch { return 0; } });
  const markExported = () => { const now = Date.now(); setLastExport(now); try { localStorage.setItem('daggerheart-sheet:lastExport', String(now)); } catch { /* ignore */ } };
  const snoozeBackup = () => { const until = Date.now() + 3 * 86400000; setBackupSnooze(until); try { localStorage.setItem('daggerheart-sheet:backupSnooze', String(until)); } catch { /* ignore */ } };
  const [firstUse] = useState<number>(() => { try { const k = 'daggerheart-sheet:firstUse'; const v = Number(localStorage.getItem(k)); if (v) return v; localStorage.setItem(k, String(Date.now())); return Date.now(); } catch { return Date.now(); } });
  const backupDue = Date.now() - Math.max(lastExport, firstUse) > 7 * 86400000 && Date.now() > backupSnooze;
  const [rollerAttack, setRollerAttack] = useState<{ slot: 0 | 1 | 2 | 3; trait: Trait | ''; key: number } | null>(null);
  /** True while the roller is rolling for the Ranger's companion (it then offers the companion's Experiences). */
  const [rollerCompanion, setRollerCompanion] = useState(false);
  /** True while the roller is rolling a Beastform attack, so its Proficiency bonus applies. */
  const [rollerBeast, setRollerBeast] = useState(false);
  const [rollerTrait, setRollerTrait] = useState<{ trait: Trait; key: number; roll?: boolean } | null>(null);
  const [rollerAbility, setRollerAbility] = useState<AbilityRequest | null>(null);
  const openAbility = (card: InventoryCard, ability: Ability) => {
    setRollerAbility({ ...ability, card: card.name, cardId: card.id, key: Date.now() });
    setInventoryOpen(false); setJournalOpen(false); setRestOpen(false); // the drawers are modal and would cover the roller
    setRollerOpen(true);
  };
  const [characterMenuOpen, setCharacterMenuOpen] = useState(false);
  const characterMenuRef = useRef<HTMLDivElement>(null);
  const [inventoryOpen, setInventoryOpen] = useState(false);
  const [inventoryView, setInventoryView] = useState<'inventory' | 'catalog' | 'vault' | 'trash'>('inventory');
  const [editingCardId, setEditingCardId] = useState<string | null>(null);
  const [customCardMenuOpen, setCustomCardMenuOpen] = useState(false);
  const [inventoryFilter, setInventoryFilter] = useState<'all' | InventoryCardKind>('all');
  const [catalogFilter, setCatalogFilter] = useState<'all' | BaseCardCategory>('all');
  const [catalogSort, setCatalogSort] = useState<'level-asc' | 'level-desc' | 'name-asc' | 'name-desc'>('level-asc');
  const [catalogSearch, setCatalogSearch] = useState('');
  const [catalogData, setCatalogData] = useState<BaseCardCatalog | null>(null);
  const [packs, setPacks] = useState<CardPack[]>(loadPacks);
  const [packMessage, setPackMessage] = useState('');
  const catalog = useMemo<BaseCardCatalog | null>(() => {
    if (!catalogData) return null;
    const ids = new Set(catalogData.entries.map((entry) => entry.id));
    const extra = packs.flatMap((pack) => pack.entries).filter((entry) => !ids.has(entry.id));
    const counts: Record<string, number> = { ...catalogData.counts };
    for (const entry of extra) counts[entry.category] = (counts[entry.category] ?? 0) + 1;
    counts.total = catalogData.entries.length + extra.length;
    return { ...catalogData, counts, entries: [...catalogData.entries, ...extra] };
  }, [catalogData, packs]);
  const savePacks = (next: CardPack[]) => {
    setPacks(next);
    try { localStorage.setItem(PACKS_KEY, JSON.stringify(next)); } catch { setPackMessage('Could not save the pack in this browser (storage is full or blocked).'); }
  };
  const importPackFile = async (file: File) => {
    try {
      if (file.size > 3 * 1024 * 1024) throw new Error('That file is too large for a card pack (3 MB max).');
      const pack = parseCardPack(JSON.parse(await file.text()));
      if (!pack) throw new Error('That file is not a card pack.');
      savePacks([...packs.filter((other) => other.id !== pack.id), pack]);
      setPackMessage(`Added “${pack.name}”: ${pack.entries.length} cards.`);
    } catch (error) {
      setPackMessage(error instanceof Error ? error.message : 'Could not read that file.');
    }
  };
  const [catalogLoading, setCatalogLoading] = useState(false);
  const [catalogError, setCatalogError] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);
  const vitalsAnchorRef = useRef<HTMLDivElement>(null);
  const [vitalsInView, setVitalsInView] = useState(true);
  const [scrolledDown, setScrolledDown] = useState(false);
  const PALETTES = [['classic', 'Classic'], ['sun', 'Sun warrior'], ['druid', 'Druid'], ['artificer', 'Artificer']] as const;
  const [palette, setPalette] = useState<string>(() => {
    try { const saved = localStorage.getItem('daggerheart-sheet:palette'); return PALETTES.some(([id]) => id === saved) ? saved! : 'classic'; } catch { return 'classic'; }
  });
  useEffect(() => {
    if (palette === 'classic') delete document.documentElement.dataset.palette; else document.documentElement.dataset.palette = palette;
    try { localStorage.setItem('daggerheart-sheet:palette', palette); } catch { /* storage unavailable */ }
  }, [palette]);
  const [theme, setTheme] = useState<'dark' | 'light'>(() => {
    try { return localStorage.getItem('daggerheart-sheet:theme') === 'light' ? 'light' : 'dark'; } catch { return 'dark'; }
  });
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try { localStorage.setItem('daggerheart-sheet:theme', theme); } catch { /* storage unavailable */ }
  }, [theme]);
  useEffect(() => {
    const target = vitalsAnchorRef.current;
    if (!target || typeof IntersectionObserver === 'undefined') return;
    const onScroll = () => setScrolledDown(window.scrollY > 160);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    const observer = new IntersectionObserver(([entry]) => setVitalsInView(entry.isIntersecting), { threshold: 0, rootMargin: '-56px 0px 0px 0px' });
    observer.observe(target);
    return () => { observer.disconnect(); window.removeEventListener('scroll', onScroll); };
  }, []);
  const character = useMemo(() => store.characters.find((item) => item.id === store.activeId) ?? store.characters[0], [store]);
  /** One armor mark per point of armor score, at most 12. */
  const beastFx = beastEffect(character.beast);
  /** Only solid-bordered boxes are yours: their number is your Hit Point and Stress limit. */
  const effTotals = effectTotals(character.effects);
  const lv = levelFx(character.levelUp, Number(character.level) || 1);
  const loreExtra = (() => { const l = loreSlots(character.inventoryCards, tierForLevel(Number(character.level) || 1)); return { hp: l.hp + lv.hp, stress: l.stress + lv.stress }; })();
  const hpBoxes = effectiveSolid(character.hpSolid, effTotals.hp + loreExtra.hp, loreExtra.hp), stressBoxes = effectiveSolid(character.stressSolid, effTotals.stress + loreExtra.stress, loreExtra.stress);
  /** Marks only count on boxes you can use right now (a crossed-out box keeps its mark hidden until the effect ends). */
  const hpMarks = character.hp.map((m, i) => m && hpBoxes.owned[i]), stressMarks = character.stress.map((m, i) => m && stressBoxes.owned[i]);
  const hpMax = ownedCount(hpBoxes.owned), stressMax = ownedCount(stressBoxes.owned);
  const numOf = (v: string) => Number(String(v).trim().replace(/^\+/, '')) || 0;
  const armorWorn = character.armor.name.trim() !== '' || character.inventoryCards.some((c) => c.kind === 'armor' && c.equipped);
  const levelSet = Number(character.level) >= 1;
  const fxCtx: FxCtx = {
    traits: Object.fromEntries(TRAITS.map((t) => [t, numOf(character.traits[t]) + (beastFx?.traits[t] ?? 0)])) as Record<Trait, number>,
    tier: tierForLevel(Number(character.level) || 1), armorWorn, stressMarked: markedCount(stressMarks), stressSlots: stressMax,
    domainCount: (d) => character.inventoryCards.filter((c) => c.kind === 'domain' && (c.location ?? 'inventory') === 'inventory' && (c.catalogMeta?.domain ?? '').toLowerCase() === d.toLowerCase()).length,
    baseMajor: numOf(character.thresholds.major), baseSevere: numOf(character.thresholds.severe), baseArmor: numOf(character.armorValue), prof: levelSet ? lv.prof : character.proficiency.filter(Boolean).length,
  };
  const fx = cardTotals(character.inventoryCards, fxCtx);
  /** Experience bonuses to hand out: +1 to two Experiences per level-up pick, Clank's +1, Master of the Craft (+2 to two, or +3 to one). */
  const expPool = (() => {
    const sources: string[] = []; let total = 0;
    const picks = (['tier2', 'tier3', 'tier4'] as const).reduce((n, t) => n + (character.levelUp[t].checks.experiences ?? 0), 0);
    if (picks) { total += picks * 2; sources.push(`level-up: +1 to two Experiences ×${picks}`); }
    const has = (name: string, kinds: string[], places: string[]) => character.inventoryCards.some((c) => c.name === name && kinds.includes(c.kind) && places.includes(c.location ?? 'inventory'));
    if (has('Clank', ['ancestry'], ['inventory'])) { total += 1; sources.push('Clank: +1 to one'); }
    if (has('Master of the Craft', ['domain'], ['inventory', 'vault'])) { total += 4; sources.push('Master of the Craft: +2 to two, or +3 to one'); }
    return { total, left: total - character.experiences.reduce((n, x) => n + (x.extra ?? 0), 0), sources };
  })();
  if (Number(character.level) >= 1) { const t = fx.total; t.evasion = (t.evasion ?? 0) + lv.evasion; t.major = (t.major ?? 0) + lv.thresholds; t.severe = (t.severe ?? 0) + lv.thresholds; }
  /** What a trait gets from the Beastform and from domain cards. */
  const traitFx = (t: Trait) => (beastFx?.traits[t] ?? 0) + (fx.total.traits?.[t] ?? 0) + (effTotals.traits[t] ?? 0);
  const effectBonus = (() => { const t = effTotals; return { evasion: t.evasion + (beastFx?.evasion ?? 0) + (fx.total.evasion ?? 0), armor: t.armor + (fx.total.armor ?? 0) }; })();
  /** The change log: every difference in Hope, Stress, Hit Points, Armor or level (and every roll), kept per character on this device. */
  const [logEntries, setLogEntries] = useState<LogEntry[]>(() => loadLog(store.activeId));
  const logOwner = useRef(store.activeId);
  const logPrev = useRef<{ hope: number; stress: number; hp: number; armor: number; level: string } | null>(null);
  const addLog = (lines: string[]) => { if (!lines.length) return; const t = Date.now(); setLogEntries((list) => { const next = [...lines.map((text, i) => ({ t: t - i, text })).reverse(), ...list].slice(0, 300); saveLog(logOwner.current, next); return next; }); };
  useEffect(() => {
    if (logOwner.current !== character.id) { logOwner.current = character.id; logPrev.current = null; setLogEntries(loadLog(character.id)); return; }
    const now = { hope: character.hope.filter(Boolean).length, stress: markedCount(stressMarks), hp: markedCount(hpMarks), armor: character.armorMarks.slice(0, armorSlots).filter(Boolean).length, level: character.level };
    const was = logPrev.current; logPrev.current = now;
    if (!was) return;
    const lines: string[] = [];
    const d = (label: string, a: number, b: number, unit = '') => { if (a !== b) lines.push(`${label}: ${a} → ${b} (${b > a ? '+' : '−'}${Math.abs(b - a)})${unit}`); };
    d('Hope', was.hope, now.hope); d('Stress marked', was.stress, now.stress); d('Hit Points marked', was.hp, now.hp); d('Armor Slots marked', was.armor, now.armor);
    if (was.level !== now.level) lines.push(`Level: ${was.level || '–'} → ${now.level || '–'}`);
    addLog(lines);
  }, [character.id, character.hope, stressMarks.join(), hpMarks.join(), character.armorMarks, character.level]);
  const armorSlots = Math.max(0, Math.min(12, (Math.floor(Number(character.armorValue.trim().replace(/^\+/, ''))) || 0) + effectBonus.armor));
  // "If you mark your last Hit Point, you automatically drop out" of the Beastform.
  const hpMarkedCount = markedCount(hpMarks);
  useEffect(() => {
    if (!character.beast?.active || hpMax < 1 || hpMarkedCount < hpMax) return;
    setStore((current) => ({ ...current, characters: current.characters.map((item) => item.id === current.activeId && item.beast ? { ...item, beast: { ...item.beast, active: false, evolve: '', profBonus: 0, variant: '', damageOverride: '', flags: {} } } : item) }));
    setNotice({ text: 'You marked your last Hit Point and dropped out of your Beastform.', tone: 'ok', key: Date.now() });
  }, [hpMarkedCount, hpMax, character.beast?.active]);
  const loadoutCards = character.inventoryCards.filter((card) => card.location === 'inventory' && card.kind === 'domain');
  const loadoutCount = loadoutCards.length;
  const abilityCount = character.inventoryCards.filter((card) => card.location === 'inventory' && card.kind === 'ability').length;
  const loadoutRecall = loadoutCards.reduce((sum, card) => sum + (card.catalogMeta?.recallCost ?? 0), 0);
  const inventoryCounts = useMemo(() => ({
    inventory: character.inventoryCards.filter((card) => (card.location ?? 'inventory') === 'inventory').length,
    vault: character.inventoryCards.filter((card) => card.location === 'vault').length,
    trash: character.inventoryCards.filter((card) => card.location === 'trash').length,
  }), [character.inventoryCards]);
  const pinnedCards = useMemo(() => {
    const pinned = character.inventoryCards.filter((card) => card.pinned && (card.location ?? 'inventory') === 'inventory');
    const rank = new Map(character.pinnedOrder.map((id, index) => [id, index]));
    // Cards missing from the saved order (newly pinned) go to the end, in inventory order.
    return pinned.map((card, index) => ({ card, index })).sort((a, b) =>
      (rank.get(a.card.id) ?? Infinity) - (rank.get(b.card.id) ?? Infinity) || a.index - b.index).map((entry) => entry.card);
  }, [character.inventoryCards, character.pinnedOrder]);
  const visibleInventoryCards = (() => {
    const list = character.inventoryCards.filter((card) =>
      (card.location ?? 'inventory') === inventoryView &&
      (inventoryFilter === 'all' || card.kind === inventoryFilter));
    // Abilities and magical artifacts (what a character gains in play) are listed together, after the domain cards.
    const earned = (c: InventoryCard) => c.kind === 'ability' || c.kind === 'artifact';
    const slots = list.flatMap((card, i) => card.kind === 'domain' || earned(card) ? [i] : []);
    const grouped = [...list.filter((c) => c.kind === 'domain'), ...list.filter((c) => c.kind === 'ability'), ...list.filter((c) => c.kind === 'artifact')];
    const out = [...list]; slots.forEach((slot, n) => { out[slot] = grouped[n]; });
    return out;
  })();
  const visibleCatalogEntries = useMemo(() => {
    if (!catalog) return [];
    const query = catalogSearch.trim().toLowerCase();
    const filtered = catalog.entries
      .filter((entry) => catalogFilter === 'all' || entry.category === catalogFilter)
      .filter((entry) => {
        if (!query) return true;
        return [entry.name, entry.description, entry.domain, entry.cardType, entry.className, entry.spellcastTrait,
          ...(entry.domains ?? []), ...(entry.personalities ?? []),
          ...(entry.details ?? []).flatMap((detail) => [detail.label, detail.value]),
          ...(entry.features ?? []).flatMap((feature) => [feature.name, feature.text]),
          ...(entry.sections ?? []).flatMap((section) => [section.tier, ...section.features.flatMap((feature) => [feature.name, feature.text])])]
          .filter(Boolean).join(' ').toLowerCase().includes(query);
      });
    return filtered.sort((a, b) => {
      if (catalogFilter === 'domain') {
        if (catalogSort === 'level-asc') return (a.level ?? 0) - (b.level ?? 0) || a.name.localeCompare(b.name);
        if (catalogSort === 'level-desc') return (b.level ?? 0) - (a.level ?? 0) || a.name.localeCompare(b.name);
      }
      return catalogSort === 'name-desc' ? b.name.localeCompare(a.name) : a.name.localeCompare(b.name);
    });
  }, [catalog, catalogFilter, catalogSearch, catalogSort]);

  // ---- Undo / redo: snapshots of the whole library, merged when changes come in quick bursts (typing, dragging)
  const past = useRef<Store[]>([]);
  const future = useRef<Store[]>([]);
  const prevStore = useRef<Store>(store);
  const lastChange = useRef(0);
  const fromHistory = useRef(false);
  const [historySize, setHistorySize] = useState({ undo: 0, redo: 0 });
  useEffect(() => {
    if (prevStore.current === store) return;
    if (fromHistory.current) fromHistory.current = false;
    else {
      const now = Date.now();
      if (now - lastChange.current > 500) { past.current.push(prevStore.current); if (past.current.length > 50) past.current.shift(); }
      lastChange.current = now;
      future.current = [];
    }
    prevStore.current = store;
    setHistorySize({ undo: past.current.length, redo: future.current.length });
  }, [store]);
  const undo = () => {
    const back = past.current.pop();
    if (!back) { tell('Nothing to undo.'); return; }
    future.current.push(store); fromHistory.current = true; lastChange.current = 0;
    setStore(back); tell('Undone.');
  };
  const redo = () => {
    const next = future.current.pop();
    if (!next) { tell('Nothing to redo.'); return; }
    past.current.push(store); fromHistory.current = true; lastChange.current = 0;
    setStore(next); tell('Redone.');
  };
  const historyRef = useRef({ undo, redo });
  historyRef.current = { undo, redo };
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (!(event.ctrlKey || event.metaKey) || event.altKey) return;
      const key = event.key.toLowerCase();
      if (key !== 'z' && key !== 'y') return;
      const target = event.target as HTMLElement | null;
      if (target && (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName))) return; // typing keeps the browser's own undo
      event.preventDefault();
      if (key === 'y' || event.shiftKey) historyRef.current.redo(); else historyRef.current.undo();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // ---- Automatic backups: rolling snapshots in IndexedDB and an optional file on the computer
  const [backupOpen, setBackupOpen] = useState(false);
  const [snapRefresh, setSnapRefresh] = useState(0);
  const [fileHandle, setFileHandle] = useState<FileHandle | null>(null);
  const [fileReady, setFileReady] = useState(false);
  const [lastFileWrite, setLastFileWrite] = useState(0);
  const lastSnap = useRef(0);
  const storeRef = useRef(store);
  storeRef.current = store;
  const isBlankStore = (value: Store) => value.characters.length === 1 && value.characters[0].name === 'Unnamed character'
    && JSON.stringify({ ...value.characters[0], id: '' }) === JSON.stringify({ ...freshStore().characters[0], id: '' });
  const snapshotNow = () => {
    const current = storeRef.current;
    if (isBlankStore(current)) return;
    lastSnap.current = Date.now();
    void saveSnapshot(JSON.stringify(current), current.characters.map((c) => c.name || 'Unnamed').join(', ')).then(() => setSnapRefresh((n) => n + 1));
  };
  useEffect(() => {
    const timer = window.setTimeout(() => { if (Date.now() - lastSnap.current > 5 * 60000) snapshotNow(); }, 8000);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [store]);
  useEffect(() => {
    const onHide = () => { if (document.visibilityState === 'hidden' && Date.now() - lastSnap.current > 60000) snapshotNow(); };
    document.addEventListener('visibilitychange', onHide);
    return () => document.removeEventListener('visibilitychange', onHide);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    let alive = true;
    void getHandle().then(async (handle) => { if (alive && handle) { setFileHandle(handle); setFileReady(await canWrite(handle)); } });
    // A wiped browser profile starts blank: offer the snapshots straight away.
    void (async () => {
      let empty = false;
      try { empty = !localStorage.getItem(KEY); } catch { /* ignore */ }
      if (empty && (await listSnapshots()).length) { setBackupOpen(true); tell('Your sheet was empty, but backups exist. Pick one to restore.'); }
    })();
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    if (!fileHandle || !fileReady) return;
    const timer = window.setTimeout(async () => {
      if (await writeFile(fileHandle, JSON.stringify(store, null, 2))) { setLastFileWrite(Date.now()); markExported(); }
      else setFileReady(false);
    }, 4000);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [store, fileHandle, fileReady]);
  const restoreSnapshot = (json: string) => {
    snapshotNow();
    const restored = parseStore(json);
    setStore(restored); setBackupOpen(false); tell('Backup restored. Ctrl+Z undoes it.');
  };

  useEffect(() => {
    setSaveState('saving');
    const timer = window.setTimeout(() => {
      try { localStorage.setItem(KEY, JSON.stringify(store)); setSaveState('saved'); }
      catch (error) { console.error(error); setSaveState('error'); }
    }, 250);
    return () => window.clearTimeout(timer);
  }, [store]);

  useEffect(() => {
    if (!characterMenuOpen) return;
    const onPointerDown = (event: MouseEvent) => {
      if (!characterMenuRef.current?.contains(event.target as Node)) setCharacterMenuOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => { if (event.key === 'Escape') setCharacterMenuOpen(false); };
    document.addEventListener('mousedown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [characterMenuOpen]);

  const toggleInventory = () => { setJournalOpen(false); setInventoryOpen((open) => !open); };
  const toggleJournal = () => { setInventoryOpen(false); setJournalOpen((open) => !open); };
  const toggleRoller = () => { setRestOpen(false); setInventoryOpen(false); setJournalOpen(false); setRollerOpen((open) => !open); };
  const toggleRest = () => { setRollerOpen(false); setInventoryOpen(false); setJournalOpen(false); setRestOpen((open) => !open); };
  const shortcutRef = useRef({ toggleInventory, toggleJournal, toggleRoller, toggleRest });
  shortcutRef.current = { toggleInventory, toggleJournal, toggleRoller, toggleRest };
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey || event.repeat || event.defaultPrevented) return;
      const key = event.key.toLowerCase();
      if (key !== 'i' && key !== 'j' && key !== 'r' && key !== 'e') return;
      const target = event.target as HTMLElement | null;
      if (target && (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName) || target.closest('[contenteditable="true"], [role="textbox"]'))) return;
      event.preventDefault();
      if (key === 'i') shortcutRef.current.toggleInventory(); else if (key === 'j') shortcutRef.current.toggleJournal(); else if (key === 'e') shortcutRef.current.toggleRest(); else shortcutRef.current.toggleRoller();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    if (!inventoryOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => { if (event.key === 'Escape') setInventoryOpen(false); };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [inventoryOpen]);

  useEffect(() => {
    if (!inventoryOpen || inventoryView !== 'catalog' || catalogData) return;
    let cancelled = false;
    setCatalogLoading(true);
    setCatalogError('');
    fetch(`${import.meta.env.BASE_URL}data/base-cards.json`)
      .then((response) => {
        if (!response.ok) throw new Error(`Card catalogue request failed (${response.status}).`);
        return response.json() as Promise<BaseCardCatalog>;
      })
      .then((data) => { if (!cancelled) setCatalogData(data); })
      .catch((error) => { if (!cancelled) setCatalogError(error instanceof Error ? error.message : 'Could not load the card catalogue.'); })
      .finally(() => { if (!cancelled) setCatalogLoading(false); });
    return () => { cancelled = true; };
  }, [inventoryOpen, inventoryView, catalogData]);

  useEffect(() => {
    if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;
    const register = () => navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`)
      .catch((error) => console.warn('Offline worker registration failed.', error));
    window.addEventListener('load', register);
    return () => window.removeEventListener('load', register);
  }, []);

  if (!character) return <main className="app">No character loaded.</main>;
  const journalPageCount = character.journal.sections.reduce((total, section) => total + section.pages.length, 0);
  const update = (patch: Partial<Character>) => setStore((current) => ({
    ...current, characters: current.characters.map((item) => item.id === current.activeId ? { ...item, ...patch } : item),
  }));
  /** Traits as the roller sees them: an active Beastform adds its trait bonus (and the Druid's Evolution +1). */
  const rollTraits = TRAITS.some((t) => traitFx(t)) ? (Object.fromEntries(TRAITS.map((t) => {
    const add = traitFx(t);
    const base = Number(character.traits[t].trim().replace(/^\+/, '') || 0) || 0;
    return [t, add ? (base + add >= 0 ? '+' : '') + (base + add) : character.traits[t]];
  })) as Record<Trait, string>) : character.traits;
  const startAttack = (slot: 'primary' | 'secondary') => {
    const weapon = slot === 'primary' ? character.primaryWeapon : character.secondaryWeapon;
    const trait = TRAITS.find((t) => weapon.traitRange.toLowerCase().includes(t.toLowerCase())) ?? '';
    setRestOpen(false); setInventoryOpen(false); setJournalOpen(false); setRollerAbility(null); setRollerTrait(null);
    setRollerCompanion(false); setRollerBeast(false);
    setRollerAttack({ slot: slot === 'primary' ? 0 : 1, trait, key: Date.now() }); setRollerOpen(true);
  };
  const openAttack = (slot: 2 | 3, trait: Trait | '', companion: boolean) => {
    setRestOpen(false); setInventoryOpen(false); setJournalOpen(false); setRollerAbility(null); setRollerTrait(null);
    setRollerCompanion(companion); setRollerBeast(false);
    setRollerAttack({ slot, trait, key: Date.now() }); setRollerOpen(true);
  };
  const startBeastAttack = () => { if (beastFx) { openAttack(2, beastFx.attackTrait, false); setRollerBeast(true); } };
  /** Pays Hope, Stress or an Armor Slot on the sheet for an ability. Returns false (and says why) when there is not enough. */
  /** A hit lands: mark the Hit Points, spend an Armor Slot if chosen, and handle Fragile / the last Hit Point. */
  const applyDamage = (r: DamageResult) => {
    const marks = [...character.armorMarks];
    if (r.useArmor) { const free = marks.findIndex((m, i) => i < armorSlots && !m); if (free >= 0) marks[free] = true; }
    const marked = hpMarks.filter(Boolean).length;
    const next = Math.min(hpMax, marked + r.marks);
    const patch: Partial<Character> = { hp: markFirst(hpMarks, hpBoxes.owned, next), ...(r.useArmor ? { armorMarks: marks } : {}) };
    if (r.fragileDrop && character.beast?.active) patch.beast = { ...character.beast, active: false, evolve: '', profBonus: 0, variant: '', damageOverride: '', flags: {} };
    update(patch);
    const bits = [`${r.amount} ${r.severity} damage`, r.marks ? `marked ${r.marks} Hit Point${r.marks > 1 ? 's' : ''}` : 'no Hit Points marked'];
    if (r.unyielding) bits.push(`Unyielding rolled ${r.unyielding}: ${r.unyielding >= 5 ? 'the Armor Slot is saved' : 'the slot is marked'}`);
    else if (r.useArmor) bits.push('Armor Slot marked');
    if (r.fragileDrop && character.beast?.active) bits.push('Fragile: you drop out of your Beastform');
    tell(bits.join(' · ') + '.');
    if (next >= hpMax && hpMax > 0) tell('All Hit Points are marked: make a Death Move.', 'error');
  };
  const payCost = (cost: { hope?: number; stress?: number; armor?: number }, what: string) => {
    const count = (values: boolean[]) => values.filter(Boolean).length;
    const hope = cost.hope ?? 0, stress = cost.stress ?? 0, armor = cost.armor ?? 0;
    const lacks = hope > count(character.hope) ? 'Hope' : stress > stressMax - count(stressMarks) ? 'room to mark Stress'
      : armor > armorSlots - count(character.armorMarks.slice(0, armorSlots)) ? 'an unmarked Armor Slot' : '';
    if (lacks) { tell(`Not enough ${lacks} for ${what}.`, 'error'); return false; }
    const marks = [...character.armorMarks];
    for (let k = 0; k < armor; k++) { const free = marks.findIndex((m, i) => i < armorSlots && !m); if (free >= 0) marks[free] = true; }
    const fill = (values: boolean[], n: number) => values.map((_, i) => i < n);
    update({
      ...(hope ? { hope: fill(character.hope, count(character.hope) - hope) } : {}),
      ...(stress ? { stress: markFirst(stressMarks, stressBoxes.owned, count(stressMarks) + stress) } : {}),
      ...(armor ? { armorMarks: marks } : {}),
    });
    return true;
  };
  /** Commanding the companion is a Spellcast Roll; a hit rolls the companion's damage with your Proficiency. */
  const startCommand = () => openAttack(3, character.spellcastTrait, true);
  const updateCompanion = (next: Companion | null) => {
    const had = !!character.companion?.upgrades.light, has = !!next?.upgrades.light;
    // "Light in the Dark" is an additional Hope slot for the character.
    const hope = had === has ? {} : { hope: has ? [...character.hope, false] : character.hope.slice(0, -1) };
    update({ companion: next, ...hope });
  };
  const updateTrait = (trait: Trait, value: string) => update({ traits: { ...character.traits, [trait]: value } });
  const toggleTraitMark = (trait: Trait) => {
    const marking = !character.traitMarks[trait];
    const patch: Partial<Character> = { traitMarks: { ...character.traitMarks, [trait]: marking } };
    if (marking) {
      // Marking a trait is how you take its +1 level-up bonus. Unmarking leaves the number alone
      // (marks are also cleared at levels 5 and 8 without losing the bonus); edit the number to undo.
      const current = Number(character.traits[trait].trim() || 0);
      if (Number.isFinite(current)) {
        const next = current + 1;
        patch.traits = { ...character.traits, [trait]: next > 0 ? '+' + next : String(next) };
      }
    }
    update(patch);
  };
  /** The weapon boxes write their edits back to the equipped card too, so the card keeps the changes. */
  const equippedCard = (kind: 'weapon' | 'armor', slot?: 'primary' | 'secondary') => character.inventoryCards.find((c) =>
    c.kind === kind && c.equipped && (c.location ?? 'inventory') === 'inventory' && (kind === 'armor' || c.equippedSlot === slot));
  const withCardPatch = (card: InventoryCard | undefined, patch: Partial<InventoryCard>) =>
    card && Object.keys(patch).length ? { inventoryCards: character.inventoryCards.map((c) => c.id === card.id ? { ...c, ...patch } : c) } : {};
  const updateWeapon = (key: 'primaryWeapon' | 'secondaryWeapon', value: Weapon) => {
    const slot = key === 'primaryWeapon' ? 'primary' : 'secondary';
    const card = equippedCard('weapon', slot);
    update({ [key]: value, ...withCardPatch(card, card ? cardPatchFromWeapon(card, character[key], value) : {}) } as Partial<Character>);
  };
  const updateArmorBox = (armor: Character['armor']) => {
    const card = equippedCard('armor');
    update({ armor, ...(armorWorn ? armorNumbers(armor, character) : {}), ...withCardPatch(card, card ? cardPatchFromArmor(card, character.armor, armor) : {}) });
  };
  const addBaseCardToInventory = (entry: BaseCardEntry) => {
    if (character.inventoryCards.some((card) => card.catalogId === entry.id)) return;
    update({ inventoryCards: [...character.inventoryCards, inventoryCardFromBase(entry)] });
  };
  const addCustomCard = (kind: 'ability' | 'item' | 'artifact' | 'domain' | 'consumable' | 'weapon' | 'armor') => {
    const card = createInventoryCard(kind, {
      name: '',
      subtitle: '',
      description: '',
      feature: '',
      quantity: '',
      traitRange: '',
      damage: '',
      equipped: false,
      location: 'inventory',
      ...(kind === 'domain' ? {
        catalogDetails: [
          { label: 'Domain', value: '' },
          { label: 'Level', value: '' },
          { label: 'Recall cost', value: '' },
        ],
      } : {}),
      ...(kind === 'armor' ? {
        catalogDetails: [
          { label: 'Tier', value: '' },
          { label: 'Base score', value: '' },
          { label: 'Base thresholds', value: '' },
        ],
      } : {}),
    });
    update({ inventoryCards: [...character.inventoryCards, card] });
    setInventoryFilter(kind);
    setInventoryView('inventory');
    setEditingCardId(card.id);
    setCustomCardMenuOpen(false);
  };

  const handleCardArtworkUpload = async (cardId: string, file: File) => {
    try {
      const artwork = await compressCardArtwork(file);
      const nextStore: Store = {
        ...store,
        characters: store.characters.map((item) => item.id === character.id
          ? { ...item, inventoryCards: item.inventoryCards.map((card) => card.id === cardId ? { ...card, artwork } : card) }
          : item),
      };
      const estimatedSize = new Blob([JSON.stringify(nextStore)]).size;
      if (estimatedSize > 3.5 * 1024 * 1024) {
        throw new Error('This character library is close to the browser storage limit. Export a backup or remove some artwork before adding more.');
      }
      setStore(nextStore);
    } catch (error) {
      tell(error instanceof Error ? error.message : 'Could not add card artwork.', 'error');
    }
  };

  const removeCardArtwork = (cardId: string) => {
    update({ inventoryCards: character.inventoryCards.map((card) => {
      if (card.id !== cardId) return card;
      const nextCard = { ...card };
      delete nextCard.artwork;
      return nextCard;
    }) });
  };
  const updateInventoryCard = (id: string, patch: Partial<InventoryCard>) => {
    const inventoryCards = character.inventoryCards.map((card) => card.id === id ? { ...card, ...patch } : card);
    const next = inventoryCards.find((card) => card.id === id);
    const sheet: Partial<Character> = {};
    // Editing an equipped card's text in the inventory updates the sheet's boxes as well.
    if (next?.equipped && TEXT_KEYS.some((key) => key in patch)) {
      if (next.kind === 'weapon' && next.equippedSlot) sheet[next.equippedSlot === 'primary' ? 'primaryWeapon' : 'secondaryWeapon'] = weaponFromCard(next);
      if (next.kind === 'armor') sheet.armor = armorFromCard(next);
    }
    update({ inventoryCards, ...sheet });
  };
  const equipWeapon = (card: InventoryCard, slot: 'primary' | 'secondary') => {
    const cards = character.inventoryCards.map((other) => {
      if (other.id === card.id) return { ...other, equipped: true, equippedSlot: slot };
      if (other.kind === 'weapon' && other.equippedSlot === slot) return { ...other, equipped: false, equippedSlot: undefined };
      return other;
    });
    const moved = card.equipped && card.equippedSlot && card.equippedSlot !== slot;
    const patch: Partial<Character> = slot === 'primary' ? { primaryWeapon: weaponFromCard(card) } : { secondaryWeapon: weaponFromCard(card) };
    if (moved) Object.assign(patch, slot === 'primary' ? { secondaryWeapon: emptyWeapon() } : { primaryWeapon: emptyWeapon() });
    update({ inventoryCards: cards, ...patch });
  };
  const equipArmor = (card: InventoryCard) => update({
    inventoryCards: character.inventoryCards.map((other) =>
      other.id === card.id ? { ...other, equipped: true } : other.kind === 'armor' ? { ...other, equipped: false } : other),
    armor: armorFromCard(card), ...armorNumbers(armorFromCard(card), character),
  });
  /** Equipping a class writes its Hope feature and abilities into the sheet; a subclass adds its abilities after them. */
  const equipLore = (card: InventoryCard) => {
    const kind = card.kind;
    const cards = character.inventoryCards.map((other) => other.id === card.id ? { ...other, equipped: true } : other.kind === kind ? { ...other, equipped: false } : other);
    const cls = kind === 'class' ? card : cards.find((c) => c.kind === 'class' && c.equipped);
    const sub = kind === 'subclass' ? card : cards.find((c) => c.kind === 'subclass' && c.equipped);
    const patch: Partial<Character> = {};
    const { hope, rest } = cls ? classSheetText(cls) : { hope: '', rest: '' };
    if (cls) patch.hopeFeature = hope || character.hopeFeature;
    patch.classFeature = [rest, sub ? subclassSheetText(sub) : ''].filter(Boolean).join('\n\n') || character.classFeature;
    update({ inventoryCards: cards, ...patch });
  };
  const unequipCard = (card: InventoryCard) => updateInventoryCard(card.id, { equipped: false, equippedSlot: undefined });
  const tokenCtx: TokenCtx = {
    traits: character.traits, spellcast: character.spellcastTrait, level: Number(character.level) || 1,
    sageCount: character.inventoryCards.filter((c) => c.kind === 'domain' && c.location !== 'trash' && (c.catalogMeta?.domain ?? '').toLowerCase() === 'sage').length,
  };
  const setCardTokens = (id: string, tokens: number) => setStore((current) => ({
    ...current, characters: current.characters.map((item) => item.id === current.activeId ? { ...item, inventoryCards: item.inventoryCards.map((c) => c.id === id ? { ...c, tokens } : c) } : item),
  }));
  /** A successful use of an ability that says "place a number of tokens ..." puts them on its card. */
  const placeTokensOnUse = (request: AbilityRequest) => {
    const card = character.inventoryCards.find((c) => c.id === request.cardId);
    if (!card) return;
    const rule = tokenRule({ kind: 'domain', description: request.raw });
    const n = rule?.placeOnUse ? resolveToken(rule.place, tokenCtx) : null;
    if (!rule || !n) return;
    const cardRule = tokenRule(card);
    const cap = cardRule?.max ? resolveToken(cardRule.max, tokenCtx) : null;
    const next = (card.tokens ?? 0) + n;
    setCardTokens(card.id, cap ? Math.min(cap, next) : next);
    tell(`${n} token${n === 1 ? '' : 's'} placed on ${card.name}.`);
  };
  const setCard = (id: string, fn: (card: InventoryCard) => InventoryCard) => setStore((current) => ({
    ...current, characters: current.characters.map((item) => item.id === current.activeId ? { ...item, inventoryCards: item.inventoryCards.map((c) => c.id === id ? fn(c) : c) } : item),
  }));
  /** Turns a domain card's switch on (paying its cost, once per rest if the card says so) or off. */
  const onFxSwitch = (card: { id: string; name: string; fx?: Record<string, number>; usedAbilities?: string[] }, switchId: string, amount: number) => {
    const sw = CARD_FX[card.name]?.switches?.find((x) => x.id === switchId);
    if (!sw) return;
    if (amount <= 0) { setCard(card.id, (c) => { const next = { ...(c.fx ?? {}) }; delete next[switchId]; return { ...c, fx: next }; }); return; }
    if (sw.limit && card.usedAbilities?.includes(card.name)) { tell(`${card.name} was already used: a ${sw.limit === 'long' ? 'long ' : ''}rest makes it ready again.`, 'error'); return; }
    if (sw.pay && !payCost(sw.pay, card.name)) return;
    const value = sw.roll ? 1 + Math.floor(Math.random() * sw.roll) : amount;
    setCard(card.id, (c) => ({ ...c, fx: { ...(c.fx ?? {}), [switchId]: value }, usedAbilities: sw.limit ? [...new Set([...(c.usedAbilities ?? []), c.name])] : c.usedAbilities }));
    tell(sw.roll ? `${card.name}: rolled d${sw.roll}, ${value}.` : `${card.name} is active.`);
  };
  /** Vitality: two permanent benefits; a slot is added by making the next dashed box solid. */
  const onVitality = (card: { id: string; fx?: Record<string, number> }, id: string, on: boolean) => {
    const chosen = Object.keys(card.fx ?? {}).filter((k) => (card.fx ?? {})[k] && ['stress', 'hp', 'thr'].includes(k)).length;
    if (on && chosen >= 2) return;
    setCard(card.id, (c) => { const next = { ...(c.fx ?? {}) }; if (on) next[id] = 1; else delete next[id]; return { ...c, fx: next }; });
    if (id === 'thr') return;
    const key = id === 'hp' ? 'hpSolid' : 'stressSolid', marks = id === 'hp' ? 'hp' : 'stress';
    setStore((current) => ({ ...current, characters: current.characters.map((item) => {
      if (item.id !== current.activeId) return item;
      const solid = [...item[key]];
      if (on) { const i = solid.findIndex((v) => !v); if (i < 0) return item; solid[i] = true; return { ...item, [key]: solid }; }
      const i = solid.lastIndexOf(true); if (i < 0) return item;
      solid[i] = false; const m = [...item[marks]]; m[i] = false;
      return { ...item, [key]: solid, [marks]: markFirst(m, solid, markedCount(m)) };
    }) }));
  };
  /** Clears marked Armor Slots (after the Hope for it was paid). */
  const clearArmor = (n: number) => {
    const marked = character.armorMarks.slice(0, armorSlots).filter(Boolean).length;
    const left = Math.max(0, marked - n);
    update({ armorMarks: character.armorMarks.map((m, i) => i < left) });
    return marked - left;
  };
  const onSpecial = (card: { id: string; name: string; fx?: Record<string, number> }, id: 'stitch' | 'resplendent', amount: number) => {
    if (id === 'stitch') {
      const marked = character.armorMarks.slice(0, armorSlots).filter(Boolean).length;
      if (!marked) { tell('No Armor Slots are marked.', 'error'); return; }
      const n = Math.min(amount, marked);
      if (!payCost({ hope: n }, card.name)) return;
      clearArmor(n); tell(`${card.name}: spent ${n} Hope and cleared ${n} Armor Slot${n > 1 ? 's' : ''}.`);
      return;
    }
    if (card.fx?.resplendent) { tell(`${card.name}: Resplendent was already used this scene.`, 'error'); return; }
    if (!character.armorMarks.slice(0, armorSlots).some(Boolean)) { tell('No Armor Slots are marked.', 'error'); return; }
    clearArmor(1); setCard(card.id, (c) => ({ ...c, fx: { ...(c.fx ?? {}), resplendent: 1 } })); tell(`${card.name}: Resplendent cleared an Armor Slot.`);
  };
  // Guardian: Unstoppable (once per long rest). The die grows when you deal damage and drops away when it would pass its maximum.
  const hasUnstoppable = /unstoppable/i.test(`${character.classFeature} ${character.hopeFeature}`) || /guardian/i.test(character.classSubclass);
  const unstoppableMax = (() => {
    let sides = 4;
    for (const m of (character.classFeature ?? '').matchAll(/At level (\d+), your Unstoppable Die increases to an? \**d(\d+)/gi)) if (Number(character.level) >= Number(m[1])) sides = Math.max(sides, Number(m[2]));
    return sides;
  })();
  const unstoppable = character.unstoppable ?? { on: false, die: 1, used: false };
  const setUnstoppable = (next: { on: boolean; die: number; used: boolean }) => update({ unstoppable: next });
  const growUnstoppable = () => {
    if (!unstoppable.on) return;
    if (unstoppable.die + 1 > unstoppableMax) { setUnstoppable({ ...unstoppable, on: false, die: 1 }); tell('The Unstoppable Die ran out: you are no longer Unstoppable.'); }
    else setUnstoppable({ ...unstoppable, die: unstoppable.die + 1 });
  };
  /** "Spend 3 Hope to clear 2 Stress/Armor Slots/Hit Points" found in the class texts: one button each. */
  const hopeClears = [character.hopeFeature, character.classFeature].flatMap((text) => (text ?? '').split(/\n+/)).map((line) => analyse('Hope feature', line))
    .filter((a) => a.clears.length > 0 && a.costs.some((c) => c.kind === 'hope'));
  const useHopeClear = (a: Ability) => {
    const hope = a.costs.filter((c) => c.kind === 'hope').reduce((n, c) => n + c.n, 0);
    const marked = (kind: 'armor' | 'stress' | 'hp') => kind === 'armor' ? character.armorMarks.slice(0, armorSlots).filter(Boolean).length : markedCount(kind === 'stress' ? stressMarks : hpMarks);
    if (!a.clears.some((c) => marked(c.kind) > 0)) { tell('Nothing to clear: no matching marks.', 'error'); return; }
    if (!payCost({ hope }, a.text.slice(0, 40))) return;
    const patch: Partial<Character> = {};
    for (const c of a.clears) {
      if (c.kind === 'armor') { const left = Math.max(0, marked('armor') - c.n); patch.armorMarks = character.armorMarks.map((_, i) => i < left); }
      else if (c.kind === 'stress') patch.stress = markFirst(stressMarks, stressBoxes.owned, Math.max(0, marked('stress') - c.n));
      else patch.hp = markFirst(hpMarks, hpBoxes.owned, Math.max(0, marked('hp') - c.n));
    }
    update(patch);
    tell(`Spent ${hope} Hope: ${a.clears.map((c) => `cleared ${c.n} ${c.kind === 'armor' ? 'Armor Slot' : c.kind === 'stress' ? 'Stress' : 'Hit Point'}${c.n > 1 && c.kind !== 'stress' ? 's' : ''}`).join(', ')}.`);
  };
  const fxHandlers = { ctx: fxCtx, onSwitch: onFxSwitch, onVitality, onSpecial };
  const setAbilityUsed = (card: InventoryCard, name: string, used: boolean) => update({
    inventoryCards: character.inventoryCards.map((other) => other.id !== card.id ? other : {
      ...other, usedAbilities: used ? [...new Set([...(other.usedAbilities ?? []), name])] : (other.usedAbilities ?? []).filter((entry) => entry !== name),
    }),
  });
  const moveInventoryCard = (id: string, location: InventoryCardLocation) => {
    update({ inventoryCards: character.inventoryCards.map((card) => card.id === id ? { ...card, location, ...(location === 'inventory' ? {} : { pinned: false, equipped: false, equippedSlot: undefined }) } : card) });
    setEditingCardId(null);
  };
  const restoreInventoryCard = (id: string) => moveInventoryCard(id, 'inventory');
  const permanentlyDeleteInventoryCard = (id: string) => {
    const card = character.inventoryCards.find((item) => item.id === id);
    if (!card) return;
    update({ inventoryCards: character.inventoryCards.filter((item) => item.id !== id) });
  };
  const emptyTrash = () => update({ inventoryCards: character.inventoryCards.filter((card) => card.location !== 'trash') });
  const updateCatalogFeature = (card: InventoryCard, index: number, patch: Partial<CardFeature>) => {
    const features = [...(card.catalogFeatures ?? [])];
    features[index] = { ...features[index], ...patch };
    updateInventoryCard(card.id, { catalogFeatures: features });
  };
  const updateCatalogSectionFeature = (card: InventoryCard, sectionIndex: number, featureIndex: number, patch: Partial<CardFeature>) => {
    const sections = [...(card.catalogSections ?? [])];
    const section = sections[sectionIndex];
    if (!section) return;
    const features = [...section.features];
    features[featureIndex] = { ...features[featureIndex], ...patch };
    sections[sectionIndex] = { ...section, features };
    updateInventoryCard(card.id, { catalogSections: sections });
  };

  const addCharacter = () => {
    const next = newCharacter(`Character ${store.characters.length + 1}`);
    setStore((current) => ({ ...current, activeId: next.id, characters: [...current.characters, next] }));
  };
  const duplicateCharacter = () => {
    const copy = structuredClone(character); copy.id = crypto.randomUUID(); copy.name += ' copy';
    setStore((current) => ({ ...current, activeId: copy.id, characters: [...current.characters, copy] }));
  };
  const deleteCharacter = () => {
    if (store.characters.length === 1) return;
    const remaining = store.characters.filter((item) => item.id !== character.id);
    setStore({ ...store, characters: remaining, activeId: remaining[0].id });
  };
  const importFile = async (file?: File) => {
    if (!file) return;
    try {
      const data: unknown = JSON.parse(await file.text());
      let incoming: Character[] = [];
      if (data && typeof data === 'object' && 'character' in data) {
        const item = (data as { character?: unknown }).character;
        if (isCharacter(item)) incoming = [item];
      } else if (data && typeof data === 'object' && 'characters' in data) {
        const items = (data as { characters?: unknown }).characters;
        if (Array.isArray(items)) incoming = items.filter(isCharacter);
      } else if (isCharacter(data)) incoming = [data];
      if (!incoming.length) throw new Error('No valid Daggerheart character found in this JSON.');
      const copies = incoming.map((item) => ({
        ...item,
        id: crypto.randomUUID(),
        inventoryCards: migrateInventoryCards(item),
        armorMarks: Array.from({ length: 12 }, (_, index) => item.armorMarks[index] ?? false),
        hp: Array.from({ length: 12 }, (_, index) => item.hp[index] ?? false),
        hpSolid: defaultSolid(Array.from({ length: 12 }, (_, index) => item.hpSolid?.[index] ?? false)),
        hpSlots: 12,
        stress: Array.from({ length: 12 }, (_, index) => item.stress[index] ?? false),
        stressSolid: defaultSolid(Array.from({ length: 12 }, (_, index) => item.stressSolid?.[index] ?? false)),
        unstoppable: item.unstoppable && typeof item.unstoppable === 'object' ? { on: !!item.unstoppable.on, die: Math.max(1, Math.min(12, Number(item.unstoppable.die) || 1)), used: !!item.unstoppable.used } : undefined,
        levelUp: normalizeLevelUpProgress(item.levelUp),
        journal: normalizeJournal(item.journal),
      pinnedOrder: Array.isArray(item.pinnedOrder) ? item.pinnedOrder.filter((id): id is string => typeof id === 'string') : [],
      pinnedGrouped: item.pinnedGrouped === true,
      inventoryGrouped: item.inventoryGrouped === true,
      portrait: typeof item.portrait === 'string' && item.portrait.startsWith('data:image/') ? item.portrait : undefined,
        traitMarks: Object.fromEntries(TRAITS.map((trait) => [trait, item.traitMarks?.[trait] ?? false])) as Record<Trait, boolean>,
        spellcastTrait: TRAITS.includes(item.spellcastTrait as Trait) ? item.spellcastTrait : '',
        gold: {
          ...item.gold,
          handfuls: Array.from({ length: 10 }, (_, index) => item.gold.handfuls[index] ?? false),
          bags: Array.from({ length: 10 }, (_, index) => item.gold.bags[index] ?? false),
        },
      }));
      setStore((current) => ({ ...current, activeId: copies[0].id, characters: [...current.characters, ...copies] }));
      tell(`Imported ${copies.length} character(s).`);
    } catch (error) { tell(error instanceof Error ? error.message : 'Import failed.', 'error'); }
    finally { if (fileRef.current) fileRef.current.value = ''; }
  };

  return <main className="app">
    {unstoppable.on && <FireOverlay />}
    <VitalsStrip show={!vitalsInView && (scrolledDown || tab === 'gear') && !inventoryOpen && !journalOpen && !levelUpOpen} name={character.name}
      hp={hpMarks} stress={stressMarks} hope={character.hope} hpSolid={hpBoxes.owned} stressSolid={stressBoxes.owned}
      onHp={(hp) => update({ hp })} onStress={(stress) => update({ stress })} onHope={(hope) => update({ hope })} />
    <header className="topbar">
      <div className="brand"><div className="brand-icon">D</div><div><small>LOCAL CHARACTER VAULT</small>
        <h1>Daggerheart <span>Sheet</span></h1></div></div>
      <div className="topbar-char">
        <label className="char-picker">
          <span className="sr-only">Current character</span>
          <select aria-label="Current character" value={character.id} onChange={(e) => setStore({ ...store, activeId: e.target.value })}>
            {store.characters.map((item) => <option value={item.id} key={item.id}>{item.name || 'Unnamed character'}</option>)}
          </select>
        </label>
      </div>
      <div className="actions">
        <span className={`save-state ${saveState}`}><i />{saveState === 'saved' ? 'Saved locally' : saveState === 'saving' ? 'Saving…' : 'Save failed'}</span>
        <div className="custom-card-menu-wrap character-menu-wrap" ref={characterMenuRef}>
          <button type="button" className="character-menu-trigger" aria-haspopup="menu" aria-expanded={characterMenuOpen}
            onClick={() => setCharacterMenuOpen((open) => !open)}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="3.6" /><path d="M4.8 20c.6-3.8 3.3-6 7.2-6s6.6 2.2 7.2 6" /></svg>
            Character
            <svg className="custom-card-chevron" viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>
          </button>
          {characterMenuOpen && <div className="custom-card-menu" role="menu" aria-label="Character actions">
            <button type="button" role="menuitem" onClick={() => { setCharacterMenuOpen(false); addCharacter(); }}>
              <span className="custom-card-menu-symbol"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg></span>
              <span>New character</span>
            </button>
            <button type="button" role="menuitem" onClick={() => { setCharacterMenuOpen(false); duplicateCharacter(); }}>
              <span className="custom-card-menu-symbol"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="8.5" y="8.5" width="11" height="11" rx="2" /><path d="M15.5 8.5V6.5a2 2 0 0 0-2-2h-7a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h2" /></svg></span>
              <span>Duplicate</span>
            </button>
            <ConfirmButton role="menuitem" className="danger" disabled={store.characters.length < 2}
              title={store.characters.length < 2 ? 'Keep at least one character' : undefined}
              armedLabel={`Click again to delete ${character.name || 'character'}`}
              armedContent={<><span className="custom-card-menu-symbol danger"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M10 11v6m4-6v6M6 7l1 14h10l1-14M9 7V4h6v3" /></svg></span><span>Click again to delete</span></>}
              onConfirm={() => { setCharacterMenuOpen(false); deleteCharacter(); }}>
              <span className="custom-card-menu-symbol danger"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M10 11v6m4-6v6M6 7l1 14h10l1-14M9 7V4h6v3" /></svg></span>
              <span>Delete character</span>
            </ConfirmButton>
          </div>}
        </div>
        <select className="theme-select" aria-label="Colour theme" title="Colour theme (also recolours the dice)" value={palette} onChange={(event) => setPalette(event.target.value)}>
          {PALETTES.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
        </select>
        <button type="button" className="theme-toggle" aria-pressed={theme === 'light'} onClick={() => setTheme(theme === 'light' ? 'dark' : 'light')}
          title={theme === 'light' ? 'Switch to the dark theme' : 'Switch to the light theme'} aria-label="Toggle light theme">
          {theme === 'light'
            ? <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5Z" /></svg>
            : <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4" /><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6 7 7M17 17l1.4 1.4M18.4 5.6 17 7M7 17l-1.4 1.4" /></svg>}
        </button>
        <button type="button" className="icon-btn" onClick={undo} disabled={!historySize.undo} aria-label="Undo" title="Undo (Ctrl+Z)">↶</button>
        <button type="button" className="icon-btn" onClick={redo} disabled={!historySize.redo} aria-label="Redo" title="Redo (Ctrl+Shift+Z)">↷</button>
        <ChangeLog entries={logEntries} onClear={() => { setLogEntries([]); saveLog(logOwner.current, []); }} />
        <button type="button" className={fileHandle && !fileReady ? 'attention' : ''} onClick={() => setBackupOpen(true)} title={fileHandle && !fileReady ? 'Backup file paused: click to continue' : 'Automatic backups'}>Backups{fileHandle && !fileReady ? ' !' : ''}</button>
        <button onClick={() => { downloadJson(`${safeFilename(character.name)}.json`, { format: 'daggerheart-character', version: 1, character }); markExported(); }}>Export character</button>
        <button onClick={() => { downloadJson('daggerheart-library.json', store); markExported(); }}>Export library</button>
        <button className="primary" onClick={() => fileRef.current?.click()}>Import JSON</button>
        <input ref={fileRef} hidden type="file" accept=".json,application/json" onChange={(e) => void importFile(e.target.files?.[0])} />
      </div>
    </header>

    <nav className="mobile-tabs" aria-label="Character sheet pages">
      <button className={tab === 'core' ? 'active' : ''} onClick={() => setTab('core')}>Core sheet</button>
      <button className={tab === 'gear' ? 'active' : ''} onClick={() => setTab('gear')}>Equipment</button>
    </nav>

    <div className="sheet">
      <div className="identity">
        <div className="portrait-wrap">
          <label className={'portrait' + (character.portrait ? ' has-image' : '')} title={character.portrait ? 'Change portrait' : 'Add a portrait'}>
            {character.portrait
              ? <img src={character.portrait} alt={(character.name || 'Character') + ' portrait'} />
              : <span className="portrait-empty"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="9" r="4" /><path d="M4.5 21c.8-4.2 3.9-6.5 7.5-6.5s6.7 2.3 7.5 6.5" /></svg><small>Add portrait</small></span>}
            <input type="file" accept="image/png,image/jpeg,image/webp,image/gif" aria-label="Upload character portrait" onChange={async (event) => {
              const file = event.currentTarget.files?.[0];
              event.currentTarget.value = '';
              if (!file) return;
              try { update({ portrait: await compressPortrait(file) }); } catch (error) { tell(error instanceof Error ? error.message : 'Could not add the portrait.', 'error'); }
            }} />
          </label>
          {character.portrait && <button type="button" className="portrait-remove" aria-label="Remove portrait" title="Remove portrait" onClick={() => update({ portrait: undefined })}>×</button>}
        </div>
        <div className="identity-grid">
          <AutoField label="Name" value={character.name} minChars={14} onChange={(v) => update({ name: v })} />
          <AutoField label="Heritage" value={character.heritage} minChars={12} onChange={(v) => update({ heritage: v })} />
          <AutoField label="Class & subclass" value={character.classSubclass} minChars={16} onChange={(v) => update({ classSubclass: v })} />
        </div>
        <div className="level-box">
          <div className="drawer-tools">
            <button type="button" className="drawer-tool" onClick={() => toggleInventory()} aria-label="Open inventory" aria-keyshortcuts="I" title="Inventory (I)">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5.5h16v13H4zM7 3h10v2.5H7zM7.5 9h9M7.5 12.5h9M7.5 16h5" /></svg>
              <small>{character.inventoryCards.length}</small>
            </button>
            <button type="button" className="drawer-tool" onClick={() => toggleJournal()} aria-label="Open journal" aria-keyshortcuts="J" title="Journal (J)">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3.5h11.5A1.5 1.5 0 0 1 19 5v14a1.5 1.5 0 0 1-1.5 1.5H6zM6 3.5v17M9.8 8h5.4M9.8 11.5h5.4M9.8 15h3.4" /></svg>
              <small>{journalPageCount}</small>
            </button>
            <button type="button" className={'drawer-tool' + (rollerOpen ? ' active' : '')} onClick={() => toggleRoller()} aria-label="Open dice roller" aria-pressed={rollerOpen} aria-keyshortcuts="R" title="Roll dice (R)">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.8 20.2 8v8L12 21.2 3.8 16V8zM12 2.8v6.4M3.8 8l8.2 1.2L20.2 8M12 9.2 8.4 16.4h7.2zM3.8 16l4.6.4M20.2 16l-4.6.4M12 21.2v-4.8" /></svg>
            </button>
            <button type="button" className={'drawer-tool' + (restOpen ? ' active' : '')} onClick={() => toggleRest()} aria-label="Take a rest" aria-pressed={restOpen} aria-keyshortcuts="E" title="Rest (E)">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5z" /><path d="M16.5 3.5v3M15 5h3" /></svg>
            </button>
          </div>
          <Field label="Level" value={character.level} type="number" onChange={(v) => update({ level: v })} className="level" />
          <button type="button" className="levelup-trigger" onClick={() => setLevelUpOpen(true)} aria-label="Open level-up options" title="Level up">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 19V5M5.5 11.5 12 5l6.5 6.5" /></svg>
            <span>Level up</span>
            {pendingChores(character.levelUp, Number(character.level) || 0).length > 0 && <i className="lu-pending" aria-label="Level-up chores waiting" />}
          </button>
        </div>
      </div>

      <div className="character-overview">
        <div className="overview-defenses">
          <div className="defenses">
            <StatWidget label="Evasion" value={character.evasion} onChange={(v) => update({ evasion: v })} kind="evasion" delta={effectBonus.evasion} plain={(Number(character.level) >= 1 ? lv.evasion : 0) + (fx.base.evasion ?? 0)} />
            <StatWidget label="Armor" value={character.armorValue} onChange={(v) => update({ armorValue: v })} kind="armor" delta={effectBonus.armor} plain={fx.base.armor ?? 0} />
            {armorSlots > 0
              ? <Track label="Armor marks" values={character.armorMarks.slice(0, armorSlots)} shape="shield"
                  onChange={(v) => update({ armorMarks: character.armorMarks.map((_, i) => i < armorSlots ? !!v[i] : false) })} />
              : <div className="track-wrap track-wrap-shields"><div className="track-title"><span>Armor marks</span></div><p className="armor-hint">Type your armor score to get one mark per point (up to 12).</p></div>}
          </div>
          <Effects effects={character.effects ?? []} onChange={(effects) => update({ effects })} />
        </div>
        <section className="panel traits-panel" aria-label="Traits">
          <div className="traits">
            {TRAITS.map((trait) => <div className="trait" key={trait}>
              <div className="trait-banner">
                <span>
                  <button type="button" className={'trait-star' + (character.spellcastTrait === trait ? ' on' : '')} aria-pressed={character.spellcastTrait === trait}
                    aria-label={`Use ${trait} as your Spellcast trait`} title={character.spellcastTrait === trait ? 'Your Spellcast trait' : 'Set as your Spellcast trait'}
                    onClick={() => update({ spellcastTrait: character.spellcastTrait === trait ? '' : trait })}>
                    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 3.2 2.6 5.6 6.1.7-4.5 4.2 1.2 6.1L12 16.7l-5.4 3.1 1.2-6.1-4.5-4.2 6.1-.7z" /></svg>
                  </button>
                  <button type="button" className="trait-name" title={`Roll ${trait}`} aria-label={`Roll ${trait}`}
                    onClick={() => { setRestOpen(false); setRollerAbility(null); setRollerTrait({ trait, key: Date.now(), roll: true }); setRollerOpen(true); }}>{trait.toUpperCase()}</button></span>
                <button
                  type="button"
                  className={`trait-check ${character.traitMarks[trait] ? 'checked' : ''}`}
                  aria-pressed={character.traitMarks[trait]}
                  aria-label={`Mark ${trait}`}
                  onClick={() => toggleTraitMark(trait)}
                >
                  <svg viewBox="0 0 24 24" aria-hidden="true">
                    <circle cx="12" cy="12" r="10.2" />
                    {character.traitMarks[trait] && <path d="m6.5 12.2 3.5 3.4 7.6-7.4" />}
                  </svg>
                </button>
              </div>
              <div className="trait-emblem">
                <svg viewBox="0 0 100 94" aria-hidden="true">
                  <path className="bd-fill" d="M14 5H86V88L50 69 14 88Z" />
                  <path className="bd-rim" d="M14 5H86V88L50 69 14 88Z" />
                  <path className="bd-line" d="M21 12H79V74L50 58 21 74Z" />
                  <path className="bd-shine" d="M21 12H58" />
                </svg>
                <input aria-label={`${trait} modifier`} {...buffProps(traitFx(trait), trait)} inputMode="numeric" value={shownNumber(character.traits[trait], traitFx(trait), true)} onChange={(event) => updateTrait(trait, baseFromShown(event.target.value, traitFx(trait), true))} />
              </div>
              <div className="trait-moves">
                {MOVES[trait].split(' · ').map((move) => <span key={move}>{move}</span>)}
              </div>
            </div>)}
          </div>
        </section>
      </div>

      <EffectList effects={character.effects ?? []} onChange={(effects) => update({ effects })} />
      <Forms beast={character.beast} companion={character.companion} level={Number(character.level) || 1} spellcastTrait={character.spellcastTrait}
        onBeast={(beast) => update({ beast })} onCompanion={updateCompanion} onBeastAttack={startBeastAttack} onCommand={startCommand} onPay={payCost} />

      <div className="columns">
        <div className={`column ${tab === 'gear' ? 'mobile-hide' : ''}`}>
          <div className="vitals-anchor" ref={vitalsAnchorRef}>
          <Section title="Damage & health">
            <DamageThresholds thresholds={character.thresholds} plain={{ major: (Number(character.level) >= 1 ? lv.thresholds : 0) + (fx.base.major ?? 0), severe: (Number(character.level) >= 1 ? lv.thresholds : 0) + (fx.base.severe ?? 0) }} delta={{ major: (beastFx?.thresholds ?? 0) + (fx.total.major ?? 0) + effTotals.major, severe: (beastFx?.thresholds ?? 0) + (fx.total.severe ?? 0) + effTotals.severe }}
              onChange={(key, value) => update({ thresholds: { ...character.thresholds, [key]: value } })} />
            <TakeDamage onApply={applyDamage} setup={{
              major: numOf(character.thresholds.major) + (beastFx?.thresholds ?? 0) + (fx.total.major ?? 0) + effTotals.major,
              severe: numOf(character.thresholds.severe) + (beastFx?.thresholds ?? 0) + (fx.total.severe ?? 0) + effTotals.severe,
              hpFree: hpMax - hpMarks.filter(Boolean).length, armorScore: armorSlots,
              armorFree: Math.max(0, armorSlots - character.armorMarks.slice(0, armorSlots).filter(Boolean).length),
              unstoppable: unstoppable.on, inShell: !!(character.beast?.active && character.beast.flags?.shell), noArmor: !!character.inventoryCards.some((c) => c.name === 'Frenzy' && c.fx?.frenzy),
              unyielding: !!(character.beast?.active && beastFx?.features.some((f) => f.name === 'Unyielding')), fragile: !!(character.beast?.active && beastFx?.features.some((f) => f.name === 'Fragile')),
            }} />
            <ResourceTrack
              label="HEALTH"
              values={hpMarks}
              solid={character.hpSolid}
              boxes={hpBoxes}
              onChange={(v) => update({ hp: v })}
              onSolidChange={(v) => update({ hpSolid: v })}
            />
            <ResourceTrack
              label="STRESS"
              values={stressMarks}
              solid={character.stressSolid}
              boxes={stressBoxes}
              onChange={(v) => update({ stress: v })}
              onSolidChange={(v) => update({ stressSolid: v })}
            />
            <p className="resource-hint">Solid boxes are yours; their number is your limit. Click one to fill up to it. Right-click a box to add or remove it.</p>
          </Section>
          </div>
          <Section title="Hope">
            <div className="hope-content">
              <div className="hope-marks">
                <Track label="Hope" fill values={character.hope} onChange={(v) => update({ hope: v })} shape="diamond" />
              </div>
              <div className="hope-feature">
                <span className="feature-label">Hope feature</span>
                <FeatureText label="Hope feature" center value={character.hopeFeature} onChange={(v) => update({ hopeFeature: v })} placeholder="Equip a class card to fill this in, or click to write your own." />
                {hopeClears.map((a, i) => <button key={i} type="button" className="sheet-action hope-clear" onClick={() => useHopeClear(a)}>Spend {a.costs.filter((c) => c.kind === 'hope').reduce((n, c) => n + c.n, 0)} Hope · clear {a.clears.map((c) => `${c.n} ${c.kind === 'armor' ? 'Armor Slot' + (c.n > 1 ? 's' : '') : c.kind === 'stress' ? 'Stress' : 'Hit Point' + (c.n > 1 ? 's' : '')}`).join(' + ')}</button>)}
              </div>
            </div>
          </Section>
          <Section title="Experience"><div className="experience-list compact">
            {character.experiences.map((item, i) => <div className="experience-row with-extra" key={i}>
              <input className="exp-name" aria-label={`Experience ${i + 1}`} placeholder={`Experience ${i + 1}`} value={item.name}
                onChange={(e) => update({ experiences: character.experiences.map((x, n) => n === i ? { ...x, name: e.target.value } : x) })} />
              <input className="exp-mod" aria-label={`Experience ${i + 1} modifier`} placeholder="+0" value={item.modifier}
                onChange={(e) => update({ experiences: character.experiences.map((x, n) => n === i ? { ...x, modifier: e.target.value } : x) })} />
              {expPool.total > 0 && <span className="exp-extra" title="Bonus from level-ups and cards">
                <button type="button" aria-label={`Less bonus on Experience ${i + 1}`} disabled={(item.extra ?? 0) <= 0}
                  onClick={() => update({ experiences: character.experiences.map((x, n) => n === i ? { ...x, extra: Math.max(0, (x.extra ?? 0) - 1) } : x) })}>−</button>
                <b className={(item.extra ?? 0) > 0 ? 'buffed' : ''}>{(item.extra ?? 0) > 0 ? '+' + item.extra : '·'}</b>
                <button type="button" aria-label={`More bonus on Experience ${i + 1}`} disabled={expPool.left <= 0}
                  onClick={() => update({ experiences: character.experiences.map((x, n) => n === i ? { ...x, extra: (x.extra ?? 0) + 1 } : x) })}>+</button>
              </span>}
            </div>)}
            {expPool.total > 0 && <p className="damage-hint">Bonus points to hand out: {expPool.left} of {expPool.total} left ({expPool.sources.join(', ')}).</p>}
          </div></Section>
          <Section title="Gold">
            <div className="gold-tracks gold-layout">
              <span className="gold-row-label gold-row-1">Handfuls</span>
              <Track inline fill label="Handfuls of gold" values={character.gold.handfuls} shape="hand"
                onChange={(v) => update({ gold: { ...character.gold, handfuls: v } })} />
              <span className="gold-row-label gold-row-2">Bags</span>
              <Track inline fill label="Bags of gold" values={character.gold.bags} shape="bag"
                onChange={(v) => update({ gold: { ...character.gold, bags: v } })} />
              <div className="gold-chest">
                <span>Chest</span>
                <button type="button" className={character.gold.chest ? 'gold-token marked' : 'gold-token'}
                  aria-pressed={character.gold.chest} aria-label="Chest of gold"
                  onClick={() => update({ gold: { ...character.gold, chest: !character.gold.chest } })}>
                  <ChestIcon />
                </button>
              </div>
            </div>
          </Section>
          <Section title="Class feature"><FeatureText label="Class feature" value={character.classFeature} onChange={(v) => update({ classFeature: v })} placeholder="Equip a class and subclass card to fill this in, or click to write your own." />
            {hasUnstoppable && <div className={'unstoppable-panel' + (unstoppable.on ? ' on' : '')} aria-label="Unstoppable">
              <div className="unstoppable-head"><strong>Unstoppable</strong><span>{unstoppable.on ? `d${unstoppableMax} showing ${unstoppable.die}` : unstoppable.used ? 'Used since your last long rest' : 'Ready'}</span></div>
              {unstoppable.on ? <>
                <p>+{unstoppable.die} to damage rolls · physical damage drops one severity step · cannot be Restrained or Vulnerable.</p>
                <div className="unstoppable-actions">
                  <button type="button" className="sheet-action" onClick={growUnstoppable}>I dealt damage: die +1</button>
                  <button type="button" className="sheet-action" onClick={() => setUnstoppable({ ...unstoppable, on: false, die: 1 })}>End (scene over)</button>
                </div>
              </> : <button type="button" className="sheet-action" disabled={unstoppable.used} onClick={() => setUnstoppable({ on: true, die: 1, used: true })}>Become Unstoppable (once per long rest)</button>}
            </div>}
          </Section>
        </div>

        <div className={`column ${tab === 'core' ? 'mobile-hide' : ''}`}>
          <Section title="Pinned cards">
              {pinnedCards.length === 0 ? (
                <p className="pinned-empty">Pin cards from your inventory (the pin button on a card) to keep them in view here.
                  {' '}<button type="button" className="pinned-open" onClick={() => setInventoryOpen(true)}>Open inventory</button></p>
              ) : (
                <PinnedDeck cards={pinnedCards} grouped={character.pinnedGrouped}
                  onGroupedChange={(pinnedGrouped) => update({ pinnedGrouped })}
                  onReorder={(pinnedOrder) => update({ pinnedOrder })}
                  onUnpin={(card) => updateInventoryCard(card.id, { pinned: false })}
                  typeLabel={cardTypeLabelFor}
                  className={(card) => cardClassName(card)}
                  renderCard={(card, part) => <CardFace card={card} part={part} onAbility={openAbility} onToggleUsed={setAbilityUsed} tokens={{ ctx: tokenCtx, onChange: setCardTokens }} fx={fxHandlers} />} />
              )}
            </Section>
          <Section title="Active weapons">
            <Track label="Weapon proficiency" values={levelSet ? character.proficiency.map((_, i) => i < Math.min(character.proficiency.length, lv.prof + (fx.total.prof ?? 0))) : character.proficiency} onChange={(v) => { if (!levelSet) update({ proficiency: v }); }} shape="circle" />
            <p className="damage-hint">{levelSet ? `Proficiency ${lv.prof + (fx.total.prof ?? 0)}: set by your level and level-up picks. Clear your level to mark the circles by hand.` : 'Set your level and Proficiency follows it. Until then, mark the circles by hand.'}</p>
            {(['primary', 'secondary'] as const).map((slot) => <div className="equipped-row" key={slot}>
              <EquippedCard kind="weapon" card={equippedCard('weapon', slot)} onAttack={() => startAttack(slot)} empty={`Equip a weapon as ${slot} from your inventory`} onOpen={() => setInventoryOpen(true)} onUnequip={unequipCard} />
              <WeaponEditor title={slot === 'primary' ? 'Primary weapon' : 'Secondary weapon'} weapon={character[slot === 'primary' ? 'primaryWeapon' : 'secondaryWeapon']} onChange={(v) => updateWeapon(slot === 'primary' ? 'primaryWeapon' : 'secondaryWeapon', v)} />
            </div>)}
          </Section>
          <Section title="Active armor">
            <div className="equipped-row">
            <EquippedCard kind="armor" card={equippedCard('armor')} empty="Equip armor from your inventory" onOpen={() => setInventoryOpen(true)} onUnequip={unequipCard} />
            <div className="equipped-fields">
            <div className="armor-fields">
              <Field label="Name" value={character.armor.name} onChange={(v) => updateArmorBox({ ...character.armor, name: v })} />
              <Field label="Base thresholds" value={character.armor.thresholds} onChange={(v) => updateArmorBox({ ...character.armor, thresholds: v })} />
              <Field label="Base score" value={character.armor.score} onChange={(v) => updateArmorBox({ ...character.armor, score: v })} />
            </div>
            <Notes label="Feature" value={character.armor.feature} onChange={(v) => updateArmorBox({ ...character.armor, feature: v })} rows={2} />
            </div></div>
          </Section>
        </div>
      </div>
    </div>

    {rollerOpen && <DiceRoller requestedTrait={rollerTrait} onRequestHandled={() => setRollerTrait(null)} attackRequest={rollerAttack} onAttackHandled={() => setRollerAttack(null)}
      traits={rollTraits}
      experiences={rollerCompanion && character.companion ? character.companion.exps.map((exp, i) => ({ name: exp.name, modifier: '+' + companionStats(character.companion!).expBonus(i) })) : character.experiences.map((x) => (x.extra ?? 0) ? { ...x, modifier: (numOf(x.modifier) + (x.extra ?? 0) >= 0 ? '+' : '') + (numOf(x.modifier) + (x.extra ?? 0)) } : x)}
      proficiency={(levelSet ? lv.prof : character.proficiency.filter(Boolean).length) + (fx.total.prof ?? 0) + (rollerBeast ? beastFx?.profBonus ?? 0 : 0)} damageBonus={(fx.total.damage ?? 0) + (unstoppable.on ? unstoppable.die : 0)} onDamageDealt={growUnstoppable} attackBonus={fx.total.attack ?? 0} spellBonus={fx.total.spell ?? 0}
      hopeCount={character.hope.filter(Boolean).length}
      weapons={[
        { label: 'Primary', name: character.primaryWeapon.name, damage: character.primaryWeapon.damage },
        { label: 'Secondary', name: character.secondaryWeapon.name, damage: character.secondaryWeapon.damage },
        { label: 'Beastform', name: beastFx?.name ?? '', damage: beastFx?.damage ?? '', hidden: !beastFx },
        { label: 'Companion', name: character.companion?.name || 'Companion', damage: character.companion ? `d${companionStats(character.companion).die} ${character.companion.damageType}` : '', hidden: !character.companion },
      ]}
      spellcastTrait={character.spellcastTrait}
      resources={{
        hope: character.hope.filter(Boolean).length,
        stressFree: stressMax - markedCount(stressMarks), stressMarked: markedCount(stressMarks),
        hpFree: hpMax - markedCount(hpMarks),
      }}
      ability={rollerAbility} onClearAbility={() => setRollerAbility(null)}
      onPlace={placeTokensOnUse} onLog={(line) => addLog([line])}
      onUsed={(request) => { const card = character.inventoryCards.find((other) => other.id === request.cardId); if (card) setAbilityUsed(card, request.name, true); }}
      onApply={({ hope, stress, hp, armor }) => {
        const count = (values: boolean[]) => values.filter(Boolean).length;
        const fill = (values: boolean[], n: number, cap = values.length) => values.map((_, i) => i < Math.max(0, Math.min(cap, n)));
        update({
          ...(hope ? { hope: fill(character.hope, count(character.hope) + hope) } : {}),
          ...(stress ? { stress: markFirst(stressMarks, stressBoxes.owned, Math.max(0, Math.min(stressMax, count(stressMarks) + stress))) } : {}),
          ...(hp ? { hp: markFirst(hpMarks, hpBoxes.owned, Math.max(0, Math.min(hpMax, count(hpMarks) + hp))) } : {}),
          ...(armor ? { armorMarks: fill(character.armorMarks, count(character.armorMarks.slice(0, armorSlots)) + armor, armorSlots) } : {}),
        });
      }}
      onClose={() => { setRollerOpen(false); setRollerAbility(null); setRollerCompanion(false); if (rollerBeast && (character.beast?.profBonus || character.beast?.damageOverride)) update({ beast: { ...character.beast!, profBonus: 0, damageOverride: '', variant: '' } }); setRollerBeast(false); }} />}

    {notice && <div className={'toast ' + notice.tone} role={notice.tone === 'error' ? 'alert' : 'status'} key={notice.key}>
      <span>{notice.text}</span><button type="button" aria-label="Dismiss" onClick={() => setNotice(null)}>×</button>
    </div>}
    {backupDue && !(fileHandle && fileReady) && !notice && <div className="toast backup" role="status">
      <span>It has been a while since your last backup. Export your library so your characters are safe.</span>
      <button type="button" onClick={() => { downloadJson('daggerheart-library.json', store); markExported(); tell('Library exported.'); }}>Export now</button>
      <button type="button" aria-label="Remind me later" title="Remind me in 3 days" onClick={snoozeBackup}>Later</button>
    </div>}
    {restOpen && <RestPanel level={character.level}
      marked={{ hp: markedCount(hpMarks), stress: markedCount(stressMarks), armor: character.armorMarks.slice(0, armorSlots).filter(Boolean).length, hope: character.hope.filter(Boolean).length }}
      max={{ hp: hpMax, stress: stressMax, armor: armorSlots, hope: character.hope.length }}
      onRest={(change, kind) => {
        const count = (values: boolean[]) => values.filter(Boolean).length;
        const fill = (values: boolean[], n: number, cap = values.length) => values.map((_, i) => i < Math.max(0, Math.min(cap, n)));
        update({
          ...(change.hp ? { hp: markFirst(hpMarks, hpBoxes.owned, Math.min(hpMax, count(hpMarks) + change.hp)) } : {}),
          ...(change.stress ? { stress: markFirst(stressMarks, stressBoxes.owned, Math.min(stressMax, count(stressMarks) + change.stress)) } : {}),
          ...(change.armor ? { armorMarks: fill(character.armorMarks, count(character.armorMarks.slice(0, armorSlots)) + change.armor, armorSlots) } : {}),
          ...(change.hope ? { hope: fill(character.hope, count(character.hope) + change.hope) } : {}),
          inventoryCards: clearFxOnRest(restTokens(clearUsed(character.inventoryCards, kind === 'short' ? 'short' : 'long'), kind, tokenCtx), kind),
          effects: clearEffectsOnRest(character.effects, kind),
          ...(character.unstoppable ? { unstoppable: { on: false, die: 1, used: kind === 'short' ? character.unstoppable.used : false } } : {}),
          // A companion that dropped out of the scene is back after a long rest with 1 Stress cleared.
          ...(kind !== 'short' && character.companion && character.companion.stressMarked >= companionStats(character.companion).slots ? { companion: { ...character.companion, stressMarked: companionStats(character.companion).slots - 1 } } : {}),
        });
      }}
      onClose={() => setRestOpen(false)} />}

    {backupOpen && <BackupPanel fileName={fileHandle?.name ?? ''} fileReady={fileReady} lastFileWrite={lastFileWrite} refreshKey={snapRefresh}
      onFileChosen={(handle) => { setFileHandle(handle); setFileReady(true); }}
      onFileGrant={async () => { if (fileHandle && await grant(fileHandle)) setFileReady(true); }}
      onFileForget={() => { setFileHandle(null); setFileReady(false); }}
      onRestore={restoreSnapshot} onClose={() => setBackupOpen(false)} />}

    {journalOpen && <JournalDrawer characterName={character.name} journal={character.journal}
      onChange={(journal) => update({ journal })} onClose={() => setJournalOpen(false)} />}

    {levelUpOpen && <LevelUpDrawer characterName={character.name} level={character.level} progress={character.levelUp}
      onChange={(levelUp) => update({ levelUp })} onClose={() => setLevelUpOpen(false)}
      onChore={(kind) => {
        if (kind === 'traits') { update({ traitMarks: Object.fromEntries(TRAITS.map((t) => [t, false])) as Character['traitMarks'] }); tell('Trait marks cleared.'); return; }
        const free = character.experiences.findIndex((x) => !x.name.trim() && !x.modifier.trim());
        const row = { name: 'New Experience', modifier: '+2' };
        update({ experiences: free >= 0 ? character.experiences.map((x, i) => i === free ? { ...x, ...row } : x) : [...character.experiences, row] });
        tell('New Experience added at +2: rename it on the sheet.');
      }} />}

    <footer className="app-footer">
      <span>Unofficial fan-made character sheet · Not affiliated with Darrington Press or Critical Role.</span>
      <span>Character data stays in this browser unless exported.</span>
      <span className="app-attribution">
        This product includes materials from the Daggerheart System Reference Document 2.0, © Critical Role, LLC. under the terms of the Darrington Press Community Gaming (DPCGL) License.
        <a href="https://www.daggerheart.com/srd/" target="_blank" rel="noreferrer"> Official SRD 2.0</a> ·
        <a href="https://darringtonpress.com/license/" target="_blank" rel="noreferrer"> DPCGL 2.0</a> ·
        <a href="https://github.com/JHerrin00/daggerheart-srd-2.0" target="_blank" rel="noreferrer"> Structured data transcription</a>.
        The upstream transcription includes formatting and extraction corrections and a few naming/organization changes; this app further normalizes the data for searching and card management. Official illustrations, logos and card trade dress are not included.
      </span>
    </footer>

    {inventoryOpen && <div className="inventory-scrim" onMouseDown={() => setInventoryOpen(false)}>
      <aside className="inventory-drawer" role="dialog" aria-modal="true" aria-label="Character inventory"
        onMouseDown={(event) => event.stopPropagation()}>
        <header className="inventory-drawer-header">
          <div>
            <small>CARD INVENTORY</small>
            <h2>Inventory & Cards</h2>
            <p>{character.name || 'Unnamed character'} · {character.inventoryCards.length} cards</p>
          </div>
          <button type="button" className="inventory-close" aria-label="Close inventory" onClick={() => setInventoryOpen(false)}>×</button>
        </header>

        <div className="inventory-drawer-tools">
          {loadoutCount > 0 && <div className={'loadout' + (loadoutCount > 5 ? ' over' : '')} role={loadoutCount > 5 ? 'alert' : undefined}>
            Domain loadout <strong>{loadoutCount} / 5</strong>
            {loadoutCount > 5 ? ` · ${loadoutCount - 5} too many: move extras to the vault` : ''}
            <span>Recall cost in loadout: {loadoutRecall}</span>
            {abilityCount > 0 && <span>{abilityCount} earned abilit{abilityCount === 1 ? 'y' : 'ies'}, not counted</span>}
          </div>}
          <nav className="inventory-view-tabs" role="group" aria-label="Inventory sections">
            <button type="button" className={inventoryView === 'inventory' ? 'active' : ''}
              onClick={() => { setInventoryView('inventory'); setEditingCardId(null); }}>
              Inventory <small>{inventoryCounts.inventory}</small>
            </button>
            <button type="button" className={inventoryView === 'catalog' ? 'active' : ''}
              onClick={() => { setInventoryView('catalog'); setEditingCardId(null); }}>
              Card database
            </button>
            <div className="custom-card-menu-wrap" onBlur={(event) => {
              if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setCustomCardMenuOpen(false);
            }}>
              <button type="button" className={'inventory-add-custom-item' + (customCardMenuOpen ? ' active' : '')}
                aria-haspopup="menu" aria-expanded={customCardMenuOpen}
                onClick={() => setCustomCardMenuOpen((open) => !open)} title="Create a custom card">
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>
                Custom card
                <svg className="custom-card-chevron" viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>
              </button>
              {customCardMenuOpen && <div className="custom-card-menu" role="menu" aria-label="Choose custom card type">
                {([
                  ['item', 'Item', '◇'],
                  ['artifact', 'Magical artifact', '✧'],
                  ['domain', 'Domain card', '✦'],
                  ['ability', 'Ability (earned in play)', '✺'],
                  ['consumable', 'Consumable', '⚗'],
                  ['weapon', 'Weapon', '⚔'],
                  ['armor', 'Armor', '⬡'],
                ] as const).map(([kind, label, symbol]) =>
                  <button key={kind} type="button" role="menuitem" onClick={() => addCustomCard(kind)}>
                    <span className={'custom-card-menu-symbol ' + kind}>{symbol}</span>
                    <span>{label}</span>
                  </button>)}
              </div>}
            </div>
            <button type="button" className={inventoryView === 'vault' ? 'active' : ''}
              onClick={() => { setInventoryView('vault'); setEditingCardId(null); }}>
              Vault <small>{inventoryCounts.vault}</small>
            </button>
            <button type="button" className={inventoryView === 'trash' ? 'active' : ''}
              onClick={() => { setInventoryView('trash'); setEditingCardId(null); }}>
              Trash <small>{inventoryCounts.trash}</small>
            </button>
          </nav>
          {inventoryView !== 'catalog' && <div className="inventory-filters" role="group" aria-label="Filter inventory cards">
            {(['all', 'ability', 'item', 'artifact', 'consumable', 'weapon', 'armor', 'ancestry', 'community', 'domain', 'class', 'subclass', 'transformation'] as const).map((filter) =>
              <button key={filter} type="button" className={inventoryFilter === filter ? 'active' : ''}
                onClick={() => setInventoryFilter(filter)}>
                {filter === 'all' ? 'All cards' : filter === 'ability' ? 'Abilities' : filter === 'artifact' ? 'Artifacts' : CATEGORY_LABELS[filter]}
              </button>)}
          </div>}
        </div>

        {inventoryView === 'catalog' ? (
          <div className="base-card-browser">
            <div className="base-card-browser-heading">
              <div>
                <h3>Card database</h3>
                <p>{catalog ? catalog.entries.length + ' records from the Daggerheart SRD 2.0 collection' + (packs.length ? ' and your card packs' : '') : 'Loading the Daggerheart card collection…'}</p>
              </div>
              <label className="pack-import" title="Add cards from a card pack file (.json). Packs stay in this browser.">
                + Import card pack
                <input type="file" accept="application/json,.json" onChange={(event) => {
                  const file = event.currentTarget.files?.[0];
                  if (file) void importPackFile(file);
                  event.currentTarget.value = '';
                }} />
              </label>
            </div>
            {catalogLoading && <div className="inventory-empty"><div className="inventory-empty-mark">✦</div><h3>Loading card database</h3><p>The card collection is bundled with the app and will be cached for offline use after loading.</p></div>}
            {catalogError && <div className="catalog-error"><strong>Could not load card database.</strong><span>{catalogError}</span><button type="button" onClick={() => { setCatalogData(null); setCatalogError(''); }}>Retry</button></div>}
            {(packs.length > 0 || packMessage) && <div className="pack-list" role="status">
              {packMessage && <p>{packMessage}</p>}
              {packs.map((pack) => <div className="pack-row" key={pack.id}>
                <span><strong>{pack.name}</strong> · {pack.entries.length} cards{pack.credit ? ' · ' + pack.credit : ''}</span>
                <ConfirmButton className="pack-remove" armedLabel="Click again to remove" onConfirm={() => { savePacks(packs.filter((other) => other.id !== pack.id)); setPackMessage(''); }}>Remove</ConfirmButton>
              </div>)}
            </div>}
            {catalog && <>
              <div className="base-card-summary">
                {Object.entries(catalog.counts).filter(([key]) => key !== 'total').map(([key, value]) =>
                  <span key={key}><strong>{value}</strong>{CATEGORY_LABELS[key as BaseCardCategory]}</span>)}
              </div>
              <label className="base-card-search">
                <span>Search all SRD cards and equipment</span>
                <input type="search" value={catalogSearch} onChange={(event) => setCatalogSearch(event.target.value)}
                  placeholder="Search names, domains, classes, features, traits or equipment…" />
              </label>
              <div className="base-card-browser-controls">
                <div className="base-card-category-tabs" role="group" aria-label="Base card category">
                  {(['all', 'domain', 'class', 'subclass', 'ancestry', 'community', 'transformation', 'weapon', 'armor', 'item', 'consumable'] as const).map((filter) =>
                    <button key={filter} type="button" className={catalogFilter === filter ? 'active' : ''}
                      onClick={() => setCatalogFilter(filter)}>
                      {filter === 'all' ? 'All' : CATEGORY_LABELS[filter]}
                    </button>)}
                </div>
                {catalogFilter === 'domain' && <label className="base-card-sort">
                  <span>Sort domain cards</span>
                  <select value={catalogSort} onChange={(event) => setCatalogSort(event.target.value as typeof catalogSort)}>
                    <option value="level-asc">Level: low to high</option>
                    <option value="level-desc">Level: high to low</option>
                    <option value="name-asc">Name: A to Z</option>
                    <option value="name-desc">Name: Z to A</option>
                  </select>
                </label>}
              </div>
              <div className="base-card-result-count">{visibleCatalogEntries.length} results</div>
              <div className="base-card-grid">
                {visibleCatalogEntries.map((entry) => {
                  const existingCard = character.inventoryCards.find((card) => card.catalogId === entry.id);
                  const addedLabel = existingCard?.location === 'vault' ? 'In vault' : existingCard?.location === 'trash' ? 'In trash' : 'In inventory';
                  const metadata = entry.category === 'domain'
                    ? [entry.domain, entry.cardType, entry.level ? 'Level ' + entry.level : '', entry.recallCost !== undefined ? 'Recall cost ' + entry.recallCost : ''].filter(Boolean).join(' · ')
                    : (entry.details ?? []).map((detail) => detail.label + ': ' + detail.value).join(' · ');
                  return <article className={'base-card base-card-' + entry.category} key={entry.id}>
                    <div className="base-card-top">
                      <span>{CATEGORY_SINGULAR[entry.category].toUpperCase()}</span>
                      {entry.category === 'subclass' && <b>3 TIERS</b>}
                      {entry.category === 'domain' && <b>LEVEL {entry.level}</b>}
                    </div>
                    <h4>{entry.name}</h4>
                    {metadata && <div className="base-card-meta">{metadata}</div>}
                    {entry.description && !(entry.features?.length && (entry.category === 'weapon' || entry.category === 'armor')) && <p className="base-card-description"><CardText value={entry.description} /></p>}
                    {entry.features?.map((feature, index) => <div className="base-card-feature" key={index}>
                      {feature.name && <strong>{feature.name}</strong>}
                      {feature.text && <p><CardText value={feature.text} /></p>}
                    </div>)}
                    {entry.sections?.map((section) => <div className="base-card-tier" key={section.tier}>
                      <h5>{section.tier}</h5>
                      {section.features.map((feature, index) => <div className="base-card-feature" key={index}>
                        {feature.name && <strong>{feature.name}</strong>}
                        {feature.text && <p><CardText value={feature.text} /></p>}
                      </div>)}
                    </div>)}
                    {entry.source && <div className="base-card-source">{entry.source.book}</div>}
                    <button type="button" className={existingCard ? 'base-card-add added' : 'base-card-add'}
                      disabled={!!existingCard} onClick={() => addBaseCardToInventory(entry)}>
                      {existingCard ? '✓ ' + addedLabel : '+ Add to inventory'}
                    </button>
                  </article>;
                })}
              </div>
              <div className="catalog-attribution">
                <strong>Content attribution</strong>
                <p>{catalog.source.attribution}</p>
                <a href={catalog.source.srdUrl} target="_blank" rel="noreferrer">Daggerheart SRD 2.0</a>
                <span> · </span>
                <a href={catalog.source.dataRepository} target="_blank" rel="noreferrer">Data source</a>
                <span> · </span>
                <a href={catalog.source.licenseUrl} target="_blank" rel="noreferrer">DPCGL 2.0</a>
              </div>
            </>}
          </div>
        ) : (
          <div className="inventory-secondary-view">
            <div className="inventory-view-heading">
              <div>
                <h3>{inventoryView === 'vault' ? 'Card vault' : inventoryView === 'trash' ? 'Trash' : 'My inventory'}</h3>
                <p>{visibleInventoryCards.length} {visibleInventoryCards.length === 1 ? 'card' : 'cards'} shown</p>
              </div>
              {inventoryView === 'trash' && visibleInventoryCards.length > 0 && (
                <ConfirmButton className="trash-delete-all" armedLabel={`Click again to delete ${visibleInventoryCards.length === 1 ? 'it' : `all ${visibleInventoryCards.length}`}`}
                  armedContent={<><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M10 11v6m4-6v6M6 7l1 14h10l1-14M9 7V4h6v3" /></svg><span>{`Click again to delete ${visibleInventoryCards.length === 1 ? 'it' : `all ${visibleInventoryCards.length}`}`}</span></>}
                  onConfirm={emptyTrash}>
                  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M10 11v6m4-6v6M6 7l1 14h10l1-14M9 7V4h6v3" /></svg>
                  <span>Delete all</span>
                </ConfirmButton>
              )}
            </div>
            {visibleInventoryCards.length === 0 ? (
              <div className="inventory-empty">
                <div className="inventory-empty-mark">{inventoryView === 'trash' ? '⌫' : inventoryView === 'vault' ? '▣' : '✦'}</div>
                <h3>{inventoryView === 'trash' ? 'Trash is empty' : inventoryView === 'vault' ? 'Your vault is empty' : 'Your inventory is empty'}</h3>
                <p>{inventoryView === 'trash'
                  ? 'Cards you delete from your inventory or vault will appear here. You can restore them or permanently remove them.'
                  : inventoryView === 'vault'
                    ? 'Move domain cards and other cards here to keep them without cluttering your active inventory.'
                    : 'Add cards from the card database. Your cards are saved automatically in this browser.'}</p>
                {inventoryView === 'inventory' && <button type="button" className="primary" onClick={() => { setInventoryView('catalog'); setEditingCardId(null); }}>Open card database</button>}
              </div>
            ) : (
              <PinnedDeck cards={visibleInventoryCards} grouped={!!character.inventoryGrouped}
                onGroupedChange={(inventoryGrouped) => update({ inventoryGrouped })}
                onReorder={(orderedIds) => {
                  const shown = new Set(orderedIds);
                  let next = 0;
                  update({ inventoryCards: character.inventoryCards.map((card) => shown.has(card.id)
                    ? character.inventoryCards.find((other) => other.id === orderedIds[next++]) ?? card : card) });
                }}
                typeLabel={cardTypeLabelFor}
                className={(card) => cardClassName(card)}
                renderActions={(card) => {
                  const location = card.location ?? 'inventory';
                  return (
                      <div className="inventory-card-actions">
                        <div className="card-menu-items">
                        {location === 'inventory' && <>
                          <button type="button" className={'inventory-card-action pin' + (card.pinned ? ' active' : '')}
                            aria-pressed={!!card.pinned} aria-label={(card.pinned ? 'Unpin ' : 'Pin ') + card.name + (card.pinned ? ' from the sheet' : ' to the sheet')}
                            title={card.pinned ? 'Unpin from sheet' : 'Pin to sheet'}
                            onClick={() => updateInventoryCard(card.id, { pinned: !card.pinned })}>
                            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 4h6M10 4v5l-3 4h10l-3-4V4M12 13v7" /></svg>
                          </button>
                          <button type="button" className="inventory-card-action edit" aria-label={'Edit ' + card.name} title="Edit card"
                            onClick={() => setEditingCardId(editingCardId === card.id ? null : card.id)}>
                            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.2 3.8c-3.7-3.7-10.1.2-12.2 4.1C6 12.1 4.5 17.2 3 21c3.8-1.5 8.9-3 13.1-5 3.9-2.1 7.8-8.5 4.1-12.2Z" /><path d="M3 21c4.2-4.2 8.8-7.9 14.4-11.2M9.5 14.5l-1-3M13 12l-1-3" /></svg>
                          </button>
                          <button type="button" className="inventory-card-action vault" aria-label={'Move ' + card.name + ' to vault'} title="Move to vault"
                            onClick={() => moveInventoryCard(card.id, 'vault')}>
                            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 4h18v4H3zM5 8v12h14V8M9 12h6" /></svg>
                          </button>
                          <button type="button" className="inventory-card-action delete" aria-label={'Move ' + card.name + ' to trash'} title="Move to trash"
                            onClick={() => moveInventoryCard(card.id, 'trash')}>
                            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M10 11v6m4-6v6M6 7l1 14h10l1-14M9 7V4h6v3" /></svg>
                          </button>
                        </>}
                        {location === 'vault' && <>
                          <button type="button" className="inventory-card-action restore" aria-label={'Move ' + card.name + ' to inventory'} title="Move to inventory"
                            onClick={() => moveInventoryCard(card.id, 'inventory')}>
                            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 12a9 9 0 1 0 3-6.7L3 8m0-5v5h5" /></svg>
                          </button>
                          <button type="button" className="inventory-card-action delete" aria-label={'Move ' + card.name + ' to trash'} title="Move to trash"
                            onClick={() => moveInventoryCard(card.id, 'trash')}>
                            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M10 11v6m4-6v6M6 7l1 14h10l1-14M9 7V4h6v3" /></svg>
                            <span>Delete</span>
                          </button>
                        </>}
                        {location === 'trash' && <>
                          <button type="button" className="inventory-card-action restore" aria-label={'Restore ' + card.name} title="Restore card"
                            onClick={() => restoreInventoryCard(card.id)}>
                            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 12a9 9 0 1 0 3-6.7L3 8m0-5v5h5" /></svg>
                          </button>
                          <ConfirmButton className="inventory-card-action delete-permanent" aria-label={'Permanently delete ' + card.name} title="Delete permanently"
                            armedLabel="Click again to delete" onConfirm={() => permanentlyDeleteInventoryCard(card.id)}>
                            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M10 11v6m4-6v6M6 7l1 14h10l1-14M9 7V4h6v3" /></svg>
                          </ConfirmButton>
                        </>}
                        </div>
                        <button type="button" className={'card-menu-toggle' + (card.pinned ? ' pinned' : '')} aria-label={'Actions for ' + card.name} title="Card actions">
                          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 3h10v18l-5-4-5 4z" /></svg>
                        </button>
                      </div>

                  );
                }}
                renderEditor={(card) => {
                  const location = card.location ?? 'inventory';
                  if (!(editingCardId === card.id && location === 'inventory')) return null;
                  return (
                    <div className="inventory-card-editor">
                        <div className="inventory-card-editor-heading">
                          <strong>Editing card</strong>
                          <button type="button" onClick={() => setEditingCardId(null)}>Done</button>
                        </div>
                        <Field label="Card name" value={card.name} onChange={(value) => updateInventoryCard(card.id, { name: value })} />
                        <Field label="Subtitle / category" value={card.subtitle} onChange={(value) => updateInventoryCard(card.id, { subtitle: value })} />
                        <div className="card-art-editor">
                          <div className="card-art-editor-heading">
                            <span>Card artwork</span>
                            <small>Optional · saved with this character</small>
                          </div>
                          {card.artwork && <div className="card-art-adjust">
                            <ArtDragPreview card={card} onMove={(artX, artY) => updateInventoryCard(card.id, { artX, artY })} onZoom={(artZoom) => updateInventoryCard(card.id, { artZoom })} />
                            <div className="card-art-sliders">
                              <div className="card-art-fit" role="group" aria-label="Artwork fit">
                                <button type="button" className={(card.artFit ?? 'contain') === 'contain' ? 'on' : ''} onClick={() => updateInventoryCard(card.id, { artFit: 'contain' })}>Show whole</button>
                                <button type="button" className={card.artFit === 'cover' ? 'on' : ''} onClick={() => updateInventoryCard(card.id, { artFit: 'cover' })}>Fill frame</button>
                              </div>
                              <p className="card-art-zoom">Zoom <b>{Math.round((card.artZoom ?? 1) * 100)}%</b></p>
                              <button type="button" className="card-art-reset" onClick={() => updateInventoryCard(card.id, { artFit: undefined, artZoom: undefined, artX: undefined, artY: undefined })}>Reset</button>
                              <small>Drag the picture to move it, scroll the mouse wheel over it to zoom. The preview shows how the card looks on the sheet.</small>
                            </div>
                          </div>}
                          <div className="card-art-controls">
                            <label className="card-art-upload">
                              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 16V4m-4 4 4-4 4 4M4 15v5h16v-5" /></svg>
                              {card.artwork ? 'Change artwork' : 'Upload artwork'}
                              <input type="file" accept="image/png,image/jpeg,image/webp,image/gif" onChange={(event) => {
                                const file = event.currentTarget.files?.[0];
                                if (file) void handleCardArtworkUpload(card.id, file);
                                event.currentTarget.value = '';
                              }} />
                            </label>
                            {card.artwork && <button type="button" className="card-art-remove" onClick={() => removeCardArtwork(card.id)}>Remove art</button>}
                          </div>
                          <small className="card-art-help">PNG, JPG, WebP or GIF source · automatically resized and compressed to WebP (max 220 KB per card).</small>
                        </div>
                        
                        {card.kind === 'weapon' && <div className="inventory-card-fields">
                          <Field label="Trait & range" value={card.traitRange} onChange={(value) => updateInventoryCard(card.id, { traitRange: value })} />
                          <Field label="Damage" value={card.damage} onChange={(value) => updateInventoryCard(card.id, { damage: value })} />
                        </div>}
                        {(card.kind === 'item' || card.kind === 'consumable') && <Field label="Quantity" type="number" value={card.quantity}
                          onChange={(value) => updateInventoryCard(card.id, { quantity: value })} />}
                        {!isLoreCard(card) && <Notes label="Description / rules text" value={card.description}
                          onChange={(value) => updateInventoryCard(card.id, { description: value })} rows={4} />}
                        <Notes label="Additional feature / notes" value={card.feature}
                          onChange={(value) => updateInventoryCard(card.id, { feature: value })} rows={2} />
                        {card.catalogDetails?.map((detail, index) => <Field key={detail.label + '-' + index} label={detail.label} value={detail.value}
                          onChange={(value) => updateInventoryCard(card.id, { catalogDetails: card.catalogDetails!.map((item, i) => i === index ? { ...item, value } : item) })} />)}
                        {card.catalogFeatures?.map((feature, index) => <div className="inventory-card-editor-feature" key={index}>
                          <Field label="Feature name" value={feature.name}
                            onChange={(value) => updateCatalogFeature(card, index, { name: value })} />
                          <Notes label="Feature text" value={feature.text}
                            onChange={(value) => updateCatalogFeature(card, index, { text: value })} rows={3} />
                        </div>)}
                        {card.catalogSections?.map((section, sectionIndex) => <div className="inventory-card-editor-section" key={section.tier}>
                          <h5>{section.tier}</h5>
                          {section.features.map((feature, featureIndex) => <div className="inventory-card-editor-feature" key={section.tier + '-' + featureIndex}>
                            <Field label="Feature name" value={feature.name}
                              onChange={(value) => updateCatalogSectionFeature(card, sectionIndex, featureIndex, { name: value })} />
                            <Notes label="Feature text" value={feature.text}
                              onChange={(value) => updateCatalogSectionFeature(card, sectionIndex, featureIndex, { text: value })} rows={3} />
                          </div>)}
                        </div>)}
                        
                      </div>
                  );
                }}
                renderFooter={(card) => {
                  const location = card.location ?? 'inventory';
                  return (
                    <>
                    {location === 'inventory' && (card.kind === 'class' || card.kind === 'subclass') && <div className="equip-row">
                      <button type="button" className={'equip-btn equip-text' + (card.equipped ? ' on' : '')} aria-pressed={!!card.equipped}
                        title={card.equipped ? `Equipped ${card.kind} (click to remove the mark; the sheet keeps its text)` : card.kind === 'class' ? 'Equip as your class: fills the Hope feature and Class feature boxes' : 'Equip as your subclass: adds its abilities to the Class feature box'}
                        onClick={() => card.equipped ? unequipCard(card) : equipLore(card)}>{card.equipped ? `Equipped ${card.kind}` : `Equip ${card.kind}`}</button>
                    </div>}
                    {location === 'inventory' && (card.kind === 'weapon' || card.kind === 'armor') && <div className="equip-row">
                      {card.kind === 'weapon' ? (['primary', 'secondary'] as const).map((slot) => {
                        const on = card.equipped && card.equippedSlot === slot;
                        const label = slot === 'primary' ? 'primary weapon (left hand)' : 'secondary weapon (right hand)';
                        return <button type="button" key={slot} className={'equip-btn equip-icon' + (on ? ' on' : '')} aria-pressed={on}
                          aria-label={(on ? 'Unequip from ' : 'Equip as ') + label}
                          title={on ? 'Equipped as ' + label + ' (click to remove the mark; the sheet keeps its text)' : 'Equip as ' + label}
                          onClick={() => on ? unequipCard(card) : equipWeapon(card, slot)}>
                          <svg viewBox="0 0 24 24" aria-hidden="true" style={slot === 'primary' ? { transform: 'scaleX(-1)' } : undefined}><path d="M8 13V6.5a1.5 1.5 0 0 1 3 0V11M11 11V4.5a1.5 1.5 0 0 1 3 0V11M14 11V5.5a1.5 1.5 0 0 1 3 0V13M17 9.5a1.5 1.5 0 0 1 3 0V14c0 4-3 7-7 7h-1c-2.5 0-4-1-5.5-3L4 14.5a1.5 1.5 0 0 1 2.300-1.900L8 14" /></svg>
                        </button>;
                      }) : (
                        <button type="button" className={'equip-btn equip-icon' + (card.equipped ? ' on' : '')} aria-pressed={card.equipped}
                          aria-label={card.equipped ? 'Unequip this armor' : 'Equip this armor'}
                          title={card.equipped ? 'Equipped armor (click to remove the mark; the sheet keeps its text)' : 'Equip as your armor'}
                          onClick={() => card.equipped ? unequipCard(card) : equipArmor(card)}>
                          <span className="equip-armor-icon" aria-hidden="true" />
                        </button>
                      )}
                    </div>}
                    </>
                  );
                }}
                renderCard={(card, part) => <CardFace card={card} part={part} onAbility={openAbility} onToggleUsed={setAbilityUsed} tokens={{ ctx: tokenCtx, onChange: setCardTokens }} fx={fxHandlers} />} />
            )}
          </div>
        )}
      </aside>
    </div>}
  </main>;
}

function isCharacter(value: unknown): value is Character {
  if (!value || typeof value !== 'object') return false;
  const item = value as Partial<Character>;
  const record = (candidate: unknown): candidate is Record<string, unknown> =>
    !!candidate && typeof candidate === 'object' && !Array.isArray(candidate);
  const weapon = (candidate: unknown): candidate is Weapon =>
    record(candidate) && typeof candidate.name === 'string' &&
    typeof candidate.traitRange === 'string' && typeof candidate.damage === 'string' &&
    typeof candidate.feature === 'string' && typeof candidate.primary === 'boolean' &&
    typeof candidate.secondary === 'boolean';
  const traitNames: Trait[] = ['Agility', 'Strength', 'Finesse', 'Instinct', 'Presence', 'Knowledge'];
  return typeof item.id === 'string' && typeof item.name === 'string' &&
    typeof item.pronouns === 'string' && typeof item.heritage === 'string' &&
    typeof item.classSubclass === 'string' && typeof item.level === 'string' &&
    typeof item.evasion === 'string' && typeof item.armorValue === 'string' &&
    record(item.traits) && traitNames.every((trait) => typeof item.traits?.[trait] === 'string') &&
    (item.traitMarks === undefined || (record(item.traitMarks) && traitNames.every((trait) => typeof item.traitMarks?.[trait] === 'boolean'))) &&
    Array.isArray(item.armorMarks) && item.armorMarks.every((mark) => typeof mark === 'boolean') &&
    Array.isArray(item.proficiency) && item.proficiency.every((mark) => typeof mark === 'boolean') &&
    record(item.thresholds) && typeof item.thresholds.minor === 'string' &&
    typeof item.thresholds.major === 'string' && typeof item.thresholds.severe === 'string' &&
    Array.isArray(item.hp) && item.hp.every((mark) => typeof mark === 'boolean') &&
    (item.hpSlots === undefined || (typeof item.hpSlots === 'number' && Number.isInteger(item.hpSlots))) &&
    (item.levelUp === undefined || (record(item.levelUp) && ['tier2', 'tier3', 'tier4'].every((key) => record(item.levelUp?.[key as keyof LevelUpProgress])))) &&
    (item.journal === undefined || record(item.journal)) &&
    (item.hpSolid === undefined || (Array.isArray(item.hpSolid) && item.hpSolid.every((mark) => typeof mark === 'boolean'))) &&
    Array.isArray(item.stress) && item.stress.every((mark) => typeof mark === 'boolean') &&
    (item.stressSolid === undefined || (Array.isArray(item.stressSolid) && item.stressSolid.every((mark) => typeof mark === 'boolean'))) &&
    Array.isArray(item.hope) && item.hope.every((mark) => typeof mark === 'boolean') &&
    typeof item.hopeFeature === 'string' &&
    Array.isArray(item.experiences) && item.experiences.every((entry) =>
      record(entry) && typeof entry.name === 'string' && typeof entry.modifier === 'string') &&
    record(item.gold) && Array.isArray(item.gold.handfuls) &&
    item.gold.handfuls.every((mark) => typeof mark === 'boolean') &&
    Array.isArray(item.gold.bags) && item.gold.bags.every((mark) => typeof mark === 'boolean') &&
    typeof item.gold.chest === 'boolean' && typeof item.classFeature === 'string' &&
    weapon(item.primaryWeapon) && weapon(item.secondaryWeapon) &&
    record(item.armor) && typeof item.armor.name === 'string' &&
    typeof item.armor.thresholds === 'string' && typeof item.armor.score === 'string' &&
    typeof item.armor.feature === 'string' &&
    Array.isArray(item.inventory) && item.inventory.every((entry) => typeof entry === 'string') &&
    Array.isArray(item.inventoryWeapons) && item.inventoryWeapons.length === 2 &&
    item.inventoryWeapons.every(weapon) &&
    (item.inventoryCards === undefined || (Array.isArray(item.inventoryCards) && item.inventoryCards.every(isInventoryCard)));
}