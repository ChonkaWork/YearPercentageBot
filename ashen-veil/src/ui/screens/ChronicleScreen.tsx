import { useGame } from '../../state/store';
import { Backdrop } from '../components/Atmosphere';
import { Button } from '../components/common';

/** Run history screen (stub; WS4 fills this in). */
export function ChronicleScreen() {
  const g = useGame();
  return (
    <div className="screen chronicle" data-testid="chronicle-screen">
      <Backdrop id="menu" dim />
      <header className="screen-head">
        <Button variant="ghost" small onClick={() => g.go('menu')}>
          ◂ Back
        </Button>
        <h1 className="title">Chronicle</h1>
        <span />
      </header>
      <div className="panel">
        <p className="subtitle">Your past journeys will be recorded here.</p>
      </div>
    </div>
  );
}
