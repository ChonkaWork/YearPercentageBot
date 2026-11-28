// Dev gallery behind `?gallery2` (PLAN-V2 8.4): every kind in every orientation, the fixture board in every variant, the dice, the
// specials row and a looping demo run with a transfer. Not for players; V2 mounts it in `App.tsx`.
// `?gallery2&section=board|kinds|dice|run|variants` shows one section; `&grey` renders everything in greyscale.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FIXTURE_BOARD, FIXTURE_LAYOUT, FIXTURE_LOOSE } from '../content2/fixtures';
import { UK2 } from '../content2/uk2';
import { KINDS2, orientsOf } from '../engine2/pieces';
import type { Dice2, SpecialKind } from '../shared/types2';
import { ParticlePool, STEAM } from '../ui/train/particles';
import { Board2 } from './board/Board2';
import { PieceIcon2 } from './board/Glyph2';
import { placeGhost2, legalCells2, type GhostCtx } from './board/ghost2';
import { DiceRow2 } from './components/Dice2';
import { SpecialsRow } from './components/SpecialsRow';
import { Bus, Engine } from './vehicles/sprites2';
import { VehicleLayer, type VehicleLayerData } from './vehicles/VehicleLayer';
import { fixtureTransferPath, fixtureTransferPathBack } from './vehicles/vehicleFixtures';
import { advanceVehicleRun, createVehicleRun, fillSprite, newSprite, type VehicleAudio, type VehicleRun } from './vehicles/vehicleRun';

const params = (): URLSearchParams => new URLSearchParams(typeof location !== 'undefined' ? location.search : '');

/** A tiny legality rule for the gallery ghost: free cell next to something (the engine is not needed to look at drawings). */
const galleryCtx = (): GhostCtx => ({
  layout: FIXTURE_LAYOUT,
  pieces: FIXTURE_BOARD,
  canPlace: (_l, pieces, _k, cell) => (pieces.some((p) => p.cell === cell) ? 'occupied' : 'ok'),
});

const SAMPLE_DICE: Dice2 = { rail: 'railC', road: 'roadT', free: 'C', magic: 'stC' };
const SAMPLE_DICE_B: Dice2 = { rail: 'railS', road: 'roadS', free: 'T', magic: 'owl' };
const SAMPLE_DICE_C: Dice2 = { rail: 'railT', road: 'roadC', free: 'S', magic: 'wand' };
const SAMPLE_DICE_D: Dice2 = { rail: 'railC', road: 'roadS', free: 'S', magic: 'via' };

const silentAudio: VehicleAudio = {
  chuff: { start: () => 1, setSpeed: () => undefined, stop: () => undefined },
  hum: { start: () => 1, setSpeed: () => undefined, stop: () => undefined },
  playSfx: () => undefined,
};

