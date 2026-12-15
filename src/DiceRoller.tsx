import { useEffect, useRef, useState } from 'react';
import './diceRoller.css';

type Trait = 'Agility' | 'Strength' | 'Finesse' | 'Instinct' | 'Presence' | 'Knowledge';
const TRAITS: Trait[] = ['Agility', 'Strength', 'Finesse', 'Instinct', 'Presence', 'Knowledge'];

export type RollerProps = {
  traits: Record<Trait, string>;
  experiences: { name: string; modifier: string }[];
  proficiency: number;
  weapons: { label: string; name: string; damage: string }[];
  onApply: (change: { hope: number; stress: number }) => void;
  onClose: () => void;
};

type Mode = 'normal' | 'advantage' | 'disadvantage';
type Duality = {
  id: number; hope: number; fear: number; extra: number | null; mods: { label: string; value: number }[];
  total: number; crit: boolean; outcome: 'hope' | 'fear' | 'crit'; hopeChange: number; stressChange: number; applied: boolean; title: string;
};

const roll = (sides: number) => 1 + Math.floor(Math.random() * sides);
const num = (value: string) => { const n = parseInt(String(value).replace(/[^\d+-]/g, ''), 10); return Number.isFinite(n) ? n : 0; };
const signed = (n: number) => (n >= 0 ? '+' : '−') + Math.abs(n);

/** A face-on d12: outer decagon, inner pentagon and the edges between them. */
function D12({ value, kind, rolling, crit, spin }: { value: number; kind: 'hope' | 'fear'; rolling: boolean; crit: boolean; spin: number }) {
  const pt = (r: number, deg: number) => [50 + r * Math.cos((deg * Math.PI) / 180), 50 + r * Math.sin((deg * Math.PI) / 180)] as const;
  const outer = Array.from({ length: 10 }, (_, i) => pt(46, -90 + 18 + i * 36));
  const inner = Array.from({ length: 5 }, (_, i) => pt(25, -90 + i * 72));
  const join = (pts: readonly (readonly [number, number])[]) => pts.map((p) => p[0].toFixed(1) + ',' + p[1].toFixed(1)).join(' ');
  const edges = inner.flatMap((p, i) => [outer[(2 * i + 9) % 10], outer[(2 * i + 1) % 10]].map((o) => [p, o] as const));
  return (
    <div className={`die die-${kind}${rolling ? ' rolling' : ''}${crit && !rolling ? ' crit' : ''}`} key={spin}>
      <svg viewBox="0 0 100 100" aria-hidden="true">
        <defs>
          <radialGradient id={'g-' + kind} cx="35%" cy="30%" r="80%">
            {kind === 'hope'
              ? <><stop offset="0" stopColor="#3f78e8" /><stop offset=".6" stopColor="#1b3f9c" /><stop offset="1" stopColor="#0b1f5a" /></>
              : <><stop offset="0" stopColor="#3a3b44" /><stop offset=".55" stopColor="#14141a" /><stop offset="1" stopColor="#050507" /></>}
          </radialGradient>
        </defs>
        <polygon className="die-body" points={join(outer)} fill={`url(#g-${kind})`} />
        <polygon className="die-facet" points={join(inner)} />
        {edges.map(([a, b], i) => <line className="die-edge" key={i} x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} />)}
      </svg>
      <span className="die-value">{value || ''}</span>
    </div>
  );
}

/** Parses damage text such as "d8+1 phy" or "2d6+3 mag". */
function parseDamage(text: string): { sides: number; flat: number; note: string } | null {
  const match = /(\d*)d(\d+)\s*([+-]\s*\d+)?\s*(.*)/i.exec(text);
  if (!match) return null;
  return { sides: Number(match[2]), flat: match[3] ? Number(match[3].replace(/\s/g, '')) : 0, note: match[4].trim() };
}

