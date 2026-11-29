// Static-markup tests of the reveal pieces (no DOM needed): the ledger shows «?» until a row has landed and marks the leader.
import { createElement as el } from 'react';
import { renderToStaticMarkup as render } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { FIXTURE_BOARD, FIXTURE_LAYOUT } from '../../content2/fixtures';
import { finalScores } from '../../engine2';
import { gameWith, lineOf, usePlanDefaults2 } from '../../engine2/testkit';
import { buildRevealScript } from '../../game2/revealScript';
import { stageView, timelineOf, type LedgerRow } from '../../game2/revealPlayer';
import { Ledger } from './Ledger';
import { QuestsPanel, RibbonsPanel, TotalPanel } from './RevealPanels';

usePlanDefaults2();

const rows = (v: Partial<Record<string, [number | null, number | null]>>): LedgerRow[] =>
  (['castle', 'networks', 'road', 'rail', 'ribbons', 'quests', 'loose', 'total'] as const).map((cat) => ({ cat, value: v[cat] ?? [null, null] }));

describe('Ledger', () => {
  it('shows ? for hidden rows and the values of landed ones, with the test ids of 7.1', () => {
    const html = render(el(Ledger, { rows: rows({ castle: [3, 0], total: [3, 0] }), seat: 0, names: ['Аня', 'Бот'], active: "networks", showLead: true }));
    expect(html).toContain('data-testid="ledger"');
    expect(html).toContain('data-testid="ledger-castle-own" data-value="3"');
    expect(html).toContain('data-testid="ledger-castle-opp" data-value="0"');
    expect(html).toContain('data-testid="ledger-networks-own" data-value=""');
    expect(html.match(/>\?</g)?.length).toBe(12);    // 6 hidden rows x 2 columns
    for (const c of ['castle', 'networks', 'road', 'rail', 'ribbons', 'quests', 'loose', 'total']) {
      expect(html).toContain(`data-testid="ledger-${c}-own"`);
      expect(html).toContain(`data-testid="ledger-${c}-opp"`);
    }
  });

  it('marks the leader and flips own/opp with the seat', () => {
    const own = render(el(Ledger, { rows: rows({ total: [5, 9] }), seat: 0, names: ['Аня', 'Бот'], active: null, showLead: true }));
    expect(own).toContain('data-lead="opp"');
    const swapped = render(el(Ledger, { rows: rows({ total: [5, 9] }), seat: 1, names: ['Аня', 'Бот'], active: null, showLead: true }));
    expect(swapped).toContain('data-lead="own"');
    expect(swapped).toContain('data-testid="ledger-total-own" data-value="9"');
  });

  it('no leader before anything has landed, and none on a tie; loose ends read as a minus', () => {
    expect(render(el(Ledger, { rows: rows({}), seat: 0, names: ['A', 'B'], active: null, showLead: false }))).toContain('data-lead=""');
    expect(render(el(Ledger, { rows: rows({ total: [4, 4] }), seat: 0, names: ['A', 'B'], active: null, showLead: true }))).toContain('data-lead=""');
    expect(render(el(Ledger, { rows: rows({ loose: [-2, 0] }), seat: 0, names: ['A', 'B'], active: null, showLead: true }))).toContain('>-2<');
  });

  it('the animated running total overrides the total row', () => {
    const html = render(el(Ledger, { rows: rows({ total: [10, 4] }), seat: 0, names: ['A', 'B'], active: null, running: [7, 4], showLead: true }));
    expect(html).toContain('data-testid="ledger-total-own" data-value="7"');
  });
});

describe('stage panels', () => {
  const g0 = gameWith([FIXTURE_BOARD, lineOf('rail', 14, 5, true)], { layout: FIXTURE_LAYOUT, quests: ['express', 'fiveStops', 'heart'], questsDone: [{ express: 3 }, { express: 4, heart: 6 }] });
  const finished = () => ({ ...g0, phase: 'over' as const, final: finalScores(g0), winner: 0 as const });
  // built lazily: the script reads TUNING2, and usePlanDefaults2 applies the plan's numbers only in beforeAll
  let stepsCache: ReturnType<typeof buildRevealScript> | null = null;
  const view = (cat: string, t: number) => {
    const steps = (stepsCache ??= buildRevealScript(finished(), 0));
    const st = steps.find((s) => s.cat === cat) as (typeof steps)[number];
    const tl = timelineOf(st, false);
    return { st, v: stageView(st, tl, t, { reduced: false, rideCells: 0, prevRunning: [0, 0] }) };
  };

  it('quest rows are hidden until flipped, then show round and points with the first/second rosette', () => {
    const early = view('quests', 0);
    const h0 = render(el(QuestsPanel, { step: early.st, view: early.v, seat: 0, names: ['A', 'B'] }));
    expect(h0).not.toContain('перший');
    const late = view('quests', 3000);
    const h = render(el(QuestsPanel, { step: late.st, view: late.v, seat: 0, names: ['A', 'B'] }));
    expect(h).toContain('перший, раунд 3: +6');
    expect(h).toContain('другий, раунд 4: +3');
    expect(h).toContain('не виконано');
  });

  it('ribbons: the stamp appears after the drum moment, the result text names the winner', () => {
    const before = view('ribbons', 1000);
    expect(render(el(RibbonsPanel, { step: before.st, view: before.v, seat: 0, names: ['A', 'B'] }))).not.toContain('ribbon-stamp');
    const after = view('ribbons', 3800);
    const html = render(el(RibbonsPanel, { step: after.st, view: after.v, seat: 0, names: ['A', 'B'] }));
    expect(html).toContain('ribbon-stamp');
    expect(html).toMatch(/A: \+3/);
  });

  it('total: the verdict is empty until the roll has finished, and names the winner after', () => {
    const early = view('total', 100);
    expect(render(el(TotalPanel, { step: early.st, view: early.v, seat: 0, names: ['A', 'B'] }))).not.toContain('Перемога');
    const late = view('total', 2500);
    const own = render(el(TotalPanel, { step: late.st, view: late.v, seat: 0, names: ['A', 'B'] }));
    expect(own).toContain('Перемога');
    expect(render(el(TotalPanel, { step: late.st, view: late.v, seat: 1, names: ['A', 'B'] }))).toContain('Цього разу попереду A');
  });
});
