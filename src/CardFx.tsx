import { useState } from 'react';
import { CARD_FX, VITALITY, loreMod, describeMod, type FxCtx, type FxCost } from './cardFx';
import './cardFx.css';

type Card = { id: string; name: string; kind?: string; catalogFeatures?: { name: string; text: string }[]; catalogSections?: { tier: string; features: { name: string; text: string }[] }[]; fx?: Record<string, number>; usedAbilities?: string[] };
export type FxHandlers = {
  ctx: FxCtx;
  /** Turns a switch on (amount) or off (0). The sheet pays the cost; returns false when it cannot be paid. */
  onSwitch: (card: Card, switchId: string, amount: number) => void;
  onVitality: (card: Card, id: string, on: boolean) => void;
  /** One-off sheet actions of cards without a rule table: Armor Stitcher (Hope for Armor Slots) and Gilded Sunplate's Resplendent. */
  onSpecial?: (card: Card, id: 'stitch' | 'resplendent', amount: number) => void;
};
const costText = (c?: FxCost) => c ? [c.hope ? `${c.hope} Hope` : '', c.stress ? `${c.stress} Stress` : '', c.armor ? 'an Armor Slot' : ''].filter(Boolean).join(' + ') : '';

/** The automatic effect and the switches of a domain card that changes your numbers. */
export default function CardFx({ card, ctx, onSwitch, onVitality, onSpecial }: { card: Card } & FxHandlers) {
  const rule = card.kind === 'domain' || !card.kind ? CARD_FX[card.name] : undefined;
  const [ask, setAsk] = useState<Record<string, number>>({});
  const [stitch, setStitch] = useState(1);
  if (!rule && onSpecial && card.name === 'Armor Stitcher') {
    return <div className="card-fx" aria-label="Card effect" onClick={(e) => e.stopPropagation()} onMouseDown={(e) => e.stopPropagation()}>
      <div className="fx-switch"><button type="button" className="fx-btn" onClick={() => onSpecial(card, 'stitch', stitch)}>Spend {stitch} Hope · clear {stitch} Armor Slot{stitch > 1 ? 's' : ''}</button>
        <input type="number" aria-label="Hope to spend" min={1} max={12} value={stitch} onChange={(e) => setStitch(Math.max(1, Math.min(12, Number(e.target.value) || 1)))} />
        <small>Spends the Hope and clears that many marked Armor Slots.</small></div>
    </div>;
  }
  if (!rule && onSpecial && card.name === 'Gilded Sunplate') {
    const used = !!card.fx?.resplendent;
    return <div className="card-fx" aria-label="Card effect" onClick={(e) => e.stopPropagation()} onMouseDown={(e) => e.stopPropagation()}>
      <div className={'fx-switch' + (used ? ' on' : '')}><button type="button" className="fx-btn" disabled={used} onClick={() => onSpecial(card, 'resplendent', 1)}>{used ? 'Resplendent used this scene' : 'Resplendent: clear an Armor Slot'}</button>
        <small>Once per scene, when you spend Hope. Ready again after a rest.</small></div>
    </div>;
  }
  if (!rule) {
    const l = card.kind ? loreMod({ ...card, kind: card.kind }, ctx.tier, ctx.prof) : null;
    const text = l ? describeMod(l.mod) : '';
    return text ? <div className="card-fx" aria-label="Card effect"><p className="fx-auto on" title={l!.lines.join(', ')}><b>Active</b> {text}</p></div> : null;
  }
  const stop = { onClick: (e: React.MouseEvent) => e.stopPropagation(), onMouseDown: (e: React.MouseEvent) => e.stopPropagation(), draggable: false } as const;
  const p = rule.passive?.(ctx);
  const chosen = VITALITY.filter((v) => card.fx?.[v.id]).length;
  return <div className="card-fx" aria-label="Card effect" {...stop}>
    {p && <p className={'fx-auto' + (p.on ? ' on' : '')} title={p.why}>{p.on ? <><b>Active</b> {describeMod(p.mod) || p.why}</> : <><b>Inactive</b> {p.why}</>}</p>}
    {p?.on && p.mod.damage ? <p className="fx-note">Added to damage rolls automatically.</p> : null}
    {rule.switches?.map((s) => {
      const amount = card.fx?.[s.id] ?? 0, on = amount > 0, used = !!card.usedAbilities?.includes(card.name);
      const value = ask[s.id] ?? s.ask?.min ?? 1;
      return <div className={'fx-switch' + (on ? ' on' : '')} key={s.id}>
        <button type="button" className="fx-btn" aria-pressed={on} disabled={!on && ((!!s.limit && used) || (!!s.needs && ctx.domainCount(s.needs.domain) < s.needs.n))}
          title={s.hint} onClick={() => onSwitch(card, s.id, on ? 0 : s.ask ? value : 1)}>
          {on ? `Stop: ${s.label}` : s.label}{!on && s.pay ? ` · ${costText(s.pay)}` : ''}{!on && s.limit && used ? ' · used' : ''}{!on && s.limit && !used ? (s.limit === 'long' ? ' · once per long rest' : ' · once per rest') : ''}
        </button>
        {s.ask && !on && <input type="number" aria-label={s.ask.label} title={s.ask.label} min={s.ask.min} max={s.ask.max} value={value} onChange={(e) => setAsk({ ...ask, [s.id]: Math.max(s.ask!.min, Math.min(s.ask!.max, Number(e.target.value) || s.ask!.min)) })} />}
        {on && <span className="fx-now">{describeMod(s.mod(amount, ctx))}{s.roll ? ` (rolled ${amount})` : ''}</span>}
        <small>{s.hint}</small>
      </div>;
    })}
    {rule.vitality && <div className="fx-vitality">
      <small>Choose two permanent benefits ({chosen}/2):</small>
      {VITALITY.map((v) => { const on = !!card.fx?.[v.id]; return <label key={v.id}>
        <input type="checkbox" checked={on} disabled={!on && chosen >= 2} onChange={() => onVitality(card, v.id, !on)} /> {v.label}</label>; })}
    </div>}
  </div>;
}
