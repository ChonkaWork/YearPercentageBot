import { useEffect, type ReactElement } from 'react';
import { pieceOf, RULES } from '../../content/pieces';
import { previewMove } from '../../engine/preview';
import { latkaReady } from '../../game/placing';
import { howToSeen, markHowToSeen } from '../../state/profile';
import { quiltCell, useViewport } from '../../platform/useViewport';
import { useBackClose } from '../components/Sheet';
import { cancel } from '../../game/actions';
import { UK, fmt } from '../../content/uk';
import type { GameView, Seat } from '../../shared/types';
import { useApp } from '../../state/store';
import { ActionBar } from '../components/ActionBar';
import { ConnectionBanner } from '../components/ConnectionBanner';
import { Frame } from '../components/Frame';
import { Header, turnText } from '../components/Header';
import { Market } from '../components/Market';
import { PreviewPanel } from '../components/PreviewPanel';
import { Quilt } from '../components/Quilt';
import { Track } from '../components/Track';

export function GameScreen({ v }: { v: GameView }): ReactElement {
  const snap = useApp((s) => s.snap);
  const placing = useApp((s) => s.placing);
  const sewn = useApp((s) => s.sewn);
  const passArmed = useApp((s) => s.passArmed);
  const size = useViewport();
  const hot = snap.mode === 'hotseat';
  const cell = quiltCell(size, hot ? 26 : 0);
  const me = v.players[v.you];
  const other: Seat = v.you === 0 ? 1 : 0;
  const def = placing?.kind === 'piece' ? pieceOf(placing.piece) : null;

  useEffect(() => { if (!howToSeen()) { markHowToSeen(); useApp.getState().openSheet('howto'); } }, []);
  useBackClose(placing?.kind === 'piece', cancel);

  const preview = def && v.yourTurn ? previewMove(RULES, v, def) : passArmed && v.yourTurn ? previewMove(RULES, v, 'pass') : null;
  const ready = placing?.kind === 'piece' ? placing.legal : placing?.kind === 'latka' ? latkaReady(me.rows, placing) : false;
  const blocked = snap.link === 'reconnecting' || snap.link === 'offline';

  return (
    <Frame testId="game-screen" className={'game' + (blocked ? ' blocked' : '')}>
      <ConnectionBanner />
      <Header v={v} snap={snap} />
      <Track v={v} preview={preview} />
      <div className="quilt-area">
        <Quilt rows={me.rows} placed={me.placed} cell={cell} testId="quilt" interactive={v.yourTurn && !blocked} placing={placing} sewn={sewn?.placed ?? null} label={snap.names[v.you] ?? ''} />
      </div>
      {placing?.kind === 'piece' && def ? (
        <PreviewPanel def={def} rot={placing.spot.o.rot} flip={placing.spot.o.flip} from={me.thread} preview={previewMove(RULES, v, def)} you={v.you} otherName={snap.names[other] ?? ''} />
      ) : placing?.kind === 'latka' ? <PreviewPanel latka /> : <Market v={v} />}
      {hot ? <p className="hot-banner" data-testid="hotseat-banner">{fmt(UK.hotseatBanner, { name: snap.names[v.you] ?? '' })}</p> : null}
      <ActionBar yourTurn={v.yourTurn} pending={v.pending} passGain={v.passGain} placing={placing} cost={def?.cost ?? 0} ready={ready}
        waitText={turnText(v, snap)} disabled={blocked} />
    </Frame>
  );
}
