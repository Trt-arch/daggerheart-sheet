import { useEffect, useState } from 'react';
import './diceRoller.css';

type Move = 'wounds' | 'stress' | 'armor' | 'prepare' | 'project';
export type RestChange = { hp: number; stress: number; armor: number; hope: number };
type Props = {
  level: string;
  marked: { hp: number; stress: number; armor: number };
  onRest: (change: RestChange, kind: 'short' | 'long') => void;
  onClose: () => void;
};

const roll = (sides: number) => 1 + Math.floor(Math.random() * sides);
const tierOf = (level: number) => (level >= 8 ? 4 : level >= 5 ? 3 : level >= 2 ? 2 : 1);
const MOVES: Record<Move, { short: string; long: string }> = {
  wounds: { short: 'Tend to Wounds', long: 'Tend to All Wounds' },
  stress: { short: 'Clear Stress', long: 'Clear All Stress' },
  armor: { short: 'Repair Armor', long: 'Repair All Armor' },
  prepare: { short: 'Prepare', long: 'Prepare' },
  project: { short: 'Work on a Project', long: 'Work on a Project' },
};

/** Short and long rests: two downtime moves, then the sheet is updated and once-per-rest abilities come back. */
export default function RestPanel({ level, marked, onRest, onClose }: Props) {
  const [kind, setKind] = useState<'short' | 'long'>('short');
  const [picks, setPicks] = useState<Move[]>(['wounds', 'stress']);
  const [party, setParty] = useState(false);
  const [summary, setSummary] = useState<string[] | null>(null);
  const tier = tierOf(parseInt(level, 10) || 1);
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const moves = (Object.keys(MOVES) as Move[]).filter((move) => kind === 'long' || move !== 'project');
  const setPick = (slot: number, move: Move) => setPicks((cur) => cur.map((m, i) => i === slot ? move : m));

  const takeRest = () => {
    const change: RestChange = { hp: 0, stress: 0, armor: 0, hope: 0 };
    const lines: string[] = [];
    let hp = marked.hp, stress = marked.stress, armor = marked.armor;
    picks.forEach((move) => {
      const name = MOVES[move][kind];
      if (move === 'prepare') { const gain = party ? 2 : 1; change.hope += gain; lines.push(`${name}: +${gain} Hope`); return; }
      if (move === 'project') { lines.push(`${name}: advance a project with your GM`); return; }
      const all = kind === 'long';
      const amount = all ? Infinity : roll(4) + tier;
      const key = move === 'wounds' ? 'hp' : move;
      const have = key === 'hp' ? hp : key === 'stress' ? stress : armor;
      const cleared = Math.min(have, amount);
      if (key === 'hp') hp -= cleared; else if (key === 'stress') stress -= cleared; else armor -= cleared;
      change[key] -= cleared;
      const label = key === 'hp' ? 'Hit Points' : key === 'stress' ? 'Stress' : 'armor slots';
      lines.push(`${name}: ${all ? 'cleared all' : `1d4+${tier} rolled ${amount}, cleared`} ${cleared} ${label}`);
    });
    lines.push(kind === 'long' ? 'Once-per-rest and once-per-long-rest abilities are ready again.' : 'Once-per-rest abilities are ready again.');
    onRest(change, kind);
    setSummary(lines);
  };

  return (
    <aside className="roller rest-panel" role="dialog" aria-label="Take a rest">
      <header>
        <div className="roller-tabs" role="tablist">
          <button type="button" role="tab" aria-selected={kind === 'short'} className={kind === 'short' ? 'on' : ''} onClick={() => { setKind('short'); setSummary(null); }}>Short rest</button>
          <button type="button" role="tab" aria-selected={kind === 'long'} className={kind === 'long' ? 'on' : ''} onClick={() => { setKind('long'); setSummary(null); }}>Long rest</button>
        </div>
        <button type="button" className="roller-close" onClick={onClose} aria-label="Close rest panel" title="Close (E)">×</button>
      </header>
      <p className="roller-note">Choose two downtime moves (you may take the same one twice).{kind === 'short' ? ` Healing rolls 1d4+${tier} (your tier).` : ' Wounds, Stress and armor clear completely.'}</p>
      {[0, 1].map((slot) => <div className="roller-group" key={slot}>
        <span className="roller-label">Move {slot + 1}</span>
        <div className="roller-chips">
          {moves.map((move) => <button type="button" key={move} className={picks[slot] === move ? 'on' : ''} onClick={() => { setPick(slot, move); setSummary(null); }}>{MOVES[move][kind]}</button>)}
        </div>
      </div>)}
      {picks.includes('prepare') && <label className="roller-check"><input type="checkbox" checked={party} onChange={(event) => setParty(event.target.checked)} /> Preparing with a party member (+2 Hope instead of +1)</label>}
      <p className="roller-note">Now: {marked.hp} Hit Points, {marked.stress} Stress and {marked.armor} armor slots marked.</p>
      {summary
        ? <div className="roller-result hope">
            <div className="roller-outcome">Rested</div>
            {summary.map((line, i) => <div className="roller-breakdown" key={i}>{line}</div>)}
          </div>
        : <button type="button" className="roller-go" onClick={takeRest}>Take the {kind} rest</button>}
    </aside>
  );
}
