// How to play «Нічний рейс» (PLAN-V2 7.1, 9.4): six swipeable cards, each with a small demo built from `Board2`, the dice row and
// the specials row. Shown automatically the first time the ruleset is started (`seenHowTo2`) and from the Title. The card texts
// come from `howTo2Cards()`; nothing here shows a score of anybody.
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { UK } from '../../content/uk';
import { FIXTURE_BOARD, FIXTURE_LAYOUT } from '../../content2/fixtures';
import { howTo2Cards, UK2 } from '../../content2/uk2';
import { longestLine } from '../../engine2';
import { gameAudio } from '../../game/audioHost';
import { CASTLE_CELLS } from '../../shared/constants2';
import type { Dice2, Placed2 } from '../../shared/types2';
import { useGame } from '../../state';
import { Board2 } from '../board/Board2';
import { placeGhost2, legalCells2, type GhostCtx } from '../board/ghost2';
import { DiceRow2 } from '../components/Dice2';
import { SpecialsRow } from '../components/SpecialsRow';

const NO = [false, false, false, false];
const SAMPLE: Dice2 = { rail: 'railC', road: 'roadT', free: 'C', magic: 'stC' };
const noop = (): void => undefined;
const at = (cells: number[]): Placed2[] => FIXTURE_BOARD.filter((p) => cells.includes(p.cell));

function Demo({ children, wide = false }: { children: ReactNode; wide?: boolean }) {
  return <div className={`demo2${wide ? ' wide' : ''}`} aria-hidden="true">{children}</div>;
}

/** Card 1: one map, ten named stops, two networks. */
function DemoMap() {
  return (
    <Demo>
      <Board2 layout={FIXTURE_LAYOUT} pieces={at([4, 11, 12, 13, 27, 34, 40, 41, 46, 47, 5, 19, 26])} round={5} variant="full" litExits={[1, 2, 3, 4, 5]} />
    </Demo>
  );
}

/** Card 2: the four dice. */
function DemoDice() {
  return (
    <Demo wide>
      <DiceRow2 dice={SAMPLE} used={NO} dead={NO} selected={2} tumbleKey="howto" tumble={false} onSelect={noop} />
      <div className="demo-row">
        <div className="demo-cap">{UK2.dieRail} · {UK2.dieRoad} · {UK2.dieFree} · {UK2.dieMagic}</div>
      </div>
    </Demo>
  );
}

/** Card 3: where a piece may go: the gold dots, a ghost that fits. */
function DemoWhere() {
  const ctx = useMemo<GhostCtx>(() => ({ layout: FIXTURE_LAYOUT, pieces: at([4, 11, 12, 13, 27, 34, 41, 46, 47]) }), []);
  const ghost = useMemo(() => placeGhost2(ctx, 'railC', 5, { rot: 1, flip: false }), [ctx]);
  const dots = useMemo(() => legalCells2(ctx, 'railC'), [ctx]);
  return (
    <Demo>
      <Board2 layout={ctx.layout} pieces={ctx.pieces} round={5} variant="full" ghost={ghost} dots={dots} />
    </Demo>
  );
}

/** Card 4: the row of six specials. */
function DemoSpecials() {
  return (
    <Demo wide>
      <SpecialsRow used={['weave']} thisRound selected="kingsX" onSelect={noop} />
      <div className="demo-cap">{UK2.specialsTitle}</div>
    </Demo>
  );
}

/** Card 5: what counts: the longest line, the lit windows. */
function DemoScore() {
  const cells = useMemo(() => longestLine(FIXTURE_BOARD, 'road'), []);
  return (
    <Demo>
      <Board2 layout={FIXTURE_LAYOUT} pieces={FIXTURE_BOARD} round={5} variant="stage" highlight={{ cells: cells.length > 0 ? cells : [...CASTLE_CELLS], tone: 'road' }} litWindows={[16, 17, 18, 23, 24, 25]} />
    </Demo>
  );
}

function Envelope({ name }: { name: string }) {
  return (
    <div className="env">
      <svg viewBox="0 0 96 70" width={96} height={70} aria-hidden="true">
        <rect x={4} y={10} width={88} height={56} rx={6} fill="#efe3c6" stroke="#2b2140" strokeWidth={2} />
        <path d="M4 14L48 42L92 14" fill="none" stroke="#2b2140" strokeWidth={2} strokeLinejoin="round" />
        <circle cx={48} cy={40} r={10} fill="#c2402e" stroke="#7a2a1c" strokeWidth={2} />
        <path d="M43 40l4 4 6-8" fill="none" stroke="#ffe9d2" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <div>{name}</div>
    </div>
  );
}

/** Card 6: the sealed envelopes. */
function DemoEnvelopes() {
  const name = useGame((s) => s.settings.name);
  return (
    <Demo wide>
      <div className="envelopes"><Envelope name={name} /><Envelope name="?" /></div>
      <div className="demo-cap">{UK2.btnReady}</div>
    </Demo>
  );
}

const DEMOS = [DemoMap, DemoDice, DemoWhere, DemoSpecials, DemoScore, DemoEnvelopes];

export function HowTo2Screen() {
  const nav = useGame((s) => s.nav);
  const s2 = useGame((s) => s.session2);
  const cards = useMemo(() => howTo2Cards(), []);
  const [i, setI] = useState(0);
  const track = useRef<HTMLDivElement>(null);
  const last = i === cards.length - 1;

  const close = (): void => { gameAudio.playSfx('back'); nav(s2 && s2.status === 'playing' ? 'game2' : 'title'); };
  const go = (n: number): void => {
    const el = track.current;
    if (el && typeof el.scrollTo === 'function') el.scrollTo({ left: n * el.clientWidth, behavior: 'smooth' });
    setI(n);
  };
  const next = (): void => { gameAudio.playSfx('click'); if (last) close(); else go(i + 1); };

  useEffect(() => {
    const el = track.current;
    if (!el) return undefined;
    const onScroll = (): void => setI(Math.max(0, Math.min(cards.length - 1, Math.round(el.scrollLeft / Math.max(1, el.clientWidth)))));
    el.addEventListener('scroll', onScroll, { passive: true });
    return () => el.removeEventListener('scroll', onScroll);
  }, [cards.length]);

  return (
    <div className="screen howto-screen howto2-screen" data-testid="howto2-screen">
      <div className="howto-wrap">
        <div className="howto-track" ref={track} data-testid="howto2-track">
          {cards.map((c, n) => {
            const D = DEMOS[n];
            return (
              <div className="howto-card" key={n} data-testid={`howto2-card-${n}`}>
                <div className="panel">
                  <h2>{n + 1}. {c.title.replace(/\.$/, '')}</h2>
                  <D />
                  <p>{c.body}</p>
                </div>
              </div>
            );
          })}
        </div>
        <div className="dots">{cards.map((_, n) => <i key={n} className={n === i ? 'on' : ''} />)}</div>
        <div className="howto-actions">
          <button className="btn quiet" data-testid="howto2-close" onClick={close}>{UK.close}</button>
          <button className="btn primary" data-testid="howto2-next" onClick={next}>{last ? UK.start : UK.next}</button>
        </div>
      </div>
    </div>
  );
}
