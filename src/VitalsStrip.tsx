import './vitalsStrip.css';
import { clickOwned } from './vitals';

type Props = {
  show: boolean; name: string;
  hp: boolean[]; stress: boolean[]; hope: boolean[];
  /** Solid-bordered (owned) boxes of Health and Stress. */
  hpSolid: boolean[]; stressSolid: boolean[];
  onHp: (next: boolean[]) => void; onStress: (next: boolean[]) => void; onHope: (next: boolean[]) => void;
};

/** Progress style: marking a box fills everything before it; clicking the last marked box removes just that one. */
const fillTo = (values: boolean[], index: number) => {
  const count = values.lastIndexOf(true) + 1;
  const next = index === count - 1 ? index : index + 1;
  return values.map((_, i) => i < next);
};

function Group({ label, values, onChange, shape, solid }: { label: string; values: boolean[]; onChange: (next: boolean[]) => void; shape: 'box' | 'diamond'; solid?: boolean[] }) {
  const filled = values.filter(Boolean).length;
  const cells = values.map((marked, i) => ({ marked, i })).filter(({ i }) => !solid || solid[i]);
  return (
    <div className="vs-group">
      <b>{label}<small>{filled}/{cells.length}</small></b>
      <div className="vs-cells">
        {cells.map(({ marked, i }, k) => (
          <button key={i} type="button" tabIndex={-1} className={`vs-cell ${shape}${marked ? ' on' : ''}`} aria-pressed={marked}
            aria-label={`${label} ${k + 1}`} onClick={() => onChange(solid ? clickOwned(values, solid, k) : fillTo(values, i))} />
        ))}
      </div>
    </div>
  );
}

/** A slim bar that appears at the top of the window while the main Health / Stress / Hope panels are scrolled out of view. */
export default function VitalsStrip({ show, name, hp, stress, hope, hpSolid, stressSolid, onHp, onStress, onHope }: Props) {
  return (
    <div className={`vitals-strip${show ? ' show' : ''}`} role="region" aria-label="Quick vitals" aria-hidden={!show}>
      <span className="vs-name">{name || 'Unnamed character'}</span>
      <Group label="HP" values={hp} onChange={onHp} shape="box" solid={hpSolid} />
      <Group label="Stress" values={stress} onChange={onStress} shape="box" solid={stressSolid} />
      <Group label="Hope" values={hope} onChange={onHope} shape="diamond" />
    </div>
  );
}
