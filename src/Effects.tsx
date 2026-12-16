import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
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

/** − value + : green when it is a buff, red when it is a penalty. Typing a number works too. */
function Step({ label, value, onChange, hint }: { label: string; value: number; onChange: (v: number) => void; hint?: string }) {
  const set = (v: number) => onChange(Math.max(-20, Math.min(20, v)));
  return <div className={'fx-step' + (value > 0 ? ' up' : value < 0 ? ' down' : '')} title={hint}>
    <span>{label}</span>
    <div>
      <button type="button" tabIndex={-1} aria-label={`Lower ${label}`} onClick={() => set(value - 1)}>−</button>
      <input aria-label={`${label} change`} inputMode="numeric" value={value > 0 ? `+${value}` : String(value)}
        onChange={(e) => { const n = parseInt(e.target.value.replace(/[^\d-]/g, ''), 10); set(Number.isFinite(n) ? n : 0); }} onFocus={(e) => e.target.select()} />
      <button type="button" tabIndex={-1} aria-label={`Raise ${label}`} onClick={() => set(value + 1)}>+</button>
    </div>
  </div>;
}

export default function Effects({ effects, onChange }: { effects: Effect[]; onChange: (next: Effect[]) => void }) {
  const [adding, setAdding] = useState(false);
  const anchor = useRef<HTMLButtonElement>(null);
  const pop = useRef<HTMLFormElement>(null);
  const [pos, setPos] = useState<{ left: number; top: number } | null>(null);
  /** The form floats over the sheet beside the button, so opening it never moves anything underneath. */
  useLayoutEffect(() => {
    if (!adding) { setPos(null); return; }
    const place = () => {
      const a = anchor.current?.getBoundingClientRect(), h = pop.current?.offsetHeight ?? 560, w = pop.current?.offsetWidth ?? 380;
      if (!a) return;
      const left = Math.max(8, Math.min(a.left, window.innerWidth - w - 8));
      const top = Math.max(8, Math.min(a.bottom + 8, window.innerHeight - h - 12));
      setPos({ left, top });
    };
    place();
    window.addEventListener('resize', place); window.addEventListener('scroll', place, true);
    return () => { window.removeEventListener('resize', place); window.removeEventListener('scroll', place, true); };
  }, [adding]);
  useEffect(() => {
    if (!adding) return;
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') setAdding(false); };
    const down = (e: MouseEvent) => { const t = e.target as Node; if (!pop.current?.contains(t) && !anchor.current?.contains(t)) setAdding(false); };
    document.addEventListener('keydown', key); document.addEventListener('mousedown', down);
    return () => { document.removeEventListener('keydown', key); document.removeEventListener('mousedown', down); };
  }, [adding]);
  const blank = { label: '', evasion: 0, armor: 0, major: 0, severe: 0, hp: 0, stress: 0, traits: {} as Record<string, number> };
  const [draft, setDraft] = useState({ ...blank, until: 'short' as Effect['until'] });
  const has = (label: string) => effects.some((e) => e.label === label);
  const toggleCondition = (label: string) => onChange(has(label)
    ? effects.filter((e) => e.label !== label)
    : [...effects, { id: crypto.randomUUID(), label, evasion: 0, armor: 0, until: 'manual' }]);
  const add = () => {
    const label = draft.label.trim();
    if (!label) return;
    const traits = Object.fromEntries(EFFECT_TRAITS.map((t) => [t, draft.traits[t] ?? 0]).filter(([, v]) => v)) as Effect['traits'];
    onChange([...effects, { id: crypto.randomUUID(), label, evasion: draft.evasion, armor: draft.armor, until: draft.until, traits,
      major: draft.major, severe: draft.severe, hp: draft.hp, stress: draft.stress }]);
    setDraft({ ...blank, until: draft.until });
    setAdding(false);
  };
  return (
    <div className="effects" aria-label="Conditions and effects">
      <div className="effects-head"><span>Conditions &amp; effects</span></div>
      <div className="effects-conditions">
        {CONDITIONS.map((c) => <button type="button" key={c.label} className={'effect-chip' + (has(c.label) ? ' on' : '')} aria-pressed={has(c.label)} title={c.hint} onClick={() => toggleCondition(c.label)}>{c.label}</button>)}
        <button type="button" ref={anchor} className="effect-chip add" aria-expanded={adding} onClick={() => setAdding((v) => !v)}>+ Effect</button>
      </div>
      {adding && createPortal(<form ref={pop} className="effects-form floating" role="dialog" aria-label="New effect" style={{ left: pos?.left ?? 0, top: pos?.top ?? 0, visibility: pos ? 'visible' : 'hidden' }} onSubmit={(event) => { event.preventDefault(); add(); }}>
        <header><b>New effect</b><button type="button" className="fx-close" aria-label="Close" title="Close" onClick={() => setAdding(false)}>×</button></header>
        <input className="fx-name" aria-label="Effect name" placeholder="Name, e.g. Shield spell" value={draft.label} onChange={(e) => setDraft({ ...draft, label: e.target.value })} autoFocus />
        <div className="fx-group"><p className="fx-legend">Defenses</p>
          <Step label="Evasion" value={draft.evasion} onChange={(v) => setDraft({ ...draft, evasion: v })} />
          <Step label="Armor" value={draft.armor} onChange={(v) => setDraft({ ...draft, armor: v })} />
        </div>
        <div className="fx-group"><p className="fx-legend">Traits</p>
          {EFFECT_TRAITS.map((t) => <Step key={t} label={t} value={draft.traits[t] ?? 0} onChange={(v) => setDraft({ ...draft, traits: { ...draft.traits, [t]: v } })} />)}
        </div>
        <div className="fx-group"><p className="fx-legend">Damage thresholds</p>
          <Step label="Major threshold" value={draft.major} onChange={(v) => setDraft({ ...draft, major: v })} />
          <Step label="Severe threshold" value={draft.severe} onChange={(v) => setDraft({ ...draft, severe: v })} />
        </div>
        <div className="fx-group"><p className="fx-legend">Boxes</p>
          <Step label="Health boxes" value={draft.hp} onChange={(v) => setDraft({ ...draft, hp: v })} hint="+ adds boxes to mark, − crosses out your last boxes" />
          <Step label="Stress boxes" value={draft.stress} onChange={(v) => setDraft({ ...draft, stress: v })} hint="+ adds boxes to mark, − crosses out your last boxes" />
        </div>
        <div className="fx-until" role="radiogroup" aria-label="How long it lasts">
          {(Object.keys(UNTIL) as Effect['until'][]).map((k) => <button type="button" key={k} role="radio" aria-checked={draft.until === k} className={draft.until === k ? 'on' : ''} onClick={() => setDraft({ ...draft, until: k })}>{UNTIL[k]}</button>)}
        </div>
        <div className="fx-actions">
          <button type="button" onClick={() => setAdding(false)}>Cancel</button>
          <button type="submit" className="primary" disabled={!draft.label.trim()}>Add effect</button>
        </div>
      </form>, document.body)}
    </div>
  );
}

/** The effects you added yourself, as a strip under the overview so a long list never stretches the panels above. */
export function EffectList({ effects, onChange }: { effects: Effect[]; onChange: (next: Effect[]) => void }) {
  const custom = effects.filter((e) => !CONDITIONS.some((c) => c.label === e.label));
  if (!custom.length) return null;
  return <ul className="effects-strip" aria-label="Active effects">
    {custom.map((e) => <li key={e.id} title={UNTIL[e.until]}>
      <b>{e.label}</b>
      {effectText(e) && <span className="effect-mods">{effectText(e)}</span>}
      <small>{UNTIL[e.until]}</small>
      <button type="button" aria-label={`Remove ${e.label}`} title="Remove" onClick={() => onChange(effects.filter((x) => x.id !== e.id))}>×</button>
    </li>)}
  </ul>;
}
