// WS0 stub. WS9 replaces the contents (keeping these exports and props).
import { useEffect, useRef, type ReactNode } from 'react';
import type { CoopSession } from '../net';
import { useGame } from '../state';
import type { HudModel } from '../shared/types';

export function AppShell(props: { session: CoopSession; raceSlot: ReactNode }): JSX.Element {
  const screen = useGame((s) => s.screen);
  const requestRace = useGame((s) => s.requestRace);
  if (screen === 'race') return <div data-testid="race-screen">{props.raceSlot}</div>;
  return (
    <div
      data-testid="title-screen"
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 16,
        height: '100%',
        fontFamily: 'sans-serif',
      }}
    >
      <h1 style={{ margin: 0, letterSpacing: '0.1em' }}>AFTERGLOW RALLY</h1>
      <button data-testid="btn-test-race" onClick={() => requestRace('saltglass-1', 'solo')}>
        Start test race
      </button>
    </div>
  );
}

export function Hud(props: {
  modelRef: { current: HudModel };
  onPause(): void;
  onFullscreen(): void;
}): JSX.Element {
  const place = useRef<HTMLSpanElement>(null);
  const speed = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    let raf = 0;
    const loop = (): void => {
      const m = props.modelRef.current;
      if (place.current) place.current.textContent = `${m.place}/${m.field}`;
      if (speed.current) speed.current.textContent = `${m.speedKmh} km/h`;
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [props.modelRef]);
  return (
    <div data-testid="hud">
      <span data-testid="hud-place" ref={place} />
      <span data-testid="hud-speed" ref={speed} />
      <button data-testid="btn-pause" onClick={props.onPause}>
        Pause
      </button>
      <button onClick={props.onFullscreen}>Fullscreen</button>
    </div>
  );
}
