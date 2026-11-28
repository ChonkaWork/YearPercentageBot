// «Мій записник» (PLAN-V2 2.9): a sheet with one row per category of my own board. A tap on a row closes the sheet and lights up
// the counted cells for 3 s. No sum line, ribbons as «?». With the hints setting off only the rules and the scale remain.
import { fmt2, howTo2Cards, UK2 } from '../../content2/uk2';
import { NET_SCALE } from '../../shared/constants2';
import type { Game2State } from '../../shared/types2';
import type { Seat } from '../../shared/types';
import { Sheet } from '../../ui/components/Sheet';
import { notebookRows, type NbCategory, type NbRow, type NotebookModel } from './notebookModel';
import { Rosette2 } from './QuestStrip';

export interface NotebookProps {
  g: Game2State;
  seat: Seat;
  hints: boolean;
  onClose(): void;
  /** A row was tapped: close and light these cells for 3 s. */
  onPick(cells: number[], tone: 'rail' | 'road' | 'gold' | 'castle'): void;
}

const TITLE: Record<NbCategory, string> = {
  networks: UK2.nbNetworks, rail: UK2.nbRail, road: UK2.nbRoad, castle: UK2.nbCastle, quests: UK2.nbQuests, loose: UK2.nbLoose,
};
const signed = (n: number): string => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : '0');

function RowBody({ row, g, seat }: { row: NbRow; g: Game2State; seat: Seat }) {
  switch (row.id) {
    case 'networks':
      return row.items.length === 0
        ? <span className="nbsub">{UK2.nbNoNetworks}</span>
        : <span className="nbsub">{row.items.map((it, i) => it.kind === 'network' && (
          <span key={i} className="nbline">{fmt2(UK2.nbNetworkRow, { n: it.exits, p: signed(it.points) })}</span>
        ))}</span>;
    case 'rail':
    case 'road':
      return <span className="nbsub">{fmt2(UK2.nbCells, { n: row.count ?? 0 })}</span>;
    case 'castle':
      return <span className="nbsub">{fmt2(UK2.nbCastleRow, { n: row.count ?? 0 })}</span>;
    case 'loose':
      return <span className="nbsub">{row.count}</span>;
    case 'quests': {
      const mine = g.players[seat].questsDone;
      const theirs = g.players[seat === 0 ? 1 : 0].questsDone;
      return (
        <span className="nbsub">{row.items.map((it) => it.kind === 'quest' && (
          <span key={it.id} className="nbline nbquest" data-done={it.round !== null ? '1' : '0'}>
            <span className="qname">{UK2.questTitle[it.id]}</span>
            {it.round !== null
              ? <span className="qval"><Rosette2 rank={theirs[it.id] !== undefined && (theirs[it.id] as number) < (mine[it.id] as number) ? 'second' : 'first'} mine />{signed(it.points ?? 0)}</span>
              : <span className="qval dim">{UK2.revQuestNone}</span>}
          </span>
        ))}</span>
      );
    }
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
                    {row.id !== 'quests' && row.id !== 'networks' && <span className="nbpts">{signed(row.points ?? 0)}</span>}
                  </span>
                  <RowBody row={row} g={g} seat={seat} />
                </button>
              );
            })}
            <div className="nbrow nbribbon" data-testid="nb-ribbons"><span className="nbhead"><span className="nbtitle">{UK2.nbRibbon}</span></span></div>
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
        <thead><tr><th colSpan={9}>{UK2.nbScaleHead}</th></tr></thead>
        <tbody>
          <tr>{NET_SCALE.map((p, n) => (n >= 2 ? <td key={n}><b>{n}</b><i>{p}</i></td> : null))}</tr>
        </tbody>
      </table>
    </Sheet>
  );
}
