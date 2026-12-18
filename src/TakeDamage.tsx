import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import './takeDamage.css';

export type DamageSetup = {
  major: number; severe: number; hpFree: number; armorFree: number; armorScore: number;
  /** Beastform Armored Shell: physical damage is reduced by the Armor Score. */ inShell: boolean;
  /** Frenzy: Armor Slots cannot be used. */ noArmor: boolean;
  unyielding: boolean; fragile: boolean; /** Guardian Unstoppable: physical damage drops one severity step. */ unstoppable?: boolean;
};
export type DamageResult = { marks: number; useArmor: boolean; unyielding?: number; amount: number; severity: string; fragileDrop: boolean };

const severity = (amount: number, major: number, severe: number) => amount <= 0 ? 0 : amount >= severe ? 3 : amount >= major ? 2 : 1;
const NAMES = ['no damage', 'Minor', 'Major', 'Severe'];

/** The rules of taking a hit, in one place: resistance, shell, thresholds, Armor Slot and Unyielding. */
export function resolveDamage(raw: number, kind: 'physical' | 'magic', o: { resist: boolean; direct: boolean; armor: boolean }, s: DamageSetup) {
  let amount = Math.max(0, raw);
  const steps: string[] = [];
  if (o.resist) { amount = Math.ceil(amount / 2); steps.push(`Resistance halves it to ${amount}`); }
  if (s.inShell && kind === 'physical' && s.armorScore > 0) { amount = Math.max(0, amount - s.armorScore); steps.push(`Armored Shell absorbs ${s.armorScore}: ${amount}`); }
  let level = severity(amount, s.major, s.severe);
  if (s.unstoppable && kind === 'physical' && level > 0) { level -= 1; steps.push('Unstoppable lowers physical damage by one threshold'); }
  const base = level;
  const canArmor = o.armor && !o.direct && !s.noArmor && s.armorFree > 0 && level > 0;
  if (canArmor) { level -= 1; steps.push('An Armor Slot lowers the severity by one'); }
  return { amount, base, level, canArmor, steps };
}

