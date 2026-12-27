// The five live examples of the how-to (docs/PLAN.md 4.6): 328x150 each, built from the real art, playing in a loop of 4 s.
// A scene is a function of the time 0..1; its last frame (t = 1) is the still shown under reduced motion.
import { useEffect, useState, type CSSProperties, type ReactElement, type ReactNode } from 'react';
import { CakeCard, CraftCell, JobCard, PersonCard, ResultFire, SunBar } from '../../art/theme';
import { taskOf } from '../../content/cards';
import { taskName, type UK } from '../../content/theme/uk';
import { reducedMotion } from '../../platform';
import { ROLES, type CardId, type Role } from '../../shared/types';

const LOOP_MS = 4000;

function useLoop(): number {
  const still = reducedMotion();
  const [t, setT] = useState(still ? 1 : 0);
  useEffect(() => {
    if (still) return;
    const t0 = performance.now();
    let raf = 0;
    const tick = (now: number): void => { setT((Math.max(0, now - t0) % LOOP_MS) / LOOP_MS); raf = requestAnimationFrame(tick); };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [still]);
  return t;
}

/** 0 before `a`, 1 after `b`, smooth in between. */
const seg = (t: number, a: number, b: number): number => { const x = Math.min(1, Math.max(0, (t - a) / (b - a))); return x * x * (3 - 2 * x); };
const mix = (a: number, b: number, k: number): number => a + (b - a) * k;

function At({ x, y, children, style }: { x: number; y: number; children: ReactNode; style?: CSSProperties }): ReactElement {
  return <div style={{ position: 'absolute', left: 0, top: 0, transform: `translate(${x}px, ${y}px)`, ...style }}><div style={{ position: 'relative' }}>{children}</div></div>;
}
const Place = ({ x, y, w, h }: { x: number; y: number; w: number; h: number }): ReactElement => <At x={x} y={y}><div className="scene-place" style={{ width: w, height: h }} /></At>;

function Goal({ t }: { t: number }): ReactElement {
  const p = mix(0.04, 1, seg(t, 0.05, 0.7));
  const lit = seg(t, 0.7, 0.85);
  return (
    <>
      <At x={0} y={14}><SunBar width={328} progress={p} left={Math.round(64 * (1 - p))} /></At>
      {[52, 188].map((x) => (
        <At key={x} x={x} y={52} style={{ opacity: mix(0.45, 1, lit) }}><ResultFire big={lit > 0.5} size={88} /></At>
      ))}
    </>
  );
}

function Call({ t }: { t: number }): ReactElement {
  const boats: CardId[] = ['p01', 'p04', 'p07'];
  const from = [20, 140, 200];
  const fly = boats.map((_, i) => seg(t, 0.2 + i * 0.13, 0.45 + i * 0.13));
  const count = 1 + fly.filter((k) => k >= 1).length;
  return (
    <>
      {[20, 80, 140, 200].map((x) => <Place key={x} x={x} y={8} w={56} h={53} />)}
      <At x={80} y={8}><PersonCard id="p29" width={56} /></At>
      <At x={66} y={76}><ResultFire big size={68} /></At>
      <At x={146} y={80}><CraftCell role="r1" count={count} upTo={2 + count} width={64} height={60} bright={t < 0.2} /></At>
      {boats.map((id, i) => (fly[i]! < 1 ? (
        <At key={id} x={mix(from[i]!, 150, fly[i]!)} y={mix(8, 84, fly[i]!)} style={{ transform: `translate(${mix(from[i]!, 150, fly[i]!)}px, ${mix(8, 84, fly[i]!)}px) scale(${mix(1, 0.7, fly[i]!)})`, transformOrigin: '50% 50%' }}>
          <PersonCard id={id} width={56} />
        </At>
      ) : null))}
    </>
  );
}

function Job({ t }: { t: number }): ReactElement {
  const task = taskOf('t10');
  const crew: Role[] = ROLES.flatMap((r) => Array<Role>(task.crew[r]).fill(r));
  const flip = seg(t, 0.15, 0.35);
  const rise = seg(t, 0.3, 0.5);
  const people: CardId[] = ['p01', 'p04', 'p15', 'p17'];
  return (
    <>
      <At x={89} y={2} style={{ transform: `translate(89px, 2px) scaleX(${Math.abs(Math.cos(Math.PI * flip))})` }}>
        <JobCard name={taskName('t10')} points={task.points} crew={crew} have={crew.map(() => true)} width={150} hot={flip === 0} />
      </At>
      <At x={250} y={mix(56, 16, rise)} style={{ opacity: seg(t, 0.3, 0.38) }}><span className="scene-plus">+{task.points}</span></At>
      <At x={4} y={84}><ResultFire big size={62} /></At>
      {people.map((id, i) => {
        const k = seg(t, 0.38 + i * 0.08, 0.68 + i * 0.08);
        const waddle = k > 0 && k < 1 ? Math.sin(k * Math.PI * 4) * 7 : 0;
        const x = mix(52 + i * 30, 108 + i * 54, k);
        return (
          <span key={id}>
            <Place x={108 + i * 54} y={96} w={48} h={46} />
            <At x={x} y={96} style={{ transform: `translate(${x}px, 96px) rotate(${waddle}deg)`, zIndex: 1 + i }}><PersonCard id={id} width={48} /></At>
          </span>
        );
      })}
    </>
  );
}

function Extra({ t }: { t: number }): ReactElement {
  const eaten = seg(t, 0.12, 0.3);
  const go = seg(t, 0.25, 0.55);
  const come = seg(t, 0.64, 0.82);
  return (
    <>
      <At x={2} y={74}><ResultFire big size={72} /></At>
      <At x={254} y={74}><ResultFire big size={72} /></At>
      <Place x={136} y={90} w={56} h={53} />
      {eaten < 1 ? <At x={136} y={6} style={{ transform: `translate(136px, 6px) scale(${1 - eaten})` }}><CakeCard width={56} /></At> : null}
      <At x={mix(234, 38, go)} y={20} style={{ zIndex: 2 }}><PersonCard id="p50" width={56} /></At>
      <At x={mix(336, 136, come)} y={90}><PersonCard id="p20" width={56} /></At>
    </>
  );
}

function End({ t }: { t: number }): ReactElement {
  const cards: CardId[] = ['p02', 'p16', 'p29', 'p41', 'p51', 'p05', 'p18', 'p33'];
  const slot = (i: number): [number, number] => [18 + (i % 4) * 62, 14 + Math.floor(i / 4) * 64];
  const arrive = seg(t, 0.18, 0.38);
  const out = seg(t, 0.46, 0.62);
  const close = seg(t, 0.62, 0.84);
  const ninth = 'p09';
  const [lx, ly] = slot(7);
  const wait = 268;
  return (
    <>
      {cards.map((_, i) => <Place key={i} x={slot(i)[0]} y={slot(i)[1]} w={56} h={53} />)}
      {cards.map((id, i) => {
        const [x, y] = slot(i);
        if (i === 0) return out < 1 ? <At key={id} x={x - 74 * out} y={y} style={{ opacity: 1 - out }}><PersonCard id={id} width={56} /></At> : null;
        const [px, py] = slot(i - 1);
        return <At key={id} x={mix(x, px, close)} y={mix(y, py, close)}><PersonCard id={id} width={56} /></At>;
      })}
      <At x={mix(mix(340, wait, arrive), lx, close)} y={ly}><PersonCard id={ninth} width={56} /></At>
    </>
  );
}

const SCENES: Record<(typeof UK.how)[number]['id'], (p: { t: number }) => ReactElement> = { goal: Goal, call: Call, job: Job, extra: Extra, end: End };

export function HowToScene({ id }: { id: (typeof UK.how)[number]['id'] }): ReactElement {
  const t = useLoop();
  const Scene = SCENES[id];
  return <div className="scene" data-testid={`howto-scene-${id}`} aria-hidden="true"><Scene t={t} /></div>;
}
