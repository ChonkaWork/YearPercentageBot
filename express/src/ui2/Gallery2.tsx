// Dev gallery behind `?gallery2` (PLAN-V2 8.4): every kind in every orientation, the fixture board in every variant, the dice, the
// specials row and a looping demo run with a transfer. Not shipped to players; V2 mounts it in `App.tsx`.
import { FIXTURE_BOARD, FIXTURE_LAYOUT, FIXTURE_LOOSE } from '../content2/fixtures';
import { KINDS2, orientsOf } from '../engine2/pieces';
import { UK2 } from '../content2/uk2';
import { Board2 } from './board/Board2';
import { PieceIcon2 } from './board/Glyph2';
import '../styles/night.css';

export function Gallery2() {
  const grey = typeof location !== 'undefined' && new URLSearchParams(location.search).has('grey');
  return (
    <div className={`gallery2${grey ? ' grey-all' : ''}`} data-testid="gallery2">
      <h1 className="display">Нічний рейс: набір малюнків</h1>
      <h2 className="display">Дошка: власна</h2>
      <div className="row">
        <div className="boardbox" style={{ width: 328, height: 328 }}>
          <Board2 layout={FIXTURE_LAYOUT} pieces={FIXTURE_BOARD} round={5} variant="own" looseMarks={[FIXTURE_LOOSE]} />
        </div>
      </div>
      <h2 className="display">Усі шматки в усіх положеннях</h2>
      {KINDS2.map((k) => (
        <div className="kindrow" key={k}>
          <div className="kindname">{UK2.kind[k]}</div>
          {orientsOf(k).map((o) => (
            <div className="orient" key={`${o.rot}${o.flip}`}>
              <PieceIcon2 kind={k} rot={o.rot} flip={o.flip} size={64} />
              <div className="cap">{o.rot}{o.flip ? 'f' : ''}</div>
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}
