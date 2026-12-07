// The night: both game screens (docs/PLAN.md 3.3-3.8, 4.1-4.7). The ghost composes, the medium guesses; the same table for both.
import { useCallback, useEffect, useRef, useState, type ReactElement } from 'react';
import { VisionCard } from '../../art/Cards.tsx';
import { fmt, UK } from '../../content/uk.ts';
import { handKey, ready as composeReady, toSend, type Row } from '../../game/compose.ts';
import { debugHooks } from '../../game/debugHooks.ts';
import { gameUiDebug, useGameUi } from '../../game/gameUi.ts';
import { vibrationFor, verdictLine } from '../../game/reveal.ts';
import { revealControl, useRevealBusy } from '../../game/revealControl.ts';
import { artVisionId, visionId } from '../../engine/ids.ts';
import type { Snapshot } from '../../shared/session.ts';
import type { GameView, Seat } from '../../shared/types.ts';
import { Sheet } from '../common/Sheet.tsx';
import { AlbumSheet } from './AlbumSheet.tsx';
import { ArtHand } from './ArtHand.tsx';
import { Composer } from './Composer.tsx';
import { Curtain } from './Curtain.tsx';
import { DreamsStrip } from './DreamsStrip.tsx';
import { flyClone } from './fly.ts';
import { GhostBar } from './GhostBar.tsx';
import { buzz, openHowTo, reduced, sendIntent, setSeat, useSnap } from './host.ts';
import { MediumBar } from './MediumBar.tsx';
import { RoleCard } from './RoleCard.tsx';
import { Spread } from './Spread.tsx';
import { TopBar } from './TopBar.tsx';
import { Zoom, type ZoomItem } from './Zoom.tsx';

// the debug API reaches the game's ui state through these (a side effect of importing this module)
debugHooks.ui = gameUiDebug;
debugHooks.revealSkip = () => revealControl.skip();

const WAIT_LONG_MS = 60_000;

function roleKey(snap: Snapshot, game: number): string { return `seance.role.${snap.code ?? 'local'}.${game}`; }
function seenRole(key: string): boolean { try { return sessionStorage.getItem(key) !== null; } catch { return false; } }
function markRole(key: string): void { try { sessionStorage.setItem(key, '1'); } catch { /* private mode */ } }

export function GameScreen(): ReactElement | null {
  const snap = useSnap();
  return snap.view ? <Game snap={snap} v={snap.view} /> : null;
}

