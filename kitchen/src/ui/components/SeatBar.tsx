// A kitchen's bar: seat chip, name, purse, and the upgrades (five pips for them, five 44 px buttons for me).
import type { ReactElement } from 'react';
import { CONTENT } from '../../content/cards';
import { fmt, MARK_TEXT, UK } from '../../content/uk';
import { buildProblem } from '../../engine/engine';
import { isFollowPrice, myBuyStep, priceOfMark } from '../../game/helpers';
import { useStage } from '../../game/player';
import { useApp } from '../../state/store';
import type { GameView, LandmarkId, Seat } from '../../shared/types';
import { MarkArt } from '../art/CardArt';
import { Coin } from '../art/Coin';
import { IconDown } from './Icons';

type T = Pick<GameView, 'coins' | 'marks'>;

export function SeatChip({ seat, name }: { seat: Seat; name: string }): ReactElement {
  return <span className={`seat-chip s${seat}`} aria-hidden="true">{(name.trim()[0] ?? '?').toUpperCase()}</span>;
}

export function Purse({ seat, n, name }: { seat: Seat; n: number; name: string }): ReactElement {
  const pulse = useStage((s) => s.pulse);
  const floaters = useStage((s) => s.floaters.filter((f) => f.seat === seat));
  const pulsing = pulse && pulse.seat === seat && pulse.card === null ? pulse.id : 0;
  return (
    <span className={'purse' + (pulsing ? ' pulse' : '')} key={pulsing} data-testid={`purse-${seat}`} aria-label={fmt(UK.coinsAria, { name, n })}>
      <Coin size={18} /><b>{n}</b>
      {floaters.map((f) => <span key={f.id} className={'floater ' + (f.delta > 0 ? 'gain' : 'loss')} aria-hidden="true">{fmt(f.delta > 0 ? UK.toastGain : UK.toastLoss, { n: Math.abs(f.delta) })}</span>)}
    </span>
  );
}

export function MarkButton({ id, v, t, me, testId }: { id: LandmarkId; v: GameView; t: T; me: Seat; testId: string }): ReactElement {
  const openSheet = useApp((s) => s.openSheet);
  const built = t.marks[me].includes(id);
  const price = priceOfMark(v, me, id);
  const follow = !built && isFollowPrice(v, me, id);
  const can = !built && myBuyStep(v) && buildProblem(CONTENT, v, me, id) === null;
  const drop = useStage((s) => s.drop);
  const dropping = drop && drop.seat === me && drop.mark === id ? drop.id : 0;
  return (
    <button type="button" key={dropping} data-testid={testId} data-built={built ? 1 : 0} data-can={can ? 1 : 0}
      className={'mark-btn' + (built ? ' built' : '') + (can ? ' can' : '') + (dropping ? ' shine' : '')}
      aria-label={`${MARK_TEXT[id].name}${built ? `, ${UK.markBuilt}` : `, ${price} ${UK.unit}`}`}
      onClick={() => openSheet({ k: 'mark', id })}>
      <MarkArt art={CONTENT.landmarks.find((m) => m.id === id)?.art ?? id} size={built ? 30 : 24} />
      {built ? null : <span className={'mark-price' + (follow ? ' follow' : '')}>{follow ? <IconDown size={8} /> : null}{price}</span>}
    </button>
  );
}

export function SeatBar({ seat, mine, name, v, t, me }: { seat: Seat; mine: boolean; name: string; v: GameView; t: T; me: Seat }): ReactElement {
  const label = mine ? `${name} · ${UK.seatYou}` : name;
  return (
    <div className={'seat-bar ' + (mine ? 'mine' : 'theirs')} data-testid={`bar-${seat}`}>
      <SeatChip seat={seat} name={name} />
      <div className="seat-id">
        <span className="seat-name">{label}</span>
        <Purse seat={seat} n={t.coins[seat]} name={name} />
      </div>
      {mine ? (
        <div className="marks" role="group" aria-label={fmt(UK.marksAria, { n: t.marks[seat].length, all: CONTENT.landmarks.length })}>
          {CONTENT.landmarks.map((m) => <MarkButton key={m.id} id={m.id} v={v} t={t} me={me} testId={`mark-${m.id}`} />)}
        </div>
      ) : (
        <div className="pips" role="img" aria-label={fmt(UK.marksAria, { n: t.marks[seat].length, all: CONTENT.landmarks.length })}>
          {CONTENT.landmarks.map((m) => (
            <span key={m.id} data-testid={`pip-${seat}-${m.id}`} className={'pip' + (t.marks[seat].includes(m.id) ? ' on' : '')}>
              <MarkArt art={m.art} size={16} />
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
