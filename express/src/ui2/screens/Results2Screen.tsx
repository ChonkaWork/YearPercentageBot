// Placeholder of the night results screen (V2). V6 replaces it with the reveal; the test ids are the contract.
import { UK } from '../../content/uk';
import { leave, rematch } from '../../game/sessionHost';
import { useGame } from '../../state';

export function Results2Screen() {
  const snap = useGame((s) => s.session2);
  const g = snap?.game ?? null;
  return (
    <div className="screen results2-screen" data-testid="results2-screen">
      <div className="screen-inner">
        <h2 className="display" data-testid="winner2">{g ? `${UK.round} ${g.round} · ${g.phase} · ${String(g.winner)}` : '...'}</h2>
        <pre style={{ fontSize: 10, overflow: 'auto', maxHeight: 280 }} data-testid="final2-own">{g?.final ? JSON.stringify(g.final, null, 1) : ''}</pre>
        <button className="btn primary" data-testid="btn-rematch2" onClick={() => rematch()}>{UK.rematch}</button>
        <button className="btn quiet" data-testid="btn-home2" onClick={() => leave()}>{UK.home}</button>
      </div>
    </div>
  );
}
