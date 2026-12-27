// The action bar (docs/PLAN.md 5.1): always says what can be done now; the buttons on its right follow the state.
import { useLayoutEffect, useRef, type ReactElement } from 'react';
import { Icon } from '../../art/Icons';
import { RULES } from '../../content/rules';
import { KIND_UK, UK, fmt, tilesText } from '../../content/uk';
import { freeCols, legalShelves } from '../../engine/rules';
import type { Sel } from '../../game/pick';
import { COLORS, type GameView, type PickPreview } from '../../shared/types';
import type { Changed } from '../../state/store';

type Names = readonly (string | null)[];

/** The sentence(s) of the bar. Pure, so that the tests and the screen say the same. */
export function actionLines(v: GameView, sel: Sel | null, pre: PickPreview | null, changed: Changed | null, names: Names, mode: string): string[] {
  const me = v.you;
  const opp = (1 - me) as 0 | 1;
  const nm = (s: 0 | 1): string => names[s] ?? UK.hotseatNames[s];
  if (v.phase === 'wall') {
    const req = v.toPlace[me];
    if (req) return [fmt(UK.hintPlace, { row: req.row + 1, kind: KIND_UK[req.color].name })];
    if (v.toPlace[opp]) return [fmt(UK.hintPlaceWait, { name: nm(opp) })];
    return [UK.turnTiling];
  }
  if (!v.yourTurn) return [fmt(mode === 'bot' ? UK.hintWaitBot : UK.hintWait, { name: nm(opp) })];
  if (!sel) {
    if (changed) {
      const tiles = tilesText(changed.n, changed.color);
      return [changed.to === 'floor' ? fmt(UK.changedTookFloor, { name: changed.name, tiles }) : fmt(UK.changedTook, { name: changed.name, tiles, shelf: (changed.to as number) + 1 })];
    }
    const mademine = v.log.some((e) => e.k === 'pick' && e.seat === me);
    return [mademine ? UK.hintPick : UK.hintPickFirst];
  }
  const board = v.players[me];
  if (sel.to === null || !pre) {
    const n = sel.from === 'center' ? v.center[sel.color] : v.trays[sel.from].filter((t) => t === sel.color).length;
    const tiles = tilesText(n, sel.color);
    return [fmt(legalShelves(RULES, board, sel.color).length === 0 ? UK.hintChooseShelfOnlyFloor : UK.hintChooseShelf, { tiles })];
  }
  const tiles = tilesText(pre.n, sel.color);
  const lines: string[] = [];
  if (sel.to === 'floor') lines.push(fmt(UK.previewFloorOnly, { broke: pre.broke }));
  else if (pre.broke > 0 || pre.spilled > 0) lines.push(fmt(UK.previewBroke, { n: sel.to + 1, placed: pre.placed, broke: pre.broke }));
  else lines.push(fmt(pre.completes ? UK.previewCompletes : UK.previewAllFit, { n: sel.to + 1, tiles }));
  if (pre.rooster) lines.push(pre.roosterBroke ? UK.previewRooster : UK.previewRoosterFree);
  else if (pre.spilled > 0) lines.push(fmt(UK.previewSpilled, { n: pre.spilled }));
  else if (v.free && sel.to !== 'floor' && pre.completes && freeCols(board, sel.to, sel.color).length === 0) lines.push(fmt(UK.previewStuck, { row: sel.to + 1 }));
  else if (sel.from !== 'center') {
    const rest = v.trays[sel.from].filter((t) => t !== sel.color);
    if (rest.length > 0) lines.push(fmt(UK.previewPushed, { tiles: COLORS.filter((k) => rest.includes(k)).map((k) => tilesText(rest.filter((t) => t === k).length, k)).join(', ') }));
  }
  return lines;
}

export function ActionBar({ lines, mine, onUndo, onConfirm, onLog, onHelp, state, toFloor, disabled, h }: {
  lines: string[]; mine: boolean; onUndo: () => void; onConfirm: () => void; onLog: () => void; onHelp: () => void;
  state: 'idle' | 'group' | 'target'; toFloor: boolean; disabled: boolean; h: number;
}): ReactElement {
  const ref = useRef<HTMLDivElement>(null);
  const text = lines.join('\n');
  // fit: the longest previews take three lines at the smallest sizes; step the font down until the text fits
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    for (const size of [13.5, 13, 12.5, 12, 11.5, 11, 10.5]) {
      el.style.fontSize = `${size}px`;
      if (el.scrollHeight <= el.clientHeight + 0.5) break;
    }
  }, [text, state, h]);
  return (
    <div className={'action-bar' + (mine ? ' mine' : '')} data-testid="action-bar" style={{ height: h }}>
      <div className="action-text" ref={ref} aria-live="polite">{lines.map((l, i) => <p key={i} className={i > 0 ? 'second' : undefined}>{l}</p>)}</div>
      <div className="action-btns">
        {state === 'idle' ? (
          <>
            <button type="button" className="icon-btn" data-testid="btn-log" aria-label={UK.btnLog} onClick={onLog} disabled={disabled}><Icon name="log" /></button>
            <button type="button" className="icon-btn" data-testid="btn-help" aria-label={UK.btnHelp} onClick={onHelp}><Icon name="help" /></button>
          </>
        ) : (
          <>
            <button type="button" className="icon-btn" data-testid="btn-undo" aria-label={UK.btnUndo} onClick={onUndo}><Icon name="undo" /></button>
            {state === 'target' ? <button type="button" className="btn-confirm" data-testid="btn-confirm" onClick={onConfirm} disabled={disabled}>{toFloor ? UK.btnConfirmFloor : UK.btnConfirmShelf}</button> : null}
          </>
        )}
      </div>
    </div>
  );
}
