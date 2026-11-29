// The current row (4 tiles to pick from) and the next row (small, to plan one round ahead).
import { useState } from 'react';
import type { ReactElement } from 'react';
import { fmt, UK } from '../../content/uk';
import { tileOf } from '../../content/tiles';
import type { GameView, Seat, TileId } from '../../shared/types';
import { TileView } from '../board/TileView';
import { SeatChip } from './SeatChip';

export interface RowsProps {
  v: GameView;
  names: readonly (string | null)[];
  selected: TileId | null;
  onPick(tile: TileId): void;
}

const tileAria = (id: TileId): string => {
  const t = tileOf(id);
  return fmt(UK.tileAria, { value: t.value, a: UK.terrains[t.a.t], b: UK.terrains[t.b.t] });
};

export function Rows({ v, names, selected, onPick }: RowsProps): ReactElement {
  const [peek, setPeek] = useState<TileId | null>(null);
  const last = v.round === v.rules.rounds;
  return (
    <section className="rows" aria-label={UK.rowNow}>
      <div className="row-label">{UK.rowNow}</div>
      <div className="row-now" data-testid="row-now">
        {v.row.map((slot, i) => {
          const t = tileOf(slot.tile);
          const taken = slot.by !== null;
          return (
            <button key={slot.tile} type="button" data-testid={`tile-${slot.tile}`} data-taken={taken ? '1' : '0'} data-selected={selected === slot.tile ? '1' : '0'}
              className={`slot${taken ? ' taken' : ''}${selected === slot.tile ? ' selected' : ''}`} aria-label={tileAria(slot.tile)} aria-pressed={selected === slot.tile}
              aria-disabled={taken} onClick={() => { if (!taken) onPick(slot.tile); }}>
              <span className="slot-tile">
                <TileView tile={t} className="slot-svg" />
                <span className={`tag ${t.rarity}`}>{t.value}</span>
                {taken ? <SeatChip seat={slot.by as Seat} name={names[slot.by as Seat]} className="slot-owner" /> : null}
              </span>
              <span className="slot-cap">{taken ? (slot.by === v.seat ? UK.takenByYou : names[slot.by as Seat]) : last ? '' : fmt(UK.slotOrder, { n: i + 1 })}</span>
            </button>
          );
        })}
      </div>
      <div className="row-next">
        <span className="row-label next-label">{last ? '' : UK.rowNext}</span>
        {last ? <span className="next-none">{UK.rowNextNone}</span> : v.nextRow.map((id) => (
          <button key={id} type="button" className="mini" data-testid={`next-${id}`} aria-label={tileAria(id)} onClick={() => setPeek(peek === id ? null : id)}>
            <TileView tile={tileOf(id)} className="mini-svg" />
          </button>
        ))}
        {peek ? (
          <div className="peek" role="status" data-testid="peek">{UK.terrains[tileOf(peek).a.t]} · {UK.terrains[tileOf(peek).b.t]}</div>
        ) : null}
      </div>
    </section>
  );
}
