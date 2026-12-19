import { useRef, useState, type ReactNode } from 'react';
import './pinnedDeck.css';

export type DeckCard = { id: string; name: string; kind: string; catalogCategory?: string };

type Props<T extends DeckCard> = {
  cards: T[];                       // already in display order
  grouped: boolean;
  onGroupedChange: (grouped: boolean) => void;
  onReorder: (orderedIds: string[]) => void;
  onUnpin?: (card: T) => void;
  /** Replaces the unpin button in the card header (the inventory drawer puts its pin/edit/vault/trash buttons here). */
  renderActions?: (card: T) => ReactNode;
  /** Content under the card (for example the equip buttons). */
  renderFooter?: (card: T) => ReactNode;
  /** A card being edited shows this instead of its summary, with no hover panel and no dragging. */
  renderEditor?: (card: T) => ReactNode | null;
  hint?: string;
  renderCard: (card: T, part: 'summary' | 'rest') => ReactNode;
  className: (card: T) => string;
  typeLabel: (card: T) => string;
};

const GROUPS = [
  { id: 'domain', label: 'Domain cards' },
  { id: 'ability', label: 'Abilities & artifacts' },
  { id: 'item', label: 'Items & gear' },
  { id: 'heritage', label: 'Class & heritage' },
] as const;
type GroupId = typeof GROUPS[number]['id'];

export function pinGroupOf(card: DeckCard): GroupId {
  const kind = card.catalogCategory ?? card.kind;
  if (kind === 'domain') return 'domain';
  if (kind === 'ability' || kind === 'artifact') return 'ability'; // what the character gained in play
  if (['item', 'consumable', 'weapon', 'armor'].includes(kind)) return 'item';
  return 'heritage';
}

/** Moves `id` to the slot of `targetId` (after it when moving forward, before it when moving back). */
export function moveBefore(ids: string[], id: string, targetId: string): string[] {
  if (id === targetId) return ids;
  const from = ids.indexOf(id);
  const to = ids.indexOf(targetId);
  if (from < 0 || to < 0) return ids;
  const next = ids.slice();
  next.splice(from, 1);
  next.splice(to, 0, id);
  return next;
}

export default function PinnedDeck<T extends DeckCard>({ cards, grouped, onGroupedChange, onReorder, onUnpin, renderActions, renderFooter, renderEditor, hint, renderCard, className, typeLabel }: Props<T>) {
  const [dragId, setDragId] = useState<string | null>(null);
  const [overId, setOverId] = useState<string | null>(null);
  const [announce, setAnnounce] = useState('');
  const listRef = useRef<HTMLDivElement>(null);
  const allIds = cards.map((card) => card.id);
  const byId = new Map(cards.map((card) => [card.id, card]));
  const canDrop = (targetId: string) => {
    if (!dragId || dragId === targetId) return false;
    const from = byId.get(dragId), to = byId.get(targetId);
    return !!from && !!to && (!grouped || pinGroupOf(from) === pinGroupOf(to));
  };

  const keyMove = (card: T, direction: -1 | 1) => {
    const peers = grouped ? cards.filter((other) => pinGroupOf(other) === pinGroupOf(card)) : cards;
    const index = peers.findIndex((other) => other.id === card.id);
    const target = peers[index + direction];
    if (!target) return;
    onReorder(moveBefore(allIds, card.id, target.id));
    setAnnounce(`${card.name} moved to position ${index + direction + 1} of ${peers.length}`);
    requestAnimationFrame(() => listRef.current?.querySelector<HTMLElement>(`[data-card-id="${CSS.escape(card.id)}"]`)?.focus());
  };

  const renderOne = (card: T) => {
    const editor = renderEditor?.(card) ?? null;
    return (
    <article key={card.id} data-card-id={card.id} tabIndex={0} draggable={!editor}
      className={`${className(card)} pinned-card${editor ? ' editing' : ''}${dragId === card.id ? ' dragging' : ''}${overId === card.id && canDrop(card.id) ? ' drop-target' : ''}`}
      aria-label={`${card.name}. Drag, or press Alt and an arrow key, to rearrange.`}
      aria-keyshortcuts="Alt+ArrowLeft Alt+ArrowRight"
      onDragStart={(event) => {
        setDragId(card.id);
        event.dataTransfer.effectAllowed = 'move';
        event.dataTransfer.setData('text/plain', card.id);
      }}
      onDragEnd={() => { setDragId(null); setOverId(null); }}
      onDragOver={(event) => { if (canDrop(card.id)) { event.preventDefault(); event.dataTransfer.dropEffect = 'move'; if (overId !== card.id) setOverId(card.id); } }}
      onDrop={(event) => {
        event.preventDefault();
        if (dragId && canDrop(card.id)) onReorder(moveBefore(allIds, dragId, card.id));
        setDragId(null); setOverId(null);
      }}
      onKeyDown={(event) => {
        if (event.target !== event.currentTarget || !event.altKey) return;
        if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') { event.preventDefault(); keyMove(card, -1); }
        if (event.key === 'ArrowRight' || event.key === 'ArrowDown') { event.preventDefault(); keyMove(card, 1); }
      }}>
      <div className="inventory-card-top">
        <span className="inventory-card-type">{typeLabel(card)}</span>
        {renderActions ? renderActions(card) : onUnpin && <button type="button" className="inventory-card-action pin active" aria-label={'Unpin ' + card.name} title="Unpin from sheet"
          draggable={false} onClick={() => onUnpin(card)}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 4h6M10 4v5l-3 4h10l-3-4V4M12 13v7" /></svg>
        </button>}
      </div>
      {editor ?? <>
        {renderCard(card, 'summary')}
        <div className="pinned-pop">{renderCard(card, 'rest')}</div>
      </>}
      {renderFooter?.(card)}
    </article>
    );
  };

  return (
    <div className="pinned-deck">
      <div className="pinned-deck-bar">
        <span className="pinned-hint">{hint ?? 'Hover a card to read it. Drag to rearrange.'}</span>
        <button type="button" className={`pinned-group-toggle${grouped ? ' on' : ''}`} aria-pressed={grouped}
          onClick={() => onGroupedChange(!grouped)} title="Group the cards by type">
          <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="4" width="7" height="7" rx="1.5" /><rect x="13" y="4" width="7" height="7" rx="1.5" /><rect x="4" y="13" width="7" height="7" rx="1.5" /><rect x="13" y="13" width="7" height="7" rx="1.5" /></svg>
          Group by type
        </button>
      </div>
      <div ref={listRef}>
        {grouped ? GROUPS.map((group) => {
          const inGroup = cards.filter((card) => pinGroupOf(card) === group.id);
          if (!inGroup.length) return null;
          return (
            <section className="pinned-group" key={group.id} aria-label={group.label}>
              <h4>{group.label}<small>{inGroup.length}</small></h4>
              <div className="pinned-grid">{inGroup.map(renderOne)}</div>
            </section>
          );
        }) : <div className="pinned-grid">{cards.map(renderOne)}</div>}
      </div>
      <p className="sr-only" role="status" aria-live="polite">{announce}</p>
    </div>
  );
}
