import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import './changeLog.css';

export type LogEntry = { t: number; text: string };
const KEY = 'daggerheart-sheet:log';
const MAX = 300;

export function loadLog(id: string): LogEntry[] {
  try { const all = JSON.parse(localStorage.getItem(KEY) ?? '{}'); const list = all[id]; return Array.isArray(list) ? list.filter((e) => e && typeof e.t === 'number' && typeof e.text === 'string') : []; } catch { return []; }
}
export function saveLog(id: string, list: LogEntry[]) {
  try { const all = JSON.parse(localStorage.getItem(KEY) ?? '{}'); all[id] = list.slice(0, MAX); localStorage.setItem(KEY, JSON.stringify(all)); } catch { /* storage full or blocked */ }
}
const clock = (t: number) => new Date(t).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
const day = (t: number) => new Date(t).toLocaleDateString([], { weekday: 'short', day: 'numeric', month: 'short' });

/** A history of what changed on the sheet (Hope, Stress, Hit Points, Armor, level) and of every roll, newest first. */
export default function ChangeLog({ entries, onClear }: { entries: LogEntry[]; onClear: () => void }) {
  const [open, setOpen] = useState(false);
  const anchor = useRef<HTMLButtonElement>(null), pop = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ left: number; top: number } | null>(null);
  useLayoutEffect(() => {
    if (!open) { setPos(null); return; }
    const place = () => { const a = anchor.current?.getBoundingClientRect(); if (!a) return; const w = pop.current?.offsetWidth ?? 360; setPos({ left: Math.max(8, Math.min(a.right - w, window.innerWidth - w - 8)), top: a.bottom + 8 }); };
    place(); window.addEventListener('resize', place); return () => window.removeEventListener('resize', place);
  }, [open]);
  useEffect(() => {
    if (!open) return;
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    const down = (e: MouseEvent) => { const t = e.target as Node; if (!pop.current?.contains(t) && !anchor.current?.contains(t)) setOpen(false); };
    document.addEventListener('keydown', key); document.addEventListener('mousedown', down);
    return () => { document.removeEventListener('keydown', key); document.removeEventListener('mousedown', down); };
  }, [open]);
  let lastDay = '';
  return <>
    <button type="button" ref={anchor} aria-expanded={open} onClick={() => setOpen(!open)} title="What changed on the sheet, and every roll">Log</button>
    {open && createPortal(<div ref={pop} className="change-log" role="dialog" aria-label="Change log" style={{ left: pos?.left ?? 0, top: pos?.top ?? 0, visibility: pos ? 'visible' : 'hidden' }}>
      <header><b>Change log</b><span>{entries.length} entries</span><button type="button" disabled={!entries.length} onClick={onClear}>Clear</button></header>
      {entries.length === 0 ? <p className="cl-empty">Nothing yet. Hope, Stress, Hit Points, Armor, level and rolls are recorded here as you play.</p>
        : <ol>{entries.map((e, i) => { const d = day(e.t), head = d !== lastDay; lastDay = d; return <li key={e.t + '-' + i}>{head && <h4>{d}</h4>}<time>{clock(e.t)}</time><span>{e.text}</span></li>; })}</ol>}
    </div>, document.body)}
  </>;
}