export default function DiceRoller({ traits, experiences, proficiency, weapons, onApply, onClose }: RollerProps) {
  const [tab, setTab] = useState<'duality' | 'damage'>('duality');
  const [trait, setTrait] = useState<Trait | ''>('');
  const [manual, setManual] = useState('0');
  const [usedExp, setUsedExp] = useState<number[]>([]);
  const [mode, setMode] = useState<Mode>('normal');
  const [rolling, setRolling] = useState(false);
  const [shown, setShown] = useState({ hope: 0, fear: 0, extra: 0 });
  const [spin, setSpin] = useState(0);
  const [result, setResult] = useState<Duality | null>(null);
  const [history, setHistory] = useState<string[]>([]);
  const [weaponIndex, setWeaponIndex] = useState(0);
  const [critDamage, setCritDamage] = useState(false);
  const [damage, setDamage] = useState<{ dice: number[]; sides: number; flat: number; crit: number; total: number; note: string } | null>(null);
  const timer = useRef<number | undefined>(undefined);
  const ticker = useRef<number | undefined>(undefined);
  useEffect(() => () => { window.clearTimeout(timer.current); window.clearInterval(ticker.current); }, []);
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const reduced = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const animate = (frame: () => void, done: () => void) => {
    window.clearTimeout(timer.current); window.clearInterval(ticker.current);
    setRolling(true); setSpin((s) => s + 1);
    ticker.current = window.setInterval(frame, 70);
    timer.current = window.setTimeout(() => { window.clearInterval(ticker.current); setRolling(false); done(); }, reduced ? 250 : 950);
  };

  const rollDuality = () => {
    if (rolling) return;
    const hope = roll(12), fear = roll(12);
    const extra = mode === 'normal' ? null : roll(6);
    const mods: { label: string; value: number }[] = [];
    if (trait) mods.push({ label: trait, value: num(traits[trait]) });
    const exps = usedExp.map((i) => experiences[i]).filter(Boolean);
    exps.forEach((exp) => mods.push({ label: exp.name || 'Experience', value: num(exp.modifier) }));
    if (num(manual)) mods.push({ label: 'Modifier', value: num(manual) });
    const bonus = extra === null ? 0 : mode === 'advantage' ? extra : -extra;
    const total = hope + fear + bonus + mods.reduce((sum, m) => sum + m.value, 0);
    const crit = hope === fear;
    const outcome = crit ? 'crit' : hope > fear ? 'hope' : 'fear';
    const hopeChange = (outcome === 'fear' ? 0 : 1) - exps.length;
    const next: Duality = {
      id: Date.now(), hope, fear, extra, mods, total, crit, outcome, hopeChange, stressChange: crit ? 1 : 0, applied: false,
      title: [trait || 'Duality roll', mode !== 'normal' ? mode : ''].filter(Boolean).join(' · '),
    };
    setResult(null);
    animate(() => setShown({ hope: roll(12), fear: roll(12), extra: roll(6) }), () => {
      setShown({ hope, fear, extra: extra ?? 0 });
      setResult(next);
      setHistory((h) => [`${next.title}: ${total} ${crit ? 'critical success' : outcome === 'hope' ? 'with Hope' : 'with Fear'} (${hope}+${fear})`, ...h].slice(0, 8));
    });
  };

  const rollDamage = () => {
    if (rolling) return;
    const weapon = weapons[weaponIndex];
    const parsed = weapon ? parseDamage(weapon.damage) : null;
    if (!parsed) return;
    const count = Math.max(1, proficiency);
    const dice = Array.from({ length: count }, () => roll(parsed.sides));
    const crit = critDamage ? parsed.sides : 0;
    const total = dice.reduce((a, b) => a + b, 0) + parsed.flat + crit;
    setDamage(null);
    animate(() => setDamage({ dice: dice.map(() => roll(parsed.sides)), sides: parsed.sides, flat: parsed.flat, crit, total: 0, note: parsed.note }), () => {
      setDamage({ dice, sides: parsed.sides, flat: parsed.flat, crit, total, note: parsed.note });
      setHistory((h) => [`${weapon.name || weapon.label} damage: ${total}${parsed.note ? ' ' + parsed.note : ''}`, ...h].slice(0, 8));
    });
  };

  const apply = () => {
    if (!result || result.applied) return;
    onApply({ hope: result.hopeChange, stress: result.stressChange });
    setResult({ ...result, applied: true });
  };

  const outcomeText = result ? (result.crit ? 'Critical success!' : result.outcome === 'hope' ? 'With Hope' : 'With Fear') : '';
  const applyText = result ? [
    result.hopeChange ? `${result.hopeChange > 0 ? '+' : '−'}${Math.abs(result.hopeChange)} Hope` : '',
    result.stressChange ? 'clear 1 Stress' : '',
  ].filter(Boolean).join(', ') : '';
  const weapon = weapons[weaponIndex];
  const parsedDamage = weapon ? parseDamage(weapon.damage) : null;
  const liveExperiences = experiences.map((exp, index) => ({ exp, index })).filter(({ exp }) => exp.name.trim() || exp.modifier.trim());

  return (
    <aside className="roller" role="dialog" aria-label="Dice roller">
      <header>
        <div className="roller-tabs" role="tablist">
          <button type="button" role="tab" aria-selected={tab === 'duality'} className={tab === 'duality' ? 'on' : ''} onClick={() => setTab('duality')}>Duality roll</button>
          <button type="button" role="tab" aria-selected={tab === 'damage'} className={tab === 'damage' ? 'on' : ''} onClick={() => setTab('damage')}>Damage</button>
        </div>
        <button type="button" className="roller-close" onClick={onClose} aria-label="Close dice roller" title="Close (R)">×</button>
      </header>

      {tab === 'duality' ? <>
        <div className="roller-stage" aria-live="polite">
          <div className="die-wrap"><D12 kind="hope" value={rolling ? shown.hope : result?.hope ?? 0} rolling={rolling} crit={!!result?.crit} spin={spin} /><span className="die-label hope">Hope</span></div>
          <div className="die-wrap"><D12 kind="fear" value={rolling ? shown.fear : result?.fear ?? 0} rolling={rolling} crit={!!result?.crit} spin={spin} /><span className="die-label fear">Fear</span></div>
        </div>
        {result && !rolling ? <div className={`roller-result ${result.outcome}`}>
          <div className="roller-total">{result.total}</div>
          <div className="roller-outcome">{outcomeText}</div>
          <div className="roller-breakdown">
            {result.hope} + {result.fear}
            {result.extra !== null && <> {result.extra && mode !== 'disadvantage' ? '+' : '−'} {result.extra}<small> d6</small></>}
            {result.mods.map((m, i) => <span key={i}> {m.value >= 0 ? '+' : '−'} {Math.abs(m.value)}<small> {m.label}</small></span>)}
          </div>
          {applyText
            ? <button type="button" className="roller-apply" disabled={result.applied} onClick={apply}>{result.applied ? 'Applied to sheet' : 'Apply to sheet: ' + applyText}</button>
            : <p className="roller-note">{result.outcome === 'fear' ? 'The GM gains a Fear.' : ''}</p>}
        </div> : <div className="roller-result idle">{rolling ? 'Rolling…' : 'Choose a trait and roll.'}</div>}

        <div className="roller-group">
          <span className="roller-label">Trait</span>
          <div className="roller-chips">
            <button type="button" className={trait === '' ? 'on' : ''} onClick={() => setTrait('')}>None</button>
            {TRAITS.map((name) => <button type="button" key={name} className={trait === name ? 'on' : ''} onClick={() => setTrait(name)}>
              {name.slice(0, 3)} <b>{signed(num(traits[name]))}</b></button>)}
          </div>
        </div>
        {liveExperiences.length > 0 && <div className="roller-group">
          <span className="roller-label">Experiences <small>(each costs 1 Hope)</small></span>
          <div className="roller-chips">
            {liveExperiences.map(({ exp, index }) => <button type="button" key={index} className={usedExp.includes(index) ? 'on' : ''}
              aria-pressed={usedExp.includes(index)} onClick={() => setUsedExp((cur) => cur.includes(index) ? cur.filter((i) => i !== index) : [...cur, index])}>
              {exp.name || 'Experience ' + (index + 1)} <b>{signed(num(exp.modifier))}</b></button>)}
          </div>
        </div>}
        <div className="roller-row">
          <div className="roller-group">
            <span className="roller-label">Roll with</span>
            <div className="roller-chips">
              {(['normal', 'advantage', 'disadvantage'] as const).map((m) => <button type="button" key={m} className={mode === m ? 'on' : ''} onClick={() => setMode(m)}>
                {m === 'normal' ? 'Normal' : m === 'advantage' ? 'Advantage +d6' : 'Disadvantage −d6'}</button>)}
            </div>
          </div>
          <label className="roller-group roller-manual"><span className="roller-label">Modifier</span>
            <input type="number" value={manual} onChange={(event) => setManual(event.target.value)} /></label>
        </div>
        <button type="button" className="roller-go" onClick={rollDuality} disabled={rolling}>{rolling ? 'Rolling…' : 'Roll the dice'}</button>
      </> : <>
        <div className="roller-group">
          <span className="roller-label">Weapon</span>
          <div className="roller-chips">
            {weapons.map((w, i) => <button type="button" key={w.label} className={weaponIndex === i ? 'on' : ''} onClick={() => { setWeaponIndex(i); setDamage(null); }}>
              {w.label}: {w.name || 'unnamed'} <b>{w.damage || '—'}</b></button>)}
          </div>
        </div>
        <p className="roller-note">{parsedDamage
          ? `Rolls ${Math.max(1, proficiency)}d${parsedDamage.sides}${parsedDamage.flat ? signed(parsedDamage.flat) : ''} (your Proficiency is ${Math.max(1, proficiency)}).`
          : 'Add damage like “d8+1 phy” to the weapon on the sheet to roll it here.'}</p>
        <label className="roller-check"><input type="checkbox" checked={critDamage} onChange={(event) => setCritDamage(event.target.checked)} /> Critical success (adds the maximum die value)</label>
        <div className="roller-damage" aria-live="polite">
          {damage?.dice.map((value, i) => <div className={'dmg-die' + (rolling ? ' rolling' : '')} key={i + '-' + spin}><span>{value}</span><small>d{damage.sides}</small></div>)}
        </div>
        {damage && !rolling && damage.total > 0 && <div className="roller-result hope">
          <div className="roller-total">{damage.total}</div>
          <div className="roller-outcome">{damage.note || 'Damage'}</div>
          <div className="roller-breakdown">{damage.dice.join(' + ')}{damage.flat ? ` ${damage.flat >= 0 ? '+' : '−'} ${Math.abs(damage.flat)}` : ''}{damage.crit ? ` + ${damage.crit} crit` : ''}</div>
        </div>}
        <button type="button" className="roller-go" onClick={rollDamage} disabled={rolling || !parsedDamage}>{rolling ? 'Rolling…' : 'Roll damage'}</button>
      </>}

      {history.length > 0 && <div className="roller-history"><span className="roller-label">Recent rolls</span>
        <ol>{history.map((line, i) => <li key={i}>{line}</li>)}</ol></div>}
    </aside>
  );
}
