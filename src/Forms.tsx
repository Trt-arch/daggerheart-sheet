import { useState } from 'react';
import { BEASTFORMS, beastformById, beastStats, type BeastAction, type Beastform } from './beastforms';
import './forms.css';

type Trait = 'Agility' | 'Strength' | 'Finesse' | 'Instinct' | 'Presence' | 'Knowledge';
const TRAITS: Trait[] = ['Agility', 'Strength', 'Finesse', 'Instinct', 'Presence', 'Knowledge'];

/** A Druid's Beastform: the chosen form, the base form for Legendary / Mythic Beast, the Evolution trait, and whether it is active. */
export type Beast = { formId: string; baseId: string; evolve: Trait | ''; active: boolean; /** Proficiency bonus for the next attack (Rampage, Vicious Maul, Takedown). */ profBonus?: number };
/** What something costs on the sheet. */
export type Cost = { hope?: number; stress?: number; armor?: number };

export const COMPANION_UPGRADES: { id: string; label: string; text: string }[] = [
  { id: 'intelligent', label: 'Intelligent', text: 'A permanent +1 bonus to a Companion Experience of your choice.' },
  { id: 'light', label: 'Light in the Dark', text: 'An additional Hope slot your character can mark.' },
  { id: 'comfort', label: 'Creature Comfort', text: 'Once per rest, give your companion love and attention to gain a Hope or you both clear a Stress.' },
  { id: 'armored', label: 'Armored', text: 'When your companion takes damage, you can mark one of your Armor Slots instead of one of their Stress.' },
  { id: 'vicious', label: 'Vicious', text: 'Increase your companion’s damage die or range by one step (d6 to d8, Close to Far, etc.).' },
  { id: 'resilient', label: 'Resilient', text: 'Your companion gains an additional Stress slot.' },
  { id: 'bonded', label: 'Bonded', text: 'When you mark your last Hit Point, roll a d6 per unmarked companion Stress slot and mark them. On any 6 your companion helps you up: clear your last Hit Point.' },
  { id: 'aware', label: 'Aware', text: 'A permanent +2 bonus to your companion’s Evasion.' },
];

/** A Ranger's companion (Beastbound). `stressBase` and `evasion` are the sheet's starting numbers and can be edited. */
export type Companion = {
  name: string; kind: string; evasion: number; stressBase: number; stressMarked: number;
  exps: { name: string }[]; intelligentIdx: number; viciousWhat: 'die' | 'range'; damageType: 'phy' | 'mag';
  upgrades: Record<string, boolean>;
};

export const newBeast = (): Beast => ({ formId: '', baseId: '', evolve: '', active: false, profBonus: 0 });
export const newCompanion = (): Companion => ({
  name: '', kind: '', evasion: 10, stressBase: 3, stressMarked: 0, exps: [{ name: '' }, { name: '' }], intelligentIdx: 0,
  viciousWhat: 'die', damageType: 'phy', upgrades: {},
});

const RANGES = ['Melee', 'Very Close', 'Close', 'Far', 'Very Far'];
const DICE = [6, 8, 10, 12];

/** What a companion's numbers come to with its level-up options. */
export function companionStats(c: Companion) {
  const up = c.upgrades;
  const dieStep = up.vicious && c.viciousWhat === 'die' ? 1 : 0;
  const rangeStep = up.vicious && c.viciousWhat === 'range' ? 1 : 0;
  return {
    evasion: c.evasion + (up.aware ? 2 : 0),
    slots: Math.max(1, c.stressBase + (up.resilient ? 1 : 0)),
    die: DICE[Math.min(DICE.length - 1, dieStep)],
    range: RANGES[Math.min(RANGES.length - 1, rangeStep)],
    expBonus: (index: number) => 2 + (up.intelligent && c.intelligentIdx === index ? 1 : 0),
  };
}

/** What an active Beastform adds to Evasion and traits, and its attack. */
export function beastEffect(beast: Beast | null | undefined) {
  if (!beast?.active) return null;
  const form = beastformById(beast.formId);
  const stats = beastStats(form, beastformById(beast.baseId));
  if (!stats) return null;
  const traits: Partial<Record<Trait, number>> = { [stats.trait]: stats.traitBonus };
  if (beast.evolve) traits[beast.evolve] = (traits[beast.evolve] ?? 0) + 1;
  return { ...stats, traits, profBonus: beast.profBonus ?? 0 };
}

