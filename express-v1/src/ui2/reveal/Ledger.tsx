// The ledger (PLAN-V2 6.5): a two-column table, my name and the opponent's, one row per category and a «Разом» row.
// A row shows «?» until its step has landed; «Разом» is the running sum of the rows shown, so the lead can turn in front of both players.
import { UK2 } from '../../content2/uk2';
import type { RevealCat } from '../../game2/revealScript';
import type { LedgerRow } from '../../game2/revealPlayer';
import type { Seat } from '../../shared/types';

const LABEL: Record<RevealCat, string> = {
  castle: UK2.revCastle, networks: UK2.revNetworks, road: UK2.revRoad, rail: UK2.revRail,
  ribbons: UK2.revRibbons, quests: UK2.revQuests, loose: UK2.revLoose, total: UK2.revTotal,
};

export const catTitle = (c: RevealCat): string => LABEL[c];

const Crown = () => (
  <svg className="rv-crown" viewBox="0 0 24 16" aria-hidden="true">
    <path d="M2 14 L1 4 L7 9 L12 2 L17 9 L23 4 L22 14 Z" fill="#f2b65a" stroke="#6b4a1f" strokeWidth="1.4" strokeLinejoin="round" />
  </svg>
);

export function fmtValue(cat: RevealCat, v: number | null): string {
  if (v === null) return UK2.revHidden;
  if (cat === 'loose') return v === 0 ? '0' : `-${Math.abs(v)}`;
  return String(v);
}

export interface LedgerProps {
  rows: LedgerRow[];
  /** My seat: the left column. */
  seat: Seat;
  names: [string, string];
  /** The step on stage, highlighted. */
  active: RevealCat | null;
  /** The animated running totals (overrides the «Разом» row while it counts up). */
  running?: [number, number] | null;
  /** The ledger shows the total row (some step has landed) and may mark the leader. */
  showLead: boolean;
}

export function Ledger({ rows, seat, names, active, running, showLead }: LedgerProps) {
  const opp: Seat = seat === 0 ? 1 : 0;
  const cols = [seat, opp] as const;
  const totalRow = rows.find((r) => r.cat === 'total');
  const tot: [number | null, number | null] = running && totalRow && totalRow.value[0] !== null ? [running[0], running[1]] : (totalRow?.value ?? [null, null]);
  const a = tot[seat], b = tot[opp];
  const lead: 'own' | 'opp' | null = showLead && a !== null && b !== null && a !== b ? (a > b ? 'own' : 'opp') : null;
  return (
    <table className="rv-ledger" data-testid="ledger" data-lead={lead ?? ''}>
      <thead>
        <tr>
          <th className="l" />
          {cols.map((s, i) => (
            <th key={s} className={`rv-who ${i === 0 ? 'own' : 'opp'}${lead === (i === 0 ? 'own' : 'opp') ? ' lead' : ''}`} data-testid={`ledger-name-${i === 0 ? 'own' : 'opp'}`}>
              {lead === (i === 0 ? 'own' : 'opp') && <Crown key={lead} />}
              <span className="nm">{names[s]}</span>
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((r) => (
          <tr key={r.cat} className={`${r.cat === 'total' ? 'sum ' : ''}${active === r.cat ? 'active' : ''}`} data-testid={`ledger-${r.cat}`}>
            <td className="l">{LABEL[r.cat]}</td>
            {cols.map((s, i) => {
              const side = i === 0 ? 'own' : 'opp';
              const v = r.cat === 'total' ? tot[s] : r.value[s];
              return (
                <td
                  key={side}
                  className={`v ${side}${v === null ? ' hidden' : ''}${r.cat === 'loose' && v ? ' neg' : ''}${r.cat === 'total' && lead === side ? ' lead' : ''}`}
                  data-testid={`ledger-${r.cat}-${side}`}
                  data-value={v === null ? '' : String(v)}
                >
                  <span key={r.cat === 'total' ? 'n' : String(v)} className={v === null ? '' : 'pop'}>{fmtValue(r.cat, v)}</span>
                </td>
              );
            })}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