export default function TakeDamage({ setup, onApply }: { setup: DamageSetup; onApply: (r: DamageResult) => void }) {
  const [open, setOpen] = useState(false);
  const [raw, setRaw] = useState('');
  const [kind, setKind] = useState<'physical' | 'magic'>('physical');
  const [resist, setResist] = useState(false), [direct, setDirect] = useState(false);
  const anchor = useRef<HTMLButtonElement>(null), pop = useRef<HTMLDivElement>(null), input = useRef<HTMLInputElement>(null);
  const [pos, setPos] = useState<{ left: number; top: number } | null>(null);
  useLayoutEffect(() => {
    if (!open) { setPos(null); return; }
    const place = () => {
      const a = anchor.current?.getBoundingClientRect(); if (!a) return;
      const w = pop.current?.offsetWidth ?? 340, h = pop.current?.offsetHeight ?? 420;
      setPos({ left: Math.max(8, Math.min(a.left, window.innerWidth - w - 8)), top: Math.max(8, Math.min(a.bottom + 8, window.innerHeight - h - 12)) });
    };
    place(); input.current?.focus();
    window.addEventListener('resize', place); window.addEventListener('scroll', place, true);
    return () => { window.removeEventListener('resize', place); window.removeEventListener('scroll', place, true); };
  }, [open, raw, kind, resist, direct]);
  useEffect(() => {
    if (!open) return;
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    const down = (e: MouseEvent) => { const t = e.target as Node; if (!pop.current?.contains(t) && !anchor.current?.contains(t)) setOpen(false); };
    document.addEventListener('keydown', key); document.addEventListener('mousedown', down);
    return () => { document.removeEventListener('keydown', key); document.removeEventListener('mousedown', down); };
  }, [open]);

  const amount = Math.max(0, Math.min(999, parseInt(raw, 10) || 0));
  const plain = resolveDamage(amount, kind, { resist, direct, armor: false }, setup);
  const armored = resolveDamage(amount, kind, { resist, direct, armor: true }, setup);
  const apply = (useArmor: boolean) => {
    const r = useArmor ? armored : plain;
    let marks = r.level, unyielding: number | undefined, armorUsed = useArmor && r.canArmor;
    if (armorUsed && setup.unyielding) {
      unyielding = 1 + Math.floor(Math.random() * 6);
      if (unyielding >= 5) { armorUsed = false; marks = Math.max(0, r.base - 1); }
    }
    onApply({ marks: Math.min(marks, 3), useArmor: armorUsed, unyielding, amount: r.amount, severity: NAMES[r.base], fragileDrop: setup.fragile && marks >= 2 });
    setOpen(false); setRaw('');
  };
  const line = (r: typeof plain) => r.level === 0 ? (r.base > 0 ? 'No Hit Points' : 'No damage') : `${r.level} Hit Point${r.level > 1 ? 's' : ''}`;

  return <>
    <button type="button" ref={anchor} className="take-damage-btn" aria-expanded={open} onClick={() => setOpen(!open)}>Take damage</button>
    {open && createPortal(<div ref={pop} className="take-damage floating" role="dialog" aria-label="Take damage" style={{ left: pos?.left ?? 0, top: pos?.top ?? 0, visibility: pos ? 'visible' : 'hidden' }}>
      <header><b>Take damage</b><button type="button" className="td-close" aria-label="Close" onClick={() => setOpen(false)}>×</button></header>
      <label className="td-amount"><span>Damage dealt to you</span>
        <input ref={input} aria-label="Damage amount" inputMode="numeric" value={raw} placeholder="0" onChange={(e) => setRaw(e.target.value.replace(/\D/g, '').slice(0, 3))}
          onKeyDown={(e) => { if (e.key === 'Enter' && amount > 0) apply(armored.canArmor && !setup.noArmor); }} /></label>
      <div className="td-thresholds"><span>Major <b>{setup.major}</b></span><span>Severe <b>{setup.severe}</b></span><span>Armor Slots <b>{setup.armorFree}</b></span></div>
      <div className="td-seg" role="radiogroup" aria-label="Damage type">
        {(['physical', 'magic'] as const).map((k) => <button type="button" key={k} role="radio" aria-checked={kind === k} className={kind === k ? 'on' : ''} onClick={() => setKind(k)}>{k === 'physical' ? 'Physical' : 'Magic'}</button>)}
      </div>
      <label className="td-check"><input type="checkbox" checked={resist} onChange={(e) => setResist(e.target.checked)} /> Resistance to this type (halves the damage)</label>
      <label className="td-check"><input type="checkbox" checked={direct} onChange={(e) => setDirect(e.target.checked)} /> Direct damage (Armor Slots cannot be used)</label>
      {setup.inShell && kind === 'physical' && <p className="td-note">You are in your shell: physical damage is reduced by your Armor Score ({setup.armorScore}).</p>}
      {setup.noArmor && <p className="td-note">Frenzy: you cannot use Armor Slots.</p>}
      {amount > 0 && <div className="td-result">
        {plain.steps.filter((s) => !s.startsWith('An Armor')).map((s) => <small key={s}>{s}</small>)}
        <p>{plain.amount} damage is <b>{NAMES[plain.base]}</b>{plain.base ? '' : ''}: <b>{line(plain)}</b></p>
        {armored.canArmor && <p className="td-armor">With an Armor Slot: <b>{line(armored)}</b>{setup.unyielding ? ' (Unyielding may save the slot)' : ''}</p>}
      </div>}
      {setup.fragile && amount > 0 && plain.level >= 2 && <p className="td-note warn">Fragile: Major or greater damage drops you out of your Beastform.</p>}
      <div className="td-actions">
        <button type="button" disabled={amount <= 0} onClick={() => apply(false)}>Take it: {amount > 0 ? line(plain) : '…'}</button>
        <button type="button" className="primary" disabled={amount <= 0 || !armored.canArmor} onClick={() => apply(true)} title={setup.noArmor ? 'Frenzy blocks Armor Slots' : direct ? 'Direct damage ignores armor' : setup.armorFree <= 0 ? 'No unmarked Armor Slots' : 'Mark an Armor Slot'}>Use an Armor Slot{armored.canArmor ? `: ${line(armored)}` : ''}</button>
      </div>
    </div>, document.body)}
  </>;
}
