import { DREAD_LEVELS, MAX_DREAD } from '../../engine/dread';
import type { HeroId } from '../../engine/types';
import { useGame } from '../../state/store';
import { Tip, UiIcon } from './common';

/** Sigil used by the top-bar badge. */
function Sigil({ size = 18 }: { size?: number }) {
  return (
    <svg className="dread-sigil" width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 2 L21 8 L18 20 L12 23 L6 20 L3 8 Z" fill="currentColor" fillOpacity="0.18" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" />
      <path d="M8 10 L12 7 L16 10 L12 18 Z" fill="none" stroke="currentColor" strokeWidth="1.2" strokeLinejoin="round" />
    </svg>
  );
}

function activeLevels(level: number) {
  return DREAD_LEVELS.filter((d) => d.level >= 1 && d.level <= level);
}

/** Dread level picker shown on hero select. */
export function DreadPicker({ heroId, value, onChange }: { heroId: HeroId; value: number; onChange: (level: number) => void }) {
  const max = useGame((s) => s.profile.maxDread[heroId] ?? 0);
  if (max <= 0) {
    return (
      <div className="dread-picker dread-picker--locked" data-testid="dread-picker">
        <UiIcon id="lock" size={16} />
        <span>Win a run with this wanderer to unlock Dread.</span>
      </div>
    );
  }
  const sel = Math.min(value, max);
  const def = DREAD_LEVELS[sel];
  const active = activeLevels(sel);
  return (
    <div className="dread-picker" data-testid="dread-picker">
      <div className="dread-picker__head">
        <span className="dread-picker__label">Dread</span>
        <div className="dread-picker__pips" role="radiogroup" aria-label="Dread level">
          {Array.from({ length: MAX_DREAD + 1 }, (_, n) => {
            const locked = n > max;
            return (
              <button
                key={n}
                type="button"
                role="radio"
                aria-checked={n === sel}
                aria-label={locked ? `Dread ${n} (locked)` : `Dread ${n}: ${DREAD_LEVELS[n].name}`}
                disabled={locked}
                className={`dread-pip ${n === sel ? 'dread-pip--on' : ''} ${n > 0 && n <= sel ? 'dread-pip--lit' : ''} ${locked ? 'dread-pip--locked' : ''}`}
                onClick={() => onChange(n)}
                data-testid={`dread-level-${n}`}
              >
                {locked ? <UiIcon id="lock" size={12} /> : n}
              </button>
            );
          })}
        </div>
        <span className="dread-picker__name" data-testid="dread-name">
          {def.name}
        </span>
      </div>
      <ul className="dread-picker__list">
        {active.length === 0 ? (
          <li className="dread-picker__none">{DREAD_LEVELS[0].text}</li>
        ) : (
          active.map((d) => (
            <li key={d.level}>
              <b>{d.name}.</b> {d.text}
            </li>
          ))
        )}
      </ul>
      {max < MAX_DREAD && (
        <p className="dread-picker__rule">
          Win a run at Dread {max} with this wanderer to unlock Dread {max + 1}.
        </p>
      )}
    </div>
  );
}

/** Dread badge shown in the top bar. */
export function DreadBadge() {
  const dread = useGame((s) => s.run?.dread ?? 0);
  if (dread <= 0) return null;
  const active = activeLevels(dread);
  return (
    <Tip
      content={
        <div className="tip-body">
          <div className="tip-title">
            Dread {dread}
            <span className="tip-sub">{DREAD_LEVELS[dread].name}</span>
          </div>
          <ul className="dread-tip-list">
            {active.map((d) => (
              <li key={d.level}>{d.text}</li>
            ))}
          </ul>
        </div>
      }
    >
      <div className="dread-badge" data-testid="dread-badge" aria-label={`Dread ${dread}`}>
        <Sigil size={22} />
        <span>{dread}</span>
      </div>
    </Tip>
  );
}
