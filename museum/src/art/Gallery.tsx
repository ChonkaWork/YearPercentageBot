// `?debug&gallery`: every drawing of the game on the colours it stands on; not part of the app.
import type { CSSProperties, ReactElement, ReactNode } from 'react';
import { CARDS } from '../content/cards.ts';
import { EVENTS } from '../content/events.ts';
import { EXHIBITS } from '../content/exhibits.ts';
import { HALL_LOOK, PALETTE } from '../content/look.ts';
import { CARD_UK, EVENT_UK, EXHIBIT_UK, HALL_UK, KEEPER_UK } from '../content/names.ts';
import { HALLS, KEEPERS, type Hall } from '../shared/types.ts';
import { CardArt } from './CardArt.tsx';
import { EventArt } from './EventArt.tsx';
import { Exhibit, FIGURES } from './Exhibit.tsx';
import { HallArt } from './HallArt.tsx';
import { Icon, type IconName } from './Icon.tsx';
import { Keeper } from './Keeper.tsx';
import { ResultArt } from './ResultArt.tsx';
import { TitleArt } from './TitleArt.tsx';
import type { ExState, Mood } from './types.ts';

const SIZES = [36, 50, 78, 96, 200] as const;
const STATES: ExState[] = ['awake', 'fresh', 'act', 'back'];
const MOODS: Mood[] = ['calm', 'glad', 'doze'];
const ICONS: IconName[] = ['str', 'coin', 'mess', 'card', 'bulb', 'bulbOff', 'asleep', 'dome', 'star', 'starOff', 'lock', 'arrow', 'log', 'help'];

const row: CSSProperties = { display: 'flex', gap: 8, alignItems: 'flex-end', flexWrap: 'wrap' };

function Section({ title, children }: { title: string; children: ReactNode }): ReactElement {
  return <section style={{ marginBottom: 20 }}><h2 style={{ fontSize: 14, margin: '0 0 8px', color: PALETTE.lamp }}>{title}</h2>{children}</section>;
}

const Wall = ({ hall, children }: { hall: Hall; children: ReactNode }): ReactElement => (
  <div style={{ ...row, background: HALL_LOOK[hall].deep, padding: 8, borderRadius: 6 }}>{children}</div>
);

export function Gallery(): ReactElement {
  const ids = EXHIBITS.map((x) => x.id);
  return (
    <main data-testid="gallery" style={{ background: PALETTE.parquet, color: PALETTE.text, fontFamily: 'sans-serif', minHeight: '100dvh', height: '100dvh', overflow: 'auto', padding: 8, boxSizing: 'border-box' }}>
      {HALLS.map((hall) => (
        <Section key={hall} title={HALL_UK[hall].name}>
          {ids.filter((id) => FIGURES[id]?.hall === hall).map((id) => (
            <div key={id} style={{ marginBottom: 10 }}>
              <div style={{ fontSize: 12, marginBottom: 4 }}>{EXHIBIT_UK[id]?.name}</div>
              {SIZES.map((size) => <Wall key={size} hall={hall}>{STATES.map((st) => <Exhibit key={st} id={id} state={st} size={size} />)}</Wall>)}
            </div>
          ))}
        </Section>
      ))}
      <Section title="Доглядачі">
        {SIZES.map((size) => (
          <div key={size}>
            {MOODS.map((mood) => <div key={mood} style={{ ...row, marginBottom: 6 }}>{KEEPERS.map((k) => <span key={k} title={KEEPER_UK[k].name}><Keeper id={k} mood={mood} size={size} /></span>)}</div>)}
          </div>
        ))}
      </Section>
      <Section title="Карти">
        {[40, 60, 120].map((w) => (
          <div key={w} style={{ ...row, marginBottom: 8 }}>
            {CARDS.map(({ id }) => <span key={id} title={CARD_UK[id]?.name} style={{ background: PALETTE.cream, borderRadius: 5, padding: 4 }}><CardArt id={id} w={w} /></span>)}
          </div>
        ))}
      </Section>
      <Section title="Події">
        {[96, 200].map((size) => <div key={size} style={{ ...row, marginBottom: 8 }}>{EVENTS.map(({ id }) => <span key={id} title={EVENT_UK[id]?.name}><EventArt id={id} size={size} /></span>)}</div>)}
      </Section>
      <Section title="Стіни">
        <div style={row}>{HALLS.map((h) => <HallArt key={h} hall={h} w={110} h={156} />)}{HALLS.map((h) => <HallArt key={h} hall={h} w={110} h={156} dark />)}</div>
      </Section>
      <Section title="Титул і кінець ночі">
        <div style={row}><TitleArt w={344} /><ResultArt won hall={null} w={344} />{HALLS.map((h) => <ResultArt key={h} won={false} hall={h} w={344} />)}</div>
      </Section>
      <Section title="Значки">
        {[10, 16, 24, 40].map((size) => <div key={size} style={{ ...row, marginBottom: 6 }}>{ICONS.map((n) => <Icon key={n} name={n} size={size} />)}</div>)}
        <div style={{ ...row, background: PALETTE.cream, padding: 6, borderRadius: 5 }}>{ICONS.map((n) => <Icon key={n} name={n} size={16} />)}</div>
      </Section>
    </main>
  );
}
