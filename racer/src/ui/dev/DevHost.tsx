// DEV FIXTURE. Mounted by AppShell only in builds with VITE_UIDEV=1 and a `?uidev=<screen>` URL.
// Renders real screens against a 6-region / 18-track fake content set and a fake CoopSession.
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { FIELD_SIZE } from '../../shared/constants';
import type { FinalRow, HudModel, RaceOutcome } from '../../shared/types';
import { defaultProfile, defaultSettings, useGame } from '../../state';
import { EnvProvider, type UiEnv } from '../env';
import { Hud } from '../hud/Hud';
import { PauseMenu } from '../screens/PauseMenu';
import { Shell } from '../Shell';
import { devPreviews } from './devPreviews';
import { allResults, fakeContent, midResults } from './fakeContent';
import { createFakeSession, idleView, roomView, type FakeSession } from './fakeSession';

const env: UiEnv = { content: fakeContent, previews: devPreviews };

function row(slot: number, place: number, name: string, car: FinalRow['carId'], paint: number, over: Partial<FinalRow> = {}): FinalRow {
  return { slot, place, name, carId: car, paint, human: false, isLocal: false, isPartner: false, timeMs: 118_000 + place * 1_350 + slot * 17, ...over };
}
const rows = (coop: boolean): FinalRow[] => [
  row(2, 1, 'VEX', 'tidewing', 2),
  row(0, 2, 'ORLA', 'ember', 5, coop ? { human: false } : {}),
  row(5, 3, 'KITE', 'bruin', 6),
  row(7, 4, 'MAKO', 'tidewing', 4, { human: true, isLocal: true }),
  row(6, 5, coop ? 'ORLA' : 'DUNE', 'ember', coop ? 9 : 1, coop ? { human: true, isPartner: true } : {}),
  row(3, 6, 'JUNO', 'ember', 3),
  row(1, 7, 'RIVA', 'bruin', 0),
  row(4, 8, 'KAI', 'ember', 8, { timeMs: -1 }),
];
const outcome = (over: Partial<RaceOutcome>): RaceOutcome => ({
  trackId: 'pinewake-3',
  mode: 'solo',
  rows: rows(false),
  place: 4,
  teamPlace: 4,
  stars: 1,
  badge: false,
  tandem: false,
  timeMs: 123_400,
  bestLapMs: 40_870,
  orbs: 21,
  orbsTotal: 45,
  duel: null,
  ...over,
});

function hudModel(over: Partial<HudModel> = {}): HudModel {
  const progress = new Float32Array(FIELD_SIZE);
  const kinds = new Uint8Array(FIELD_SIZE);
  kinds[7] = 1;
  return {
    place: 3,
    field: 8,
    lap: 2,
    laps: 3,
    speedKmh: 187,
    meter: 62,
    boosting: false,
    drafting: false,
    timeMs: 83_420,
    countdown: -1,
    progress,
    kinds,
    partner: null,
    banner: '',
    wrongWayOrOffroad: false,
    ...over,
  };
}

