import { useState } from 'react';
import { BEASTFORMS, beastformById, beastStats, hybridAdvantages, hybridLimits, hybridPool, featureAction, type Beastform } from './beastforms';
import { flowOf, PHASE_TITLE, type Flow, type FlowPhase } from './beastFlow';
import './forms.css';

type Trait = 'Agility' | 'Strength' | 'Finesse' | 'Instinct' | 'Presence' | 'Knowledge';
const TRAITS: Trait[] = ['Agility', 'Strength', 'Finesse', 'Instinct', 'Presence', 'Knowledge'];

/** A Druid's Beastform: the chosen form, the base form for Legendary / Mythic Beast, the Evolution trait, and whether it is active. */
export type Beast = { formId: string; baseId: string; evolve: Trait | ''; active: boolean; /** Proficiency bonus for the next attack (Rampage, Vicious Maul, Takedown). */ profBonus?: number;
  /** Damage that replaces the form's for the next attack (Demolish). */ damageOverride?: string;
  /** The attack move picked for the next attack (Trample, Takedown…). */ variant?: string;
  /** Hybrid forms: the features and advantages picked. */ hybrid?: { features: string[]; advantages: string[] };
  /** On/off things: in the shell (Armored Shell), once-per-rest moves already used. */ flags?: Record<string, boolean> };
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
  const stats = beastStats(form, beastformById(beast.baseId), beast.hybrid);
  if (!stats) return null;
  const traits: Partial<Record<Trait, number>> = { [stats.trait]: stats.traitBonus };
  if (beast.evolve) traits[beast.evolve] = (traits[beast.evolve] ?? 0) + 1;
  return { ...stats, damage: beast.damageOverride || stats.damage, traits, profBonus: beast.profBonus ?? 0 };
}

