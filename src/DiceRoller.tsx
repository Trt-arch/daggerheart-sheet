import { Suspense, lazy, useEffect, useRef, useState, type ReactNode } from 'react';
import './diceRoller.css';
import { playRoll, setSoundEnabled, soundEnabled } from './diceSound';
import type { AbilityRequest } from './abilities';

type Trait = 'Agility' | 'Strength' | 'Finesse' | 'Instinct' | 'Presence' | 'Knowledge';
const TRAITS: Trait[] = ['Agility', 'Strength', 'Finesse', 'Instinct', 'Presence', 'Knowledge'];

export type RollerProps = {
  /** Asks the roller to roll a plain trait check (from the dice button on the sheet's trait). */
  requestedTrait?: { trait: Trait; key: number; roll?: boolean } | null;
  /** Called once the request has been carried out, so it is not replayed when the roller is reopened. */
  onRequestHandled?: () => void;
  /** Asks for an attack with an equipped weapon: duality roll with its trait, then Hit (roll damage) or Miss (close). */
  attackRequest?: { slot: 0 | 1 | 2 | 3; trait: Trait | ''; key: number } | null;
  onAttackHandled?: () => void;
  traits: Record<Trait, string>;
  experiences: { name: string; modifier: string }[];
  proficiency: number;
  /** Extra damage from cards (Frenzy +10, Body Basher). */ damageBonus?: number;
  /** Bonuses to attack rolls and Spellcast Rolls from cards (Blade-touched, Arcana-touched). */ attackBonus?: number; spellBonus?: number;
  hopeCount: number;
  spellcastTrait: Trait | '';
  /** Free boxes left on the sheet, so costs that cannot be paid are blocked. */
  resources: { hope: number; stressFree: number; hpFree: number; stressMarked: number };
  ability: AbilityRequest | null;
  onClearAbility: () => void;
  onUsed: (request: AbilityRequest) => void;
  /** Called once a damage roll lands (Guardian's Unstoppable Die grows). */
  onDamageDealt?: () => void;
  /** Called when an ability is used successfully, so tokens it places can be put on its card. */
  onPlace?: (request: AbilityRequest) => void;
  /** Every roll result, for the sheet's change log. */
  onLog?: (line: string) => void;
  /** Primary, Secondary, then Beastform and Companion (`hidden` when the character has none). */
  weapons: { label: string; name: string; damage: string; hidden?: boolean }[];
  onApply: (change: { hope: number; stress: number; hp: number; armor?: number }) => void;
  onClose: () => void;
};

type Mode = 'normal' | 'advantage' | 'disadvantage';
type Duality = {
  id: number; hope: number; fear: number; extra: number | null; mods: { label: string; value: number }[];
  total: number; crit: boolean; outcome: 'hope' | 'fear' | 'crit'; hopeGain: number; hopeSpent: number; stressChange: number; title: string; difficulty?: number; success?: boolean; extraSign?: 1 | -1;
};

const Die3D = lazy(() => import('./Die3D'));

/** A 3D die (three.js, loaded on first use) or, when 3D is off or unavailable, the flat one passed as `flat`. */
function DieView({ three, sides, kind, value, rolling, crit, flat, size, onReroll, locked }: { onReroll?: () => void; locked?: boolean; three: boolean; sides: 4 | 6 | 8 | 10 | 12 | 20; kind: 'hope' | 'fear' | 'advantage' | 'disadvantage' | 'damage' | 'free'; value: number; rolling: boolean; crit?: boolean; flat: ReactNode; size?: number }) {
  const body = three ? <Suspense fallback={flat}><Die3D sides={sides} kind={kind} value={value} rolling={rolling} crit={crit} fallback={flat} size={size} /></Suspense> : flat;
  // clicking a die rolls just that die again
  return onReroll ? <button type="button" className="die-reroll" disabled={rolling || locked} title="Click to reroll this die" aria-label={`Reroll this d${sides}`} onClick={onReroll}>{body}</button> : <>{body}</>;
}

const DIE_SIDES = [4, 6, 8, 10, 12, 20] as const;
/** The dice of a damage or free roll: 3D dice when there are not too many of them (each is a WebGL canvas), flat tiles otherwise. */
function DiceRow({ three, dice, sides, kind, rolling, spin, only, onReroll }: { only?: number | null; onReroll?: (index: number) => void; three: boolean; dice: number[]; sides: number; kind: 'damage' | 'free'; rolling: boolean; spin: number }) {
  const ok = three && (DIE_SIDES as readonly number[]).includes(sides) && dice.length <= 8;
  return <>{dice.map((value, i) => {
    const spinning = rolling && (only == null || only === i);
    const flat = <div className={'dmg-die' + (spinning ? ' rolling' : '')} key={i + '-' + spin}><span>{value}</span><small>d{sides}</small></div>;
    const reroll = onReroll ? () => onReroll(i) : undefined;
    return ok ? <DieView key={i} three sides={sides as 4 | 6 | 8 | 10 | 12 | 20} kind={kind} value={value} rolling={spinning} size={dice.length > 4 ? 64 : 78} flat={flat} onReroll={reroll} />
      : reroll ? <button type="button" key={i} className="die-reroll" disabled={rolling} title="Click to reroll this die" onClick={reroll}>{flat}</button> : flat;
  })}</>;
}

