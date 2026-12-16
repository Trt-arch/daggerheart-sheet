import { useState } from 'react';
import './effects.css';

export const EFFECT_TRAITS = ['Agility', 'Strength', 'Finesse', 'Instinct', 'Presence', 'Knowledge'] as const;
export type EffectTrait = typeof EFFECT_TRAITS[number];
export type Effect = {
  id: string; label: string; evasion: number; armor: number; until: 'manual' | 'short' | 'long';
  /** Optional: trait bonuses, damage threshold changes, and Health / Stress boxes gained (+) or lost (−). */
  traits?: Partial<Record<EffectTrait, number>>; major?: number; severe?: number; hp?: number; stress?: number;
};

export const CONDITIONS: { label: string; hint: string }[] = [
  { label: 'Hidden', hint: 'Rolls against you have disadvantage until you are seen or you move into view.' },
  { label: 'Restrained', hint: 'You cannot move, but you can still take actions from where you are.' },
  { label: 'Vulnerable', hint: 'All rolls targeting you have advantage.' },
];
const UNTIL: Record<Effect['until'], string> = { manual: 'Until removed', short: 'Until next rest', long: 'Until long rest' };

export const effectTotals = (effects: Effect[] | undefined) => (effects ?? []).reduce((sum, e) => ({
  evasion: sum.evasion + e.evasion, armor: sum.armor + e.armor, major: sum.major + (e.major ?? 0), severe: sum.severe + (e.severe ?? 0), hp: sum.hp + (e.hp ?? 0), stress: sum.stress + (e.stress ?? 0),
  traits: Object.fromEntries(EFFECT_TRAITS.map((t) => [t, (sum.traits[t] ?? 0) + (e.traits?.[t] ?? 0)])) as Record<EffectTrait, number>,
}), { evasion: 0, armor: 0, major: 0, severe: 0, hp: 0, stress: 0, traits: Object.fromEntries(EFFECT_TRAITS.map((t) => [t, 0])) as Record<EffectTrait, number> });
/** Effects that end when you take this kind of rest. */
export const clearEffectsOnRest = (effects: Effect[] | undefined, kind: 'short' | 'long' | 'full') =>
  (effects ?? []).filter((e) => !(e.until === 'short' || (e.until === 'long' && kind !== 'short')));

const signed = (n: number) => (n > 0 ? '+' : n < 0 ? '−' : '±') + Math.abs(n);
const effectText = (e: Effect) => [e.evasion && `${signed(e.evasion)} Evasion`, e.armor && `${signed(e.armor)} Armor`,
  ...EFFECT_TRAITS.filter((t) => e.traits?.[t]).map((t) => `${signed(e.traits![t]!)} ${t}`),
  e.major && `${signed(e.major)} Major`, e.severe && `${signed(e.severe)} Severe`, e.hp && `${signed(e.hp)} Health boxes`, e.stress && `${signed(e.stress)} Stress boxes`].filter(Boolean).join(' · ');
const num = (v: string) => { const x = parseInt(v.replace(/[^\d+-]/g, ''), 10); return Number.isFinite(x) ? x : 0; };

