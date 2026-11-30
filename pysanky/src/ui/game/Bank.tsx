import type { ReactElement } from 'react';
import { Jar } from '../../art/Jar';
import { RULES } from '../../content/cards';
import { TOKEN_UK, UK, fmt } from '../../content/uk';
import { tapJar } from '../../game/take';
import { COLORS } from '../../shared/types';
import { useApp } from '../../state/store';
import { useTable } from './table';

export function Bank(): ReactElement {
  const { v, live } = useTable();
  const pick = useApp((s) => s.pick);
  const setPick = useApp((s) => s.setPick);
  const marks = useApp((s) => s.marks);
  const canTake = live && v.yourTurn && v.pending === 0;
  const tap = (c: (typeof COLORS)[number]) => {
    if (!canTake) return;
    useApp.getState().setMarks(null);
    const r = tapJar(pick, c, v.bank, RULES);
    setPick(r.pick);
    if (r.toast) useApp.getState().pushToast(r.toast === 'pairLow' ? fmt(UK.toastPairLow, { n: RULES.pairMin }) : r.toast === 'bankEmpty' ? UK.toastBankEmpty : UK.toastTakeFull);
  };
  const delta = (t: 'wax' | (typeof COLORS)[number]) => marks?.changes.bank[t] ?? 0;
  return (
    <div className="bank" data-testid="bank">
      {COLORS.map((c) => {
        const n = pick.filter((x) => x === c).length;
        const d = delta(c);
        return (
          <button key={c} type="button" className={'jar-btn' + (n ? ' lift' : '') + (v.bank[c] === 0 ? ' empty' : '')} data-testid={`bank-${c}`} aria-pressed={n > 0}
            aria-label={fmt(UK.bankAria, { color: TOKEN_UK[c].name, n: v.bank[c] })} onClick={() => tap(c)}>
            <Jar kind={c} size={44} empty={v.bank[c] === 0} />
            <span className="jar-count">{v.bank[c]}</span>
            {n > 0 ? <span className="jar-plus">+{n}</span> : null}
            {d !== 0 ? <span className={'jar-delta' + (d < 0 ? ' neg' : '')}>{d > 0 ? `+${d}` : d}</span> : null}
          </button>
        );
      })}
      <span className="bank-gap" />
      <button type="button" className={'jar-btn wax' + (v.bank.wax === 0 ? ' empty' : '')} data-testid="bank-wax" aria-label={fmt(UK.waxAria, { n: v.bank.wax })}
        onClick={() => useApp.getState().pushToast(UK.toastWaxOnly)}>
        <Jar kind="wax" size={44} empty={v.bank.wax === 0} />
        <span className="jar-count">{v.bank.wax}</span>
        {delta('wax') !== 0 ? <span className={'jar-delta' + (delta('wax') < 0 ? ' neg' : '')}>{delta('wax') > 0 ? `+${delta('wax')}` : delta('wax')}</span> : null}
      </button>
    </div>
  );
}
