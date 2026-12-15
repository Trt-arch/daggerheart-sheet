import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';

type Trait = 'Agility' | 'Strength' | 'Finesse' | 'Instinct' | 'Presence' | 'Knowledge';
type Weapon = { name: string; traitRange: string; damage: string; feature: string; primary: boolean; secondary: boolean };
type TierProgress = {
  traits: boolean[]; hp: boolean[]; stress: boolean[]; experiences: boolean[];
  domain: boolean[]; evasion: boolean[]; subclass: boolean[]; proficiency: boolean[]; multiclass: boolean[];
};
type LevelUpProgress = { tier2: TierProgress; tier3: TierProgress; tier4: TierProgress };
type Character = {
  id: string; name: string; pronouns: string; heritage: string; classSubclass: string; level: string; evasion: string; armorValue: string;
  levelUp?: LevelUpProgress;
  traits: Record<Trait, string>; armorMarks: boolean[]; proficiency: boolean[];
  thresholds: { minor: string; major: string; severe: string };
  hp: boolean[]; stress: boolean[]; hope: boolean[]; hopeFeature: string;
  experiences: { name: string; modifier: string }[];
  gold: { handfuls: boolean[]; bags: boolean[]; chest: boolean };
  classFeature: string; primaryWeapon: Weapon; secondaryWeapon: Weapon;
  armor: { name: string; thresholds: string; score: string; feature: string };
  inventory: string[]; inventoryWeapons: Weapon[];
};
type Store = { version: 1; activeId: string; characters: Character[] };

const KEY = 'daggerheart-sheet:v1';
const TRAITS: Trait[] = ['Agility', 'Strength', 'Finesse', 'Instinct', 'Presence', 'Knowledge'];
const MOVES: Record<Trait, string> = {
  Agility: 'Sprint · Leap · Maneuver',
  Strength: 'Lift · Smash · Grapple',
  Finesse: 'Control · Hide · Tinker',
  Instinct: 'Perceive · Sense · Navigate',
  Presence: 'Charm · Perform · Deceive',
  Knowledge: 'Recall · Analyze · Comprehend',
};
const emptyWeapon = (): Weapon => ({ name: '', traitRange: '', damage: '', feature: '', primary: false, secondary: false });

function normalizeTierProgress(value: unknown, tier: 2 | 3 | 4): TierProgress {
  const source = value && typeof value === 'object' ? value as Record<string, unknown> : {};
  const marks = (key: keyof TierProgress, count: number) => {
    const saved = source[key];
    return Array.from({ length: count }, (_, index) => Array.isArray(saved) && saved[index] === true);
  };
  return {
    traits: marks('traits', 3), hp: marks('hp', 2), stress: marks('stress', 2),
    experiences: marks('experiences', 2), domain: marks('domain', 1), evasion: marks('evasion', 1),
    subclass: marks('subclass', tier === 2 ? 0 : 1),
    proficiency: marks('proficiency', tier === 2 ? 0 : 2),
    multiclass: marks('multiclass', tier === 2 ? 0 : 2),
  };
}

function normalizeLevelUpProgress(value: unknown): LevelUpProgress {
  const source = value && typeof value === 'object' ? value as Record<string, unknown> : {};
  return {
    tier2: normalizeTierProgress(source.tier2, 2),
    tier3: normalizeTierProgress(source.tier3, 3),
    tier4: normalizeTierProgress(source.tier4, 4),
  };
}