/** Cleans stored data from a file or an older version. */
export function normalizeBeast(raw: unknown): Beast | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Partial<Beast>;
  return { formId: beastformById(r.formId)?.id ?? '', baseId: beastformById(r.baseId)?.id ?? '', evolve: TRAITS.includes(r.evolve as Trait) ? (r.evolve as Trait) : '', active: r.active === true && !!beastformById(r.formId), profBonus: Math.max(0, Math.min(5, Number(r.profBonus) || 0)) };
}
export function normalizeCompanion(raw: unknown): Companion | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Partial<Companion>, d = newCompanion();
  const num = (v: unknown, fallback: number) => (typeof v === 'number' && Number.isFinite(v) ? v : fallback);
  const upgrades: Record<string, boolean> = {};
  COMPANION_UPGRADES.forEach((u) => { upgrades[u.id] = !!r.upgrades?.[u.id]; });
  return {
    name: typeof r.name === 'string' ? r.name.slice(0, 80) : '', kind: typeof r.kind === 'string' ? r.kind.slice(0, 80) : '',
    evasion: num(r.evasion, d.evasion), stressBase: Math.max(1, Math.min(12, num(r.stressBase, d.stressBase))), stressMarked: Math.max(0, Math.min(13, num(r.stressMarked, 0))),
    exps: [0, 1].map((i) => ({ name: typeof r.exps?.[i]?.name === 'string' ? r.exps[i].name.slice(0, 80) : '' })),
    intelligentIdx: r.intelligentIdx === 1 ? 1 : 0, viciousWhat: r.viciousWhat === 'range' ? 'range' : 'die', damageType: r.damageType === 'mag' ? 'mag' : 'phy', upgrades,
  };
}

export const tierForLevel = (level: number) => (level >= 8 ? 4 : level >= 5 ? 3 : level >= 2 ? 2 : 1);
const signed = (n: number) => (n >= 0 ? '+' : '−') + Math.abs(n);

type Props = {
  beast: Beast | null | undefined; companion: Companion | null | undefined; level: number; spellcastTrait: Trait | '';
  onBeast: (next: Beast | null) => void; onCompanion: (next: Companion | null) => void;
  onBeastAttack: () => void; onCommand: () => void;
  /** Pays a cost on the sheet; false (with a message) when there is not enough Hope, Stress room or Armor. */
  onPay: (cost: Cost, what: string) => boolean;
};

