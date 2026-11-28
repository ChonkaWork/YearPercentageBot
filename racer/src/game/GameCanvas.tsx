// The race screen: canvas, HUD, touch controls, pause menu and the first-run hint, plus the controller + loop
// lifecycle. Mounted by the App as the Shell's race slot, keyed by the race request so retry remounts it.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createInput } from '../input';
import { TouchControls } from '../input';
import type { CoopSession } from '../net';
import {
  enterFullscreen,
  exitFullscreen,
  isFullscreen,
  isTouchDevice,
  unlockOrientation,
  useStageSize,
} from '../platform';
import { createRenderer, type Renderer } from '../render';
import { flags } from '../shared/flags';
import type { HudModel, RaceState, TrackId } from '../shared/types';
import { useGame } from '../state';
import { Hud, PauseMenu } from '../ui';
import { reactionForKey } from '../ui/reactions';
import './game.css';
import { CoopController } from './coopController';
import { createLoop } from './loop';
import { createGovernor } from './quality';
import { buildSoloRace, SoloController } from './raceController';
import { createHudModel } from './raceCore';
import { runtime, type RaceController } from './runtime';

const HINT_MS = 6500;

export function GameCanvas({ session }: { session: CoopSession }): JSX.Element | null {
  const req = useGame((s) => s.raceRequest);
  const nav = useGame((s) => s.nav);
  useEffect(() => {
    if (!req) nav('title');
  }, [req, nav]);
  if (!req) return null;
  return <RaceView key={req.nonce} trackId={req.trackId} mode={req.mode} session={session} />;
}

function toggleFullscreen(): void {
  if (isFullscreen()) void exitFullscreen();
  else void enterFullscreen();
}