/** Race slot stand-in: a fake world, the real Hud, and (dev only) the 1.10 touch zones as outlines. */
function DevRace(props: { kind: string }): JSX.Element {
  const coop = props.kind.includes('coop') || props.kind === 'hud-weak';
  const model = useRef<HudModel>(null as unknown as HudModel);
  if (!model.current) {
    const m = hudModel();
    if (coop) {
      m.kinds[6] = 2;
      m.partner = { name: 'Orla', gapM: 120, link: 'ok', finished: false };
    }
    if (props.kind === 'hud-countdown') {
      m.countdown = 2;
      m.timeMs = -2000;
      m.speedKmh = 0;
      m.meter = 25;
    }
    if (props.kind === 'hud-weak') {
      m.partner = { name: 'Orla', gapM: -45, link: 'weak', finished: false };
      m.banner = 'FINAL DASH 14';
    }
    if (props.kind === 'hud-boost') {
      m.boosting = true;
      m.drafting = true;
      m.speedKmh = 252;
      m.meter = 52;
      m.banner = 'FINAL LAP';
    }
    if (props.kind === 'hud-offroad') m.wrongWayOrOffroad = true;
    model.current = m;
  }
  const [paused, setPaused] = useState(props.kind.startsWith('pause'));
  useEffect(() => {
    const m = model.current;
    if (props.kind === 'hud-countdown') return;
    let raf = 0;
    const t0 = performance.now();
    const loop = (now: number): void => {
      const t = (now - t0) / 1000;
      for (let i = 0; i < FIELD_SIZE; i++) m.progress[i] = ((0.42 + i * 0.045 + t * 0.01) % 1) * 0.98;
      m.progress[7] = (0.36 + t * 0.01) % 1;
      m.timeMs = 83_420 + t * 1000;
      if (!props.kind.startsWith('hud-boost')) {
        m.speedKmh = Math.round(190 + Math.sin(t * 1.4) * 40);
        m.meter = (m.meter + 0.4) % 100;
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [props.kind]);
  const nav = useGame((s) => s.nav);
  return (
    <div className="dev-race">
      <div className="dev-road" />
      <div className="dev-zones" aria-hidden="true">
        <i className="z-steer" />
        <i className="z-boost" />
        <i className="z-brake" />
      </div>
      <Hud modelRef={model} onPause={() => setPaused(true)} onFullscreen={() => undefined} />
      {paused ? <PauseMenu coop={coop} onResume={() => setPaused(false)} onRetry={() => setPaused(false)} onQuit={() => nav('title')} /> : null}
      <style>{DEV_CSS}</style>
    </div>
  );
}

const DEV_CSS = `
.dev-race{position:absolute;inset:0;overflow:hidden;background:linear-gradient(180deg,#2b3a67 0%,#ffb38a 46%,#e8d9a8 46.2%,#b9a878 100%)}
.dev-road{position:absolute;left:0;right:0;bottom:0;height:54%;background:#5a5f73;clip-path:polygon(47% 0,53% 0,96% 100%,4% 100%)}
.dev-zones i{position:absolute;display:block;border:2px dashed rgba(255,255,255,.55);background:rgba(255,255,255,.08)}
.dev-zones .z-steer{left:calc(var(--sl) + var(--vm)*3);bottom:calc(var(--sb) + var(--vm)*3);width:calc(var(--vm)*46);height:calc(var(--vm)*26);border-radius:12px}
.dev-zones .z-boost{right:calc(var(--sr) + var(--vm)*3);bottom:calc(var(--sb) + var(--vm)*3);width:calc(var(--vm)*24);height:calc(var(--vm)*24);border-radius:50%}
.dev-zones .z-brake{right:calc(var(--sr) + var(--vm)*29);bottom:calc(var(--sb) + var(--vm)*6);width:calc(var(--vm)*17);height:calc(var(--vm)*17);border-radius:50%}
`;

interface Setup {
  screen: Parameters<ReturnType<typeof useGame.getState>['nav']>[0];
  session: ReturnType<typeof idleView>;
  profile?: 'fresh' | 'mid' | 'all';
  outcome?: RaceOutcome;
  toast?: string;
  unlocks?: boolean;
}

function setupFor(kind: string): Setup {
  switch (kind) {
    case 'title':
      return { screen: 'title', session: idleView(), profile: 'mid' };
    case 'campaign':
      return { screen: 'campaign', session: idleView(), profile: 'mid' };
    case 'campaign-fresh':
      return { screen: 'campaign', session: idleView(), profile: 'fresh' };
    case 'campaign-all':
      return { screen: 'campaign', session: idleView(), profile: 'all' };
    case 'garage':
      return { screen: 'garage', session: idleView(), profile: 'mid' };
    case 'garage-all':
      return { screen: 'garage', session: idleView(), profile: 'all' };
    case 'settings':
      return { screen: 'settings', session: idleView(), profile: 'mid' };
    case 'mp-unavailable':
      return { screen: 'multiplayer', session: idleView({ status: 'unavailable', transport: 'none', connected: false }) };
    case 'mp-idle':
      return {
        screen: 'multiplayer',
        profile: 'mid',
        session: idleView({
          openGames: [
            { code: 'k7mq', nick: 'Orla', paint: 4, trackIndex: 4 },
            { code: 'p3xz', nick: 'Kite', paint: 9, trackIndex: 0 },
            { code: 'h9wn', nick: 'Mako_Junior', paint: 2, trackIndex: 10 },
          ],
        }),
      };
    case 'mp-empty':
      return { screen: 'multiplayer', profile: 'fresh', session: idleView() };
    case 'mp-joining':
      return { screen: 'multiplayer', session: idleView({ status: 'joining' }) };
    case 'mp-error':
      return { screen: 'multiplayer', session: idleView({ error: 'No game with that code' }) };
    case 'room-host':
      return { screen: 'room', profile: 'mid', session: roomView({ role: 'host', trackIndex: 4 }) };
    case 'room-host-wait':
      return { screen: 'room', profile: 'mid', session: roomView({ role: 'host', partner: { nick: 'Orla', paint: 4, carIndex: 1, ready: false, progMask: 0b1111, suggest: -1, link: 'ok' }, canStart: false }) };
    case 'room-host-solo':
      return { screen: 'room', profile: 'mid', session: roomView({ role: 'host', partner: null, canStart: true }) };
    case 'room-guest':
      return { screen: 'room', profile: 'fresh', session: roomView({ role: 'guest', canStart: false, notice: 'Partner changed the track', partner: { nick: 'Orla', paint: 4, carIndex: 2, ready: true, progMask: 0b111111111, suggest: -1, link: 'weak' } }) };
    case 'room-spectate':
      return { screen: 'room', profile: 'mid', session: roomView({ role: 'guest', phase: 'spectate', canStart: false }) };
    case 'room-loading':
      return { screen: 'room', profile: 'mid', session: roomView({ phase: 'load' }) };
    case 'results-solo':
      return { screen: 'results', profile: 'mid', unlocks: true, outcome: outcome({}), session: idleView() };
    case 'results-win':
      return { screen: 'results', profile: 'mid', outcome: outcome({ place: 1, stars: 3, badge: true, rows: rows(false).map((r) => (r.isLocal ? { ...r, place: 1 } : r.place === 1 ? { ...r, place: 4 } : r)) }), session: idleView() };
    case 'results-coop':
      return { screen: 'results', profile: 'mid', unlocks: true, outcome: outcome({ mode: 'coop', rows: rows(true), place: 4, teamPlace: 4, stars: 3, tandem: true, badge: true, duel: { me: 4, partner: 1 } }), session: roomView({ phase: 'results' }) };
    case 'results-guest':
      return { screen: 'results', profile: 'mid', outcome: outcome({ mode: 'coop', rows: rows(true), stars: 2, duel: { me: 0, partner: 4 } }), session: roomView({ role: 'guest', phase: 'results' }) };
    case 'results-split':
      return { screen: 'results', profile: 'mid', outcome: outcome({ mode: 'coop-split' }), session: idleView() };
    case 'toast':
      return { screen: 'campaign', profile: 'mid', toast: 'Partner disconnected - finishing solo', session: idleView() };
    default:
      return { screen: 'race', profile: 'mid', session: idleView() };
  }
}

export function DevHost(): JSX.Element {
  const q = new URLSearchParams(location.search);
  const kind = q.get('uidev') ?? 'title';
  const session: FakeSession = useMemo(() => createFakeSession(setupFor(kind).session), [kind]);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const s = setupFor(kind);
    const base = defaultProfile();
    const results = s.profile === 'all' ? allResults() : s.profile === 'fresh' ? {} : midResults();
    useGame.setState({
      screen: s.screen,
      profile: { ...base, nickname: 'Mako', carId: 'tidewing', paint: 1, results, lastRoomCode: kind.startsWith('mp-') && kind !== 'mp-unavailable' ? 'k7mq' : '' },
      settings: { ...defaultSettings(), reducedMotion: q.has('still') },
      lastOutcome: s.outcome ?? null,
      lastUnlocks: s.unlocks ? { regions: ['ochre'], tracks: [], cars: ['tidewing'], paints: [] } : null,
      toast: s.toast ?? null,
    });
    setReady(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kind]);

  if (!ready) return <></>;
  const raceSlot: ReactNode = <DevRace kind={kind} />;
  return (
    <EnvProvider value={env}>
      <Shell session={session} raceSlot={raceSlot} />
    </EnvProvider>
  );
}