export default function Forms({ beast, companion, level, spellcastTrait, onBeast, onCompanion, onBeastAttack, onCommand, onPay }: Props) {
  const [notes, setNotes] = useState<Record<string, string>>({});
  const tier = tierForLevel(level);
  const form = beastformById(beast?.formId);
  const baseOptions = form?.upgrade ? BEASTFORMS.filter((f) => !f.upgrade && f.tier <= form.upgrade!.maxTier) : [];
  const effect = beastEffect(beast ? { ...beast, active: true } : null);
  const costText = (c: Cost) => [c.hope ? `${c.hope} Hope` : '', c.stress ? `${c.stress} Stress` : '', c.armor ? 'an Armor Slot' : ''].filter(Boolean).join(' + ');
  const actionLabel = (a: BeastAction) => [costText(a) ? (a.hope ? 'spend ' : 'mark ') + costText(a) : '', a.dice ? `roll d${a.dice}` : '', a.prof ? `+${a.prof} Proficiency` : ''].filter(Boolean).join(' · ') || 'use';
  /** Transforming costs a Stress (or 3 Hope with Evolution), plus any extra Stress the form asks for. */
  const transform = (evolve: Trait | '') => {
    if (!beast || !effect) return;
    const cost: Cost = evolve ? { hope: 3, stress: effect.extraStress } : { stress: 1 + effect.extraStress };
    if (!onPay(cost, 'Beastform')) return;
    onBeast({ ...beast, active: true, evolve, profBonus: 0 }); setNotes({});
  };
  const useAction = (a: BeastAction) => {
    if (!beast) return;
    if ((a.hope || a.stress || a.armor) && !onPay({ hope: a.hope, stress: a.stress, armor: a.armor }, a.name)) return;
    const parts: string[] = [];
    if (a.hope || a.stress || a.armor) parts.push(`Paid ${costText(a)}.`);
    if (a.dice) { const r = 1 + Math.floor(Math.random() * a.dice); parts.push(`Rolled d${a.dice}: ${r}${a.name === 'Elusive Prey' ? ` (+${r} Evasion against this attack)` : a.name === 'Pack Hunting' ? ` (add ${r} to damage)` : ''}.`); }
    if (a.prof) { onBeast({ ...beast, profBonus: (beast.profBonus ?? 0) + a.prof }); parts.push(`+${a.prof} Proficiency on your next attack.`); }
    setNotes((n) => ({ ...n, [a.name]: parts.join(' ') }));
  };

  return (
    <div className="forms">
      {(!beast || !companion) && <div className="forms-add">
        {!beast && <button type="button" className="effect-chip add" onClick={() => onBeast(newBeast())}>+ Beastform</button>}
        {!companion && <button type="button" className="effect-chip add" onClick={() => onCompanion(newCompanion())}>+ Companion</button>}
      </div>}

      {beast && <section className={'form-box beast' + (beast.active ? ' on' : '')} aria-label="Beastform">
        <header>
          <h4>Beastform</h4>
          {beast.active && <button type="button" className="form-switch on" title="Drop out of the form (free)" onClick={() => { onBeast({ ...beast, active: false, evolve: '', profBonus: 0 }); setNotes({}); }}>Transformed · drop out</button>}
          <button type="button" className="form-remove" aria-label="Remove Beastform" title="Remove Beastform from the sheet" onClick={() => onBeast(null)}>×</button>
        </header>
        <select aria-label="Beastform" value={beast.formId} onChange={(e) => onBeast({ ...beast, formId: e.target.value, baseId: '', active: e.target.value ? beast.active : false })}>
          <option value="">Choose a form…</option>
          {[1, 2, 3, 4].map((t) => <optgroup key={t} label={`Tier ${t}${t > tier ? ' (above your tier)' : ''}`}>
            {BEASTFORMS.filter((f) => f.tier === t).map((f: Beastform) => <option key={f.id} value={f.id}>{f.name}</option>)}
          </optgroup>)}
        </select>
        {form && <p className="form-examples">{form.examples}</p>}
        {form?.upgrade && <>
          <p className="form-text">{form.upgrade.text}</p>
          <select aria-label="Base form to upgrade" value={beast.baseId} onChange={(e) => onBeast({ ...beast, baseId: e.target.value })}>
            <option value="">Which form is upgraded?</option>
            {baseOptions.map((f) => <option key={f.id} value={f.id}>{f.name} (Tier {f.tier})</option>)}
          </select>
        </>}
        {effect && <>
          <p className="form-stats"><b>{effect.name}</b> · {effect.trait} {signed(effect.traitBonus)} · Evasion {signed(effect.evasion)}</p>
          <p className="form-attack">{effect.range} · {effect.attackTrait} · <b>{effect.damage}</b></p>
          {effect.advantages.length > 0 && <p className="form-adv">Advantage on: {effect.advantages.map((a) => <span key={a}>{a}</span>)}</p>}
          {effect.features.map((f) => <p className="form-text" key={f.name}><b>{f.name}.</b> {f.text}</p>)}
          {!beast.active && <div className="form-transform">
            <button type="button" className="form-go" onClick={() => transform('')}>Transform: mark {1 + effect.extraStress} Stress</button>
            <span className="form-evolve">
              <button type="button" className="form-go alt" disabled={!beast.evolve} title="Druid: spend 3 Hope to transform without marking a Stress, and raise one trait by +1" onClick={() => transform(beast.evolve)}>Evolve: spend 3 Hope{effect.extraStress ? ` + ${effect.extraStress} Stress` : ''}</button>
              <select aria-label="Trait raised by Evolution" value={beast.evolve} onChange={(e) => onBeast({ ...beast, evolve: e.target.value as Trait | '' })}>
                <option value="">+1 trait…</option>{TRAITS.map((t) => <option key={t} value={t}>{t}</option>)}
              </select></span>
          </div>}
          {beast.active && effect.actions.length > 0 && <div className="form-actions">
            {effect.actions.map((a) => <div key={a.name} className="form-action">
              <button type="button" className="form-go" onClick={() => useAction(a)}>{a.name}: {actionLabel(a)}</button>
              {notes[a.name] && <small>{notes[a.name]}</small>}
            </div>)}
          </div>}
          {beast.active
            ? <button type="button" className="form-go" onClick={onBeastAttack}>Attack in this form{(beast.profBonus ?? 0) > 0 ? ` (+${beast.profBonus} Proficiency)` : ''}</button>
            : <p className="form-hint">Transforming adds the form's bonuses to your sheet: Evasion, traits, damage thresholds.</p>}
        </>}
      </section>}

      {companion && <CompanionBox companion={companion} spellcastTrait={spellcastTrait} onChange={onCompanion} onCommand={onCommand} />}
    </div>
  );
}

function CompanionBox({ companion: c, spellcastTrait, onChange, onCommand }: { companion: Companion; spellcastTrait: Trait | ''; onChange: (next: Companion | null) => void; onCommand: () => void }) {
  const stats = companionStats(c);
  const marked = Math.min(c.stressMarked, stats.slots);
  const gone = marked >= stats.slots;
  const set = (patch: Partial<Companion>) => onChange({ ...c, ...patch });
  const toggle = (id: string) => set({ upgrades: { ...c.upgrades, [id]: !c.upgrades[id] } });
  const damage = `d${stats.die} ${c.damageType}`;
  return (
    <section className="form-box companion" aria-label="Companion">
      <header>
        <h4>Companion</h4>
        <button type="button" className="form-remove" aria-label="Remove Companion" title="Remove the companion from the sheet" onClick={() => onChange(null)}>×</button>
      </header>
      <div className="comp-ident">
        <input aria-label="Companion name" placeholder="Name" value={c.name} onChange={(e) => set({ name: e.target.value })} />
        <input aria-label="Kind of animal" placeholder="Animal" value={c.kind} onChange={(e) => set({ kind: e.target.value })} />
        <label className="comp-evasion" title="Evasion starts at 10; Aware adds 2">Evasion
          <input inputMode="numeric" aria-label="Companion evasion" value={c.evasion} onChange={(e) => set({ evasion: Number(e.target.value.replace(/[^\d-]/g, '')) || 0 })} />
          {stats.evasion !== c.evasion && <b>= {stats.evasion}</b>}
        </label>
      </div>
      <div className="comp-stress" role="group" aria-label="Companion Stress">
        <span>Stress</span>
        {Array.from({ length: stats.slots }, (_, i) => <button type="button" key={i} className={i < marked ? 'on' : ''} aria-pressed={i < marked}
          aria-label={`Stress ${i + 1}`} onClick={() => set({ stressMarked: i < marked && i === marked - 1 ? i : i + 1 })} />)}
      </div>
      {gone && <p className="form-hint warn">Out of the scene. They return at the start of your next long rest with 1 Stress cleared.</p>}
      <div className="comp-exps">
        {c.exps.map((exp, i) => <label key={i}>
          <input aria-label={`Companion Experience ${i + 1}`} placeholder="Experience" value={exp.name}
            onChange={(e) => set({ exps: c.exps.map((x, j) => j === i ? { name: e.target.value } : x) })} />
          <b>{signed(stats.expBonus(i))}</b>
        </label>)}
      </div>
      <p className="form-attack">{stats.range} · <b>{damage}</b> <select aria-label="Damage type" value={c.damageType} onChange={(e) => set({ damageType: e.target.value as 'phy' | 'mag' })}>
        <option value="phy">physical</option><option value="mag">magic</option></select></p>
      <button type="button" className="form-go" onClick={onCommand} title="Spellcast Roll to command your companion; spend a Hope to add a companion Experience">
        Command {c.name || 'companion'}{spellcastTrait ? '' : ' (pick a Spellcast trait with the ★)'}</button>
      <details className="comp-ups">
        <summary>Level-up options <small>{Object.values(c.upgrades).filter(Boolean).length} taken</small></summary>
        {COMPANION_UPGRADES.map((u) => <div key={u.id} className="comp-up">
          <label><input type="checkbox" checked={!!c.upgrades[u.id]} onChange={() => toggle(u.id)} /> <b>{u.label}</b></label>
          <small>{u.text}</small>
          {u.id === 'intelligent' && c.upgrades.intelligent && <select aria-label="Which Experience" value={c.intelligentIdx} onChange={(e) => set({ intelligentIdx: Number(e.target.value) })}>
            {c.exps.map((x, i) => <option key={i} value={i}>{x.name || `Experience ${i + 1}`}</option>)}</select>}
          {u.id === 'vicious' && c.upgrades.vicious && <select aria-label="Vicious applies to" value={c.viciousWhat} onChange={(e) => set({ viciousWhat: e.target.value as 'die' | 'range' })}>
            <option value="die">Damage die</option><option value="range">Range</option></select>}
        </div>)}
      </details>
    </section>
  );
}
