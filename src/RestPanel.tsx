import { useEffect, useState } from 'react';
import './diceRoller.css';

export type RestKind = 'short' | 'long' | 'full';
export type RestChange = { hp: number; stress: number; armor: number; hope: number };
type Move = 'wounds' | 'stress' | 'armor' | 'prepare' | 'project';
type Props = {
  level: string;
  marked: { hp: number; stress: number; armor: number; hope: number };
  max: { hp: number; stress: number; armor: number; hope: number };
  onRest: (change: RestChange, kind: RestKind) => void;
  onClose: () => void;
};

const roll = (sides: number) => 1 + Math.floor(Math.random() * sides);
const tierOf = (level: number) => (level >= 8 ? 4 : level >= 5 ? 3 : level >= 2 ? 2 : 1);

const NAMES: Record<RestKind, Record<Move, string>> = {
  short: { wounds: 'Tend to Wounds', stress: 'Catch Your Breath', armor: 'Adjust Armor', prepare: 'Prepare', project: '' },
  long: { wounds: 'Tend to Wounds', stress: 'Recover Your Mind', armor: 'Repair Armor', prepare: 'Prepare for the Next Day', project: 'Work on a Project' },
  full: { wounds: '', stress: '', armor: '', prepare: '', project: '' },
};
const HINT: Record<RestKind, string> = {
  short: 'The GM gains 1d2 Fear. Each character takes two actions: Tend to Wounds, Catch Your Breath and Adjust Armor each recover 1 + your Tier; Prepare gains 1 Hope (2 with a party member). Other actions outside the system are allowed too (foraging, searching a document for clues).',
  long: 'The GM gains 1 + 1d4 Fear. First you automatically recover Hit Points and Stress equal to your Tier. Then you take two more actions: Tend to Wounds, Recover Your Mind and Repair Armor each recover 1d4 (or 2); Prepare for the Next Day gains 1 Hope (2 with the party); or Work on a Project.',
  full: 'A story milestone (days or weeks of rest). You recover all Hit Points, Stress and Armor, and Hope is restored up to 3. Advance personal projects and let the GM reward them. The GM may advance event countdowns and gains Fear equal to the number of party members.',
};

