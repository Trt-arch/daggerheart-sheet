import { useEffect, useRef } from 'react';
import {
  LEVEL_UP_FOOTER, LEVEL_UP_TIERS, isCrossedOut, toggleBox,
  type LevelUpProgress,
} from './levelUp';
import './levelUpModal.css';

type Props = {
  progress: LevelUpProgress;
  onChange: (next: LevelUpProgress) => void;
  onClose: () => void;
};

export default function LevelUpModal({ progress, onChange, onClose }: Props) {
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const previousFocus = document.activeElement as HTMLElement | null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    closeRef.current?.focus();
    const onKeyDown = (event: KeyboardEvent) => { if (event.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = previousOverflow;
      previousFocus?.focus?.();
    };
  }, [onClose]);

  return (
    <div className="lu-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <div className="lu-dialog" role="dialog" aria-modal="true" aria-labelledby="lu-title">
        <header className="lu-topbar">
          <h2 id="lu-title">Level Up</h2>
          <button type="button" ref={closeRef} className="lu-close" onClick={onClose} aria-label="Close level up">×</button>
        </header>

        <div className="lu-grid">
          {LEVEL_UP_TIERS.map((tier) => (
            <section className="lu-tier" key={tier.key} aria-label={`${tier.label}, ${tier.levels}`}>
              <h3 className="lu-ribbon"><strong>{tier.label}:</strong> {tier.levels}</h3>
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
          ))}
        </div>
      </div>
    </div>
  );
}
