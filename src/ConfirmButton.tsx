import { useEffect, useRef, useState, type ButtonHTMLAttributes, type ReactNode } from 'react';
import './confirmButton.css';

type Props = Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'onClick' | 'children'> & {
  onConfirm: () => void;
  children: ReactNode;
  /** Text added to (or, with armedContent, replacing) the button while it waits for the second click. */
  armedLabel?: string;
  armedContent?: ReactNode;
  timeout?: number;
};

/**
 * A delete button that needs two clicks instead of a browser pop-up: the first click arms it
 * (it turns red and says what the next click does), the second one confirms. It disarms itself
 * after a few seconds, when it loses focus, or on Escape.
 */
export default function ConfirmButton({
  onConfirm, children, armedLabel = 'Click again to delete', armedContent, timeout = 3500, className = '', ...rest
}: Props) {
  const [armed, setArmed] = useState(false);
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const disarm = () => { window.clearTimeout(timer.current); setArmed(false); };
  const click = () => {
    if (!armed) {
      setArmed(true);
      timer.current = window.setTimeout(() => setArmed(false), timeout);
      return;
    }
    disarm();
    onConfirm();
  };

  return (
    <button type="button" {...rest} className={`${className} cb${armed ? ' cb-armed' : ''}`.trim()}
      aria-label={armed ? armedLabel : rest['aria-label']}
      title={armed ? armedLabel : rest.title}
      onClick={click} onBlur={(event) => { disarm(); rest.onBlur?.(event); }}
      onKeyDown={(event) => { if (event.key === 'Escape' && armed) { event.stopPropagation(); disarm(); } rest.onKeyDown?.(event); }}>
      {armed && armedContent !== undefined ? armedContent : children}
      {armed && armedContent === undefined && <span className="cb-label">{armedLabel}</span>}
    </button>
  );
}
