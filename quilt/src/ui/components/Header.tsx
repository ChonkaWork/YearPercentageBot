// The game header (docs/PLAN.md 3.3): me on the left, the turn chip in the middle, the opponent with a mini quilt on the right.
import type { ReactElement } from 'react';
import { fmt, UK } from '../../content/uk';
import type { Snapshot } from '../../shared/session';
import type { GameView, PlayerView, Seat } from '../../shared/types';
import { useApp } from '../../state/store';
import { Cat, Spider, Spool } from './Icons';
import { MiniQuilt } from './Quilt';

function Stats({ p, who }: { p: PlayerView; who: string }): ReactElement {
  return (
    <span className="stats">
      <span className="stat" aria-label={fmt(UK.threadAria, { n: p.thread })} data-testid={`thread-${who}`}><Spool size={14} />{p.thread}</span>
      <span className="stat" aria-label={fmt(UK.spidersAria, { n: p.spiders })} data-testid={`spiders-${who}`}><Spider size={14} />{p.spiders}</span>
    </span>
  );
}

export function turnText(v: GameView, snap: Snapshot): string {
  const other: Seat = v.you === 0 ? 1 : 0;
  const otherName = snap.names[other] ?? '';
  if (v.yourTurn) return v.last && v.last.seat === v.you && snap.mode !== 'hotseat' ? UK.turnAgain : UK.turnYours;
  if (snap.mode === 'bot' && v.turn === 1) return fmt(UK.turnBot, { name: otherName });
  return fmt(UK.turnTheirs, { name: snap.names[v.turn] ?? otherName });
}

export function Header({ v, snap }: { v: GameView; snap: Snapshot }): ReactElement {
  const openSheet = useApp((s) => s.openSheet);
  const pushToast = useApp((s) => s.pushToast);
  const other: Seat = v.you === 0 ? 1 : 0;
  const me = v.players[v.you];
  const them = v.players[other];
  const myName = snap.names[v.you] ?? UK.you;
  const theirName = snap.names[other] ?? '';
  const catIcon = <Cat size={14} className="cat-own" />;
  return (
    <header className="game-header">
      <div className="hd-side hd-me" data-testid="hd-me">
        <span className="hd-name">{myName}{v.cat === v.you ? catIcon : null}</span>
        <Stats p={me} who="me" />
      </div>
      <div className="hd-mid">
        <span className={'chip-turn' + (v.yourTurn ? ' mine' : '')} data-testid="turn-chip" role="status">{turnText(v, snap)}</span>
        {v.cat === null ? (
          <button type="button" className="cat-free" data-testid="cat-free" aria-label={UK.catFree} onClick={() => pushToast(UK.catHint)}><Cat size={16} /></button>
        ) : null}
      </div>
      <div className="hd-side hd-them" data-testid="hd-them">
        <span className="hd-text">
          <span className="hd-name">{v.cat === other ? catIcon : null}{theirName}</span>
          <Stats p={them} who="them" />
        </span>
        <button type="button" className="mini-btn" data-testid="btn-their-quilt" aria-label={UK.btnTheirQuilt} onClick={() => openSheet('theirs')}>
          <MiniQuilt placed={them.placed} />
        </button>
      </div>
    </header>
  );
}