/** Short, long and full rests following the table's house rules. */
export default function RestPanel({ level, marked, max, onRest, onClose }: Props) {
  const [kind, setKind] = useState<RestKind>('short');
  const [picks, setPicks] = useState<Move[]>(['wounds', 'stress']);
  const [party, setParty] = useState(false);
  const [rollHealing, setRollHealing] = useState(true);
  const [summary, setSummary] = useState<string[] | null>(null);
  const tier = tierOf(parseInt(level, 10) || 1);
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const choose = (next: RestKind) => { setKind(next); setSummary(null); };
  const moves = (Object.keys(NAMES.long) as Move[]).filter((move) => kind === 'long' || (kind === 'short' && move !== 'project'));
  const setPick = (slot: number, move: Move) => { setPicks((cur) => cur.map((m, i) => i === slot ? move : m)); setSummary(null); };

  const takeRest = () => {
    const change: RestChange = { hp: 0, stress: 0, armor: 0, hope: 0 };
    const lines: string[] = [];
    let hp = marked.hp, stress = marked.stress, armor = marked.armor, hope = marked.hope;
    const clear = (key: 'hp' | 'stress' | 'armor', amount: number, label: string, how: string) => {
      const have = key === 'hp' ? hp : key === 'stress' ? stress : armor;
      const cleared = Math.min(have, amount);
      if (key === 'hp') hp -= cleared; else if (key === 'stress') stress -= cleared; else armor -= cleared;
      change[key] -= cleared;
      lines.push(`${how}: cleared ${cleared} ${label}`);
    };
    if (kind === 'full') {
      clear('hp', Infinity, 'Hit Points', 'All Hit Points'); clear('stress', Infinity, 'Stress', 'All Stress'); clear('armor', Infinity, 'armor slots', 'All Armor');
      const gain = Math.max(0, Math.min(3, max.hope) - hope); change.hope += gain;
      lines.push(gain ? `Hope restored up to 3: +${gain} Hope` : 'Hope is already at 3 or more: no change');
      lines.push('Advance personal projects; the GM may advance event countdowns and gains Fear equal to the number of party members.');
    } else {
      lines.push(kind === 'short' ? `The GM gains ${roll(2)} Fear (1d2).` : `The GM gains ${1 + roll(4)} Fear (1 + 1d4).`);
      if (kind === 'long') { clear('hp', tier, 'Hit Points', `Automatic recovery (Tier ${tier})`); clear('stress', tier, 'Stress', `Automatic recovery (Tier ${tier})`); }
      picks.forEach((move) => {
        const name = NAMES[kind][move];
        if (move === 'prepare') { const gain = Math.min(party ? 2 : 1, max.hope - hope); hope += gain; change.hope += gain; lines.push(`${name}: +${party ? 2 : 1} Hope${gain < (party ? 2 : 1) ? ' (Hope is full)' : ''}`); return; }
        if (move === 'project') { lines.push(`${name}: advance a personal project; the GM may ask for a roll.`); return; }
        const key = move === 'wounds' ? 'hp' : move;
        const label = key === 'hp' ? 'Hit Points' : key === 'stress' ? 'Stress' : 'armor slots';
        if (kind === 'short') clear(key, 1 + tier, label, `${name} (1 + Tier ${tier})`);
        else { const amount = rollHealing ? roll(4) : 2; clear(key, amount, label, `${name} (${rollHealing ? `1d4 rolled ${amount}` : 'fixed 2'})`); }
      });
    }
    onRest(change, kind);
    setSummary(lines);
  };

  return (
    <aside className="roller rest-panel" role="dialog" aria-label="Take a rest">
      <header>
        <div className="roller-tabs" role="tablist">
          <button type="button" role="tab" aria-selected={kind === 'short'} className={kind === 'short' ? 'on' : ''} onClick={() => choose('short')}>Short rest</button>
          <button type="button" role="tab" aria-selected={kind === 'long'} className={kind === 'long' ? 'on' : ''} onClick={() => choose('long')}>Long rest</button>
          <button type="button" role="tab" aria-selected={kind === 'full'} className={kind === 'full' ? 'on' : ''} onClick={() => choose('full')}>Full rest</button>
        </div>
        <button type="button" className="roller-close" onClick={onClose} aria-label="Close rest panel" title="Close (E)">×</button>
      </header>
      <p className="roller-note">{HINT[kind]}</p>
      {kind !== 'full' && [0, 1].map((slot) => <div className="roller-group" key={slot}>
        <span className="roller-label">Action {slot + 1}</span>
        <div className="roller-chips">
          {moves.map((move) => <button type="button" key={move} className={picks[slot] === move ? 'on' : ''} onClick={() => setPick(slot, move)}>{NAMES[kind][move]}</button>)}
        </div>
      </div>)}
      {kind === 'long' && <label className="roller-check"><input type="checkbox" checked={rollHealing} onChange={(event) => { setRollHealing(event.target.checked); setSummary(null); }} /> Roll 1d4 for healing actions (untick to take the fixed 2)</label>}
      {kind !== 'full' && picks.includes('prepare') && <label className="roller-check"><input type="checkbox" checked={party} onChange={(event) => setParty(event.target.checked)} /> Preparing with a party member (+2 Hope instead of +1)</label>}
      <p className="roller-note">Now: {marked.hp} Hit Points, {marked.stress} Stress and {marked.armor} armor slots marked; {marked.hope} Hope. Tier {tier}.</p>
      {summary
        ? <div className="roller-result hope">
            <div className="roller-outcome">Rested</div>
            {summary.map((line, i) => <div className="roller-breakdown" key={i}>{line}</div>)}
            <div className="roller-breakdown">{kind === 'short' ? 'Once-per-rest abilities are ready again.' : 'Once-per-rest and once-per-long-rest abilities are ready again.'}</div>
          </div>
        : <button type="button" className="roller-go" onClick={takeRest}>Take the {kind} rest</button>}
    </aside>
  );
}
