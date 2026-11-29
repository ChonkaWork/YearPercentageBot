// What a tap does in the game: pick, move, turn, sew, pass. Used by the UI and by the debug API alike.
import { PIECE_BY_ID, pieceOf, RULES } from '../content/pieces';
import { fmt, UK } from '../content/uk';
import { vibrate } from '../platform';
import { useApp } from '../state/store';
import { buyIntent, flipped, latkaReady, latkaTap, pickPiece, rotated, settle, tapAt, type Placing } from './placing';
import { latestSnapshot, send } from './sessionHost';

const ui = () => useApp.getState();
const view = () => latestSnapshot().view;
export const myRows = (): number[] | null => { const v = view(); return v ? v.players[v.you].rows : null; };

let passTimer: ReturnType<typeof setTimeout> | null = null;

export function disarmPass(): void {
  if (passTimer) { clearTimeout(passTimer); passTimer = null; }
  if (ui().passArmed) useApp.setState({ passArmed: false });
}

function enter(p: Placing): void {
  disarmPass();
  const first = !ui().hintShown;
  useApp.setState({ placing: p, hintShown: true });
  if (first && p.kind === 'piece') ui().pushToast(UK.placeHint);
}

/** 4.1: a tap on a card of the circle. Returns what happened, for tests. */
export function pickCard(id: string): 'placing' | 'same' | 'no_thread' | 'no_fit' | 'not_for_sale' | 'not_your_turn' {
  const v = view();
  if (!v || v.phase !== 'play' || !v.yourTurn || v.pending > 0) { ui().pushToast(UK.toastNotYourTurn); return 'not_your_turn'; }
  const offer = v.offers.find((o) => o.piece === id);
  if (!offer) return 'not_for_sale';
  const def = pieceOf(id);
  const shake = (): void => useApp.setState({ shake: { id, t: Date.now() } });
  if (!offer.affordable) {
    shake();
    ui().pushToast(fmt(UK.toastNoThread, { name: def.name, cost: def.cost, have: v.players[v.you].thread }));
    return 'no_thread';
  }
  if (!offer.fits) { shake(); ui().pushToast(fmt(UK.toastNoFit, { name: def.name })); return 'no_fit'; }
  const cur = ui().placing;
  if (cur?.kind === 'piece' && cur.piece === id) return 'same';
  const p = pickPiece(v.players[v.you].rows, def);
  if (!p) { shake(); ui().pushToast(fmt(UK.toastNoFit, { name: def.name })); return 'no_fit'; }
  enter(p);
  return 'placing';
}

/** Replaces the patch position in the store (drag in progress: no magnet). */
export function setPlacing(p: Placing): void { useApp.setState({ placing: p }); }

/** Tap on cell (cx, cy): the patch jumps there, then the magnet. For the bonus patch the ghost goes to an empty cell. */
export function tapCell(cx: number, cy: number): void {
  const rows = myRows();
  const cur = ui().placing;
  if (!rows || !cur) return;
  if (cur.kind === 'latka') {
    const r = latkaTap(rows, cur, cx, cy);
    if (r.ok) setPlacing(r.placing); else useApp.setState({ quiltShake: ui().quiltShake + 1 });
    return;
  }
  endDrag(tapAt(rows, cur, cx, cy));
}

/** The end of a drag or a tap: the magnet pulls an illegal patch to a legal cell at most one cell away. */
export function endDrag(p: Placing): void {
  const rows = myRows();
  if (!rows) return;
  if (p.kind !== 'piece') { setPlacing(p); return; }
  const r = settle(rows, p);
  setPlacing(r.placing);
  if (r.moved) vibrate(8);
}

export function rotate(): void {
  const rows = myRows(); const cur = ui().placing;
  if (rows && cur?.kind === 'piece') setPlacing(rotated(rows, cur));
}
export function flip(): void {
  const rows = myRows(); const cur = ui().placing;
  if (rows && cur?.kind === 'piece') setPlacing(flipped(rows, cur));
}
export function cancel(): void {
  if (ui().placing?.kind === 'piece') useApp.setState({ placing: null });
}

/** 4.6: send the intent, leave placing mode and show the patch at once. */
export function sew(): boolean {
  const v = view(); const cur = ui().placing;
  if (!v || !cur || !v.yourTurn) return false;
  const rows = v.players[v.you].rows;
  const fromSeq = v.last?.seq ?? null;
  if (cur.kind === 'piece') {
    if (!cur.legal) return false;
    const intent = buyIntent(cur);
    useApp.setState({ placing: null, sewn: { fromSeq, placed: { piece: cur.piece, rot: cur.spot.o.rot, flip: cur.spot.o.flip, x: cur.spot.x, y: cur.spot.y, seq: -1 } } });
    send(intent);
    return true;
  }
  if (!latkaReady(rows, cur) || cur.x === null || cur.y === null) return false;
  useApp.setState({ placing: null, sewn: { fromSeq, placed: { piece: 'latka', rot: 0, flip: false, x: cur.x, y: cur.y, seq: -1 } } });
  send({ t: 'patch', x: cur.x, y: cur.y });
  return true;
}

/** Pass takes two taps: the first arms the button for 3 s. */
export function passTap(): void {
  const v = view();
  if (!v || !v.yourTurn || v.pending > 0) return;
  if (!ui().passArmed) {
    useApp.setState({ passArmed: true });
    passTimer = setTimeout(() => { passTimer = null; useApp.setState({ passArmed: false }); }, 3000);
    return;
  }
  disarmPass();
  send({ t: 'pass' });
}

export const knownPiece = (id: string): boolean => PIECE_BY_ID.has(id);
export const gridSize = RULES.grid;
