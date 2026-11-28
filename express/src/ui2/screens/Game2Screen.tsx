// Placeholder of the night game screen (V2). V5 replaces it; the test ids below are the contract.
import { errorText, UK } from '../../content/uk';
import { errorText2, UK2 } from '../../content2/uk2';
import { leave } from '../../game/sessionHost';
import { send2 } from '../../game2/host2';
import { useGame } from '../../state';

export function Game2Screen() {
  const snap = useGame((s) => s.session2);
  const g = snap?.game ?? null;
  const err = snap?.lastError ? (errorText2(snap.lastError) ?? errorText(snap.lastError as Parameters<typeof errorText>[0])) : '';
  return (
    <div className="screen game2-screen" data-testid="game2-screen">
      <div className="screen-inner">
        <h2 className="display" data-testid="round2-label">{g ? `${UK.round} ${g.round} · ${g.phase}` : '...'}</h2>
        {err && <div className="status-line err" data-testid="toast">{err}</div>}
        {g && g.phase === 'sealed' && (
          <div data-testid="sealed-overlay">
            <button className="btn primary" data-testid="btn-ready" onClick={() => send2({ t: 'ready' })}>{UK2.btnReady}</button>
          </div>
        )}
        {g && g.phase === 'place' && (
          <button className="btn" data-testid="btn2-done" onClick={() => send2({ t: 'done' })}>{UK.done}</button>
        )}
        <pre style={{ fontSize: 10, overflow: 'auto', maxHeight: 240 }} data-testid="game2-dump">{g ? JSON.stringify(g, null, 1) : ''}</pre>
        <button className="btn quiet" data-testid="game2-leave" onClick={() => leave()}>{UK.back}</button>
      </div>
    </div>
  );
}
