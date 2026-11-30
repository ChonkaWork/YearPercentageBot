import { useRef, type ReactElement } from 'react';
import { UK } from '../../content/uk';
import { STORAGE } from '../../shared/constants';
import { useApp } from '../../state/store';
import { Sheet } from '../common/Sheet';
import { Card } from './Card';
import { faceDown, useTable } from './table';

function seenPeekHint(): boolean {
  try { if (localStorage.getItem(STORAGE.seenPeek)) return true; localStorage.setItem(STORAGE.seenPeek, '1'); } catch { /* private mode */ }
  return false;
}

export function BasketSheet(): ReactElement {
  const { me, mode } = useTable();
  const peek = useApp((s) => s.peek);
  const close = () => useApp.getState().openGameSheet(null);
  const down = useRef<{ id: string; at: number } | null>(null);
  return (
    <Sheet testId="basket-sheet" title={UK.myBasket} onClose={close}>
      {me.reserved.length === 0 ? <p className="note">{UK.basketEmpty}</p> : null}
      <div className="basket-cards">
        {me.reserved.map((r, i) => {
          const hidden = faceDown(r, mode);
          const id = r.card!;
          if (!hidden) return <div key={i} className="basket-slot"><Card id={id} w={104} h={124} onTap={() => useApp.getState().openGameSheet({ k: 'card', id })} /></div>;
          const showing = peek === id;
          return (
            <div key={i} className="basket-slot peekable" data-testid={`basket-hidden-${i}`}
              onPointerDown={() => { down.current = { id, at: Date.now() }; useApp.getState().setPeek(id); if (!seenPeekHint()) useApp.getState().pushToast(UK.hotseatPeekHint); }}
              onPointerUp={() => useApp.getState().setPeek(null)}
              onPointerCancel={() => { down.current = null; useApp.getState().setPeek(null); }}
              onPointerLeave={() => useApp.getState().setPeek(null)}
              onClick={() => { const d = down.current; down.current = null; if (d && Date.now() - d.at < 250) useApp.getState().openGameSheet({ k: 'card', id }); }}
              onContextMenu={(e) => e.preventDefault()}>
              <Card id={id} w={104} h={124} hidden={!showing} tier={r.tier} />
              <span className="peek-label">{UK.hotseatPeek}</span>
            </div>
          );
        })}
      </div>
    </Sheet>
  );
}
