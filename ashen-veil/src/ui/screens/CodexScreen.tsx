import { useGame } from '../../state/store';
import { Backdrop } from '../components/Atmosphere';
import { Button } from '../components/common';

/** Codex body, reused by the screen and the settings modal (stub; WS5 fills this in). */
export function CodexContent() {
  return <div className="codex-content">The rules of the Veil will be written here.</div>;
}

export function CodexScreen() {
  const g = useGame();
  return (
    <div className="screen codex" data-testid="codex-screen">
      <Backdrop id="menu" dim />
      <header className="screen-head">
        <Button variant="ghost" small onClick={() => g.go('menu')}>
          ◂ Back
        </Button>
        <h1 className="title">How to Play</h1>
        <span />
      </header>
      <div className="panel">
        <CodexContent />
      </div>
    </div>
  );
}