export default function Effects({ effects, onChange }: { effects: Effect[]; onChange: (next: Effect[]) => void }) {
  const [adding, setAdding] = useState(false);
  const blank = { label: '', evasion: '', armor: '', major: '', severe: '', hp: '', stress: '', traits: {} as Record<string, string> };
  const [draft, setDraft] = useState({ ...blank, until: 'short' as Effect['until'] });
  const has = (label: string) => effects.some((e) => e.label === label);
  const toggleCondition = (label: string) => onChange(has(label)
    ? effects.filter((e) => e.label !== label)
    : [...effects, { id: crypto.randomUUID(), label, evasion: 0, armor: 0, until: 'manual' }]);
  const add = () => {
    const label = draft.label.trim();
    if (!label) return;
    const traits = Object.fromEntries(EFFECT_TRAITS.map((t) => [t, num(draft.traits[t] ?? '')]).filter(([, v]) => v)) as Effect['traits'];
    onChange([...effects, { id: crypto.randomUUID(), label, evasion: num(draft.evasion), armor: num(draft.armor), until: draft.until, traits,
      major: num(draft.major), severe: num(draft.severe), hp: num(draft.hp), stress: num(draft.stress) }]);
    setDraft({ ...blank, until: draft.until });
    setAdding(false);
  };
  const custom = effects.filter((e) => !CONDITIONS.some((c) => c.label === e.label));
  return (
    <div className="effects" aria-label="Conditions and effects">
      <div className="effects-head"><span>Conditions &amp; effects</span></div>
      <div className="effects-conditions">
        {CONDITIONS.map((c) => <button type="button" key={c.label} className={'effect-chip' + (has(c.label) ? ' on' : '')} aria-pressed={has(c.label)} title={c.hint} onClick={() => toggleCondition(c.label)}>{c.label}</button>)}
        <button type="button" className="effect-chip add" aria-expanded={adding} onClick={() => setAdding((v) => !v)}>+ Effect</button>
      </div>
      {custom.length > 0 && <ul className="effects-list">
        {custom.map((e) => <li key={e.id}>
          <b>{e.label}</b>
          {effectText(e) && <span className="effect-mods">{effectText(e)}</span>}
          <small>{UNTIL[e.until]}</small>
          <button type="button" aria-label={`Remove ${e.label}`} title="Remove" onClick={() => onChange(effects.filter((x) => x.id !== e.id))}>×</button>
        </li>)}
      </ul>}
      {adding && <form className="effects-form" onSubmit={(event) => { event.preventDefault(); add(); }}>
        <input aria-label="Effect name" placeholder="Name (e.g. Shield spell)" value={draft.label} onChange={(e) => setDraft({ ...draft, label: e.target.value })} autoFocus />
        <div className="effects-grid">
          <label>Evasion<input aria-label="Evasion change" placeholder="±" inputMode="numeric" value={draft.evasion} onChange={(e) => setDraft({ ...draft, evasion: e.target.value })} /></label>
          <label>Armor<input aria-label="Armor change" placeholder="±" inputMode="numeric" value={draft.armor} onChange={(e) => setDraft({ ...draft, armor: e.target.value })} /></label>
          {EFFECT_TRAITS.map((t) => <label key={t}>{t}<input aria-label={`${t} change`} placeholder="±" inputMode="numeric" value={draft.traits[t] ?? ''} onChange={(e) => setDraft({ ...draft, traits: { ...draft.traits, [t]: e.target.value } })} /></label>)}
          <label>Major threshold<input aria-label="Major threshold change" placeholder="±" inputMode="numeric" value={draft.major} onChange={(e) => setDraft({ ...draft, major: e.target.value })} /></label>
          <label>Severe threshold<input aria-label="Severe threshold change" placeholder="±" inputMode="numeric" value={draft.severe} onChange={(e) => setDraft({ ...draft, severe: e.target.value })} /></label>
          <label title="+ adds boxes, − crosses out your last boxes">Health boxes<input aria-label="Health boxes change" placeholder="±" inputMode="numeric" value={draft.hp} onChange={(e) => setDraft({ ...draft, hp: e.target.value })} /></label>
          <label title="+ adds boxes, − crosses out your last boxes">Stress boxes<input aria-label="Stress boxes change" placeholder="±" inputMode="numeric" value={draft.stress} onChange={(e) => setDraft({ ...draft, stress: e.target.value })} /></label>
        </div>
        <select aria-label="How long it lasts" value={draft.until} onChange={(e) => setDraft({ ...draft, until: e.target.value as Effect['until'] })}>
          {(Object.keys(UNTIL) as Effect['until'][]).map((k) => <option key={k} value={k}>{UNTIL[k]}</option>)}
        </select>
        <button type="submit" disabled={!draft.label.trim()}>Add</button>
      </form>}
    </div>
  );
}
