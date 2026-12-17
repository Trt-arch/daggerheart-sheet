import { useEffect, useRef, useState } from 'react';
import {
  LEVEL_UP_FOOTER, LEVEL_UP_TIERS, isCrossedOut, pendingChores, toggleBox,
  type LevelUpProgress, type LevelUpTierKey,
} from './levelUp';
import './levelUpDrawer.css';

type Props = {
  characterName: string;
  level: string;
  progress: LevelUpProgress;
  onChange: (next: LevelUpProgress) => void;
  onClose: () => void;
  /** Does a level-up chore on the sheet (adds the Experience or clears the trait marks). */
  onChore: (kind: 'experience' | 'traits') => void;
};

const tierForLevel = (level: string): LevelUpTierKey => {
  const value = Number.parseInt(level, 10);
  return value >= 8 ? 'tier4' : value >= 5 ? 'tier3' : 'tier2';
};

export default function LevelUpDrawer({ characterName, level, progress, onChange, onClose, onChore }: Props) {
  const chores = pendingChores(progress, Number.parseInt(level, 10) || 0);
  const [activeTier, setActiveTier] = useState<LevelUpTierKey>(() => tierForLevel(level));
  const closeRef = useRef<HTMLButtonElement>(null);
  const tier = LEVEL_UP_TIERS.find((item) => item.key === activeTier) ?? LEVEL_UP_TIERS[0];
  const ticked = (key: LevelUpTierKey) => Object.values(progress[key].checks).reduce((sum, count) => sum + count, 0);

  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    const previousFocus = document.activeElement as HTMLElement | null;
    closeRef.current?.focus();
    const onKeyDown = (event: KeyboardEvent) => { if (event.key === 'Escape') onCloseRef.current(); };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      previousFocus?.focus?.();
    };
  }, []);

  return (
    <div className="inventory-scrim" onMouseDown={onClose}>
      <aside className="inventory-drawer lu-drawer" role="dialog" aria-modal="true" aria-label="Level up"
        onMouseDown={(event) => event.stopPropagation()}>
        <header className="inventory-drawer-header">
          <div>
            <small>CHARACTER PROGRESSION</small>
            <h2>Level Up</h2>
            <p>{characterName || 'Unnamed character'} · Level {level || '—'}</p>
          </div>
          <button type="button" ref={closeRef} className="inventory-close" aria-label="Close level up" onClick={onClose}>×</button>
        </header>

        {chores.length > 0 && <section className="lu-chores" aria-label="Level-up chores">
          <h3>To do for your level</h3>
          {chores.map((c) => <div className="lu-chore" key={c.id}>
            <span><b>Level {c.level}</b> {c.text}</span>
            <button type="button" onClick={() => {
              onChore(c.kind);
              onChange({ ...progress, done: { ...(progress.done ?? {}), [c.id]: true } });
            }}>{c.kind === 'experience' ? 'Add it' : 'Clear marks'}</button>
            <button type="button" className="quiet" title="I already did this by hand" onClick={() => onChange({ ...progress, done: { ...(progress.done ?? {}), [c.id]: true } })}>Done</button>
          </div>)}
        </section>}

        <div className="inventory-drawer-tools">
          <nav className="inventory-view-tabs" role="group" aria-label="Level-up tiers">
            {LEVEL_UP_TIERS.map((item) => (
              <button key={item.key} type="button" className={item.key === activeTier ? 'active' : ''}
                aria-pressed={item.key === activeTier} onClick={() => setActiveTier(item.key)}>
                {item.label} <small>{ticked(item.key)}</small>
              </button>
            ))}
          </nav>
        </div>

        <section className="lu-tier" aria-label={`${tier.label}, ${tier.levels}`}>
          <h3 className="lu-levels">{tier.levels}</h3>
          <p className="lu-header-text">{tier.header}</p>
          <p className="lu-choose">{tier.chooseText}</p>

          <ul className="lu-options">
            {tier.options.map((option) => {
              const count = progress[tier.key].checks[option.id] ?? 0;
              const crossed = isCrossedOut(progress, tier.key, option.id);
              return (
                <li className={`lu-option${crossed ? ' crossed' : ''}`} key={option.id}>
                  <span className={`lu-boxes${option.paired ? ' paired' : ''}`}>
                    {Array.from({ length: option.boxes }, (_, index) => (
                      <input
                        key={index}
                        type="checkbox"
                        checked={index < count}
                        disabled={crossed && count === 0}
                        aria-label={`${option.text}${option.boxes > 1 ? ` (box ${index + 1} of ${option.boxes})` : ''}`}
                        onChange={() => onChange(toggleBox(progress, tier.key, option, index))}
                      />
                    ))}
                  </span>
                  <span className="lu-text">{option.text}</span>
                </li>
              );
            })}
          </ul>

          <p className="lu-footer">{LEVEL_UP_FOOTER}</p>
        </section>
      </aside>
    </div>
  );
}