const roll = (sides: number) => 1 + Math.floor(Math.random() * sides);
const num = (value: string) => { const n = parseInt(String(value).replace(/[^\d+-]/g, ''), 10); return Number.isFinite(n) ? n : 0; };
const signed = (n: number) => (n >= 0 ? '+' : '−') + Math.abs(n);

/** The advantage / disadvantage d6: a rounded cube face with the value on it. */
function D6({ value, rolling, mode, spin }: { value: number; rolling: boolean; mode: 'advantage' | 'disadvantage'; spin: number }) {
  return (
    <div className={`die die-d6 ${mode}${rolling ? ' rolling' : ''}`} key={'d6' + spin}>
      <svg viewBox="0 0 100 100" aria-hidden="true">
        <rect className="die-body" x="10" y="10" width="80" height="80" rx="16" />
        <rect className="die-facet" x="22" y="22" width="56" height="56" rx="10" />
      </svg>
      <span className="die-value">{value || ''}</span>
    </div>
  );
}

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
            <stop className={`stop-${kind}-0`} offset="0" /><stop className={`stop-${kind}-1`} offset=".58" /><stop className={`stop-${kind}-2`} offset="1" />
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

export default function DiceRoller(props: RollerProps) {
  const { traits, experiences, proficiency, hopeCount, spellcastTrait, resources, ability, onClearAbility, weapons, onClose } = props;
  const latest = useRef(props);
  latest.current = props;
  const [sound, setSound] = useState(soundEnabled);
  const three = true;
  const [costOn, setCostOn] = useState<boolean[]>([]);
  const [usedNote, setUsedNote] = useState('');
  const [tab, setTab] = useState<'duality' | 'damage' | 'dice'>('duality');
  const [freeSides, setFreeSides] = useState<number>(20);
  const [freeCount, setFreeCount] = useState(1);
  const [free, setFree] = useState<{ dice: number[]; sides: number } | null>(null);
  const [freeSpin, setFreeSpin] = useState(0);
  const [trait, setTrait] = useState<Trait | ''>('');
  const [manual, setManual] = useState('0');
  const [useExp, setUseExp] = useState(false);
  const [expIndex, setExpIndex] = useState(0);
  const [mode, setMode] = useState<Mode>('normal');
  const [rolling, setRolling] = useState(false);
  /** While one die is being rerolled: which one ('hope' | 'fear' | 'extra' for the duality dice, an index for the others). */
  const [only, setOnly] = useState<string | number | null>(null);
  const [shown, setShown] = useState({ hope: 0, fear: 0, extra: 0 });
  const [spin, setSpin] = useState(0);
  const [dmgSpin, setDmgSpin] = useState(0);
  const [rollKind, setRollKind] = useState<'duality' | 'damage'>('duality');
  const [successPay, setSuccessPay] = useState<{ hope: number; stress: number; hp: number; status: 'ask' | 'paid' | 'failed' | 'short' } | null>(null);
  const [result, setResult] = useState<Duality | null>(null);
  const [history, setHistory] = useState<string[]>([]);
  const pushLog = (line: string) => { setHistory((h) => [line, ...h].slice(0, 3)); latest.current.onLog?.(line); };
  const [weaponIndex, setWeaponIndex] = useState(0);
  const [critDamage, setCritDamage] = useState(false);
  /** True while the damage on screen was rolled for the attack in `result`, so a reroll of the attack can change its critical bonus. */
  const damageLink = useRef(false);
  const [damage, setDamage] = useState<{ dice: number[]; sides: number; flat: number; crit: number; total: number; note: string } | null>(null);
  const timer = useRef<number | undefined>(undefined);
  const ticker = useRef<number | undefined>(undefined);
  const pendingDone = useRef<(() => void) | null>(null);
  // Closing the roller mid-roll must not lose the result: finish it at once so Hope, Stress and costs still reach the sheet.
  useEffect(() => () => {
    window.clearTimeout(timer.current); window.clearInterval(ticker.current);
    const finish = pendingDone.current; pendingDone.current = null;
    if (finish) finish();
  }, []);
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const [attack, setAttack] = useState<{ slot: 0 | 1 | 2 | 3 } | null>(null);
  const attackKey = props.attackRequest?.key;
  useEffect(() => {
    const request = latest.current.attackRequest;
    if (!request) return;
    latest.current.onClearAbility();
    setTab('duality'); setResult(null); setDamage(null); setSuccessPay(null); setMode('normal'); setUseExp(false); setCritDamage(false);
    setTrait(request.trait); setWeaponIndex(request.slot); setAttack({ slot: request.slot });
    latest.current.onAttackHandled?.();
  }, [attackKey]);

  const [quickRoll, setQuickRoll] = useState(0);
  const traitRequestKey = props.requestedTrait?.key;
  useEffect(() => {
    const request = latest.current.requestedTrait;
    if (!request) return;
    latest.current.onClearAbility(); setAttack(null);
    setTab('duality'); setResult(null); setDamage(null); setSuccessPay(null); setTrait(request.trait);
    if (request.roll) setQuickRoll((n) => n + 1);
    latest.current.onRequestHandled?.();
  }, [traitRequestKey]);

  useEffect(() => { if (quickRoll) rollDualityRef.current(); }, [quickRoll]);

  const abilityKey = ability?.key;
  useEffect(() => {
    if (!ability) { setUsedNote(''); return; }
    setTab('duality'); setResult(null); setDamage(null); setUsedNote(''); setSuccessPay(null); setAttack(null);
    setCostOn(ability.costs.map((cost) => cost.leading));
    if (latest.current.spellcastTrait) setTrait(latest.current.spellcastTrait);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [abilityKey]);
  const chooseTrait = (next: Trait | '') => setTrait(next);
  /** Spellcast abilities always roll with the trait starred on the sheet. */
  const castTrait: Trait | '' = ability?.spellcast ? spellcastTrait : trait;
  const need = (kind: 'hope' | 'stress' | 'hp') => (ability?.costs ?? []).reduce((sum, cost, i) => sum + (costOn[i] && !cost.onSuccess && cost.kind === kind ? cost.n : 0), 0);
  const hopeNeeded = need('hope') + (useExp ? 1 : 0);
  const dualityRolling = rolling && rollKind === 'duality';
  const spinsDie = (which: string) => dualityRolling && (only == null || only === which);
  const cantPay = !!ability && (hopeNeeded > resources.hope || need('stress') > resources.stressFree || need('hp') > resources.hpFree);
  const reduced = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const animate = (kind: 'duality' | 'damage', frame: () => void, done: () => void, single: string | number | null = null) => {
    window.clearTimeout(timer.current); window.clearInterval(ticker.current);
    setOnly(single); setRollKind(kind); setRolling(true);
    // a single rerolled die keeps the others as they are: no new spin key for them
    if (single === null) { if (kind === 'duality') setSpin((s) => s + 1); else setDmgSpin((s) => s + 1); }
    ticker.current = window.setInterval(frame, 70);
    pendingDone.current = done;
    timer.current = window.setTimeout(() => { window.clearInterval(ticker.current); pendingDone.current = null; setRolling(false); setOnly(null); done(); }, reduced ? 250 : 1100);
  };

  const rollDualityRef = useRef<() => void>(() => {});
  const rollDuality = () => {
    if (rolling) return;
    const hope = roll(12), fear = roll(12);
    const extra = mode === 'normal' ? null : roll(6);
    const mods: { label: string; value: number }[] = [];
    if (castTrait) mods.push({ label: castTrait, value: num(traits[castTrait]) });
    const exp = useExp ? experiences[expIndex] : undefined;
    if (exp) mods.push({ label: exp.name || 'Experience', value: num(exp.modifier) });
    if (attack && !ability && props.attackBonus) mods.push({ label: 'Card bonus', value: props.attackBonus });
    if (ability?.spellcast && props.spellBonus) mods.push({ label: 'Card bonus', value: props.spellBonus });
    if (num(manual)) mods.push({ label: 'Modifier', value: num(manual) });
    const bonus = extra === null ? 0 : mode === 'advantage' ? extra : -extra;
    const total = hope + fear + bonus + mods.reduce((sum, m) => sum + m.value, 0);
    const crit = hope === fear;
    const outcome = crit ? 'crit' : hope > fear ? 'hope' : 'fear';
    const next: Duality = {
      id: Date.now(), extraSign: mode === 'disadvantage' ? -1 : 1, hope, fear, extra, mods, total, crit, outcome,
      hopeGain: outcome === 'fear' ? 0 : 1, hopeSpent: exp ? 1 : 0, stressChange: crit ? Math.min(1, latest.current.resources.stressMarked) : 0, // a critical clears a Stress, if one is marked
      title: [castTrait || 'Duality roll', mode !== 'normal' ? mode : ''].filter(Boolean).join(' · '),
    };
    if (attack && !ability) { const w = weapons[attack.slot]; next.title = (w?.name || w?.label || 'Weapon') + ' attack' + (castTrait ? ' · ' + castTrait : '') + (mode !== 'normal' ? ' · ' + mode : ''); }
    const target = ability?.spellcast ? (ability.difficulty ?? 0) : 0;
    if (target > 0) { next.difficulty = target; next.success = crit || total >= target; }
    if (ability) {
      next.title = ability.name + (castTrait ? ' · ' + castTrait : '');
      if (need('hope') || need('stress') || need('hp')) props.onApply({ hope: -need('hope'), stress: need('stress'), hp: need('hp') });
    }
    playRoll(reduced ? 250 : 1100, 2);
    if (ability?.limit) props.onUsed(ability);
    setUseExp(false);
    setResult(null); setSuccessPay(null);
    animate('duality', () => setShown({ hope: roll(12), fear: roll(12), extra: roll(6) }), () => {
      setShown({ hope, fear, extra: extra ?? 0 });
      setResult(next);
      if (ability && next.success !== false) latest.current.onPlace?.(ability);
      const owed = (kind: 'hope' | 'stress' | 'hp') => (ability?.costs ?? []).reduce((sum, cost, i) => sum + (costOn[i] && cost.onSuccess && cost.kind === kind ? cost.n : 0), 0);
      const due = { hope: owed('hope'), stress: owed('stress'), hp: owed('hp') };
      const net = next.hopeGain - next.hopeSpent;
      const left = latest.current.resources;
      let payNow = false;
      if (due.hope || due.stress || due.hp) {
        const knownSuccess = next.success ?? (crit && ability?.spellcast ? true : undefined); // a critical always succeeds, even against an unknown target
        if (knownSuccess === false) setSuccessPay({ ...due, status: 'failed' });
        else if (knownSuccess === true) {
          // success is known: pay the success costs right away, in the same sheet update as the roll's own Hope and Stress
          payNow = due.hope <= left.hope + net && due.stress <= left.stressFree + next.stressChange && due.hp <= left.hpFree;
          setSuccessPay({ ...due, status: payNow ? 'paid' : 'short' });
        } else setSuccessPay({ ...due, status: 'ask' });
      } else setSuccessPay(null);
      const change = {
        hope: net - (payNow ? due.hope : 0), stress: -next.stressChange + (payNow ? due.stress : 0), hp: payNow ? due.hp : 0,
      };
      if (change.hope || change.stress || change.hp) latest.current.onApply(change);
      pushLog(`${next.title}: ${total}${next.success === undefined ? '' : next.success ? ' vs ' + next.difficulty + ' — success' : ' vs ' + next.difficulty + ' — failure'} ${crit ? '(critical)' : outcome === 'hope' ? '(Hope)' : '(Fear)'}`);
    });
  };

  /** Clicking a duality die rolls that die again; the total, outcome, Hope gain and Stress follow, and success costs are paid or given back. */
  const rerollDuality = (which: 'hope' | 'fear' | 'extra') => {
    const old = result;
    if (rolling || !old) return;
    const hope = which === 'hope' ? roll(12) : old.hope, fear = which === 'fear' ? roll(12) : old.fear;
    const extra = which === 'extra' && old.extra !== null ? roll(6) : old.extra;
    const bonus = extra === null ? 0 : (old.extraSign ?? 1) * extra;
    const total = hope + fear + bonus + old.mods.reduce((sum, m) => sum + m.value, 0);
    const crit = hope === fear, outcome = crit ? 'crit' : hope > fear ? 'hope' : 'fear';
    const next: Duality = { ...old, id: Date.now(), hope, fear, extra, total, crit, outcome, hopeGain: outcome === 'fear' ? 0 : 1, stressChange: crit ? Math.min(1, latest.current.resources.stressMarked + old.stressChange) : 0 };
    if (old.difficulty) next.success = crit || total >= old.difficulty;
    playRoll(reduced ? 250 : 1100, 1);
    animate('duality', () => setShown({ hope: which === 'hope' ? roll(12) : old.hope, fear: which === 'fear' ? roll(12) : old.fear, extra: which === 'extra' ? roll(6) : old.extra ?? 0 }), () => {
      setShown({ hope, fear, extra: extra ?? 0 });
      setResult(next);
      // the new outcome changes Hope and Stress: apply the difference to the sheet
      let dh = next.hopeGain - old.hopeGain, ds = -(next.stressChange - old.stressChange), dhp = 0;
      const due = successPay && successPay.status !== 'ask' && successPay.status !== 'failed' && successPay.status !== 'short' ? successPay : null;
      const wasPaid = successPay?.status === 'paid';
      const winsNow = next.success ?? (crit && ability?.spellcast ? true : undefined);
      if (successPay && wasPaid && winsNow === false) { dh += successPay.hope; ds -= successPay.stress; dhp -= successPay.hp; setSuccessPay({ ...successPay, status: 'failed' }); }
      else if (successPay && (successPay.status === 'failed' || successPay.status === 'short') && winsNow === true) {
        const left = latest.current.resources;
        if (successPay.hope <= left.hope + dh && successPay.stress <= left.stressFree - ds && successPay.hp <= left.hpFree) { dh -= successPay.hope; ds += successPay.stress; dhp += successPay.hp; setSuccessPay({ ...successPay, status: 'paid' }); }
        else setSuccessPay({ ...successPay, status: 'short' });
      } else if (successPay && successPay.status === 'failed' && winsNow === undefined) setSuccessPay({ ...successPay, status: 'ask' });
      void due;
      // damage already rolled for this attack: a critical gained or lost on the reroll adds or removes the maximum of the damage dice
      if (damageLink.current && damage) {
        const maxCrit = damage.sides * damage.dice.length, newCrit = crit ? maxCrit : 0;
        if (newCrit !== damage.crit) {
          setDamage({ ...damage, crit: newCrit, total: damage.dice.reduce((a, b) => a + b, 0) + damage.flat + newCrit });
          setCritDamage(crit);
          pushLog(`Damage: ${damage.dice.reduce((a, b) => a + b, 0) + damage.flat + newCrit} (${crit ? 'now a critical' : 'no longer a critical'})`);
        }
      }
      if (dh || ds || dhp) latest.current.onApply({ hope: dh, stress: ds, hp: dhp });
      pushLog(`${next.title}: ${total} (rerolled ${which === 'extra' ? (old.extraSign === -1 ? 'disadvantage' : 'advantage') : which}) ${crit ? '(critical)' : outcome === 'hope' ? '(Hope)' : '(Fear)'}`);
    }, which);
  };

  /** Clicking a damage or Dice-tab die rolls that die again and updates the total. */
  const rerollDie = (target: 'damage' | 'free', index: number) => {
    if (rolling) return;
    const set = target === 'damage' ? damage : free;
    if (!set) return;
    const value = roll(set.sides);
    playRoll(reduced ? 250 : 1100, 1);
    const apply = (dice: number[]) => {
      if (target === 'free') { setFree({ dice, sides: set.sides }); return; }
      const d = damage!;
      setDamage({ ...d, dice, total: dice.reduce((a, b) => a + b, 0) + d.flat + d.crit });
    };
    animate('damage', () => apply(set.dice.map((v, i) => i === index ? roll(set.sides) : v)), () => {
      const dice = set.dice.map((v, i) => i === index ? value : v);
      apply(dice);
      const sum = dice.reduce((a, b) => a + b, 0);
      pushLog(target === 'free' ? `${dice.length}d${set.sides}: ${dice.join(' + ')} = ${sum} (rerolled)` : `Damage: ${sum + damage!.flat + damage!.crit} (rerolled)`);
    }, index);
  };

  /** The Dice tab: any number of d4 to d20, rolled with the same animation and sound. */
  const rollFree = () => {
    if (rolling) return;
    const dice = Array.from({ length: freeCount }, () => roll(freeSides));
    setFree(null);
    playRoll(reduced ? 250 : 1100, Math.min(freeCount, 6));
    animate('damage', () => setFree({ dice: dice.map(() => roll(freeSides)), sides: freeSides }), () => {
      setFree({ dice, sides: freeSides }); setFreeSpin((n) => n + 1);
      pushLog(`${freeCount}d${freeSides}: ${dice.join(' + ')} = ${dice.reduce((a, b) => a + b, 0)}`);
    });
  };

  const rollDamage = (critOverride?: boolean) => {
    if (rolling) return;
    const weapon = weapons[weaponIndex];
    const parsed = weapon ? parseDamage(weapon.damage) : null;
    if (!parsed) return;
    const count = Math.max(1, proficiency);
    const dice = Array.from({ length: count }, () => roll(parsed.sides));
    const crit = (critOverride ?? critDamage) ? parsed.sides * count : 0; // a critical adds the maximum of all the damage dice, on top of the normal roll
    damageLink.current = false;
    const flat = parsed.flat + (props.damageBonus ?? 0);
    const total = dice.reduce((a, b) => a + b, 0) + flat + crit;
    setDamage(null);
    playRoll(reduced ? 250 : 1100, count);
    animate('damage', () => setDamage({ dice: dice.map(() => roll(parsed.sides)), sides: parsed.sides, flat, crit, total: 0, note: parsed.note }), () => {
      setDamage({ dice, sides: parsed.sides, flat, crit, total, note: parsed.note });
      pushLog(`${weapon.name || weapon.label} damage: ${total}${parsed.note ? ' ' + parsed.note : ''}`);
      if (total > 0) latest.current.onDamageDealt?.();
    });
  };

  /** Pays the "on a success" costs when you confirm the roll hit (checked against what the sheet has right now). */
  const payOnSuccess = (due: { hope: number; stress: number; hp: number }) => {
    const now = latest.current.resources;
    if (due.hope > now.hope || due.stress > now.stressFree || due.hp > now.hpFree) { setSuccessPay({ ...due, status: 'short' }); return; }
    latest.current.onApply({ hope: -due.hope, stress: due.stress, hp: due.hp });
    setSuccessPay({ ...due, status: 'paid' });
  };

  const useAbilityOnly = () => {
    if (!ability || cantPay || usedNote) return;
    const gain = (kind: 'stress' | 'armor' | 'hp') => ability.clears.filter((c) => c.kind === kind).reduce((n, c) => n + c.n, 0);
    if (need('hope') || need('stress') || need('hp') || ability.clears.length) props.onApply({ hope: -need('hope'), stress: need('stress') - gain('stress'), hp: need('hp') - gain('hp'), armor: -gain('armor') });
    const cleared = [gain('stress') ? `${gain('stress')} Stress` : '', gain('armor') ? `${gain('armor')} Armor Slot${gain('armor') > 1 ? 's' : ''}` : '', gain('hp') ? `${gain('hp')} Hit Point${gain('hp') > 1 ? 's' : ''}` : ''].filter(Boolean).join(', ');
    const paid = [need('hope') ? `${need('hope')} Hope` : '', need('stress') ? `${need('stress')} Stress` : '', need('hp') ? `${need('hp')} Hit Point` : ''].filter(Boolean).join(', ');
    if (ability.limit) props.onUsed(ability);
    props.onPlace?.(ability);
    const note = [paid ? `Paid ${paid}.` : '', cleared ? `Cleared ${cleared}.` : '', ability.clearsAllies ? 'Clear the allies yourself.' : ''].filter(Boolean).join(' ');
    setUsedNote(note || 'Used.');
    pushLog(`${ability.name}: used${paid ? ' (' + paid + ')' : ''}${cleared ? ', cleared ' + cleared : ''}`);
  };

  const rollAbilityDamage = () => {
    const spec = ability?.damage;
    if (!spec || rolling) return;
    const count = spec.useProficiency ? Math.max(1, proficiency) : spec.count;
    const dice = Array.from({ length: count }, () => roll(spec.sides));
    const crit = result?.crit ? spec.sides * count : 0;
    const flat = spec.flat + (props.damageBonus ?? 0);
    const total = dice.reduce((a, b) => a + b, 0) + flat + crit;
    setDamage(null);
    playRoll(reduced ? 250 : 1100, count);
    animate('damage', () => setDamage({ dice: dice.map(() => roll(spec.sides)), sides: spec.sides, flat, crit, total: 0, note: spec.note }), () => {
      setDamage({ dice, sides: spec.sides, flat, crit, total, note: spec.note });
      pushLog(`${ability?.name} damage: ${total}${spec.note ? ' ' + spec.note : ''}`);
      if (total > 0) latest.current.onDamageDealt?.();
    });
  };

  const noRoll = !!ability && !ability.spellcast; // abilities without a Spellcast Roll are only paid for, never rolled
  const outcomeText = result ? (result.crit ? 'Critical success!' : result.outcome === 'hope' ? 'With Hope' : 'With Fear') : '';
  const changes = result ? [
    result.hopeGain ? '+1 Hope' : '',
    result.hopeSpent ? '−1 Hope (experience)' : '',
    result.stressChange ? 'Stress −1' : '',
  ].filter(Boolean) : [];
  const weapon = weapons[weaponIndex];
  const parsedDamage = weapon ? parseDamage(weapon.damage) : null;
  const liveExperiences = experiences.map((exp, index) => ({ exp, index })).filter(({ exp }) => exp.name.trim() || exp.modifier.trim());

  rollDualityRef.current = rollDuality;
  return (
    <aside className="roller" role="dialog" aria-label="Dice roller">
      <header>
        <div className="roller-tabs" role="tablist">
          <button type="button" role="tab" aria-selected={tab === 'duality'} className={tab === 'duality' ? 'on' : ''} onClick={() => setTab('duality')}>Duality</button>
          <button type="button" role="tab" aria-selected={tab === 'damage'} className={tab === 'damage' ? 'on' : ''} onClick={() => setTab('damage')}>Damage</button>
          <button type="button" role="tab" aria-selected={tab === 'dice'} className={tab === 'dice' ? 'on' : ''} onClick={() => setTab('dice')}>Dice</button>
        </div>
        <div className="roller-head-actions">
          <button type="button" className={'roller-sound' + (sound ? ' on' : '')} aria-pressed={sound} aria-label={sound ? 'Mute dice sounds' : 'Turn dice sounds on'} title={sound ? 'Sound on' : 'Sound off'}
            onClick={() => { const next = !sound; setSound(next); setSoundEnabled(next); }}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4zM15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11" />{!sound && <path d="M3 3l18 18" />}</svg>
          </button>
          <button type="button" className="roller-close" onClick={onClose} aria-label="Close dice roller" title="Close (R)">×</button>
        </div>
      </header>

      {tab === 'duality' ? <>
        {attack && !ability && <p className="roller-cast-trait">Attack with <b>{weapons[attack.slot]?.name || weapons[attack.slot]?.label}</b>{castTrait ? <> · rolls <b>{castTrait} {signed(num(traits[castTrait]))}</b></> : <> · pick the weapon's trait below</>}</p>}
        {ability && <div className="roller-ability">
          <div className="roller-ability-head">
            <div><strong>{ability.name}</strong><small>{ability.card}</small></div>
            <button type="button" className="roller-ability-clear" onClick={onClearAbility} aria-label="Stop rolling this ability" title="Back to a plain roll">×</button>
          </div>
          <p className="roller-ability-text">{ability.text}</p>
          {ability.costs.length > 0 && <div className="roller-costs">
            {[false, true].map((later) => {
              const group = ability.costs.map((cost, i) => ({ cost, i })).filter(({ cost }) => cost.onSuccess === later);
              if (!group.length) return null;
              return <div key={String(later)} className="roller-cost-group">
                <span className="roller-label">{later ? 'Pay only if it succeeds' : 'Pay now'} <small>(tick what you are spending)</small></span>
                {group.map(({ cost, i }) => {
                  const have = cost.kind === 'hope' ? resources.hope : cost.kind === 'stress' ? resources.stressFree : resources.hpFree;
                  const name = cost.kind === 'hope' ? 'Hope' : cost.kind === 'stress' ? 'Stress' : 'Hit Point';
                  const blocked = !later && have < cost.n;
                  return <label key={i} className={'roller-check' + (blocked ? ' disabled' : '')}>
                    <input type="checkbox" checked={!!costOn[i]} disabled={blocked}
                      onChange={(event) => setCostOn((cur) => cur.map((on, j) => j === i ? event.target.checked : on))} />
                    {cost.kind === 'hope' ? 'Spend' : 'Mark'} {cost.n} {name}{cost.n > 1 && cost.kind === 'hp' ? 's' : ''}
                    <small>{blocked ? ' · not enough' : ''}</small></label>;
                })}
              </div>;
            })}
          </div>}
          {ability.spellcast && (spellcastTrait
            ? <p className="roller-cast-trait">Spellcast trait <b>★ {spellcastTrait} {signed(num(traits[spellcastTrait]))}</b>{ability.difficulty ? <> · Difficulty <b>{ability.difficulty}</b></> : <> · against the target</>}</p>
            : <p className="roller-note">Pick your Spellcast trait: click the ★ next to a trait name on the sheet.</p>)}
        </div>}
        {!noRoll && <div className="roller-stage" aria-live="polite">
          <div className="die-wrap"><DieView three={three} sides={12} kind="hope" value={spinsDie('hope') ? shown.hope : result?.hope ?? 0} rolling={spinsDie('hope')} crit={!!result?.crit} onReroll={() => rerollDuality('hope')} locked={!result} flat={<D12 kind="hope" value={spinsDie('hope') ? shown.hope : result?.hope ?? 0} rolling={spinsDie('hope')} crit={!!result?.crit} spin={spin} />} /><span className="die-label hope">Hope</span></div>
          <div className="die-wrap"><DieView three={three} sides={12} kind="fear" value={spinsDie('fear') ? shown.fear : result?.fear ?? 0} rolling={spinsDie('fear')} crit={!!result?.crit} onReroll={() => rerollDuality('fear')} locked={!result} flat={<D12 kind="fear" value={spinsDie('fear') ? shown.fear : result?.fear ?? 0} rolling={spinsDie('fear')} crit={!!result?.crit} spin={spin} />} /><span className="die-label fear">Fear</span></div>
          {mode !== 'normal' && <div className="die-wrap"><DieView three={three} sides={6} kind={mode} value={spinsDie('extra') ? shown.extra : result?.extra ?? 0} rolling={spinsDie('extra')} onReroll={() => rerollDuality('extra')} locked={!result || result.extra === null} flat={<D6 mode={mode} value={spinsDie('extra') ? shown.extra : result?.extra ?? 0} rolling={spinsDie('extra')} spin={spin} />} /><span className={'die-label ' + mode}>{mode === 'advantage' ? 'Advantage' : 'Disadvantage'}</span></div>}
        </div>}
        {noRoll ? null : result && !dualityRolling ? <div className={`roller-result ${result.outcome}`}>
          <div className="roller-total">{result.total}</div>
          <div className="roller-outcome">{outcomeText}</div>
          {result.success !== undefined && <div className={'roller-verdict ' + (result.success ? 'ok' : 'bad')}>{result.success ? 'Success' : 'Failure'} <small>vs {result.difficulty}</small></div>}
          {!attack && <div className="roller-breakdown">
            {result.hope} + {result.fear}
            {result.extra !== null && <> {result.extra && mode !== 'disadvantage' ? '+' : '−'} {result.extra}<small> d6</small></>}
            {result.mods.map((m, i) => <span key={i}> {m.value >= 0 ? '+' : '−'} {Math.abs(m.value)}<small> {m.label}</small></span>)}
          </div>}
          {!attack && changes.length > 0 && <p className="roller-applied">{changes.join(' · ')} <small>added to your sheet</small></p>}
          {!attack && result.outcome === 'fear' && <p className="roller-note">The GM gains a Fear.</p>}
          {successPay?.status === 'ask' && <button type="button" className="roller-apply" onClick={() => payOnSuccess(successPay)}>It succeeded: pay {[successPay.hope ? successPay.hope + ' Hope' : '', successPay.stress ? successPay.stress + ' Stress' : '', successPay.hp ? successPay.hp + ' Hit Point' : ''].filter(Boolean).join(', ')}</button>}
          {successPay?.status === 'paid' && <p className="roller-applied">Success: cost paid <small>on your sheet</small></p>}
          {successPay?.status === 'failed' && <p className="roller-note">Failed: the success cost was not spent.</p>}
          {successPay?.status === 'short' && <p className="roller-note">Not enough resources left to pay the success cost.</p>}
          {attack && !ability && <div className="roller-hitmiss">
            <button type="button" className="roller-go hit" onClick={() => { const crit = !!result.crit; setAttack(null); setCritDamage(crit); setTab('damage'); setDamage(null); rollDamage(crit); damageLink.current = true; }}>Hit: roll damage</button>
            <button type="button" className="roller-go miss" onClick={() => { const w = weapons[attack.slot]; pushLog(`${w?.name || w?.label || 'Weapon'} attack: miss`); onClose(); }}>Miss</button>
          </div>}
        </div> : <div className="roller-result idle">{dualityRolling ? 'Rolling…' : 'Choose a trait and roll.'}</div>}
        {ability?.damage && !rolling && (noRoll ? !!usedNote : !!result && result.success !== false) && <button type="button" className="roller-go secondary" onClick={rollAbilityDamage}>
          Roll damage: {ability.damage.useProficiency ? Math.max(1, proficiency) : ability.damage.count}d{ability.damage.sides}{ability.damage.flat ? '+' + ability.damage.flat : ''} {ability.damage.note}</button>}
        {ability?.damage && damage && <div className="roller-damage" aria-live="polite">
          <DiceRow three={three} dice={damage.dice} sides={damage.sides} kind="damage" rolling={rolling} spin={dmgSpin} only={typeof only === 'number' ? only : null} onReroll={(i) => rerollDie('damage', i)} />
        </div>}
        {ability?.damage && damage && !rolling && damage.total > 0 && <div className="roller-result hope">
          <div className="roller-total">{damage.total}</div><div className="roller-outcome">{damage.note ? damage.note + ' damage' : 'Damage'}</div>
          <div className="roller-breakdown">{damage.dice.join(' + ')}{damage.flat ? ` + ${damage.flat}` : ''}{damage.crit ? ` + ${damage.crit} crit` : ''}</div></div>}
        {usedNote && <p className="roller-applied">{usedNote}</p>}

        {!(attack && result && !dualityRolling) && <>
        {!ability && <div className="roller-group">
          <span className="roller-label">Trait</span>
          <div className="roller-chips">
            <button type="button" className={trait === '' ? 'on' : ''} onClick={() => chooseTrait('')}>None</button>
            {TRAITS.map((name) => <button type="button" key={name} className={trait === name ? 'on' : ''} onClick={() => chooseTrait(name)}>
              {name.slice(0, 3)}{spellcastTrait === name ? ' ★' : ''} <b>{signed(num(traits[name]))}</b></button>)}
          </div>
        </div>}
        {liveExperiences.length > 0 && !noRoll && <div className="roller-group">
          <label className={'roller-check roller-exp' + (hopeCount < 1 ? ' disabled' : '')}>
            <input type="checkbox" checked={useExp && hopeCount > 0} disabled={hopeCount < 1} onChange={(event) => setUseExp(event.target.checked)} />
            Use an experience <small>(spend 1 Hope{hopeCount < 1 ? ' · you have none' : ''})</small>
          </label>
          {useExp && <div className="roller-chips">
            {liveExperiences.map(({ exp, index }) => <button type="button" key={index} className={expIndex === index ? 'on' : ''}
              aria-pressed={expIndex === index} onClick={() => setExpIndex(index)}>
              {exp.name || 'Experience ' + (index + 1)} <b>{signed(num(exp.modifier))}</b></button>)}
          </div>}
        </div>}
        {!noRoll && <div className="roller-row">
          <div className="roller-group">
            <span className="roller-label">Roll with</span>
            <div className="roller-chips">
              {(['normal', 'advantage', 'disadvantage'] as const).map((m) => <button type="button" key={m} className={mode === m ? 'on' : ''} onClick={() => setMode(m)}>
                {m === 'normal' ? 'Normal' : m === 'advantage' ? 'Advantage +d6' : 'Disadvantage −d6'}</button>)}
            </div>
          </div>
          <label className="roller-group roller-manual"><span className="roller-label">Modifier</span>
            <input type="number" value={manual} onChange={(event) => setManual(event.target.value)} /></label>
        </div>}
        {ability && !ability.spellcast
          ? <button type="button" className="roller-go" onClick={useAbilityOnly} disabled={cantPay || !!usedNote}>{usedNote ? 'Used (reopen the ability to use it again)' : cantPay ? 'Cannot pay the cost' : 'Use ' + ability.name}</button>
          : <button type="button" className="roller-go" onClick={rollDuality} disabled={rolling || cantPay || (!!ability && !castTrait)}>
            {rolling ? 'Rolling…' : cantPay ? 'Cannot pay the cost' : ability ? 'Cast: pay and roll' : 'Roll the dice'}</button>}
        </>}
      </> : tab === 'dice' ? <>
        <div className="roller-group">
          <span className="roller-label">Dice</span>
          <div className="roller-chips">
            {DIE_SIDES.map((n) => <button type="button" key={n} className={freeSides === n ? 'on' : ''} aria-pressed={freeSides === n} onClick={() => { setFreeSides(n); setFree(null); }}>d{n}</button>)}
          </div>
        </div>
        <div className="roller-group">
          <span className="roller-label">How many</span>
          <div className="roller-chips">
            {[1, 2, 3, 4, 5, 6].map((n) => <button type="button" key={n} className={freeCount === n ? 'on' : ''} aria-pressed={freeCount === n} onClick={() => { setFreeCount(n); setFree(null); }}>{n}</button>)}
          </div>
        </div>
        <div className="roller-damage" aria-live="polite">
          {free && <DiceRow three={three} dice={free.dice} sides={free.sides} kind="free" rolling={rolling} spin={freeSpin} only={typeof only === 'number' ? only : null} onReroll={(i) => rerollDie('free', i)} />}
        </div>
        {free && !rolling && <div className="roller-result hope">
          <div className="roller-total">{free.dice.reduce((a, b) => a + b, 0)}</div>
          <div className="roller-outcome">{free.dice.length}d{free.sides}</div>
          {free.dice.length > 1 && <div className="roller-breakdown">{free.dice.join(' + ')}</div>}
        </div>}
        <button type="button" className="roller-go" onClick={rollFree} disabled={rolling}>{rolling ? 'Rolling…' : `Roll ${freeCount}d${freeSides}`}</button>
      </> : <>
        <div className="roller-group">
          <span className="roller-label">Weapon</span>
          <div className="roller-chips">
            {weapons.map((w, i) => w.hidden ? null : <button type="button" key={w.label} className={weaponIndex === i ? 'on' : ''} onClick={() => { setWeaponIndex(i); setDamage(null); }}>
              {w.label}: {w.name || 'unnamed'} <b>{w.damage || '—'}</b></button>)}
          </div>
        </div>
        <p className="roller-note">{parsedDamage
          ? `Rolls ${Math.max(1, proficiency)}d${parsedDamage.sides}${parsedDamage.flat ? signed(parsedDamage.flat) : ''} (your Proficiency is ${Math.max(1, proficiency)}).`
          : 'Add damage like “d8+1 phy” to the weapon on the sheet to roll it here.'}</p>
        <label className="roller-check"><input type="checkbox" checked={critDamage} onChange={(event) => setCritDamage(event.target.checked)} /> Critical success (adds the maximum of the damage dice)</label>
        <div className="roller-damage" aria-live="polite">
          {damage && <DiceRow three={three} dice={damage.dice} sides={damage.sides} kind="damage" rolling={rolling} spin={dmgSpin} only={typeof only === 'number' ? only : null} onReroll={(i) => rerollDie('damage', i)} />}
        </div>
        {damage && !rolling && damage.total > 0 && <div className="roller-result hope">
          <div className="roller-total">{damage.total}</div>
          <div className="roller-outcome">{damage.note || 'Damage'}</div>
          <div className="roller-breakdown">{damage.dice.join(' + ')}{damage.flat ? ` ${damage.flat >= 0 ? '+' : '−'} ${Math.abs(damage.flat)}` : ''}{damage.crit ? ` + ${damage.crit} crit` : ''}</div>
        </div>}
        <button type="button" className="roller-go" onClick={() => rollDamage()} disabled={rolling || !parsedDamage}>{rolling ? 'Rolling…' : 'Roll damage'}</button>
      </>}

      {history.length > 0 && <div className="roller-history"><span className="roller-label">Recent rolls</span>
        <ol>{history.map((line, i) => <li key={i}>{line}</li>)}</ol></div>}
    </aside>
  );
}
