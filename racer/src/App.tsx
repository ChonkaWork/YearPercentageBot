import { useEffect, useState } from 'react';
import { buildEntries } from './ai';
import { audio } from './audio';
import { adoptCars, createRace, dropCar, finalRows, forceFinish, setRemoteCar } from './engine';
import { unlockedTrackMask } from './content';
import { GameCanvas } from './game/GameCanvas';
import { runtime } from './game/runtime';
import {
  createSession,
  createTransport,
  type CoopSession,
  type NetTransport,
  type RaceStartInfo,
  type SessionDeps,
  type SessionIdentity,
} from './net';
import { Stage, vibrate } from './platform';
import { flags } from './shared/flags';
import { coopLoadout, useGame } from './state';
import { CAR_IDS } from './shared/constants';
import { AppShell } from './ui';

const SESSION_DEPS: SessionDeps = { setRemoteCar, forceFinish, dropCar, adoptCars, finalRows, buildEntries };

function identity(): SessionIdentity {
  const { profile: p, settings } = useGame.getState();
  const loadout = coopLoadout(p, settings);
  return { nick: p.nickname, paint: loadout.paint, carId: loadout.carId, progMask: unlockedTrackMask(p.results) };
}

/** The session asked for a race: build it now, ack the load, and show the race screen. */
function startSessionRace(session: CoopSession, info: RaceStartInfo): void {
  const coop = info.partnerSlot >= 0;
  const race = createRace({
    trackId: info.trackId,
    seed: info.seed,
    mode: coop ? 'coop' : 'solo',
    localSlot: info.localSlot,
    entries: info.entries,
  });
  runtime.pendingCoop = { info, race };
  session.raceLoaded(info.raceId);
  useGame.getState().requestRace(info.trackId, 'coop');
}

export function App(): JSX.Element {
  // Starts as the `unavailable` session; swapped once when the transport probe resolves.
  const [session, setSession] = useState<CoopSession>(() => {
    const s = createSession(null, identity(), SESSION_DEPS);
    runtime.session = s;
    return s;
  });

  useEffect(() => {
    let live = true;
    let created: CoopSession | null = null;
    let transport: NetTransport | null = null;
    void createTransport({ mode: flags.net, lag: flags.lag, jitter: flags.jitter, drop: flags.drop }).then((t) => {
      if (!live || !t) return;
      transport = t;
      created = createSession(t, identity(), SESSION_DEPS);
      runtime.transport = t;
      runtime.session = created;
      setSession(created);
    });
    return () => {
      live = false;
      created?.dispose();
      transport?.dispose();
      if (runtime.session === created) runtime.session = null;
      runtime.transport = null;
    };
  }, []);

  // keep the session identity in sync with the profile
  const nickname = useGame((s) => s.profile.nickname);
  const paint = useGame((s) => s.profile.paint);
  const carId = useGame((s) => s.profile.carId);
  const results = useGame((s) => s.profile.results);
  const coopCar = useGame((s) => s.settings.coopCar);
  const coopPaint = useGame((s) => s.settings.coopPaint);
  useEffect(() => {
    // in a room the co-op loadout (everything unlocked) replaces the solo garage pick
    const l = coopLoadout({ carId, paint }, { coopCar, coopPaint });
    session.setIdentity({ nick: nickname, paint: l.paint, carId: l.carId, progMask: unlockedTrackMask(results) });
  }, [session, nickname, paint, carId, results, coopCar, coopPaint]);

  // reactions: sound and haptic tick here (once, for every screen); bubbles are drawn by the race and the room
  useEffect(
    () =>
      session.onReaction((from, kind) => {
        const st = useGame.getState();
        const partnerCar = session.view().room?.partner?.carIndex ?? 0;
        const myCar = Math.max(0, CAR_IDS.indexOf(coopLoadout(st.profile, st.settings).carId));
        if (kind === 0) audio.playSfx('horn', 1, from === 'me' ? myCar : partnerCar);
        else audio.playSfx('pop', 1, kind);
        if (from === 'partner' && st.settings.haptics) vibrate(10);
        const r = runtime.reactions;
        r.n++;
        if (from === 'me') r.sent++;
        else r.received++;
        r.last = { from, kind, n: r.n };
      }),
    [session],
  );

  // race start from the room, and the session's timers outside races
  useEffect(() => {
    const off = session.onRaceStart((info) => startSessionRace(session, info));
    const timer = window.setInterval(() => session.update(runtime.transport?.now() ?? performance.now()), 250);
    return () => {
      off();
      window.clearInterval(timer);
    };
  }, [session]);

  const forceRotate = useGame((s) => s.settings.forceRotate);
  const screen = useGame((s) => s.screen);
  const updateSettings = useGame((s) => s.updateSettings);
  return (
    <Stage
      requireLandscape={screen === 'race'}
      forceRotate={forceRotate}
      onForceRotate={(on) => updateSettings({ forceRotate: on })}
    >
      <AppShell session={session} raceSlot={<GameCanvas session={session} />} />
    </Stage>
  );
}