function newCharacter(name = 'Unnamed character'): Character {
  return {
    id: crypto.randomUUID(), name, pronouns: '', heritage: '', classSubclass: '',
    level: '', evasion: '', armorValue: '', levelUp: normalizeLevelUpProgress(undefined),
    traits: { Agility: '', Strength: '', Finesse: '', Instinct: '', Presence: '', Knowledge: '' },
    armorMarks: Array(12).fill(false), proficiency: Array(6).fill(false),
    thresholds: { minor: '', major: '', severe: '' },
    hp: Array(12).fill(false), stress: Array(12).fill(false), hope: Array(6).fill(false),
    hopeFeature: '', experiences: Array.from({ length: 5 }, () => ({ name: '', modifier: '' })),
    gold: { handfuls: Array(9).fill(false), bags: Array(9).fill(false), chest: false }, classFeature: '',
    primaryWeapon: emptyWeapon(), secondaryWeapon: emptyWeapon(),
    armor: { name: '', thresholds: '', score: '', feature: '' },
    inventory: Array(5).fill(''), inventoryWeapons: [emptyWeapon(), emptyWeapon()],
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
      armorMarks: Array.from({ length: 12 }, (_, index) => item.armorMarks[index] ?? false),
      levelUp: normalizeLevelUpProgress(item.levelUp),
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
    <div className="track-title"><span>{label}</span>
      <small>{values.filter(Boolean).length}/{values.length}</small></div>
    <div className={`track track-${shape}`}>{values.map((marked, i) =>
      <button key={i} type="button" className={marked ? 'marked' : ''} aria-pressed={marked}
        aria-label={`${label} ${i + 1}`} onClick={() => toggle(i)}>
        {shape === 'shield' && <svg viewBox="0 0 24 28" aria-hidden="true">
          <path className="shield-shape" d="M12 1.5 21.5 5v8.2c0 6-4.1 10.4-9.5 13.3C6.6 23.6 2.5 19.2 2.5 13.2V5L12 1.5Z" />
          <path className="shield-detail" d="M12 5v16.7M5.4 8.2 12 10.5l6.6-2.3" />
        </svg>}
      </button>)}</div>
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
      {levels.map((level, index) => <div className="damage-step-group" key={level.key}>
        <div className="damage-step">
          <div className="damage-banner"><strong>{level.title}</strong></div>
          <span className="damage-instruction">{level.instruction}</span>
          <input aria-label={`${level.key} damage threshold`} inputMode="numeric"
            value={thresholds[level.key]} onChange={(event) => onChange(level.key, event.target.value)} />
        </div>
        {index < 2 && <svg className="damage-arrow" viewBox="0 0 26 42" aria-hidden="true">
          <path d="M1 21h13V8l11 13-11 13V21" />
        </svg>}
      </div>)}
    </div>
  </div>;
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return <section className="panel"><h2>{title}</h2>{children}</section>;
}

function LevelUpOptionRow({ label, values, onChange }: {
  label: string; values: boolean[]; onChange: (values: boolean[]) => void;
}) {
  return <div className="level-up-option">
    <div className="level-up-option-checks" role="group" aria-label={label}>
      {values.map((checked, index) => <label className="level-up-check" key={index}>
        <input type="checkbox" checked={checked} aria-label={`${label} ${index + 1}`}
          onChange={(event) => onChange(values.map((value, i) => i === index ? event.target.checked : value))} />
      </label>)}
    </div>
    <p>{label}</p>
  </div>;
}

function LevelUpTier({ tier, intro, domainLimit, progress, onChange }: {
  tier: keyof LevelUpProgress; intro: string; domainLimit: number;
  progress: TierProgress; onChange: (progress: TierProgress) => void;
}) {
  const details = {
    tier2: { number: '2', range: '2–4' },
    tier3: { number: '3', range: '5–7' },
    tier4: { number: '4', range: '8–10' },
  }[tier];
  const options: { key: keyof TierProgress; label: string }[] = [
    { key: 'traits', label: 'Gain a +1 bonus to two unmarked character traits and mark them.' },
    { key: 'hp', label: 'Permanently gain one Hit Point slot.' },
    { key: 'stress', label: 'Permanently gain one Stress slot.' },
    { key: 'experiences', label: 'Permanently gain a +1 bonus to two Experiences.' },
    { key: 'domain', label: `Choose an additional domain card of your level or lower from a domain you have access to (up to level ${domainLimit}).` },
    { key: 'evasion', label: 'Permanently gain a +1 bonus to your Evasion.' },
  ];
  if (tier !== 'tier2') {
    options.push(
      { key: 'subclass', label: 'Take an upgraded subclass card. Then cross out the multiclass option for this tier.' },
      { key: 'proficiency', label: 'Increase your Proficiency by +1.' },
      { key: 'multiclass', label: 'Multiclass: Choose an additional class for your character, then cross out an unused “Take an upgraded subclass card” and the other multiclass option on this sheet.' },
    );
  }

  return <article className={`level-up-tier ${tier}`}>
    <div className="level-up-tier-heading"><h3><strong>TIER {details.number}:</strong> LEVELS {details.range}</h3></div>
    <div className="level-up-tier-intro"><p>{intro}</p></div>
    <p className="level-up-instructions">{tier === 'tier2'
      ? 'Choose two options from the list below and mark them.'
      : 'Choose two options from the list below or any from the previous tier and mark them.'}</p>
    <div className="level-up-options">
      {options.map((option) => <LevelUpOptionRow key={option.key} label={option.label}
        values={progress[option.key]} onChange={(values) => onChange({ ...progress, [option.key]: values })} />)}
    </div>
    <p className="level-up-tier-footer">Update your level and adjust your damage thresholds accordingly. Take an additional domain card of your level or lower from a domain you have access to.</p>
  </article>;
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
  const fileRef = useRef<HTMLInputElement>(null);
  const character = useMemo(() => store.characters.find((item) => item.id === store.activeId) ?? store.characters[0], [store]);

  useEffect(() => {
    setSaveState('saving');
    const timer = window.setTimeout(() => {
      try { localStorage.setItem(KEY, JSON.stringify(store)); setSaveState('saved'); }
      catch (error) { console.error(error); setSaveState('error'); }
    }, 250);
    return () => window.clearTimeout(timer);
  }, [store]);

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
  const updateTrait = (trait: Trait, value: string) => update({ traits: { ...character.traits, [trait]: value } });
  const updateWeapon = (key: 'primaryWeapon' | 'secondaryWeapon', value: Weapon) =>
    update(key === 'primaryWeapon' ? { primaryWeapon: value } : { secondaryWeapon: value });
  const levelUp = normalizeLevelUpProgress(character.levelUp);
  const updateLevelUp = (tier: keyof LevelUpProgress, progress: TierProgress) =>
    update({ levelUp: { ...normalizeLevelUpProgress(character.levelUp), [tier]: progress } });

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
        armorMarks: Array.from({ length: 12 }, (_, index) => item.armorMarks[index] ?? false),
        levelUp: normalizeLevelUpProgress(item.levelUp),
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
      <div className="actions">
        <button className="primary" onClick={addCharacter}>＋ New character</button>
        <button onClick={duplicateCharacter}>Duplicate</button>
        <button className="danger" onClick={deleteCharacter}>Delete</button>
      </div>
    </div>

    <nav className="mobile-tabs"><button className={tab === 'core' ? 'active' : ''} onClick={() => setTab('core')}>Core sheet</button>
      <button className={tab === 'gear' ? 'active' : ''} onClick={() => setTab('gear')}>Equipment</button></nav>

    <div className="sheet">
      <div className="identity">
        <div className="identity-grid">
          <Field label="Name" value={character.name} onChange={(v) => update({ name: v })} />
          <Field label="Pronouns" value={character.pronouns} onChange={(v) => update({ pronouns: v })} />
          <Field label="Heritage" value={character.heritage} onChange={(v) => update({ heritage: v })} />
          <Field label="Class & subclass" value={character.classSubclass} onChange={(v) => update({ classSubclass: v })} />
        </div>
        <Field label="Level" value={character.level} type="number" onChange={(v) => update({ level: v })} className="level" />
      </div>

      <div className="columns">
        <div className={`column ${tab === 'gear' ? 'mobile-hide' : ''}`}>
          <div className="defenses">
            <StatWidget label="Evasion" value={character.evasion} onChange={(v) => update({ evasion: v })} kind="evasion" />
            <StatWidget label="Armor" value={character.armorValue} onChange={(v) => update({ armorValue: v })} kind="armor" />
            <Track label="Armor marks" values={character.armorMarks} onChange={(v) => update({ armorMarks: v })} shape="shield" />
          </div>
          <Section title="Traits"><div className="traits">
            {TRAITS.map((trait) => <div className="trait" key={trait}>
              <span>{trait}</span><input aria-label={trait} value={character.traits[trait]} onChange={(e) => updateTrait(trait, e.target.value)} />
              <small>{MOVES[trait]}</small></div>)}
          </div></Section>
          <Section title="Damage & health">
            <DamageThresholds thresholds={character.thresholds}
              onChange={(key, value) => update({ thresholds: { ...character.thresholds, [key]: value } })} />
            <Track label="Hit points" values={character.hp} onChange={(v) => update({ hp: v })} />
            <Track label="Stress" values={character.stress} onChange={(v) => update({ stress: v })} />
          </Section>
          <Section title="Hope"><Track label="Hope" values={character.hope} onChange={(v) => update({ hope: v })} shape="diamond" />
            <Notes label="Hope feature" value={character.hopeFeature} onChange={(v) => update({ hopeFeature: v })} rows={2} /></Section>
          <Section title="Experience"><div className="experience-list">
            {character.experiences.map((item, i) => <div className="experience-row" key={i}>
              <Field label={`Experience ${i + 1}`} value={item.name} onChange={(v) => update({ experiences: character.experiences.map((x, n) => n === i ? { ...x, name: v } : x) })} />
              <Field label="Modifier" value={item.modifier} onChange={(v) => update({ experiences: character.experiences.map((x, n) => n === i ? { ...x, modifier: v } : x) })} />
            </div>)}</div></Section>
          <Section title="Gold"><div className="gold-tracks">
            <Track label="Handfuls" values={character.gold.handfuls} onChange={(v) => update({ gold: { ...character.gold, handfuls: v } })} shape="circle" />
            <Track label="Bags" values={character.gold.bags} onChange={(v) => update({ gold: { ...character.gold, bags: v } })} shape="bag" />
            <label className="chest-mark"><span>Chest</span><input type="checkbox" checked={character.gold.chest} onChange={(e) => update({ gold: { ...character.gold, chest: e.target.checked } })} /></label>
          </div></Section>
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
          <Section title="Inventory"><div className="inventory-list">
            {character.inventory.map((item, i) => <Field key={i} label={`Item ${i + 1}`} value={item}
              onChange={(v) => update({ inventory: character.inventory.map((x, n) => n === i ? v : x) })} />)}
          </div></Section>
          <Section title="Inventory weapons">
            {character.inventoryWeapons.map((weapon, i) => <WeaponEditor key={i} title={`Inventory weapon ${i + 1}`} weapon={weapon} showFlags
              onChange={(v) => update({ inventoryWeapons: character.inventoryWeapons.map((x, n) => n === i ? v : x) })} />)}
          </Section>
        </div>
      </div>
    </div>

    <section className="level-up-sheet" aria-label="Level-up choices">
      <div className="level-up-sheet-title">
        <span>Character advancement</span>
        <h2>Level up</h2>
        <p>Mark your advancement choices at each tier.</p>
      </div>
      <div className="level-up-grid">
        <LevelUpTier tier="tier2" domainLimit={4} progress={levelUp.tier2} onChange={(v) => updateLevelUp('tier2', v)}
          intro="At level 2, gain an additional Experience at +2 and gain a +1 bonus to your Proficiency." />
        <LevelUpTier tier="tier3" domainLimit={7} progress={levelUp.tier3} onChange={(v) => updateLevelUp('tier3', v)}
          intro="At level 5, gain an additional Experience at +2 and clear all marks on character traits. Then gain a +1 bonus to your Proficiency." />
        <LevelUpTier tier="tier4" domainLimit={10} progress={levelUp.tier4} onChange={(v) => updateLevelUp('tier4', v)}
          intro="At level 8, gain an additional Experience at +2 and clear all marks on character traits. Then gain a +1 bonus to your Proficiency." />
      </div>
    </section>
    <footer><span>Unofficial fan-made character sheet · Not affiliated with Darrington Press or Critical Role.</span>
      <span>Character data stays in this browser unless exported.</span></footer>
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
    Array.isArray(item.armorMarks) && item.armorMarks.every((mark) => typeof mark === 'boolean') &&
    Array.isArray(item.proficiency) && item.proficiency.every((mark) => typeof mark === 'boolean') &&
    record(item.thresholds) && typeof item.thresholds.minor === 'string' &&
    typeof item.thresholds.major === 'string' && typeof item.thresholds.severe === 'string' &&
    Array.isArray(item.hp) && item.hp.every((mark) => typeof mark === 'boolean') &&
    Array.isArray(item.stress) && item.stress.every((mark) => typeof mark === 'boolean') &&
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
    item.inventoryWeapons.every(weapon);
}