/** Cleans stored data from a file or an older version. */
export function normalizeBeast(raw: unknown): Beast | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Partial<Beast>;
  return { formId: beastformById(r.formId)?.id ?? '', baseId: beastformById(r.baseId)?.id ?? '', evolve: TRAITS.includes(r.evolve as Trait) ? (r.evolve as Trait) : '', active: r.active === true && !!beastformById(r.formId), profBonus: Math.max(0, Math.min(5, Number(r.profBonus) || 0)),
    variant: typeof r.variant === 'string' ? r.variant : '', damageOverride: typeof r.damageOverride === 'string' ? r.damageOverride : '',
    hybrid: r.hybrid && Array.isArray(r.hybrid.features) ? { features: r.hybrid.features.filter((x) => typeof x === 'string').slice(0, 3), advantages: (r.hybrid.advantages ?? []).filter((x) => typeof x === 'string').slice(0, 5) } : undefined,
    flags: r.flags && typeof r.flags === 'object' ? Object.fromEntries(Object.entries(r.flags).filter(([, v]) => v === true)) : {} };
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
  const pays = (c?: Cost) => !!c && !!(c.hope || c.stress || c.armor);
  const flags = beast?.flags ?? {};
  const setFlag = (k: string, v: boolean) => beast && onBeast({ ...beast, flags: { ...flags, [k]: v } });
  /** Transforming costs a Stress (or 3 Hope with Evolution), plus any extra Stress the form asks for. */
  const transform = (evolve: Trait | '') => {
    if (!beast || !effect) return;
    const cost: Cost = evolve ? { hope: 3, stress: effect.extraStress } : { stress: 1 + effect.extraStress };
    if (!onPay(cost, 'Beastform')) return;
    onBeast({ ...beast, active: true, evolve, profBonus: 0, variant: '', damageOverride: '', flags: {} }); setNotes({});
  };
  const say = (name: string, text: string) => setNotes((n) => ({ ...n, [name]: text }));
  /** One use of a move: pays its cost, rolls its die, adds Proficiency, and says what to do next. */
  const useFlow = (name: string, f: Flow, extra?: boolean) => {
    if (!beast) return;
    const cost = extra ? f.extra?.cost : f.cost;
    if (pays(cost) && !onPay(cost!, name)) return;
    const parts: string[] = [];
    if (pays(cost)) parts.push(`Paid ${costText(cost!)}.`);
    let next = { ...beast };
    if (extra) { parts.push(f.extra!.note); }
    else {
      if (f.dice) {
        const r = 1 + Math.floor(Math.random() * f.dice.sides);
        parts.push(f.dice.target === 'damage' ? `Rolled d${f.dice.sides}: ${r}. Add ${r} to your damage.`
          : f.dice.target === 'evasion' ? `Rolled d${f.dice.sides}: ${r}. Add ${r} to your Evasion against this attack.`
          : f.dice.successAt ? `Rolled d${f.dice.sides}: ${r}. ${r >= f.dice.successAt ? 'Success: reduce the severity by one threshold without marking the Armor Slot.' : 'No save.'}`
          : `Rolled d${f.dice.sides}: ${r}. Use it as your ${f.dice.label}.`);
      }
      if (f.prof) { next.profBonus = (next.profBonus ?? 0) + f.prof; parts.push(`+${f.prof} Proficiency on this attack.`); }
      if (f.state) { const on = !flags[f.state]; next.flags = { ...flags, [f.state]: on }; parts.push(on ? 'You are in your shell.' : 'You come out of your shell.'); }
      if (f.once) next.flags = { ...next.flags, [name]: true };
      if (f.note && !f.state) parts.push(f.note);
    }
    if (next !== beast) onBeast(next);
    say(name, parts.join(' '));
  };
  /** Starts the attack: pays the chosen attack move and carries its Proficiency / damage into the roller. */
  const attack = () => {
    if (!beast || !effect) return;
    const vf = beast.variant ? flowOf(beast.variant) : null;
    if (vf && pays(vf.cost) && !onPay(vf.cost!, beast.variant!)) return;
    const next = { ...beast, profBonus: (beast.profBonus ?? 0) + (vf?.prof ?? 0), damageOverride: vf?.damage ?? '' };
    if (vf?.prof) say(beast.variant!, `+${vf.prof} Proficiency on this attack.`);
    onBeast(next); onBeastAttack();
  };
  const grouped = (effect?.features ?? []).map((f) => ({ f, flow: flowOf(f.name), action: featureAction(f) }));
  const variants = grouped.filter((g) => g.flow.phase === 'variant');
  const phaseList = (phase: FlowPhase) => grouped.filter((g) => g.flow.phase === phase);
  const hybridTier = form?.tier ?? 3;
  const hyb = beast?.hybrid ?? { features: [], advantages: [] };
  const lim = hybridLimits(hybridTier);
  const isHybrid = !!effect?.hybrid;
  const toggleIn = (key: 'features' | 'advantages', value: string, max: number) => {
    if (!beast) return;
    const cur = hyb[key], on = cur.includes(value);
    if (!on && cur.length >= max) return;
    onBeast({ ...beast, hybrid: { ...hyb, [key]: on ? cur.filter((x) => x !== value) : [...cur, value] } });
  };
  const step = (n: number, label: string) => <h5 className="flow-step"><i>{n}</i>{label}</h5>;
  const moveButton = (g: { f: { name: string; text: string }; flow: Flow }) => {
    const { f, flow } = g, used = flow.once && flags[f.name], on = flow.state && flags[flow.state];
    return <div key={f.name} className="form-action">
      <button type="button" className={'form-go' + (on ? ' on' : '')} disabled={!!used} onClick={() => useFlow(f.name, flow)}>
        {f.name}: {on ? 'leave the shell' : flow.label}{pays(flow.cost) && !on ? ` · ${costText(flow.cost!)}` : ''}{flow.dice ? ` · d${flow.dice.sides}` : ''}{flow.prof ? ` · +${flow.prof} Proficiency` : ''}{used ? ' · used' : ''}</button>
      {flow.once && used && <button type="button" className="form-undo" onClick={() => setFlag(f.name, false)}>after a rest</button>}
      {flow.extra && <button type="button" className="form-go alt" onClick={() => useFlow(f.name, flow, true)}>{flow.extra.label} · {costText(flow.extra.cost)}</button>}
      <small className="form-fine">{f.text.replace(/\*\*/g, '')}</small>
      {notes[f.name] && <small className="form-result">{notes[f.name]}</small>}
    </div>;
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
          {isHybrid && <div className="form-hybrid">
            <p className="form-text">Pick {lim.features} features and {lim.advantages} advantages from the Tier 1–{hybridTier - 1} forms. {hyb.features.length}/{lim.features} features · {hyb.advantages.length}/{lim.advantages} advantages.</p>
            <div className="form-picks">{hybridAdvantages(hybridTier).map((a) => <button type="button" key={a} className={hyb.advantages.includes(a) ? 'on' : ''} aria-pressed={hyb.advantages.includes(a)} onClick={() => toggleIn('advantages', a, lim.advantages)}>{a}</button>)}</div>
            <div className="form-picks">{hybridPool(hybridTier).map((f) => <button type="button" key={f.name} className={hyb.features.includes(f.name) ? 'on' : ''} aria-pressed={hyb.features.includes(f.name)} title={f.text.replace(/\*\*/g, '')} onClick={() => toggleIn('features', f.name, lim.features)}>{f.name}</button>)}</div>
          </div>}
          {!beast.active && grouped.map((g) => <p className="form-text" key={g.f.name}><b>{g.f.name}.</b> {g.f.text}</p>)}
          {!beast.active && <div className="form-transform">
            <button type="button" className="form-go" onClick={() => transform('')}>Transform: mark {1 + effect.extraStress} Stress</button>
            <span className="form-evolve">
              <button type="button" className="form-go alt" disabled={!beast.evolve} title="Druid: spend 3 Hope to transform without marking a Stress, and raise one trait by +1" onClick={() => transform(beast.evolve)}>Evolve: spend 3 Hope{effect.extraStress ? ` + ${effect.extraStress} Stress` : ''}</button>
              <select aria-label="Trait raised by Evolution" value={beast.evolve} onChange={(e) => onBeast({ ...beast, evolve: e.target.value as Trait | '' })}>
                <option value="">+1 trait…</option>{TRAITS.map((t) => <option key={t} value={t}>{t}</option>)}
              </select></span>
          </div>}
          {beast.active && <div className="form-flow">
            {phaseList('passive').length > 0 && <div className="flow-group passive"><h5>{PHASE_TITLE.passive}</h5>
              {phaseList('passive').map((g) => <p className="form-fine" key={g.f.name}><b>{g.f.name}.</b> {g.f.text.replace(/\*\*/g, '')}</p>)}</div>}
            <div className="flow-group attack">
              {step(1, 'Attack')}
              {variants.length > 0 && <div className="flow-variants" role="radiogroup" aria-label="Attack move">
                <label><input type="radio" name="beast-variant" checked={!beast.variant} onChange={() => onBeast({ ...beast, variant: '' })} /> Standard attack</label>
                {variants.map((g) => <label key={g.f.name} title={g.f.text.replace(/\*\*/g, '')}><input type="radio" name="beast-variant" checked={beast.variant === g.f.name} onChange={() => onBeast({ ...beast, variant: g.f.name })} /> {g.f.name}{pays(g.flow.cost) ? ` · ${costText(g.flow.cost!)}` : ''}{g.flow.prof ? ` · +${g.flow.prof} Prof.` : ''}{g.flow.damage ? ` · ${g.flow.damage}` : ''}</label>)}
              </div>}
              {beast.variant && flowOf(beast.variant).note && <small className="form-fine">{flowOf(beast.variant).note}</small>}
              {phaseList('before').length > 0 && <>{step(2, PHASE_TITLE.before)}{phaseList('before').map(moveButton)}</>}
              <button type="button" className="form-go" onClick={attack}>Roll the attack{beast.variant ? `: ${beast.variant}` : ''}{(beast.profBonus ?? 0) > 0 ? ` (+${beast.profBonus} Proficiency)` : ''}</button>
              {phaseList('hit').length > 0 && <>{step(3, PHASE_TITLE.hit)}{phaseList('hit').map(moveButton)}</>}
            </div>
            {phaseList('reaction').length > 0 && <div className="flow-group"><h5>{PHASE_TITLE.reaction}</h5>{phaseList('reaction').map(moveButton)}</div>}
            {phaseList('move').length > 0 && <div className="flow-group"><h5>{PHASE_TITLE.move}</h5>{phaseList('move').map(moveButton)}</div>}
            {phaseList('drop').length > 0 && <div className="flow-group drop"><h5>{PHASE_TITLE.drop}</h5>{phaseList('drop').map((g) => <div key={g.f.name} className="form-action">
              <button type="button" className="form-go alt" onClick={() => { onBeast({ ...beast, active: false, evolve: '', profBonus: 0, variant: '', damageOverride: '', flags: {} }); setNotes({}); }}>{g.f.name}: {g.flow.label}</button>
              <small className="form-fine">{g.f.text.replace(/\*\*/g, '')}</small></div>)}</div>}
          </div>}
          {!beast.active && <p className="form-hint">Transforming adds the form's bonuses to your sheet: Evasion, traits, damage thresholds.</p>}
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