function Game({ snap, v }: { snap: Snapshot; v: GameView }): ReactElement {
  const ui = useGameUi();
  const rv = ui.reveal;
  const hotseat = snap.mode === 'hotseat';
  const role = v.role;
  const artDeck = v.deck === 'art';
  const busy = useRevealBusy(v);
  const [roleOpen, setRoleOpen] = useState(() => !hotseat && v.seq <= 1 && !seenRole(roleKey(snap, v.game)));
  useEffect(() => { setRoleOpen(!hotseat && v.seq <= 1 && !seenRole(roleKey(snap, v.game))); }, [v.game]); // eslint-disable-line react-hooks/exhaustive-deps

  // ---- reveal: play each new pick once, keep the old round on screen meanwhile
  useEffect(() => { revealControl.onVerdict((plan) => buzz(vibrationFor(plan.hit))); return () => revealControl.onVerdict(null); }, []);
  useEffect(() => { revealControl.observe(v, reduced()); }, [v.seq, v.game]); // eslint-disable-line react-hooks/exhaustive-deps

  const shownIdx = rv ? rv.plan.round : v.round;
  const round = v.rounds[shownIdx] ?? v.rounds[v.round];
  const visions = rv ? round.visions.slice(0, rv.plan.visions) : round.visions;
  const stage = rv?.stage;
  const outShown = !rv || rv.plan.hit ? round.out : stage === 'lift' ? rv.plan.outBefore : round.out.slice(0, rv.plan.outBefore.length + 1);
  const curtainTo: 'ghost' | 'medium' | null = hotseat && v.phase !== 'done' && !v.yourTurn && !busy ? (role === 'ghost' ? 'medium' : 'ghost') : null;
  const otherSeat = (1 - snap.seat) as Seat;
  const nameOf = (seat: Seat): string => snap.names[seat] ?? UK.hotseatNames[seat];
  const mediumName = nameOf((1 - v.ghost) as Seat);
  const ghostName = nameOf(v.ghost);

  // ---- hand and compose
  const hk = handKey(v.hand);
  useEffect(() => { ui.pruneTo(role === 'ghost' ? v.hand : null); }, [hk, role]); // eslint-disable-line react-hooks/exhaustive-deps
  const sentCount = v.rounds[v.round]?.visions.length ?? 0;
  useEffect(() => { ui.setCompose({ motif: null, palette: null, manner: null }); ui.pickArt(null); }, [sentCount, v.round, v.game]); // eslint-disable-line react-hooks/exhaustive-deps
  const lastSeat = useRef(snap.seat);
  useEffect(() => { if (lastSeat.current !== snap.seat) { lastSeat.current = snap.seat; ui.resetHolder(); } }, [snap.seat]); // eslint-disable-line react-hooks/exhaustive-deps

  // ---- a dream arrives on the medium's phone: it opens by itself in the zoom
  useEffect(() => {
    if (role !== 'medium' || v.phase !== 'guess' || busy || curtainTo || roleOpen || !ui.arrived) return;
    let ev: Extract<GameView['events'][number], { k: 'vision' }> | null = null;
    for (const e of v.events) if (e.k === 'vision' && e.seq > ui.arrived.seq && e.round === v.round) ev = e;
    if (!ev) return;
    const k = v.rounds[v.round].visions.indexOf(ev.vision);
    useGameUi.setState({ arrived: { game: v.game, seq: ev.seq }, zoom: k >= 0 ? { kind: 'dream', i: k } : null });
    buzz(30);
  });

  // ---- the eye: the medium's selection goes to the ghost, at most one frame in 250 ms (trailing edge)
  const lastEye = useRef(0);
  useEffect(() => {
    if (role !== 'medium' || v.phase !== 'guess' || hotseat || rv || busy) return undefined;
    if (ui.selected === v.eye) return undefined;
    const wait = Math.max(0, 250 - (Date.now() - lastEye.current));
    const t = setTimeout(() => { lastEye.current = Date.now(); sendIntent({ t: 'eye', card: ui.selected }); }, wait);
    return () => clearTimeout(t);
  }, [ui.selected, v.eye, v.phase, role, hotseat, rv, busy]);
  const eyeMemo = useRef<{ cur: number | null; prev: number | null }>({ cur: null, prev: null });
  if (eyeMemo.current.cur !== v.eye) eyeMemo.current = { cur: v.eye, prev: eyeMemo.current.cur ?? eyeMemo.current.prev };

  // a card that has gone face down (or a new round) cannot stay chosen
  useEffect(() => { if (ui.selected !== null && (outShown.includes(ui.selected) || ui.selected >= round.cards.length)) ui.select(null); }, [outShown.join(','), shownIdx]); // eslint-disable-line react-hooks/exhaustive-deps

  // the right pick: the photograph flies to the album
  useEffect(() => {
    if (rv && rv.plan.hit && rv.stage === 'settle') {
      const from = document.querySelector(`[data-testid="memory-${rv.plan.card}"] .face.front`);
      const to = document.querySelector('[data-testid="btn-album"]');
      flyClone(from, to, 520, reduced(), () => { to?.classList.add('pulse'); setTimeout(() => to?.classList.remove('pulse'), 600); });
    }
  }, [rv?.stage]); // eslint-disable-line react-hooks/exhaustive-deps

  // the medium waits for a long time
  const [waitedLong, setWaitedLong] = useState(false);
  useEffect(() => {
    setWaitedLong(false);
    if (role !== 'medium' || v.phase !== 'dream') return undefined;
    const t = setTimeout(() => setWaitedLong(true), WAIT_LONG_MS);
    return () => clearTimeout(t);
  }, [role, v.phase, v.seq]);

  // ---- zoom
  const zoomItems = (): { kind: 'memory' | 'dream' | 'hand'; items: ZoomItem[]; pos: number } | null => {
    const z = ui.zoom;
    if (!z) return null;
    if (z.kind === 'hand') {
      const arts = v.hand?.art ?? [];
      const items = arts.map((id, i) => ({ id: `a-${id}-${ui.compose.palette ?? 'none'}`, i }));
      return z.i < items.length ? { kind: 'hand', items, pos: z.i } : null;
    }
    if (z.kind === 'dream') {
      const items = visions.map((id, i) => ({ id, i }));
      return z.i < items.length ? { kind: 'dream', items, pos: z.i } : null;
    }
    if (z.i < 0 || z.i >= round.cards.length) return null;
    let items = round.cards.map((id, i) => ({ id, i })).filter((c) => !outShown.includes(c.i));
    if (!items.some((c) => c.i === z.i)) items = [{ id: round.cards[z.i], i: z.i }];
    return { kind: 'memory', items, pos: items.findIndex((c) => c.i === z.i) };
  };
  const zi = zoomItems();
  const closeZoom = useCallback(() => {
    const z = useGameUi.getState().zoom;
    if (z && z.kind === 'dream') {
      flyClone(document.querySelector('[data-testid="zoom-card"]'), document.querySelector(`[data-testid="dream-${z.i + 1}"]`), 300, reduced());
    }
    useGameUi.getState().openZoom(null);
  }, []);
  const arrival = ui.zoom?.kind === 'dream' && ui.zoom.i === visions.length - 1 && role === 'medium' && v.phase === 'guess';

  // ---- taps
  const onCard = (i: number): void => {
    if (rv) return;
    if (role === 'ghost') { ui.openZoom({ kind: 'memory', i }); return; }
    if (outShown.includes(i)) return;
    buzz(8);
    ui.select(ui.selected === i ? null : i);
  };
  const onArt = (id: string): void => {
    if (rv) return;
    buzz(8);
    ui.pickArt(ui.art === id ? null : id);
  };
  const onTile = (row: Row, id: string, el: HTMLElement): void => {
    if (rv) return;
    const was = ui.compose[row] === id;
    ui.tap(row, id as never);
    buzz(8);
    if (!was) requestAnimationFrame(() => {
      const to = document.querySelector(`[data-slot="${row}"]`) ?? document.querySelector('[data-testid="preview"]');
      flyClone(el.querySelector('.card-box'), to, 200, reduced());
    });
  };

  const canCompose = role === 'ghost' && v.phase === 'dream' && v.yourTurn && !rv;
  const full = artDeck ? !!ui.art && !!ui.compose.palette : composeReady(ui.compose);
  const send = (): void => {
    ui.setConfirm(null);
    if (artDeck) { if (ui.art && ui.compose.palette) sendIntent({ t: 'sendArt', art: ui.art, palette: ui.compose.palette }); return; }
    const i = toSend(ui.compose); if (i) sendIntent(i);
  };

  // ---- screens that replace the game
  if (curtainTo) {
    return <Curtain toRole={curtainTo} name={nameOf(otherSeat)} onGo={() => { setSeat(otherSeat); ui.resetHolder(); }} />;
  }

  // ---- status line
  const showHint = typeof window !== 'undefined' && window.innerHeight >= 620;
  let status = '';
  let hint: string | null = null;
  const verdict = rv && stage !== 'lift' ? verdictLine(rv.plan, role === 'ghost', mediumName) : null;
  if (verdict) { status = verdict.main; hint = verdict.extra; }
  else if (role === 'ghost') {
    if (v.phase === 'guess' || rv) status = fmt(UK.ghostWaiting, { name: mediumName });
    else { status = round.out.length > 0 ? (artDeck ? UK.ghostArtMore : UK.ghostDreamMore) : artDeck ? UK.ghostArt : UK.ghostDream; hint = showHint && round.out.length === 0 ? (artDeck ? UK.ghostArtHint : UK.ghostDreamHint) : null; }
  } else if (v.phase === 'guess' && !rv) {
    status = v.candle === 0 ? UK.candleLast : visions.length >= 2 ? UK.mediumGuessMore : UK.mediumGuess;
  } else {
    status = waitedLong ? UK.mediumWaitingLong : snap.mode === 'solo' ? UK.mediumWaiting : fmt(UK.mediumWaitingName, { name: ghostName });
  }

  const mediumCanPick = role === 'medium' && v.phase === 'guess' && v.yourTurn && !rv;
  const dealKey = `${v.game}-${shownIdx}`;
  const targetIdx = role === 'ghost' ? round.target : null;

  return (
    <main className={'game' + (rv ? ' revealing' : '')} data-testid="game-screen" data-role={role} data-phase={v.phase} data-round={shownIdx}>
      <TopBar view={v} onAlbum={() => ui.setAlbum(true)} onHelp={openHowTo} />
      <div className="status" data-testid="status" role="status" aria-live="polite" data-line={verdict ? 'verdict' : undefined}>
        <span className={'status-main' + (verdict ? ' verdict ' + (rv?.plan.hit ? 'hit' : 'miss') : '')} key={status}>{status}</span>
        {hint ? <span className={'status-hint' + (verdict ? ' first' : '')}>{hint}</span> : null}
      </div>

      {role === 'medium' ? (
        <DreamsStrip visions={visions} markNewest={v.phase === 'guess' && !rv} onTap={(k) => { if (!rv) ui.openZoom({ kind: 'dream', i: k }); }} />
      ) : null}

      <Spread role={role} cards={round.cards} out={outShown} target={targetIdx} eye={hotseat ? null : v.eye} prevEye={eyeMemo.current.prev} mediumName={mediumName}
        selected={ui.selected} rv={rv} dealKey={dealKey} onTap={onCard} />

      {role === 'ghost' ? (
        v.phase === 'dream' && v.hand ? (
          artDeck
            ? <ArtHand hand={v.hand} art={ui.art} palette={ui.compose.palette} locked={!canCompose} onArt={onArt} onZoom={(i) => ui.openZoom({ kind: 'hand', i })} onTint={onTile} />
            : <Composer hand={v.hand} compose={ui.compose} seed={v.nextSeed} locked={!canCompose} onTap={onTile} />
        ) : (
          <div className="ghost-wait">
            <DreamsStrip visions={visions} markNewest={false} ghost onTap={(k) => { if (!rv) ui.openZoom({ kind: 'dream', i: k }); }} />
            <p className="silence">{UK.ghostSilence}</p>
          </div>
        )
      ) : null}

      {role === 'ghost'
        ? <GhostBar drafts={v.drafts} canAct={canCompose} ready={full} pickLabel={artDeck ? UK.btnSendPickArt : UK.btnSendPick} onDraft={() => ui.setConfirm('draft')} onSend={() => ui.setConfirm('send')} />
        : <MediumBar selected={ui.selected !== null} canPick={mediumCanPick} onLook={() => ui.selected !== null && ui.openZoom({ kind: 'memory', i: ui.selected })}
            onPick={() => { if (ui.selected !== null) sendIntent({ t: 'pick', card: ui.selected }); }} />}

      {rv ? <div className="skip-catch" data-testid="reveal-catch" onPointerDown={() => revealControl.skip()} /> : null}

      {zi ? (
        <Zoom kind={zi.kind === 'hand' ? 'dream' : zi.kind} items={zi.items} pos={zi.pos} arrival={arrival}
          thumbs={zi.kind === 'memory' ? visions : undefined}
          pick={zi.kind === 'memory' && mediumCanPick}
          ghostTarget={role === 'ghost' && zi.kind === 'memory' && zi.items[zi.pos].i === round.target}
          choose={zi.kind === 'hand' && canCompose && v.hand?.art ? v.hand.art[zi.items[zi.pos].i] : undefined}
          onChoose={(id) => { ui.pickArt(id); ui.openZoom(null); }}
          onPos={(p) => ui.openZoom({ kind: zi.kind, i: zi.items[p].i })}
          onClose={closeZoom}
          onPick={(card) => { ui.select(card); ui.openZoom(null); }} />
      ) : null}

      {ui.album ? <AlbumSheet rounds={v.rounds} onClose={() => ui.setAlbum(false)} /> : null}

      {ui.confirm === 'send' && full && artDeck && ui.art && ui.compose.palette ? (
        <Sheet testId="send-confirm" title={UK.btnSend} onClose={() => ui.setConfirm(null)} noClose>
          <div className="confirm-preview">
            <VisionCard id={artVisionId(ui.art, ui.compose.palette)} label={UK.artPreviewAria} />
          </div>
          <p className="confirm-text">{UK.artSendConfirm}</p>
          <div className="confirm-row">
            <button type="button" className="btn primary" data-testid="send-confirm-yes" onClick={send}>{UK.btnYes}</button>
            <button type="button" className="btn" data-testid="send-confirm-no" onClick={() => ui.setConfirm(null)}>{UK.btnNo}</button>
          </div>
        </Sheet>
      ) : null}
      {ui.confirm === 'send' && full && !artDeck && v.nextSeed !== null ? (
        <Sheet testId="send-confirm" title={UK.btnSend} onClose={() => ui.setConfirm(null)} noClose>
          <div className="confirm-preview">
            <VisionCard id={visionId({ motif: ui.compose.motif!, palette: ui.compose.palette!, manner: ui.compose.manner!, seed: v.nextSeed })} label={UK.previewAria} />
          </div>
          <p className="confirm-text">{UK.sendConfirm}</p>
          <div className="confirm-row">
            <button type="button" className="btn primary" data-testid="send-confirm-yes" onClick={send}>{UK.btnYes}</button>
            <button type="button" className="btn" data-testid="send-confirm-no" onClick={() => ui.setConfirm(null)}>{UK.btnNo}</button>
          </div>
        </Sheet>
      ) : null}
      {ui.confirm === 'draft' ? (
        <Sheet testId="draft-confirm" title={UK.btnDraft} onClose={() => ui.setConfirm(null)} noClose>
          <p className="confirm-text">{fmt(artDeck ? UK.draftConfirmArt : UK.draftConfirm, { n: v.drafts })}</p>
          <div className="confirm-row">
            <button type="button" className="btn primary" data-testid="draft-confirm-yes" onClick={() => { ui.setConfirm(null); sendIntent({ t: 'draft' }); }}>{UK.btnYes}</button>
            <button type="button" className="btn" data-testid="draft-confirm-no" onClick={() => ui.setConfirm(null)}>{UK.btnNo}</button>
          </div>
        </Sheet>
      ) : null}

      {roleOpen ? <RoleCard role={role} onGo={() => { markRole(roleKey(snap, v.game)); setRoleOpen(false); }} /> : null}
    </main>
  );
}

