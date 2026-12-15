import { Fragment, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';

type Trait = 'Agility' | 'Strength' | 'Finesse' | 'Instinct' | 'Presence' | 'Knowledge';
type Weapon = { name: string; traitRange: string; damage: string; feature: string; primary: boolean; secondary: boolean };
type BaseCardCategory = 'domain' | 'class' | 'subclass' | 'ancestry' | 'community' | 'transformation' | 'weapon' | 'armor' | 'item' | 'consumable';
type InventoryCardKind = 'ability' | 'item' | 'weapon' | BaseCardCategory;
type CardFeature = { name: string; text: string };
type CardSection = { tier: string; features: CardFeature[] };
type BaseCardDetail = { label: string; value: string };
type BaseCardSource = { book: string; page?: string };
type LevelUpTierKey = 'tier2' | 'tier3' | 'tier4';
type LevelUpTierProgress = {
  selectedOptions: string[];
  bonusExperienceName: string;
  proficiencyBonusApplied: boolean;
  traitMarksCleared: boolean;
  traitChoices: string[];
  experienceChoices: string[];
  domainCardName: string;
  domainName: string;
  multiclassClass: string;
};
type LevelUpProgress = Record<LevelUpTierKey, LevelUpTierProgress>;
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
type InventoryCardLocation = 'inventory' | 'vault' | 'trash';
type InventoryCard = {
  id: string; kind: InventoryCardKind; location: InventoryCardLocation; name: string; subtitle: string; description: string;
  feature: string; traitRange: string; damage: string; quantity: string; equipped: boolean;
  catalogId?: string; catalogCategory?: BaseCardCategory; catalogFeatures?: CardFeature[];
  catalogSections?: CardSection[]; catalogDetails?: BaseCardDetail[]; catalogSource?: BaseCardSource;
  catalogMeta?: Omit<BaseCardEntry, 'id' | 'category' | 'name' | 'description' | 'features' | 'sections' | 'details' | 'source'>;
  artwork?: string;
};
type Character = {
  id: string; name: string; pronouns: string; heritage: string; classSubclass: string; level: string; evasion: string; armorValue: string;
  traits: Record<Trait, string>; traitMarks: Record<Trait, boolean>; armorMarks: boolean[]; proficiency: boolean[];
  thresholds: { minor: string; major: string; severe: string };
  hp: boolean[]; hpSolid: boolean[]; hpSlots: number; stress: boolean[]; stressSolid: boolean[]; hope: boolean[]; hopeFeature: string;
  experiences: { name: string; modifier: string }[];
  gold: { handfuls: boolean[]; bags: boolean[]; chest: boolean };
  classFeature: string; primaryWeapon: Weapon; secondaryWeapon: Weapon;
  armor: { name: string; thresholds: string; score: string; feature: string };
  inventory: string[]; inventoryWeapons: Weapon[]; inventoryCards: InventoryCard[]; levelUp: LevelUpProgress;
};
type Store = { version: 1; activeId: string; characters: Character[] };

const KEY = 'daggerheart-sheet:v1';
const TRAITS: Trait[] = ['Agility', 'Strength', 'Finesse', 'Instinct', 'Presence', 'Knowledge'];
const CATEGORY_LABELS: Record<BaseCardCategory, string> = {
  domain: 'Domain cards', class: 'Classes', subclass: 'Subclasses', ancestry: 'Ancestries',
  community: 'Communities', transformation: 'Transformations', weapon: 'Weapons',
  armor: 'Armor', item: 'Items', consumable: 'Consumables',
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

const emptyLevelUpTier = (): LevelUpTierProgress => ({
  selectedOptions: [],
  bonusExperienceName: '',
  proficiencyBonusApplied: false,
  traitMarksCleared: false,
  traitChoices: [],
  experienceChoices: [],
  domainCardName: '',
  domainName: '',
  multiclassClass: '',
});

function emptyLevelUpProgress(): LevelUpProgress {
  return { tier2: emptyLevelUpTier(), tier3: emptyLevelUpTier(), tier4: emptyLevelUpTier() };
}

function normalizeLevelUpProgress(value: unknown): LevelUpProgress {
  const source = value && typeof value === 'object' ? value as Partial<LevelUpProgress> : {};
  const normalizeTier = (candidate: unknown): LevelUpTierProgress => {
    const tier = candidate && typeof candidate === 'object' ? candidate as Partial<LevelUpTierProgress> : {};
    return {
      ...emptyLevelUpTier(),
      selectedOptions: Array.isArray(tier.selectedOptions)
        ? tier.selectedOptions.filter((id): id is string => typeof id === 'string').slice(0, 2)
        : [],
      bonusExperienceName: typeof tier.bonusExperienceName === 'string' ? tier.bonusExperienceName : '',
      proficiencyBonusApplied: tier.proficiencyBonusApplied === true,
      traitMarksCleared: tier.traitMarksCleared === true,
      traitChoices: Array.isArray(tier.traitChoices) ? tier.traitChoices.filter((item): item is string => typeof item === 'string').slice(0, 2) : [],
      experienceChoices: Array.isArray(tier.experienceChoices) ? tier.experienceChoices.filter((item): item is string => typeof item === 'string').slice(0, 2) : [],
      domainCardName: typeof tier.domainCardName === 'string' ? tier.domainCardName : '',
      domainName: typeof tier.domainName === 'string' ? tier.domainName : '',
      multiclassClass: typeof tier.multiclassClass === 'string' ? tier.multiclassClass : '',
    };
  };
  return {
    tier2: normalizeTier(source.tier2),
    tier3: normalizeTier(source.tier3),
    tier4: normalizeTier(source.tier4),
  };
}

type LevelUpOption = { id: string; text: string; note?: string };
type LevelUpTierDefinition = {
  key: LevelUpTierKey;
  label: string;
  levels: string;
  header: string;
  chooseText: string;
  options: LevelUpOption[];
};

const LEVEL_UP_BASE_OPTIONS: LevelUpOption[] = [
  { id: 'traits', text: 'Gain a +1 bonus to two unmarked character traits and mark them.', note: 'Record the two traits you improved.' },
  { id: 'hp', text: 'Permanently gain one Hit Point slot.' },
  { id: 'stress', text: 'Permanently gain one Stress slot.' },
  { id: 'experiences', text: 'Permanently gain a +1 bonus to two Experiences.', note: 'Record the two Experiences that received the bonus.' },
  { id: 'domain-card', text: 'Choose an additional domain card of your level or lower from a domain you have access to.' },
  { id: 'evasion', text: 'Permanently gain a +1 bonus to your Evasion.' },
];

const LEVEL_UP_ADVANCED_OPTIONS: LevelUpOption[] = [
  { id: 'subclass-upgrade', text: 'Take an upgraded subclass card. Then cross out the multiclass option for this tier.' },
  { id: 'proficiency', text: 'Increase your Proficiency by +1.' },
  { id: 'multiclass', text: 'Multiclass: Choose an additional class for your character, then cross out an unused “Take an upgraded subclass card” and the other multiclass option on this sheet.' },
];

const LEVEL_UP_TIERS: LevelUpTierDefinition[] = [
  {
    key: 'tier2',
    label: 'TIER 2',
    levels: 'LEVELS 2–4',
    header: 'At level 2, gain an additional Experience at +2 and gain a +1 bonus to your Proficiency.',
    chooseText: 'Choose two options from the list below and mark them.',
    options: LEVEL_UP_BASE_OPTIONS.map((option) => ({ ...option })),
  },
  {
    key: 'tier3',
    label: 'TIER 3',
    levels: 'LEVELS 5–7',
    header: 'At level 5, gain an additional Experience at +2 and clear all marks on character traits. Then gain a +1 bonus to your Proficiency.',
    chooseText: 'Choose two options from the list below or any from the previous tier and mark them.',
    options: [
      ...LEVEL_UP_BASE_OPTIONS.map((option) => ({ ...option, text: option.id === 'domain-card' ? 'Choose an additional domain card of your level or lower from a domain you have access to (up to level 7).' : option.text })),
      ...LEVEL_UP_ADVANCED_OPTIONS.map((option) => ({ ...option })),
    ],
  },
  {
    key: 'tier4',
    label: 'TIER 4',
    levels: 'LEVELS 8–10',
    header: 'At level 8, gain an additional Experience at +2 and clear all marks on character traits. Then gain a +1 bonus to your Proficiency.',
    chooseText: 'Choose two options from the list below or any from the previous tier and mark them.',
    options: [
      ...LEVEL_UP_BASE_OPTIONS.map((option) => ({ ...option })),
      ...LEVEL_UP_ADVANCED_OPTIONS.map((option) => ({ ...option })),
    ],
  },
];


function createInventoryCard(kind: InventoryCardKind, overrides: Partial<InventoryCard> = {}): InventoryCard {
  const defaults: Record<InventoryCardKind, string> = {
    ability: 'New ability', item: 'New item', weapon: 'New weapon',
    domain: 'Domain card', class: 'Class', subclass: 'Subclass', ancestry: 'Ancestry', community: 'Community',
    transformation: 'Transformation', armor: 'Armor', consumable: 'Consumable',
  };
  return {
    id: crypto.randomUUID(), kind, location: 'inventory', name: defaults[kind], subtitle: '', description: '',
    feature: '', traitRange: '', damage: '', quantity: '1', equipped: false, ...overrides,
  };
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
    description: entry.description ?? '',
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

function isInventoryCard(value: unknown): value is InventoryCard {
  if (!value || typeof value !== 'object') return false;
  const card = value as Partial<InventoryCard>;
  const validKind = ['ability', 'item', 'weapon', 'domain', 'class', 'subclass', 'ancestry', 'community', 'transformation', 'armor', 'consumable'].includes(String(card.kind));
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
    ? character.inventoryCards.filter(isInventoryCard).map((card) => ({
        ...card,
        location: card.location ?? 'inventory',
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
    armorMarks: Array(12).fill(false), proficiency: Array(6).fill(false),
    thresholds: { minor: '', major: '', severe: '' },
    hp: Array(12).fill(false), hpSolid: Array(12).fill(false), hpSlots: 12,
    stress: Array(12).fill(false), stressSolid: Array(12).fill(false), hope: Array(6).fill(false),
    hopeFeature: '', experiences: Array.from({ length: 5 }, () => ({ name: '', modifier: '' })),
    gold: { handfuls: Array(10).fill(false), bags: Array(10).fill(false), chest: false }, classFeature: '',
    primaryWeapon: emptyWeapon(), secondaryWeapon: emptyWeapon(),
    armor: { name: '', thresholds: '', score: '', feature: '' },
    inventory: Array(5).fill(''), inventoryWeapons: [emptyWeapon(), emptyWeapon()], inventoryCards: [], levelUp: emptyLevelUpProgress(),
  };
}

function freshStore(): Store {
  const character = newCharacter();
  return { version: 1, activeId: character.id, characters: [character] };
}

function loadStore(): Store {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return freshStore();
    const parsed = JSON.parse(raw) as Partial<Store>;
    if (parsed.version !== 1 || !Array.isArray(parsed.characters) || !parsed.characters.length) return freshStore();
    const characters = parsed.characters.filter(isCharacter).map((item) => ({
      ...item,
      inventoryCards: migrateInventoryCards(item),
      traitMarks: Object.fromEntries(TRAITS.map((trait) => [trait, item.traitMarks?.[trait] ?? false])) as Record<Trait, boolean>,
      armorMarks: Array.from({ length: 12 }, (_, index) => item.armorMarks[index] ?? false),
      hp: Array.from({ length: 12 }, (_, index) => item.hp[index] ?? false),
      hpSolid: Array.from({ length: 12 }, (_, index) => item.hpSolid?.[index] ?? false),
      hpSlots: 12,
      stress: Array.from({ length: 12 }, (_, index) => item.stress[index] ?? false),
      stressSolid: Array.from({ length: 12 }, (_, index) => item.stressSolid?.[index] ?? false),
      levelUp: normalizeLevelUpProgress(item.levelUp),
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

function Notes({ label, value, onChange, rows = 3 }: {
  label: string; value: string; onChange: (value: string) => void; rows?: number;
}) {
  return <label className="field notes"><span>{label}</span>
    <textarea rows={rows} value={value} onChange={(event) => onChange(event.target.value)} /></label>;
}

function Track({ label, values, onChange, shape = 'square' }: {
  label: string; values: boolean[]; onChange: (values: boolean[]) => void; shape?: string;
}) {
  const toggle = (index: number) => onChange(values.map((value, i) => i === index ? !value : value));
  return <div className={`track-wrap ${shape === 'shield' ? 'track-wrap-shields' : ''}`}>
    <div className="track-title"><span>{label}</span></div>
    <div className={`track track-${shape}`}>{values.map((marked, i) =>
      <button key={i} type="button" className={marked ? 'marked' : ''} aria-pressed={marked}
        aria-label={`${label} ${i + 1}`} onClick={() => toggle(i)}>
        {shape === 'shield' && <svg viewBox="0 0 24 28" aria-hidden="true">
          <path className="shield-shape" d="M12 1.5 21.5 5v8.2c0 6-4.1 10.4-9.5 13.3C6.6 23.6 2.5 19.2 2.5 13.2V5L12 1.5Z" />
          <path className="shield-detail" d="M12 5v16.7M5.4 8.2 12 10.5l6.6-2.3" />
        </svg>}
        {shape === 'hand' && <svg viewBox="0 0 32 32" aria-hidden="true">
          <path d="M8.1 15.2 5.8 12.8a2.1 2.1 0 0 0-3 3l7.7 10.1c.8 1 2 1.6 3.3 1.6h7.1c1.8 0 3.4-1.2 3.9-2.9l3.4-9.8a2 2 0 0 0-3.8-1.3l-1.3 3.2V5.5a2 2 0 0 0-4 0v10.2-12a2 2 0 0 0-4 0v11.8-9.1a2 2 0 0 0-4 0v11l-1-2.2Z" />
          <circle cx="23.5" cy="6.7" r="5" />
          <path d="M23.5 3.8v5.8m-2-4.4h3.3" />
        </svg>}
        {shape === 'bag' && <svg viewBox="0 0 32 32" aria-hidden="true">
          <path d="M10 8.5c1.8 2.2 10.2 2.2 12 0l-1.2-4.2H11.2L10 8.5Z" />
          <path d="M10 8.5c-1.8 3.4-4.2 7-4.2 13.3 0 5.1 4.3 7.7 10.2 7.7s10.2-2.6 10.2-7.7c0-6.3-2.4-9.9-4.2-13.3-2.9 2-9.1 2-12 0Z" />
          <path d="M11 9.2 16 14l5-4.8M16 14v14" />
        </svg>}
      </button>)}</div>
  </div>;
}

function ResourceTrack({ label, values, solid, onChange, onSolidChange }: {
  label: string;
  values: boolean[];
  solid: boolean[];
  onChange: (values: boolean[]) => void;
  onSolidChange: (values: boolean[]) => void;
}) {
  const visibleSlots = values.length;
  const toggleMark = (index: number) =>
    onChange(values.map((value, i) => i === index ? !value : value));
  const toggleOutline = (index: number) =>
    onSolidChange(solid.map((value, i) => i === index ? !value : value));

  return <div className="resource-track-row">
    <div className="resource-track-label">{label && <span>{label}</span>}</div>
    <div
      className="resource-track-cells"
      style={{ gridTemplateColumns: `repeat(${visibleSlots}, minmax(0, 1fr))` }}
    >
      {Array.from({ length: visibleSlots }, (_, index) => {
        const marked = values[index] ?? false;
        const solidOutline = solid[index] ?? false;
        return <button
          key={index}
          type="button"
          className={`resource-cell ${marked ? 'marked' : ''} ${solidOutline ? 'solid-outline' : 'dotted-outline'}`}
          aria-pressed={marked}
          aria-label={`${label} box ${index + 1}. Left click to mark; right click to toggle solid outline.`}
          title="Left-click to mark. Right-click to switch dotted/solid outline."
          onClick={() => toggleMark(index)}
          onContextMenu={(event) => { event.preventDefault(); toggleOutline(index); }}
        />;
      })}
    </div>
  </div>;
}

function StatWidget({ label, value, onChange, kind }: {
  label: string; value: string; onChange: (value: string) => void; kind: 'evasion' | 'armor';
}) {
  return <div className={`stat-widget stat-${kind}`}>
    <div className="stat-art">
      <svg viewBox="0 0 100 94" role="img" aria-label={kind === 'evasion' ? 'Evasion symbol' : 'Armor shield'}>
        {kind === 'evasion' ? <>
          <path d="M50 5C26 5 9 23 9 46v24l9 10v8h64v-8l9-10V46C91 23 74 5 50 5Z" />
          <path d="M50 13C31 13 17 28 17 47v21l8 8h50l8-8V47C83 28 69 13 50 13Z" />
          <path d="M24 30c7-9 16-13 26-13s19 4 26 13" />
        </> : <>
          <path d="M50 4 91 20 84 62c-5 17-17 26-34 31C33 88 21 79 16 62L9 20 50 4Z" />
          <path d="M50 13 82 25 76 60c-4 12-13 20-26 26-13-6-22-14-26-26l-6-35 32-12Z" />
          <path d="M50 17v64M23 33l27 9 27-9" />
        </>}
      </svg>
      <input aria-label={label} value={value} onChange={(event) => onChange(event.target.value)} />
    </div>
    <span className="stat-ribbon">{label}</span>
  </div>;
}

function DamageThresholds({ thresholds, onChange }: {
  thresholds: Character['thresholds'];
  onChange: (key: keyof Character['thresholds'], value: string) => void;
}) {
  const levels = [
    { key: 'minor' as const, title: <>MINOR<br />DAMAGE</>, instruction: 'Mark 1 HP' },
    { key: 'major' as const, title: <>MAJOR<br />DAMAGE</>, instruction: 'Mark 2 HP' },
    { key: 'severe' as const, title: <>SEVERE<br />DAMAGE</>, instruction: 'Mark 3 HP' },
  ];
  return <div className="damage-thresholds">
    <p className="damage-hint">Add your current level to your damage thresholds.</p>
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
                aria-label={`${index === 0 ? 'Major' : 'Severe'} damage threshold`}
                value={thresholds[index === 0 ? 'major' : 'severe']}
                onChange={(event) => onChange(index === 0 ? 'major' : 'severe', event.target.value.replace(/\D/g, ''))} />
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
    <Field label="Feature" value={weapon.feature} onChange={(v) => edit('feature', v)} />
  </div>;
}

export default function App() {
  const [store, setStore] = useState<Store>(() => loadStore());
  const [saveState, setSaveState] = useState<'saved' | 'saving' | 'error'>('saved');
  const [tab, setTab] = useState<'core' | 'gear'>('core');
  const [levelUpOpen, setLevelUpOpen] = useState(false);
  const [inventoryOpen, setInventoryOpen] = useState(false);
  const [inventoryView, setInventoryView] = useState<'inventory' | 'catalog' | 'vault' | 'trash'>('inventory');
  const [editingCardId, setEditingCardId] = useState<string | null>(null);
  const [customCardMenuOpen, setCustomCardMenuOpen] = useState(false);
  const [inventoryFilter, setInventoryFilter] = useState<'all' | InventoryCardKind>('all');
  const [catalogFilter, setCatalogFilter] = useState<'all' | BaseCardCategory>('all');
  const [catalogSort, setCatalogSort] = useState<'level-asc' | 'level-desc' | 'name-asc' | 'name-desc'>('level-asc');
  const [catalogSearch, setCatalogSearch] = useState('');
  const [catalogData, setCatalogData] = useState<BaseCardCatalog | null>(null);
  const [catalogLoading, setCatalogLoading] = useState(false);
  const [catalogError, setCatalogError] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);
  const character = useMemo(() => store.characters.find((item) => item.id === store.activeId) ?? store.characters[0], [store]);
  const inventoryCounts = useMemo(() => ({
    inventory: character.inventoryCards.filter((card) => (card.location ?? 'inventory') === 'inventory').length,
    vault: character.inventoryCards.filter((card) => card.location === 'vault').length,
    trash: character.inventoryCards.filter((card) => card.location === 'trash').length,
  }), [character.inventoryCards]);
  const visibleInventoryCards = character.inventoryCards.filter((card) =>
    (card.location ?? 'inventory') === inventoryView &&
    (inventoryFilter === 'all' || card.kind === inventoryFilter));
  const visibleCatalogEntries = useMemo(() => {
    if (!catalogData) return [];
    const query = catalogSearch.trim().toLowerCase();
    const filtered = catalogData.entries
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
  }, [catalogData, catalogFilter, catalogSearch, catalogSort]);

  useEffect(() => {
    setSaveState('saving');
    const timer = window.setTimeout(() => {
      try { localStorage.setItem(KEY, JSON.stringify(store)); setSaveState('saved'); }
      catch (error) { console.error(error); setSaveState('error'); }
    }, 250);
    return () => window.clearTimeout(timer);
  }, [store]);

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
  const update = (patch: Partial<Character>) => setStore((current) => ({
    ...current, characters: current.characters.map((item) => item.id === current.activeId ? { ...item, ...patch } : item),
  }));
  const updateLevelUpTier = (tier: LevelUpTierKey, patch: Partial<LevelUpTierProgress>) => {
    const progress = character.levelUp ?? emptyLevelUpProgress();
    update({ levelUp: { ...progress, [tier]: { ...progress[tier], ...patch } } });
  };
  const levelUpOptionCrossedOut = (tier: LevelUpTierKey, optionId: string) => {
    const own = character.levelUp[tier];
    if (optionId === 'multiclass' && own.selectedOptions.includes('subclass-upgrade')) return true;
    if (optionId === 'subclass-upgrade' && own.selectedOptions.includes('multiclass')) return true;
    if (optionId === 'multiclass' && (tier === 'tier3' || tier === 'tier4')) {
      const otherTier = tier === 'tier3' ? 'tier4' : 'tier3';
      return character.levelUp[otherTier].selectedOptions.includes('multiclass');
    }
    return false;
  };
  const toggleLevelUpOption = (tier: LevelUpTierKey, optionId: string) => {
    const progress = character.levelUp[tier];
    const selected = progress.selectedOptions.includes(optionId);
    if (!selected && (progress.selectedOptions.length >= 2 || levelUpOptionCrossedOut(tier, optionId))) return;
    const nextOptions = selected
      ? progress.selectedOptions.filter((id) => id !== optionId)
      : [...progress.selectedOptions, optionId];
    const nextLevelUp: LevelUpProgress = {
      ...character.levelUp,
      [tier]: { ...progress, selectedOptions: nextOptions },
    };
    if (optionId === 'multiclass' && !selected) {
      const otherTier = tier === 'tier3' ? 'tier4' : tier === 'tier4' ? 'tier3' : null;
      if (otherTier) {
        nextLevelUp[otherTier] = {
          ...nextLevelUp[otherTier],
          selectedOptions: nextLevelUp[otherTier].selectedOptions.filter((id) => id !== 'multiclass'),
        };
      }
    }
    update({ levelUp: nextLevelUp });
  };
  const clearTraitMarksForTier = (tier: LevelUpTierKey) => {
    update({
      traitMarks: Object.fromEntries(TRAITS.map((trait) => [trait, false])) as Record<Trait, boolean>,
      levelUp: {
        ...character.levelUp,
        [tier]: { ...character.levelUp[tier], traitMarksCleared: true },
      },
    });
  };
  const updateTrait = (trait: Trait, value: string) => update({ traits: { ...character.traits, [trait]: value } });
  const toggleTraitMark = (trait: Trait) => update({ traitMarks: { ...character.traitMarks, [trait]: !character.traitMarks[trait] } });
  const updateWeapon = (key: 'primaryWeapon' | 'secondaryWeapon', value: Weapon) =>
    update(key === 'primaryWeapon' ? { primaryWeapon: value } : { secondaryWeapon: value });
  const addBaseCardToInventory = (entry: BaseCardEntry) => {
    if (character.inventoryCards.some((card) => card.catalogId === entry.id)) return;
    update({ inventoryCards: [...character.inventoryCards, inventoryCardFromBase(entry)] });
  };
  const addCustomCard = (kind: 'item' | 'domain' | 'consumable' | 'weapon' | 'armor') => {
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
      window.alert(error instanceof Error ? error.message : 'Could not add card artwork.');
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
  const updateInventoryCard = (id: string, patch: Partial<InventoryCard>) =>
    update({ inventoryCards: character.inventoryCards.map((card) => card.id === id ? { ...card, ...patch } : card) });
  const moveInventoryCard = (id: string, location: InventoryCardLocation) => {
    update({ inventoryCards: character.inventoryCards.map((card) => card.id === id ? { ...card, location } : card) });
    setEditingCardId(null);
  };
  const restoreInventoryCard = (id: string) => moveInventoryCard(id, 'inventory');
  const permanentlyDeleteInventoryCard = (id: string) => {
    const card = character.inventoryCards.find((item) => item.id === id);
    if (!card || !window.confirm(`Permanently delete “${card.name}”? This cannot be undone.`)) return;
    update({ inventoryCards: character.inventoryCards.filter((item) => item.id !== id) });
  };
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
    if (store.characters.length === 1) { window.alert('Keep at least one character.'); return; }
    if (!window.confirm(`Delete ${character.name} from this browser?`)) return;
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
        hpSolid: Array.from({ length: 12 }, (_, index) => item.hpSolid?.[index] ?? false),
        hpSlots: 12,
        stress: Array.from({ length: 12 }, (_, index) => item.stress[index] ?? false),
        stressSolid: Array.from({ length: 12 }, (_, index) => item.stressSolid?.[index] ?? false),
        levelUp: normalizeLevelUpProgress(item.levelUp),
        traitMarks: Object.fromEntries(TRAITS.map((trait) => [trait, item.traitMarks?.[trait] ?? false])) as Record<Trait, boolean>,
        gold: {
          ...item.gold,
          handfuls: Array.from({ length: 10 }, (_, index) => item.gold.handfuls[index] ?? false),
          bags: Array.from({ length: 10 }, (_, index) => item.gold.bags[index] ?? false),
        },
      }));
      setStore((current) => ({ ...current, activeId: copies[0].id, characters: [...current.characters, ...copies] }));
      window.alert(`Imported ${copies.length} character(s).`);
    } catch (error) { window.alert(error instanceof Error ? error.message : 'Import failed.'); }
    finally { if (fileRef.current) fileRef.current.value = ''; }
  };

  return <main className="app">
    <header className="topbar">
      <div className="brand"><div className="brand-icon">D</div><div><small>LOCAL CHARACTER VAULT</small>
        <h1>Daggerheart <span>Sheet</span></h1></div></div>
      <div className="actions">
        <span className={`save-state ${saveState}`}><i />{saveState === 'saved' ? 'Saved locally' : saveState === 'saving' ? 'Saving…' : 'Save failed'}</span>
        <button onClick={() => downloadJson(`${safeFilename(character.name)}.json`, { format: 'daggerheart-character', version: 1, character })}>Export character</button>
        <button onClick={() => downloadJson('daggerheart-library.json', store)}>Export library</button>
        <button className="primary" onClick={() => fileRef.current?.click()}>Import JSON</button>
        <input ref={fileRef} hidden type="file" accept=".json,application/json" onChange={(e) => void importFile(e.target.files?.[0])} />
      </div>
    </header>

    <div className="character-bar">
      <label className="picker"><span>CURRENT CHARACTER</span>
        <select value={character.id} onChange={(e) => setStore({ ...store, activeId: e.target.value })}>
          {store.characters.map((item) => <option value={item.id} key={item.id}>{item.name || 'Unnamed character'}</option>)}
        </select>
      </label>
      <div className="character-actions">
        <button type="button" className="inventory-trigger" onClick={() => setInventoryOpen(true)} aria-label="Open inventory">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5.5h16v13H4zM7 3h10v2.5H7zM7.5 9h9M7.5 12.5h9M7.5 16h5" /></svg>
          <span>Inventory</span><small>{character.inventoryCards.length}</small>
        </button>
        <div className="actions">
          <button className="primary" onClick={addCharacter}>＋ New character</button>
          <button onClick={duplicateCharacter}>Duplicate</button>
          <button className="danger" onClick={deleteCharacter}>Delete</button>
        </div>
      </div>
    </div>

    <nav className="mobile-tabs" aria-label="Character sheet pages">
      <button className={tab === 'core' ? 'active' : ''} onClick={() => setTab('core')}>Core sheet</button>
      <button className={tab === 'gear' ? 'active' : ''} onClick={() => setTab('gear')}>Equipment</button>
    </nav>

    <div className={`sheet ${levelUpOpen ? 'mobile-hide' : ''}`}>
      <div className="identity">
        <div className="identity-grid">
          <Field label="Name" value={character.name} onChange={(v) => update({ name: v })} />
          <Field label="Pronouns" value={character.pronouns} onChange={(v) => update({ pronouns: v })} />
          <Field label="Heritage" value={character.heritage} onChange={(v) => update({ heritage: v })} />
          <Field label="Class & subclass" value={character.classSubclass} onChange={(v) => update({ classSubclass: v })} />
        </div>
        <div className="level-field-with-action">
          <Field label="Level" value={character.level} type="number" onChange={(v) => update({ level: v })} className="level" />
          <button type="button" className="level-up-launch" onClick={() => setLevelUpOpen(true)} aria-label="Open level-up options" title="Level up">+</button>
        </div>
      </div>

      <div className="character-overview">
        <div className="overview-defenses">
          <div className="defenses">
            <StatWidget label="Evasion" value={character.evasion} onChange={(v) => update({ evasion: v })} kind="evasion" />
            <StatWidget label="Armor" value={character.armorValue} onChange={(v) => update({ armorValue: v })} kind="armor" />
            <Track label="Armor marks" values={character.armorMarks} onChange={(v) => update({ armorMarks: v })} shape="shield" />
          </div>
        </div>
        <Section title="Traits">
          <div className="traits">
            {TRAITS.map((trait) => <div className="trait" key={trait}>
              <div className="trait-banner">
                <span>{trait.toUpperCase()}</span>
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
                <svg viewBox="0 0 100 86" aria-hidden="true">
                  <path className="trait-emblem-outer" d="M7 5H93V58L50 81 7 58Z" />
                  <path className="trait-emblem-inner" d="M14 11H86V54L50 73 14 54Z" />
                </svg>
                <input aria-label={`${trait} modifier`} value={character.traits[trait]} onChange={(event) => updateTrait(trait, event.target.value)} />
              </div>
              <div className="trait-moves">
                {MOVES[trait].split(' · ').map((move) => <span key={move}>{move}</span>)}
              </div>
            </div>)}
          </div>
        </Section>
      </div>

      <div className="columns">
        <div className={`column ${tab === 'gear' ? 'mobile-hide' : ''}`}>
          <Section title="Damage & health">
            <DamageThresholds thresholds={character.thresholds}
              onChange={(key, value) => update({ thresholds: { ...character.thresholds, [key]: value } })} />
            <ResourceTrack
              label="HEALTH"
              values={character.hp}
              solid={character.hpSolid}
              onChange={(v) => update({ hp: v })}
              onSolidChange={(v) => update({ hpSolid: v })}
            />
            <ResourceTrack
              label="STRESS"
              values={character.stress}
              solid={character.stressSolid}
              onChange={(v) => update({ stress: v })}
              onSolidChange={(v) => update({ stressSolid: v })}
            />
          </Section>
          <Section title="Hope">
            <div className="hope-content">
              <div className="hope-marks">
                <div className="hope-label">HOPE</div>
                <Track label="" values={character.hope} onChange={(v) => update({ hope: v })} shape="diamond" />
              </div>
              <div className="hope-feature">
                <Notes label="Hope feature" value={character.hopeFeature} onChange={(v) => update({ hopeFeature: v })} rows={2} />
              </div>
            </div>
          </Section>
          <Section title="Experience"><div className="experience-list">
            {character.experiences.map((item, i) => <div className="experience-row" key={i}>
              <Field label={`Experience ${i + 1}`} value={item.name} onChange={(v) => update({ experiences: character.experiences.map((x, n) => n === i ? { ...x, name: v } : x) })} />
              <Field label="Modifier" value={item.modifier} onChange={(v) => update({ experiences: character.experiences.map((x, n) => n === i ? { ...x, modifier: v } : x) })} />
            </div>)}</div></Section>
          <Section title="Gold">
            <div className="gold-tracks">
              <Track label="Handfuls of gold" values={character.gold.handfuls} onChange={(v) => update({ gold: { ...character.gold, handfuls: v } })} shape="hand" />
              <Track label="Bags of gold" values={character.gold.bags} onChange={(v) => update({ gold: { ...character.gold, bags: v } })} shape="bag" />
              <div className="gold-chest">
                <span>Chest of gold</span>
                <button type="button" className={character.gold.chest ? 'gold-token marked' : 'gold-token'}
                  aria-pressed={character.gold.chest} aria-label="Chest of gold"
                  onClick={() => update({ gold: { ...character.gold, chest: !character.gold.chest } })}>
                  <svg viewBox="0 0 40 34" aria-hidden="true">
                    <path d="M4 13h32v17H4zM3 10h34v6H3zM8 10V6h24v4M16 17h8v6h-8zM8 16v12m24-12v12" />
                    <path d="M4 13 9 17h22l5-4M20 4v4" />
                  </svg>
                </button>
              </div>
            </div>
          </Section>
          <Section title="Class feature"><Notes label="Class feature notes" value={character.classFeature} onChange={(v) => update({ classFeature: v })} rows={6} /></Section>
        </div>

        <div className={`column ${tab === 'core' ? 'mobile-hide' : ''}`}>
          <Section title="Active weapons">
            <Track label="Weapon proficiency" values={character.proficiency} onChange={(v) => update({ proficiency: v })} shape="circle" />
            <WeaponEditor title="Primary weapon" weapon={character.primaryWeapon} onChange={(v) => updateWeapon('primaryWeapon', v)} />
            <WeaponEditor title="Secondary weapon" weapon={character.secondaryWeapon} onChange={(v) => updateWeapon('secondaryWeapon', v)} />
          </Section>
          <Section title="Active armor">
            <div className="armor-fields">
              <Field label="Name" value={character.armor.name} onChange={(v) => update({ armor: { ...character.armor, name: v } })} />
              <Field label="Base thresholds" value={character.armor.thresholds} onChange={(v) => update({ armor: { ...character.armor, thresholds: v } })} />
              <Field label="Base score" value={character.armor.score} onChange={(v) => update({ armor: { ...character.armor, score: v } })} />
            </div>
            <Field label="Feature" value={character.armor.feature} onChange={(v) => update({ armor: { ...character.armor, feature: v } })} />
          </Section>

        </div>
      </div>
    </div>

    {levelUpOpen && <div className="level-up-page">
      <header className="level-up-page-header">
        <div>
          <span>CHARACTER PROGRESSION</span>
          <h2>Level Up</h2>
          <p>Record the benefits and choose two advancements at each tier. Your selections are saved with this character.</p>
        </div>
        <div className="level-up-header-actions">
          <div className="level-up-current-level">CURRENT LEVEL <strong>{character.level || '—'}</strong></div>
          <button type="button" className="level-up-close" onClick={() => setLevelUpOpen(false)}>← Back to sheet</button>
        </div>
      </header>

      <div className="level-up-tier-grid">
        {LEVEL_UP_TIERS.map((tier) => {
          const progress = character.levelUp[tier.key];
          const tierFull = progress.selectedOptions.length >= 2;
          return <section className="level-up-tier" key={tier.key}>
            <header className="level-up-tier-header">
              <div className="level-up-tier-ribbon">
                <strong>{tier.label}</strong>
                <span>{tier.levels}</span>
              </div>
              <p>{tier.header}</p>
            </header>

            <div className="level-up-tier-body">
              <div className="level-up-benefits">
                <label className="level-up-experience">
                  <span>ADDITIONAL EXPERIENCE · +2</span>
                  <input
                    value={progress.bonusExperienceName}
                    placeholder="Name the new Experience"
                    onChange={(event) => updateLevelUpTier(tier.key, { bonusExperienceName: event.target.value })}
                  />
                </label>
                <label className="level-up-benefit-check">
                  <input type="checkbox" checked={progress.proficiencyBonusApplied}
                    onChange={(event) => updateLevelUpTier(tier.key, { proficiencyBonusApplied: event.target.checked })} />
                  <span><strong>+1 Proficiency</strong><small>Mark when recorded on your character.</small></span>
                </label>
                {tier.key !== 'tier2' && (
                  <div className="level-up-clear-traits">
                    <div>
                      <strong>Clear all character trait marks</strong>
                      <small>{progress.traitMarksCleared ? 'Trait marks cleared for this tier.' : 'Required at this level.'}</small>
                    </div>
                    <button type="button" disabled={progress.traitMarksCleared}
                      onClick={() => clearTraitMarksForTier(tier.key)}>
                      {progress.traitMarksCleared ? 'Cleared' : 'Clear marks'}
                    </button>
                  </div>
                )}
              </div>

              <div className="level-up-choice-heading">
                <span>{tier.chooseText}</span>
                <strong>{progress.selectedOptions.length}/2</strong>
              </div>

              <div className="level-up-options">
                {tier.options.map((option) => {
                  const selected = progress.selectedOptions.includes(option.id);
                  const crossedOut = levelUpOptionCrossedOut(tier.key, option.id);
                  const blockedByLimit = !selected && tierFull;
                  const disabled = crossedOut || blockedByLimit;
                  return <div className={`level-up-option ${selected ? 'selected' : ''} ${crossedOut ? 'crossed-out' : ''} ${blockedByLimit ? 'limit-reached' : ''}`} key={option.id}>
                    <label className="level-up-option-main">
                      <input type="checkbox" checked={selected} disabled={disabled}
                        onChange={() => toggleLevelUpOption(tier.key, option.id)} />
                      <span className="level-up-option-text">
                        <strong>{option.text}</strong>
                        {option.note && <small>{option.note}</small>}
                      </span>
                    </label>

                    {selected && option.id === 'traits' && (
                      <div className="level-up-option-details">
                        {[0, 1].map((index) => (
                          <label key={index}>
                            <span>Trait {index + 1}</span>
                            <input value={progress.traitChoices[index] ?? ''} placeholder={`Trait ${index + 1} name`}
                              onChange={(event) => {
                                const choices = [...progress.traitChoices];
                                choices[index] = event.target.value;
                                updateLevelUpTier(tier.key, { traitChoices: choices.slice(0, 2) });
                              }} />
                          </label>
                        ))}
                      </div>
                    )}

                    {selected && option.id === 'experiences' && (
                      <div className="level-up-option-details">
                        {[0, 1].map((index) => (
                          <label key={index}>
                            <span>Experience {index + 1}</span>
                            <input value={progress.experienceChoices[index] ?? ''} placeholder="Experience name"
                              onChange={(event) => {
                                const choices = [...progress.experienceChoices];
                                choices[index] = event.target.value;
                                updateLevelUpTier(tier.key, { experienceChoices: choices.slice(0, 2) });
                              }} />
                          </label>
                        ))}
                      </div>
                    )}

                    {selected && option.id === 'domain-card' && (
                      <div className="level-up-option-details">
                        <label><span>Card name</span><input value={progress.domainCardName} placeholder="Domain card"
                          onChange={(event) => updateLevelUpTier(tier.key, { domainCardName: event.target.value })} /></label>
                        <label><span>Domain</span><input value={progress.domainName} placeholder="Domain"
                          onChange={(event) => updateLevelUpTier(tier.key, { domainName: event.target.value })} /></label>
                      </div>
                    )}

                    {selected && option.id === 'multiclass' && (
                      <div className="level-up-option-details">
                        <label><span>Additional class</span><input value={progress.multiclassClass} placeholder="Class name"
                          onChange={(event) => updateLevelUpTier(tier.key, { multiclassClass: event.target.value })} /></label>
                      </div>
                    )}
                    {crossedOut && <span className="level-up-crossed-note">Crossed out by the other subclass / multiclass choice.</span>}
                  </div>;
                })}
              </div>

              <p className="level-up-tier-footer">
                Update your level and adjust your damage thresholds accordingly. Take an additional domain card of your level or lower from a domain you have access to.
              </p>
            </div>
          </section>;
        })}
      </div>
      <p className="level-up-page-note">
        Advancement choices are recorded here; update the related trait, Experience, Proficiency, Evasion, Health, Stress and damage-threshold values on the main sheet as applicable.
      </p>
    </div>}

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
                  ['domain', 'Domain card', '✦'],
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
            {(['all', 'ability', 'item', 'consumable', 'weapon', 'armor', 'ancestry', 'community', 'domain', 'class', 'subclass', 'transformation'] as const).map((filter) =>
              <button key={filter} type="button" className={inventoryFilter === filter ? 'active' : ''}
                onClick={() => setInventoryFilter(filter)}>
                {filter === 'all' ? 'All cards' : filter === 'ability' ? 'Abilities' : CATEGORY_LABELS[filter]}
              </button>)}
          </div>}
        </div>

        {inventoryView === 'catalog' ? (
          <div className="base-card-browser">
            <div className="base-card-browser-heading">
              <div>
                <h3>Card database</h3>
                <p>{catalogData ? catalogData.entries.length + ' records from the Daggerheart SRD 2.0 collection' : 'Loading the Daggerheart card collection…'}</p>
              </div>
            </div>
            {catalogLoading && <div className="inventory-empty"><div className="inventory-empty-mark">✦</div><h3>Loading card database</h3><p>The card collection is bundled with the app and will be cached for offline use after loading.</p></div>}
            {catalogError && <div className="catalog-error"><strong>Could not load card database.</strong><span>{catalogError}</span><button type="button" onClick={() => { setCatalogData(null); setCatalogError(''); }}>Retry</button></div>}
            {catalogData && <>
              <div className="base-card-summary">
                {Object.entries(catalogData.counts).filter(([key]) => key !== 'total').map(([key, value]) =>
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
                      <span>{CATEGORY_LABELS[entry.category].toUpperCase()}</span>
                      {entry.category === 'subclass' && <b>3 TIERS</b>}
                      {entry.category === 'domain' && <b>LEVEL {entry.level}</b>}
                    </div>
                    <h4>{entry.name}</h4>
                    {metadata && <div className="base-card-meta">{metadata}</div>}
                    {entry.description && <p className="base-card-description"><CardText value={entry.description} /></p>}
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
                <p>{catalogData.source.attribution}</p>
                <a href={catalogData.source.srdUrl} target="_blank" rel="noreferrer">Daggerheart SRD 2.0</a>
                <span> · </span>
                <a href={catalogData.source.dataRepository} target="_blank" rel="noreferrer">Data source</a>
                <span> · </span>
                <a href={catalogData.source.licenseUrl} target="_blank" rel="noreferrer">DPCGL 2.0</a>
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
              <div className="inventory-card-grid">
                {visibleInventoryCards.map((card) => {
                  const location = card.location ?? 'inventory';
                  const cardTypeLabel = card.catalogCategory
                    ? CATEGORY_LABELS[card.catalogCategory].toUpperCase()
                    : card.kind === 'ability' ? 'ABILITY' : card.kind === 'item' ? 'ITEM' : CATEGORY_LABELS[card.kind as BaseCardCategory]?.toUpperCase() ?? card.kind.toUpperCase();
                  return <article className={'inventory-card inventory-card-' + card.kind + (card.catalogId ? ' inventory-card-catalog' : '')} key={card.id}>
                    <div className="inventory-card-top">
                      <span className="inventory-card-type">{cardTypeLabel}</span>
                      <div className="inventory-card-actions">
                        {location === 'inventory' && <>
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
                          <button type="button" className="inventory-card-action delete-permanent" aria-label={'Permanently delete ' + card.name} title="Delete permanently"
                            onClick={() => permanentlyDeleteInventoryCard(card.id)}>
                            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M10 11v6m4-6v6M6 7l1 14h10l1-14M9 7V4h6v3" /></svg>
                          </button>
                        </>}
                      </div>
                    </div>

                    {editingCardId === card.id && location === 'inventory' ? (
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
                          {card.artwork && <img className="card-art-preview" src={card.artwork} alt={card.name ? card.name + ' custom artwork' : 'Custom card artwork preview'} />}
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
                        <Notes label="Description / rules text" value={card.description}
                          onChange={(value) => updateInventoryCard(card.id, { description: value })} rows={4} />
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
                        {card.kind === 'weapon' && <label className="inventory-equipped">
                          <input type="checkbox" checked={card.equipped} onChange={(event) => updateInventoryCard(card.id, { equipped: event.target.checked })} />
                          <span>Equipped</span>
                        </label>}
                      </div>
                    ) : (
                      <div className={'inventory-card-content' + (card.artwork ? ' has-custom-artwork' : '')}>
                        {card.artwork ? (
                          <div className="inventory-card-art-frame">
                            <img className="inventory-card-art" src={card.artwork} alt={card.name ? card.name + ' custom artwork' : 'Custom card artwork'} />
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
                        )}
                        {card.catalogDetails?.map((detail, index) => <div className="base-card-detail" key={detail.label + '-' + index}><strong>{detail.label}:</strong> {detail.value}</div>)}
                        {card.description && <p className="base-card-description"><CardText value={card.description} /></p>}
                        {card.catalogMeta?.personalities?.length ? <div className="base-card-tags">{card.catalogMeta.personalities.map((tag) => <span key={tag}>{tag}</span>)}</div> : null}
                        {card.catalogFeatures?.map((feature, index) => <div className="base-card-feature" key={index}>
                          {feature.name && <strong>{feature.name}</strong>}{feature.text && <p><CardText value={feature.text} /></p>}
                        </div>)}
                        {card.catalogSections?.map((section) => <div className="base-card-tier" key={section.tier}>
                          <h5>{section.tier}</h5>
                          {section.features.map((feature, index) => <div className="base-card-feature" key={index}>
                            {feature.name && <strong>{feature.name}</strong>}{feature.text && <p><CardText value={feature.text} /></p>}
                          </div>)}
                        </div>)}
                        {card.kind === 'domain' && card.catalogMeta?.recallCost !== undefined && <div className="base-card-footnote">Recall cost: {card.catalogMeta.recallCost}</div>}
                        {(card.kind === 'weapon' || card.kind === 'item' || card.kind === 'consumable') && (
                          <div className="base-card-detail">
                            {card.kind === 'weapon' && <>{card.traitRange && <span>{card.traitRange} · </span>}{card.damage}</>}
                            {(card.kind === 'item' || card.kind === 'consumable') && 'Quantity: ' + card.quantity}
                          </div>
                        )}
                        {card.feature && <div className="base-card-feature"><p><CardText value={card.feature} /></p></div>}
                        {card.kind === 'weapon' && card.equipped && <div className="base-card-footnote">Equipped</div>}
                        {card.catalogSource && <div className="base-card-source">{card.catalogSource.book}</div>}
                      </div>
                    )}
                  </article>;
                })}
              </div>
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
    (item.levelUp === undefined || (record(item.levelUp) && ['tier2', 'tier3', 'tier4'].every((key) => record(item.levelUp?.[key as LevelUpTierKey])))) &&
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