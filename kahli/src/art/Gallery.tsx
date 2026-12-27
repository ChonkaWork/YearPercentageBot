// `?debug&gallery` (docs/PLAN.md 10.6): every kind at five sizes in four states, eight seeds, the rooster, two boards, a tray, the middle.
import type { CSSProperties, ReactElement, ReactNode } from 'react';
import { RULES } from '../content/rules';
import { KIND_UK } from '../content/uk';
import { emptyBoard } from '../engine/rules';
import { COLORS, type Board, type Color } from '../shared/types';
import { BoardView } from '../ui/game/BoardView';
import { Icon, type IconName } from './Icons';
import { Rooster } from './Rooster';
import { Tile, type TileState } from './Tile';

const STATES: TileState[] = ['normal', 'ghost', 'faint', 'broken'];
const SIZES = [64, 31, 22, 16, 9];
const row: CSSProperties = { display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' };

function Section({ title, children }: { title: string; children: ReactNode }): ReactElement {
  return <section style={{ marginBottom: 18 }}><h2 style={{ fontSize: 14, margin: '0 0 6px', color: 'var(--gold)' }}>{title}</h2>{children}</section>;
}

function halfBoard(free: boolean): Board {
  const b = emptyBoard(RULES);
  b.shelves[1] = { color: 'cobalt', n: 2 };
  b.shelves[3] = { color: 'terra', n: 3 };
  b.shelves[4] = { color: 'cream', n: 2 };
  for (const [r, c] of [[0, 0], [0, 1], [1, 0], [1, 2], [1, 3], [2, 2], [3, 3], [0, 3]]) {
    const kind: Color = free ? COLORS[(r * 2 + c) % 5] : RULES.layout[r][c];
    b.wall[r][c] = kind;
  }
  b.floor = ['cobalt', 'rooster', 'ochre'];
  return b;
}

export function Gallery(): ReactElement {
  return (
    <main data-testid="gallery" style={{ padding: 12, maxWidth: 720, margin: '0 auto', height: '100dvh', overflowY: 'auto', color: 'var(--text)' }}>
      <h1 style={{ fontSize: 18 }}>Кахлі: галерея</h1>
      <Section title="kinds x sizes x states">
        {STATES.map((st) => (
          <div key={st} style={{ marginBottom: 8 }}>
            <div style={{ fontSize: 11, opacity: .7 }}>{st}</div>
            <div style={{ ...row, alignItems: 'flex-end' }}>
              {COLORS.map((k) => <span key={k} style={{ ...row, gap: 5, alignItems: 'flex-end' }}>{SIZES.map((s) => <Tile key={s} kind={k} size={s} seed={3} state={st} />)}</span>)}
            </div>
          </div>
        ))}
      </Section>
      <Section title="eight seeds of each kind (31 px)">
        {COLORS.map((k) => <div key={k} style={{ ...row, gap: 4, marginBottom: 4 }}><span style={{ width: 56, fontSize: 11 }}>{KIND_UK[k].name}</span>{[0, 1, 2, 3, 4, 5, 6, 7].map((s) => <Tile key={s} kind={k} size={31} seed={s} />)}</div>)}
      </Section>
      <Section title="rooster 36 / 31 / 14, icons">
        <div style={row}>
          <Rooster size={36} /><Rooster size={31} /><Rooster size={14} />
          {(['log', 'help', 'undo', 'enlarge', 'bag', 'tick', 'cross'] as IconName[]).map((n) => <Icon key={n} name={n} size={26} />)}
        </div>
      </Section>
      <Section title="painted / free board, half full (31 px), and at 22 px">
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10, width: 344 }}>
          <BoardView board={halfBoard(false)} free={false} cell={31} pitch={44} />
          <BoardView board={halfBoard(true)} free cell={31} pitch={44} />
          <BoardView board={halfBoard(false)} free={false} cell={22} pitch={26} readOnly mark={{ rows: [0], cols: [2] }} />
        </div>
      </Section>
      <Section title="a tray and the middle">
        <div style={row}>
          <div className="tray" style={{ position: 'relative' }}>
            {(['green', 'green', 'ochre', 'terra'] as Color[]).map((k, i) => <span key={i} className="tray-tile"><Tile kind={k} size={26} seed={i} /></span>)}
          </div>
          <div className="tray empty" />
          <div className="center" style={{ display: 'flex', gap: 10, alignItems: 'center', padding: '0 10px', height: 48, width: 230 }}>
            <Rooster size={36} />
            {(['ochre', 'cream'] as Color[]).map((k, i) => <span key={k} style={{ display: 'flex', alignItems: 'center', gap: 4, fontWeight: 800 }}><Tile kind={k} size={31} seed={i + 4} />×{i + 2}</span>)}
          </div>
        </div>
      </Section>
    </main>
  );
}
