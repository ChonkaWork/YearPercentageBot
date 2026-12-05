// «Мій записник»: a sheet with one row per category of my own board. A tap on a row closes the sheet and lights up the counted cells
// for 3 s. No sum line. With the hints setting off only the rules and the scale remain.
import { fmt2, howTo2Cards, UK2 } from '../../content2/uk2';
import { NETWORK_POINTS } from '../../shared/constants2';
import type { Game2State } from '../../shared/types2';
import type { Seat } from '../../shared/types';
import { Sheet } from '../../ui/components/Sheet';
import { notebookRows, type NbCategory, type NbRow, type NotebookModel } from './notebookModel';

export interface NotebookProps {
  g: Game2State;
  seat: Seat;
  hints: boolean;
  onClose(): void;
  /** A row was tapped: close and light these cells for 3 s. */
  onPick(cells: number[], tone: 'rail' | 'road' | 'gold' | 'castle' | 'water'): void;
}

const TITLE: Record<NbCategory, string> = {
  networks: UK2.nbNetworks, road: UK2.nbRoad, rail: UK2.nbRail, centre: UK2.nbCentre, errors: UK2.nbErrors, river: UK2.nbRiver, lake: UK2.nbLake,
};
const signed = (n: number): string => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : '0');

function RowBody({ row }: { row: NbRow }) {
  switch (row.id) {
    case 'networks':
      return row.items.length === 0
        ? <span className="nbsub">{UK2.nbNoNetworks}</span>
        : <span className="nbsub">{row.items.map((it, i) => (
          <span key={i} className="nbline">{fmt2(UK2.nbNetworkRow, { n: it.exits, p: signed(it.points) })}</span>
        ))}</span>;
    case 'rail':
    case 'road':
      return <span className="nbsub">{fmt2(UK2.nbCells, { n: row.count ?? 0 })}</span>;
    case 'centre':
      return <span className="nbsub">{fmt2(UK2.nbCentreRow, { n: row.count ?? 0 })}</span>;
    case 'errors':
      return <span className="nbsub">{fmt2(UK2.nbErrorsRow, { n: row.count ?? 0 })}</span>;
    case 'river':
      return (row.count ?? 0) === 0
        ? <span className="nbsub">{UK2.nbNoRiver}</span>
        : <span className="nbsub"><span className="nbline">{fmt2(UK2.nbCells, { n: row.count ?? 0 })}</span>
          {(row.bonus ?? 0) > 0 && <span className="nbline">{fmt2(UK2.nbRiverBonus, { n: row.bonus ?? 0 })}</span>}</span>;
    case 'lake':
      return <span className="nbsub">{(row.count ?? 0) === 0 ? UK2.nbNoLake : fmt2(UK2.nbLakeRow, { n: row.count ?? 0 })}</span>;
  }
}

export function Notebook({ g, seat, hints, onClose, onPick }: NotebookProps) {
  const model: NotebookModel = notebookRows(g, seat, hints);
  return (
    <Sheet onClose={onClose} testId="notebook">
      <h2>{UK2.notebookTitle}</h2>
      <p className="nbintro">{UK2.notebookSub}</p>
      {hints ? (
        <>
          <div className="nbrows">
            {model.rows.map((row) => {
              const tappable = row.highlight !== null;
              return (
                <button
                  key={row.id} type="button" className={`nbrow nb-${row.id}`} data-testid={`nb-${row.id}`} disabled={!tappable}
                  onClick={() => { if (row.highlight) onPick(row.highlight.cells, row.highlight.tone); }}
                >
                  <span className="nbhead"><span className="nbtitle">{TITLE[row.id]}</span>
                    {row.id !== 'networks' && <span className="nbpts">{signed(row.points ?? 0)}</span>}
                  </span>
                  <RowBody row={row} />
                </button>
              );
            })}
          </div>
          <p className="nbnote">{UK2.nbNoTotal}</p>
          <p className="nbtap">{UK2.nbTapHint}</p>
        </>
      ) : (
        <>
          <p className="nbnote" data-testid="nb-hints-off">{UK2.nbHintsOff}</p>
          <p className="desc">{howTo2Cards()[4].body}</p>
        </>
      )}
      <h3 className="nbscale-title">{UK2.nbScaleTitle}</h3>
      <table className="nbscale" data-testid="nb-scale">
        <thead><tr><th colSpan={11}>{UK2.nbScaleHead}</th></tr></thead>
        <tbody>
          <tr>{NETWORK_POINTS.map((p, n) => (n >= 2 ? <td key={n}><b>{n}</b><i>{p}</i></td> : null))}</tr>
        </tbody>
      </table>
    </Sheet>
  );
}
