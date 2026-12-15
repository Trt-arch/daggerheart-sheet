/*
 * Gold section icons. Each part is tagged so CSS can draw the empty state (outline) and the
 * marked state (gold): .f1 = main fill, .f2 = highlight fill, .ln = fine detail line.
 */

/** A small pile of coins: "a handful of gold". */
export function CoinsIcon() {
  return (
    <svg className="gi" viewBox="0 0 32 32" aria-hidden="true">
      <circle className="f1" cx="10.2" cy="21.4" r="7" />
      <circle className="ln" cx="10.2" cy="21.4" r="4.1" />
      <circle className="f1" cx="21.8" cy="21.4" r="7" />
      <circle className="ln" cx="21.8" cy="21.4" r="4.1" />
      <circle className="f1" cx="16" cy="11.4" r="7.6" />
      <circle className="ln" cx="16" cy="11.4" r="4.7" />
      <path className="f2" d="m16 8.3 1.05 2.2 2.4.3-1.75 1.65.45 2.4L16 13.65l-2.15 1.2.45-2.4-1.75-1.65 2.4-.3z" />
    </svg>
  );
}

/** A tied coin pouch: "a bag of gold". */
export function BagIcon() {
  return (
    <svg className="gi" viewBox="0 0 32 32" aria-hidden="true">
      <path className="f1" d="M10.4 9C8.9 6 11.4 3.5 14 5.2c1-1.5 3-1.5 4 0 2.6-1.7 5.1.8 3.6 3.8z" />
      <path className="f1" d="M11.6 11.4C6.8 13.9 4.8 18.5 4.8 22.4c0 4.6 4.9 7 11.2 7s11.2-2.4 11.2-7c0-3.9-2-8.5-6.8-11z" />
      <path className="f2" d="M10.6 8.6h10.8l-1 3.1H11.6z" />
      <circle className="f2" cx="16" cy="21.4" r="4.6" />
      <circle className="ln" cx="16" cy="21.4" r="2.3" />
    </svg>
  );
}

/** A banded treasure chest: "a chest of gold". */
export function ChestIcon() {
  return (
    <svg className="gi" viewBox="0 0 44 34" aria-hidden="true">
      <defs>
        <clipPath id="gi-chest-clip">
          <path d="M5 15C5 8.2 10 4.2 22 4.2S39 8.2 39 15v13a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2z" />
        </clipPath>
      </defs>
      <path className="f1" d="M5 15C5 8.2 10 4.2 22 4.2S39 8.2 39 15v13a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2z" />
      <g clipPath="url(#gi-chest-clip)">
        <rect className="f2" x="9.4" y="0" width="3.8" height="34" />
        <rect className="f2" x="30.8" y="0" width="3.8" height="34" />
      </g>
      <path className="ln" d="M5 15.4h34" />
      <rect className="f2" x="18.6" y="12.2" width="6.8" height="9" rx="1.4" />
      <circle className="ln" cx="22" cy="15.8" r="1.05" />
      <path className="ln" d="M22 16.9v2.2" />
    </svg>
  );
}
