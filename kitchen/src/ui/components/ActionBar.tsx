// The action bar: what the player may do now (docs/PLAN.md 3.3).
import { useEffect, useRef, type ReactElement } from 'react';
import { CONTENT } from '../../content/cards';
import { fmt, signed, UK } from '../../content/uk';
import { payout } from '../../engine/engine';
import { canAffordAny, sumOf } from '../../game/helpers';
import { anim } from '../../game/player';
import { send } from '../../game/sessionHost';
import { useApp } from '../../state/store';
import type { GameView, Intent } from '../../shared/types';
import type { TableCtx } from '../hooks';

function Btn({ id, label, primary, flex = 1, wait, disabled, onClick }: { id: string; label: string; primary?: boolean; flex?: number; wait: boolean; disabled?: boolean; onClick: () => void }): ReactElement {
  return (
    <button type="button" data-testid={id} className={'btn' + (primary ? ' primary' : '') + (wait ? ' wait' : '')} style={{ flex }} disabled={disabled && !wait}
      onClick={() => { if (wait) anim.skip(); else onClick(); }}>{label}</button>
  );
}

function preview(v: GameView, c: TableCtx): string {
  const p = payout(CONTENT, v, v.you, sumOf(v.dice));
  const dMe = p.coins[v.you] - v.coins[v.you];
  const dThem = p.coins[v.you === 0 ? 1 : 0] - v.coins[v.you === 0 ? 1 : 0];
  if (c.hot) return fmt(UK.decidePreviewHotseat, { a: c.name(v.you), me: signed(dMe), b: c.name(v.you === 0 ? 1 : 0), them: signed(dThem) });
  return fmt(UK.decidePreview, { me: signed(dMe), them: signed(dThem) });
}

export function ActionBar({ c }: { c: TableCtx }): ReactElement {
  const { v, busy } = c;
  const locked = useApp((s) => s.locked);
  const armed = useApp((s) => s.passArmed);
  const openSheet = useApp((s) => s.openSheet);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);
  const go = (i: Intent): void => { send(i); };
  const market = (): void => openSheet({ k: 'market' });
  const wait = busy;

  if (v.phase !== 'play') return <div className="action-bar" data-testid="action-bar" />;
  if (!v.yourTurn) {
    return <div className="action-bar" data-testid="action-bar"><Btn id="btn-market" label={UK.btnMarketLook} wait={wait} onClick={market} /></div>;
  }
  const stove = v.marks[v.you].includes('stove');
  if (v.step === 'roll') {
    return (
      <div className="action-bar" data-testid="action-bar">
        {stove ? (
          <>
            <Btn id="btn-roll-1" label={UK.btnRollOne} primary wait={wait} disabled={locked} onClick={() => go({ t: 'roll', dice: 1 })} />
            <Btn id="btn-roll-2" label={UK.btnRollTwo} primary wait={wait} disabled={locked} onClick={() => go({ t: 'roll', dice: 2 })} />
          </>
        ) : <Btn id="btn-roll" label={UK.btnRoll} primary wait={wait} disabled={locked} onClick={() => go({ t: 'roll', dice: 1 })} />}
      </div>
    );
  }
  if (v.step === 'decide') {
    return (
      <div className="action-bar decide" data-testid="action-bar">
        <p className="decide-hint">{UK.decideHint}</p>
        <p className="decide-preview" data-testid="decide-preview">{preview(v, c)}</p>
        <div className="row">
          <Btn id="btn-keep" label={UK.btnKeep} primary wait={wait} disabled={locked} onClick={() => go({ t: 'keep' })} />
          {!stove ? <Btn id="btn-rethrow" label={UK.btnRethrow} wait={wait} disabled={locked} onClick={() => go({ t: 'roll', dice: 1 })} /> : null}
        </div>
        {stove ? (
          <div className="row">
            <Btn id="btn-rethrow-1" label={UK.btnRethrowOne} wait={wait} disabled={locked} onClick={() => go({ t: 'roll', dice: 1 })} />
            <Btn id="btn-rethrow-2" label={UK.btnRethrowTwo} wait={wait} disabled={locked} onClick={() => go({ t: 'roll', dice: 2 })} />
          </div>
        ) : null}
      </div>
    );
  }
  const something = canAffordAny(v, v.you);
  const pass = (): void => {
    if (something && !armed) {
      useApp.setState({ passArmed: true });
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => useApp.setState({ passArmed: false }), 3000);
      return;
    }
    useApp.setState({ passArmed: false });
    go({ t: 'pass' });
  };
  return (
    <div className="action-bar" data-testid="action-bar">
      <Btn id="btn-market" label={UK.btnMarket} primary flex={2} wait={wait} onClick={market} />
      <Btn id="btn-pass" label={armed ? UK.btnPassConfirm : UK.btnPass} flex={1} wait={wait} disabled={locked} onClick={pass} />
    </div>
  );
}