/** The looping demo: a train from the Shack to Diagon Alley with a transfer onto the bus, then back. */
function RunDemo({ size }: { size: number }) {
  const [version, setVersion] = useState(0);
  const sub = useRef(new Set<() => void>());
  const data = useMemo<VehicleLayerData>(() => ({ sprites: [newSprite('demo', 'rail')], pops: [], highlights: [], shimmers: [], pool: new ParticlePool(24) }), []);
  const subscribe = useCallback((fn: () => void) => { sub.current.add(fn); return () => { sub.current.delete(fn); }; }, []);
  useEffect(() => {
    let run: VehicleRun | null = null;
    let forward = true;
    let wait = 0;
    let last = performance.now();
    let raf = 0;
    let puff = 0;
    const start = (): void => { run = createVehicleRun(1, forward ? fixtureTransferPath() : fixtureTransferPathBack(), { far: false, mini: false }); forward = !forward; };
    start();
    const tick = (now: number): void => {
      const dt = Math.min(64, now - last);
      last = now;
      if (run) {
        const s = advanceVehicleRun(run, dt, silentAudio);
        const sp = data.sprites[0];
        fillSprite(run, sp);
        puff += dt;
        if (puff > 110 && run.run.v > 5) {
          puff = 0;
          const a = (sp.angle * Math.PI) / 180;
          data.pool.emit(STEAM, sp.x - Math.cos(a) * 26, sp.y - Math.sin(a) * 26 - 8, -Math.cos(a) * 10, -22, 700, 1);
        }
        if (s.swapped) setVersion((v) => v + 1);
        if (s.done) { run = null; wait = 900; }
      } else {
        wait -= dt;
        if (wait <= 0) start();
      }
      data.pool.step(dt);
      for (const f of sub.current) f();
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [data]);
  return (
    <div className="boardbox" style={{ width: size, height: size }}>
      <Board2 layout={FIXTURE_LAYOUT} pieces={FIXTURE_BOARD} round={5} variant="own" looseMarks={[FIXTURE_LOOSE]} litExits={[3, 4, 5]}>
        <VehicleLayer data={data} subscribeFrame={subscribe} variant="full" version={version} />
      </Board2>
    </div>
  );
}

function BoardSection({ size }: { size: number }) {
  const ctx = useMemo(galleryCtx, []);
  const ghost = useMemo(() => placeGhost2(ctx, 'stC', 30, { rot: 1, flip: false }), [ctx]);
  const badGhost = useMemo(() => ({ ...placeGhost2(ctx, 'railT', 16, { rot: 0, flip: false }), legal: false }), [ctx]);
  const dots = useMemo(() => legalCells2(ctx, 'roadS'), [ctx]);
  return (
    <>
      <h2 className="display">Власна дошка: привид, точки, обірваний кінець</h2>
      <div className="row">
        <div className="boardbox" style={{ width: size, height: size }}>
          <Board2 layout={FIXTURE_LAYOUT} pieces={FIXTURE_BOARD} round={5} variant="own" looseMarks={[FIXTURE_LOOSE]} ghost={ghost} dots={dots} testId="board2-own" />
        </div>
        <div className="boardbox" style={{ width: size, height: size }}>
          <Board2 layout={FIXTURE_LAYOUT} pieces={FIXTURE_BOARD} round={5} variant="own" ghost={badGhost} highlight={{ cells: [27, 34, 40], tone: 'road' }} litExits={[0, 7]} />
        </div>
      </div>
    </>
  );
}

function VariantsSection({ size }: { size: number }) {
  return (
    <>
      <h2 className="display">Варіанти: mini, full, stage, final</h2>
      <div className="row">
        <div className="boardbox" style={{ width: 96, height: 96 }}><Board2 layout={FIXTURE_LAYOUT} pieces={FIXTURE_BOARD} round={5} variant="mini" /></div>
        <div className="boardbox" style={{ width: 48, height: 48 }}><Board2 layout={FIXTURE_LAYOUT} pieces={FIXTURE_BOARD} round={5} variant="mini" /></div>
        <div className="boardbox" style={{ width: size, height: size }}>
          <Board2 layout={FIXTURE_LAYOUT} pieces={FIXTURE_BOARD} round={5} variant="full" looseMarks={[FIXTURE_LOOSE]} />
        </div>
        <div className="boardbox" style={{ width: size, height: size }}>
          <Board2 layout={FIXTURE_LAYOUT} pieces={FIXTURE_BOARD} round={7} variant="final" looseMarks={[FIXTURE_LOOSE]} highlight={{ cells: [16, 23], tone: 'castle' }} drawIn={[12]} />
        </div>
        <div className="boardbox" style={{ width: size, height: size }}>
          <Board2 layout={FIXTURE_LAYOUT} pieces={FIXTURE_BOARD} round={5} variant="stage" looseMarks={[FIXTURE_LOOSE]} litWindows={[16, 17, 18, 23, 24, 25, 30, 31, 32]} />
        </div>
      </div>
    </>
  );
}

function DiceSection() {
  const [sel, setSel] = useState<number | null>(0);
  const [spec, setSpec] = useState<SpecialKind | null>(null);
  const [tk, setTk] = useState(0);
  return (
    <>
      <h2 className="display">Кубики</h2>
      <div className="row" style={{ flexDirection: 'column', gap: 10 }}>
        <DiceRow2 dice={SAMPLE_DICE} used={[false, false, false, false]} dead={[false, false, false, false]} selected={sel} tumbleKey={String(tk)} tumble={tk > 0} onSelect={(i) => { setSel(i); setTk((x) => x + 1); }} />
        <DiceRow2 dice={SAMPLE_DICE_B} used={[true, false, false, false]} dead={[false, false, true, false]} selected={null} tumbleKey="b" tumble={false} onSelect={setSel} />
        <DiceRow2 dice={SAMPLE_DICE_C} used={[false, true, false, true]} dead={[false, false, false, false]} selected={2} tumbleKey="c" tumble={false} onSelect={setSel} />
        <DiceRow2 dice={SAMPLE_DICE_D} used={[false, false, false, false]} dead={[true, false, false, false]} selected={null} tumbleKey="d" tumble={false} onSelect={setSel} />
      </div>
      <h2 className="display">Особливі шматки</h2>
      <div className="row" style={{ flexDirection: 'column', gap: 10 }}>
        <SpecialsRow used={[]} thisRound selected={spec} onSelect={setSpec} />
        <SpecialsRow used={['weave']} thisRound selected={null} onSelect={setSpec} />
        <SpecialsRow used={['kingsX', 'duo']} thisRound={false} selected={null} onSelect={setSpec} />
      </div>
    </>
  );
}

function SpriteSection() {
  return (
    <>
      <h2 className="display">Потяг і автобус</h2>
      <div className="row">
        <svg width={220} height={110} viewBox="-60 -40 120 70" className="grey-ok">
          <rect x={-60} y={-40} width={120} height={70} fill="#1f2748" />
          <g transform="translate(-22 0) scale(1.6)"><Engine color="gold" /></g>
        </svg>
        <svg width={220} height={110} viewBox="-60 -40 120 70">
          <rect x={-60} y={-40} width={120} height={70} fill="#1f2748" />
          <g transform="translate(-8 0) scale(1.6)"><Bus /></g>
        </svg>
      </div>
    </>
  );
}

function KindsSection({ size }: { size: number }) {
  return (
    <>
      <h2 className="display">Усі шматки в усіх положеннях</h2>
      {KINDS2.map((k) => (
        <div className="kindrow" key={k}>
          <div className="kindname">{UK2.kind[k]}</div>
          {orientsOf(k).map((o) => (
            <div className="orient" key={`${o.rot}${o.flip}`}>
              <PieceIcon2 kind={k} rot={o.rot} flip={o.flip} size={size} />
              <div className="cap">{o.rot}{o.flip ? 'f' : ''}</div>
            </div>
          ))}
        </div>
      ))}
    </>
  );
}

export function Gallery2() {
  const q = params();
  const grey = q.has('grey');
  const section = q.get('section');
  const [wide, setWide] = useState(typeof window !== 'undefined' && window.innerWidth >= 900);
  useEffect(() => {
    const on = (): void => setWide(window.innerWidth >= 900);
    window.addEventListener('resize', on);
    return () => window.removeEventListener('resize', on);
  }, []);
  const boardSize = wide ? 420 : 328;
  const show = (s: string): boolean => !section || section === s;
  return (
    <div className={`gallery2${grey ? ' grey-all' : ''}`} data-testid="gallery2">
      <h1 className="display">Нічний рейс: набір малюнків</h1>
      {show('board') && <BoardSection size={boardSize} />}
      {show('run') && (
        <>
          <h2 className="display">Рейс із пересадкою (по колу)</h2>
          <div className="row"><RunDemo size={boardSize} /></div>
        </>
      )}
      {show('dice') && <DiceSection />}
      {show('sprites') && <SpriteSection />}
      {show('variants') && <VariantsSection size={wide ? 300 : 328} />}
      {show('kinds') && <KindsSection size={wide ? 72 : 52} />}
    </div>
  );
}
