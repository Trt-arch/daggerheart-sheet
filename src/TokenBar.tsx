import { useState } from 'react';
import { resolveToken, type TokenCtx, type TokenRule } from './tokens';
import './tokenBar.css';

/** Token counter for a card that uses tokens: pips, place / spend buttons, and a dice roll for "d6 per token spent". */
export default function TokenBar({ cardId, count, rule, ctx, onChange }: { cardId: string; count: number; rule: TokenRule; ctx: TokenCtx; onChange: (id: string, tokens: number) => void }) {
  const [asking, setAsking] = useState(false);
  const [askValue, setAskValue] = useState('');
  const [spend, setSpend] = useState(1);
  const [readout, setReadout] = useState('');
  const max = rule.max ? resolveToken(rule.max, ctx) : null;
  const placeN = resolveToken(rule.place, ctx);
  const set = (n: number) => onChange(cardId, Math.max(0, max !== null && max > 0 ? Math.min(max, n) : n));
  const stop = { onClick: (e: React.MouseEvent) => e.stopPropagation(), onMouseDown: (e: React.MouseEvent) => e.stopPropagation(), draggable: false } as const;
  const n = Math.max(1, Math.min(spend, Math.max(1, count)));
  const doSpend = () => {
    if (count < 1) return;
    const k = Math.min(n, count);
    if (rule.dice) {
      const dice = Array.from({ length: k }, () => 1 + Math.floor(Math.random() * rule.dice!.sides));
      setReadout(`${k}d${rule.dice.sides}: ${dice.join(' + ')} = ${dice.reduce((a, b) => a + b, 0)}`);
    } else setReadout(rule.bonus ? `+${k} to the roll` : `Spent ${k}`);
    set(count - k); setSpend(1);
  };
  return (
    <div className="card-tokens" aria-label="Tokens" {...stop}>
      <div className="tok-line">
        <span className="tok-pips" aria-hidden="true">{count <= 12 ? Array.from({ length: Math.max(count, max ?? 0) }, (_, i) => <i key={i} className={i < count ? 'on' : ''} />) : null}</span>
        <b className="tok-count" title={rule.hint || 'Tokens on this card'}>{count}{max ? ` / ${max}` : ''}</b>
        <button type="button" aria-label="Remove a token" title="Remove a token" disabled={count < 1} onClick={() => set(count - 1)}>−</button>
        <button type="button" aria-label="Add a token" title="Add a token" onClick={() => set(count + 1)}>+</button>
        {rule.place && rule.place.kind !== 'one' && (placeN !== null
          ? <button type="button" className="tok-place" title="Place the tokens this card tells you to" onClick={() => set(count + placeN)}>Place {placeN}</button>
          : <button type="button" className="tok-place" onClick={() => setAsking((v) => !v)}>Place…</button>)}
        {count > 0 && <button type="button" className="tok-clear" title="Clear all tokens" onClick={() => { set(0); setReadout(''); }}>Clear</button>}
      </div>
      {asking && rule.place?.kind === 'ask' && <form className="tok-ask" onSubmit={(e) => { e.preventDefault(); const v = parseInt(askValue, 10); if (Number.isFinite(v) && v > 0) set(count + v); setAsking(false); setAskValue(''); }}>
        <input autoFocus inputMode="numeric" aria-label={rule.place.label} placeholder={rule.place.label} value={askValue} onChange={(e) => setAskValue(e.target.value)} />
        <button type="submit">Place</button>
      </form>}
      {(rule.dice || rule.bonus) && count > 0 && <div className="tok-line tok-spend">
        <button type="button" aria-label="Spend fewer" disabled={n <= 1} onClick={() => setSpend(n - 1)}>−</button>
        <b>{n}</b>
        <button type="button" aria-label="Spend more" disabled={n >= count} onClick={() => setSpend(n + 1)}>+</button>
        <button type="button" className="tok-go" onClick={doSpend}>{rule.dice ? `Spend ${n}, roll ${n}d${rule.dice.sides}` : `Spend ${n} for +${n}`}</button>
      </div>}
      {readout && <p className="tok-readout" aria-live="polite">{readout}</p>}
      {rule.hint && <p className="tok-hint">{rule.hint}</p>}
    </div>
  );
}