function RaceView(props: { trackId: TrackId; mode: 'solo' | 'coop'; session: CoopSession }): JSX.Element {
  const { trackId, mode, session } = props;
  const nav = useGame((s) => s.nav);
  const requestRace = useGame((s) => s.requestRace);
  const settings = useGame((s) => s.settings);
  const size = useStageSize();
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const modelRef = useRef<HudModel>(createHudModel());
  const ctrlRef = useRef<RaceController | null>(null);
  const rendererRef = useRef<Renderer | null>(null);
  const govRef = useRef(createGovernor(settings.quality, isTouchDevice()));
  const menuRef = useRef(false);
  const portraitRef = useRef(false);
  const input = useMemo(() => createInput(window), []);
  const [menu, setMenu] = useState(false);
  const [meter, setMeter] = useState(25);
  const [hint, setHint] = useState<'off' | 'on' | 'leaving'>('off');
  const touch = isTouchDevice();

  const applyInputEnabled = useCallback(() => {
    input.setEnabled(!menuRef.current && !portraitRef.current);
  }, [input]);

  const openMenu = useCallback(
    (open: boolean) => {
      menuRef.current = open;
      setMenu(open);
      ctrlRef.current?.setMenu(open);
      applyInputEnabled();
    },
    [applyInputEnabled],
  );

  const quit = useCallback(() => {
    if (mode === 'coop') {
      session.leave();
      nav('multiplayer');
    } else nav('campaign');
  }, [mode, session, nav]);

  const retry = useCallback(() => {
    if (mode === 'solo') requestRace(trackId, 'solo');
  }, [mode, requestRace, trackId]);

  // ---- lifecycle: renderer, controller, loop
  useEffect(() => {
    const wrap = wrapRef.current;
    const canvas = canvasRef.current;
    if (!wrap || !canvas) return;
    const st = useGame.getState();
    let race: RaceState;
    let ctrl: RaceController;
    const renderer = createRenderer(canvas);
    rendererRef.current = renderer;
    const env = { input, renderer, hud: modelRef.current };
    if (mode === 'solo') {
      const opts = runtime.nextRace;
      runtime.nextRace = null;
      race = buildSoloRace(trackId, opts ?? {}, flags.seed);
      ctrl = new SoloController(race, env);
    } else {
      const pending = runtime.pendingCoop;
      runtime.pendingCoop = null;
      if (!pending) {
        renderer.dispose();
        st.nav(session.view().room ? 'room' : 'multiplayer');
        return;
      }
      race = pending.race;
      ctrl = new CoopController(race, pending.info, {
        ...env,
        session,
        now: () => runtime.transport?.now() ?? performance.now(),
      });
    }
    ctrlRef.current = ctrl;
    runtime.controller = ctrl;
    runtime.lastRace = race;
    runtime.renderer = renderer;

    const gov = govRef.current;
    const resize = (): void => {
      const w = Math.max(1, wrap.clientWidth);
      const h = Math.max(1, wrap.clientHeight);
      renderer.resize(w, h, window.devicePixelRatio || 1);
    };
    renderer.setQuality(gov.setSetting(st.settings.quality));
    resize();
    renderer.setScene(race);
    runtime.quality = gov.level();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resize) : null;
    ro?.observe(wrap);

    const loop = createLoop(
      {
        tick: () => ctrl.tick(),
        render: (a, n) => ctrl.render(a, n),
        frameTime: (ms, n) => {
          const q = gov.sample(ms, n);
          if (q) {
            renderer.setQuality(q);
            runtime.quality = q;
          }
        },
      },
      undefined,
      runtime.timeScale,
    );
    runtime.loop = loop;
    ctrl.render(1, performance.now());
    loop.start();

    // actions: pause / fullscreen / retry
    const offAction = input.onAction((a) => {
      if (a === 'pause') openMenu(!menuRef.current);
      else if (a === 'fullscreen') toggleFullscreen();
      else if (a === 'retry' && menuRef.current) retry();
    });
    // a solo race never runs behind a hidden tab
    const onVis = (): void => {
      if (document.visibilityState === 'hidden' && mode === 'solo' && !ctrl.ended) openMenu(true);
    };
    document.addEventListener('visibilitychange', onVis);
    const meterTimer = window.setInterval(() => setMeter(Math.round(modelRef.current.meter)), 100);

    // first-run hint (shown once, ever)
    let hintTimer = 0;
    let hintTimer2 = 0;
    if (!st.settings.hintsSeen) {
      st.updateSettings({ hintsSeen: true });
      setHint('on');
      hintTimer = window.setTimeout(() => setHint('leaving'), HINT_MS);
      hintTimer2 = window.setTimeout(() => setHint('off'), HINT_MS + 500);
    }

    return () => {
      loop.stop();
      offAction();
      document.removeEventListener('visibilitychange', onVis);
      window.clearInterval(meterTimer);
      window.clearTimeout(hintTimer);
      window.clearTimeout(hintTimer2);
      ro?.disconnect();
      ctrl.dispose();
      renderer.dispose();
      input.dispose();
      unlockOrientation();
      if (runtime.controller === ctrl) runtime.controller = null;
      if (runtime.loop === loop) runtime.loop = null;
      if (runtime.renderer === renderer) runtime.renderer = null;
      ctrlRef.current = null;
      rendererRef.current = null;
    };
    // the race is built once per mount (the parent keys this component by the race request)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ---- co-op reactions: tap target for the HUD chip, and H / 1..4 on a keyboard
  const reactions = useMemo(() => (mode === 'coop' ? { send: (k: number) => session.sendReaction(k) } : undefined), [mode, session]);
  useEffect(() => {
    if (mode !== 'coop') return;
    const onKey = (e: KeyboardEvent): void => {
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey || menuRef.current) return;
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return;
      const kind = reactionForKey(e.code);
      if (kind !== null) session.sendReaction(kind);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [mode, session]);

  // ---- live settings
  useEffect(() => {
    input.setScheme(settings.controlScheme);
    input.setAutoAccel(settings.autoAccel);
  }, [input, settings.controlScheme, settings.autoAccel]);

  useEffect(() => {
    const r = rendererRef.current;
    if (!r) return;
    r.setQuality(govRef.current.setSetting(settings.quality));
    runtime.quality = govRef.current.level();
  }, [settings.quality]);

  // ---- rotate overlay: pause (solo) or neutral input (co-op) while the phone is upright
  useEffect(() => {
    portraitRef.current = size.portrait;
    ctrlRef.current?.setSuspended(size.portrait);
    applyInputEnabled();
  }, [size.portrait, applyInputEnabled]);

  const hintText = touch
    ? ['Steer with the left thumb.', 'Collect orbs to fill the glow meter.', 'Tap BOOST.']
    : ['Steer with the arrow keys.', 'Collect orbs to fill the glow meter.', 'Hold Space to BOOST.'];

  return (
    <div className="race-canvas-wrap play-area" ref={wrapRef} data-testid="race-view" data-mode={mode}>
      <canvas ref={canvasRef} className="race-canvas" data-testid="race-canvas" />
      <Hud modelRef={modelRef} onPause={() => openMenu(true)} onFullscreen={toggleFullscreen} reactions={reactions} />
      {touch ? <TouchControls input={input} scheme={settings.controlScheme} autoAccel={settings.autoAccel} meter={meter} /> : null}
      {hint !== 'off' ? (
        <div className={`race-hint${hint === 'leaving' ? ' is-leaving' : ''}`} data-testid="race-hint" role="status">
          {hintText[0]} {hintText[1]} <b>{hintText[2]}</b>
        </div>
      ) : null}
      {menu ? (
        <PauseMenu coop={mode === 'coop'} onResume={() => openMenu(false)} onRetry={retry} onQuit={quit} onFullscreen={toggleFullscreen} />
      ) : null}
    </div>
  );
}
