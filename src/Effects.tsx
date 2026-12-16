import { useState } from 'react';
import './effects.css';

export type Effect = { id: string; label: string; evasion: number; armor: number; until: 'manual' | 'short' | 'long' };

export const CONDITIONS: { label: string; hint: string }[] = [
  { label: 'Hidden', hint: 'Rolls against you have disadvantage until you are seen or you move into view.' },
  { label: 'Restrained', hint: 'You cannot move, but you can still take actions from where you are.' },
  { label: 'Vulnerable', hint: 'All rolls targeting you have advantage.' },
];
const UNTIL: Record<Effect['until'], string> = { manual: 'Until removed', short: 'Until next rest', long: 'Until long rest' };

export const effectTotals = (effects: Effect[] | undefined) => (effects ?? []).reduce((sum, e) => ({ evasion: sum.evasion + e.evasion, armor: sum.armor + e.armor }), { evasion: 0, armor: 0 });
/** Effects that end when you take this kind of rest. */
export const clearEffectsOnRest = (effects: Effect[] | undefined, kind: 'short' | 'long' | 'full') =>
  (effects ?? []).filter((e) => !(e.until === 'short' || (e.until === 'long' && kind !== 'short')));

const signed = (n: number) => (n > 0 ? '+' : n < 0 ? '−' : '±') + Math.abs(n);

export default function Effects({ effects, onChange }: { effects: Effect[]; onChange: (next: Effect[]) => void }) {
  const [adding, setAdding] = useState(false);
  const [draft, setDraft] = useState({ label: '', evasion: '', armor: '', until: 'short' as Effect['until'] });
  const has = (label: string) => effects.some((e) => e.label === label);
  const toggleCondition = (label: string) => onChange(has(label)
    ? effects.filter((e) => e.label !== label)
    : [...effects, { id: crypto.randomUUID(), label, evasion: 0, armor: 0, until: 'manual' }]);
  const add = () => {
    const label = draft.label.trim();
    if (!label) return;
    const n = (v: string) => { const x = parseInt(v.replace(/[^\d+-]/g, ''), 10); return Number.isFinite(x) ? x : 0; };
    onChange([...effects, { id: crypto.randomUUID(), label, evasion: n(draft.evasion), armor: n(draft.armor), until: draft.until }]);
    setDraft({ label: '', evasion: '', armor: '', until: draft.until });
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
          {(e.evasion !== 0 || e.armor !== 0) && <span className="effect-mods">{[e.evasion ? `${signed(e.evasion)} Evasion` : '', e.armor ? `${signed(e.armor)} Armor` : ''].filter(Boolean).join(' · ')}</span>}
          <small>{UNTIL[e.until]}</small>
          <button type="button" aria-label={`Remove ${e.label}`} title="Remove" onClick={() => onChange(effects.filter((x) => x.id !== e.id))}>×</button>
        </li>)}
      </ul>}
      {adding && <form className="effects-form" onSubmit={(event) => { event.preventDefault(); add(); }}>
        <input aria-label="Effect name" placeholder="Name (e.g. Shield spell)" value={draft.label} onChange={(e) => setDraft({ ...draft, label: e.target.value })} autoFocus />
        <input aria-label="Evasion change" placeholder="Evasion ±" inputMode="numeric" value={draft.evasion} onChange={(e) => setDraft({ ...draft, evasion: e.target.value })} />
        <input aria-label="Armor change" placeholder="Armor ±" inputMode="numeric" value={draft.armor} onChange={(e) => setDraft({ ...draft, armor: e.target.value })} />
        <select aria-label="How long it lasts" value={draft.until} onChange={(e) => setDraft({ ...draft, until: e.target.value as Effect['until'] })}>
          {(Object.keys(UNTIL) as Effect['until'][]).map((k) => <option key={k} value={k}>{UNTIL[k]}</option>)}
        </select>
        <button type="submit" disabled={!draft.label.trim()}>Add</button>
      </form>}
    </div>
  );
}
