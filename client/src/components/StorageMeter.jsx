import { pct, size } from '../lib/format';

const CELLS = 50;

export default function StorageMeter({ used, limit }) {
  const filled = limit ? (used / limit) * CELLS : 0;
  const percent = pct(used, limit);

  return (
    <section className="meter" aria-label="Storage used">
      <div className="meter-top">
        <span className="eyebrow plain">Storage</span>
        <span className="badge">{percent}% used</span>
      </div>

      <p className="meter-figure">
        <strong>{size(used)}</strong>
        <span>of {size(limit)}</span>
      </p>

      <div
        className="meter-cells"
        role="meter"
        aria-valuenow={used}
        aria-valuemin={0}
        aria-valuemax={limit}
        aria-label="Storage used"
      >
        {Array.from({ length: CELLS }, (_, i) => (
          <i key={i}>
            <b style={{ width: `${Math.max(0, Math.min(1, filled - i)) * 100}%` }} />
          </i>
        ))}
      </div>

      <p className="meter-foot">
        <span>{size(Math.max(0, limit - used))} free</span>
        <span>{CELLS - Math.round(filled)} cells left</span>
      </p>
    </section>
  );
}
