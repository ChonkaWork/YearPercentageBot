import type { ReactElement } from 'react';
import { HelpIcon, LogIcon } from '../../art/Icons';
import { Jar } from '../../art/Jar';
import { RULES } from '../../content/cards';
import { UK, fmt } from '../../content/uk';
import { entryLines, renderLine } from '../../game/logText';
import { canOnlyPass } from '../../game/take';
import { send } from '../../game/sessionHost';
import { useApp } from '../../state/store';
import { useTable } from './table';

export function ActionBar(): ReactElement {
  const { v, me, names, oppName, live } = useTable();
  const pick = useApp((s) => s.pick);
  const setPick = useApp((s) => s.setPick);
  const marks = useApp((s) => s.marks);
  const open = useApp((s) => s.openGameSheet);
  const openShell = useApp((s) => s.openShellSheet);
  const mineNow = v.yourTurn && v.pending === 0;
  const passOnly = mineNow && canOnlyPass(v);
  const total = me.tokenCount + pick.length;
  const last = marks?.changes.entries[marks.changes.entries.length - 1];

  let body: ReactElement;
  if (!v.yourTurn) {
    body = <span className="bar-text" data-testid="bar-wait">{v.pending > 0 ? fmt(UK.discardWaitTheirs, { name: oppName }) : UK.waitTheirTurn}</span>;
  } else if (v.pending > 0) {
    body = <span className="bar-text">{UK.turnDiscard}</span>;
  } else if (passOnly) {
    body = <button type="button" className="btn primary bar-btn wide" data-testid="btn-pass" disabled={!live} onClick={() => send({ t: 'pass' })}>{UK.btnPass}</button>;
  } else if (pick.length > 0) {
    body = (
      <>
        <span className="pick-chips" aria-label={fmt(UK.takePicked, { n: pick.length })}>{pick.map((c, i) => <Jar key={i} kind={c} size={22} />)}</span>
        <button type="button" className="btn primary bar-btn" data-testid="btn-take" disabled={!live} onClick={() => { send({ t: 'take', colors: pick }); setPick([]); }}>{fmt(UK.btnTakeN, { n: pick.length })}</button>
        <button type="button" className="btn bar-btn ghost" data-testid="btn-clear" onClick={() => setPick([])}>{UK.btnClear}</button>
      </>
    );
  } else if (last) {
    body = <span className="bar-text changed" data-testid="bar-changed">{renderLine(entryLines(last, names, v.you, { points: (s) => v.players[s].points })[0])}</span>;
  } else {
    body = <span className="bar-text" data-testid="bar-hint">{UK.takeHint}</span>;
  }

  return (
    <div className="action-bar-wrap">
      {passOnly ? <div className="float-panel" data-testid="pass-panel">{UK.passText}</div> : null}
      {mineNow && pick.length > 0 && total > RULES.handLimit ? <div className="float-panel" data-testid="over-limit">{fmt(UK.takeOverLimit, { n: total, over: total - RULES.handLimit })}</div> : null}
      <div className="action-bar" data-testid="action-bar">
        <div className="bar-main">{body}</div>
        <button type="button" className="icon-btn" data-testid="btn-log" aria-label={UK.btnLog} onClick={() => open({ k: 'log' })}><LogIcon /></button>
        <button type="button" className="icon-btn" data-testid="btn-help" aria-label={UK.btnHelp} onClick={() => openShell('howto')}><HelpIcon /></button>
      </div>
    </div>
  );
}
