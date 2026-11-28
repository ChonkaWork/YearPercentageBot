import { useEffect, useMemo, useRef, useState } from 'react';
import { useGame } from '../../state';
import { Button, Icon, PaintDot, PreviewCanvas, ScreenFrame } from '../components/common';
import { useEnv } from '../env';
import { carStatBars, carVMs, paintVMs } from '../model';
import type { CarId } from '../../shared/types';

export function GarageScreen(): JSX.Element {
  const { content, previews } = useEnv();
  const nav = useGame((s) => s.nav);
  const profile = useGame((s) => s.profile);
  const selectCar = useGame((s) => s.selectCar);
  const selectPaint = useGame((s) => s.selectPaint);
  const [viewId, setViewId] = useState<CarId>(profile.carId);
  const [paintNote, setPaintNote] = useState<string>('');
  const stripRef = useRef<HTMLDivElement>(null);

  const cars = useMemo(() => carVMs(content, profile.results), [content, profile.results]);
  const paints = useMemo(() => paintVMs(content, profile.results), [content, profile.results]);
  const view = cars.find((c) => c.id === viewId) ?? cars[0];
  const bars = carStatBars(view.def, content.cars);
  const curPaint = paints[profile.paint] ?? paints[0];
  const idx = cars.findIndex((c) => c.id === view.id);
  const step = (d: number): void => setViewId(cars[(idx + d + cars.length) % cars.length].id);

  useEffect(() => {
    const el = stripRef.current?.querySelector<HTMLElement>('[data-active="1"]');
    if (el && typeof el.scrollIntoView === 'function') el.scrollIntoView({ inline: 'center', block: 'nearest' });
  }, [viewId]);

  const isCurrent = view.id === profile.carId;
  const selectBtn = (
    <Button variant="primary" data-testid="btn-select-car" disabled={isCurrent || !view.unlocked} onClick={() => selectCar(view.id)}>
      {isCurrent ? (
        <>
          <Icon name="check" /> Selected
        </>
      ) : view.unlocked ? (
        'Select'
      ) : (
        <>
          <Icon name="lock" /> {view.starsNeeded} more {'\u2605'}
        </>
      )}
    </Button>
  );

  return (
    <ScreenFrame testid="garage-screen" title="Garage" onBack={() => nav('title')} right={selectBtn}>
      <div className="garage-grid scroll-y">
        <section className="garage-stage">
          <div className="car-hero panel">
            <div className="car-hero-canvas">
              <PreviewCanvas
                draw={(c) => previews.drawCarPreview(c, view.id, profile.paint)}
                drawKey={`${view.id}:${profile.paint}`}
                w={420}
                h={220}
                label={view.def.name}
              />
              {view.unlocked ? null : (
                <span className="car-locked-veil">
                  <span className="lock-icon big">
                    <Icon name="lock" />
                  </span>
                </span>
              )}
            </div>
            <Button iconOnly variant="ghost" className="car-nav left" aria-label="Previous car" onClick={() => step(-1)}>
              <Icon name="back" />
            </Button>
            <Button iconOnly variant="ghost" className="car-nav right" aria-label="Next car" onClick={() => step(1)}>
              <span style={{ display: 'inline-flex', transform: 'scaleX(-1)' }}>
                <Icon name="back" />
              </span>
            </Button>
            <div className="car-name">
              <span className="display">{view.def.name}</span>
              <span className="muted">{view.def.shape}</span>
            </div>
          </div>
          <div className="car-strip scroll-x" ref={stripRef}>
            {cars.map((c) => (
              <button
                key={c.id}
                type="button"
                className={`car-thumb${c.id === view.id ? ' is-active' : ''}${c.unlocked ? '' : ' is-locked'}${c.id === profile.carId ? ' is-current' : ''}`}
                data-testid={`car-${c.id}`}
                data-active={c.id === view.id ? '1' : '0'}
                data-locked={c.unlocked ? '0' : '1'}
                aria-pressed={c.id === view.id}
                onClick={() => setViewId(c.id)}
              >
                <PreviewCanvas draw={(cv) => previews.drawCarPreview(cv, c.id, profile.paint)} drawKey={`${c.id}:${profile.paint}`} w={140} h={80} label={c.def.name} />
                <span className="car-thumb-name">{c.def.name}</span>
                {c.unlocked ? null : (
                  <span className="car-thumb-lock">
                    <Icon name="lock" /> {c.def.unlockStars}
                    <span className="star-glyph">{'★'}</span>
                  </span>
                )}
              </button>
            ))}
          </div>
        </section>

        <section className="garage-side">
          <div className="panel panel-pad stat-panel">
            <h3 className="eyebrow">Performance</h3>
            {bars.map((b) => (
              <div className="stat-row" key={b.key} data-testid={`stat-${b.key}`} data-value={b.value.toFixed(2)}>
                <span className="stat-label">{b.label}</span>
                <span className="stat-bar">
                  <i style={{ width: `${Math.round(b.value * 100)}%` }} />
                </span>
                <span className="stat-text">{b.text}</span>
              </div>
            ))}
          </div>
          <div className="panel panel-pad paint-panel">
            <h3 className="eyebrow">
              Paint <span className="paint-current"><PaintDot paint={curPaint} size={12} /> {curPaint.name}</span>
            </h3>
            <div className="paint-grid" role="radiogroup" aria-label="Paint">
              {paints.map((p) => (
                <button
                  key={p.index}
                  type="button"
                  role="radio"
                  aria-checked={p.index === profile.paint}
                  aria-label={p.name}
                  className={`paint-swatch${p.index === profile.paint ? ' is-active' : ''}${p.unlocked ? '' : ' is-locked'}`}
                  data-testid={`paint-${p.index}`}
                  data-locked={p.unlocked ? '0' : '1'}
                  onClick={() => {
                    if (p.unlocked) {
                      selectPaint(p.index);
                      setPaintNote('');
                    } else {
                      setPaintNote(`${p.name}: ${p.badgesRequired} glow badges to unlock`);
                    }
                  }}
                >
                  <span className="swatch-fill" style={{ background: p.hex2 ? `linear-gradient(135deg, ${p.hex}, ${p.hex2})` : p.hex }} />
                  {p.unlocked ? null : (
                    <span className="swatch-lock">
                      <Icon name="lock" />
                    </span>
                  )}
                </button>
              ))}
            </div>
            <p className="paint-note muted" aria-live="polite">
              {paintNote || `${content.totalBadges(profile.results)} glow badges earned. New paints open every 3.`}
            </p>
          </div>
        </section>
      </div>
    </ScreenFrame>
  );
}
