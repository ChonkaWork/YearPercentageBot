// The text panels under the two small boards of the dual stages: ribbons, quests and the total.
import { fmt2, UK2 } from '../../content2/uk2';
import type { StageView } from '../../game2/revealPlayer';
import type { RevealStep } from '../../game2/revealScript';
import type { Seat } from '../../shared/types';

export function Rosette2({ tone }: { tone: 'gold' | 'silver' | 'none' }) {
  const fill = tone === 'gold' ? '#f2b65a' : tone === 'silver' ? '#dfe6ff' : 'none';
  return (
    <svg className={`rv-rosette ${tone}`} viewBox="0 0 24 24" aria-hidden="true">
      <path d="M8 14l-3 8 5-2 2 3 2-9z M16 14l3 8-5-2-2 3-2-9z" fill={tone === 'gold' ? '#b9503f' : tone === 'silver' ? '#5b6bb0' : 'none'} stroke="#12172f" strokeWidth="1" strokeLinejoin="round" opacity={tone === 'none' ? 0.35 : 1} />
      <circle cx="12" cy="9" r="7" fill={fill} stroke={tone === 'none' ? '#7d89bf' : '#12172f'} strokeWidth="1.2" strokeDasharray={tone === 'none' ? '2.2 2.2' : undefined} />
      {tone !== 'none' && <circle cx="12" cy="9" r="3.4" fill={tone === 'gold' ? '#fff1c2' : '#ffffff'} stroke="#12172f" strokeWidth="1" />}
    </svg>
  );
}

const Stamp = ({ n }: { n: number }) => (
  <span className="rv-stamp" data-testid="ribbon-stamp"><span>+{n}</span></span>
);

interface PanelProps { step: RevealStep; view: StageView; seat: Seat; names: [string, string] }

function RibbonRow({ title, len, award, drum, stamped, seat, names, net }: {
  title: string; len: [number, number]; award: [number, number]; drum: boolean; stamped: boolean; seat: Seat; names: [string, string]; net: 'rail' | 'road';
}) {
  const opp: Seat = seat === 0 ? 1 : 0;
  const tie = award[0] > 0 && award[0] === award[1];
  const who = award[seat] > 0 ? seat : award[opp] > 0 ? opp : null;
  const result = !drum ? '' : who === null ? UK2.revRibbonNone : tie ? fmt2(UK2.revRibbonTie, { p: award[0] }) : fmt2(UK2.revRibbonWin, { name: names[who], p: award[who] });
  const show = (s: Seat): boolean => stamped && award[s] > 0;
  return (
    <div className={`rv-ribbon-row ${net}`} data-testid={`ribbon-${net}`} data-stamped={stamped ? '1' : '0'}>
      <div className={`rv-rcount own${show(seat) ? ' won' : ''}`} data-testid={`ribbon-${net}-own`}>
        <b>{len[seat]}</b>
        {show(seat) && <Stamp n={award[seat]} />}
      </div>
      <div className="rv-rmid">
        <span className="rv-rtitle">{title}</span>
        <span className={`rv-rresult${drum ? ' on' : ''}`}>{result}</span>
      </div>
      <div className={`rv-rcount opp${show(opp) ? ' won' : ''}`} data-testid={`ribbon-${net}-opp`}>
        <b>{len[opp]}</b>
        {show(opp) && <Stamp n={award[opp]} />}
      </div>
    </div>
  );
}

export function RibbonsPanel({ step, view, seat, names }: PanelProps) {
  const v = step.visual;
  if (v.t !== 'ribbons') return null;
  const r = view.ribbon;
  return (
    <div className="rv-panel rv-ribbons" data-testid="ribbons-panel">
      <RibbonRow title={UK2.revRibbonRail} len={r.rail} award={v.railAward} drum={r.railDrum} stamped={r.railStamp} seat={seat} names={names} net="rail" />
      <RibbonRow title={UK2.revRibbonRoad} len={r.road} award={v.roadAward} drum={r.roadDrum} stamped={r.roadStamp} seat={seat} names={names} net="road" />
    </div>
  );
}

export function QuestsPanel({ step, view, seat }: PanelProps) {
  const v = step.visual;
  if (v.t !== 'quests') return null;
  const opp: Seat = seat === 0 ? 1 : 0;
  return (
    <div className="rv-panel rv-quests" data-testid="quests-panel">
      {v.rows.map((row, i) => {
        const flipped = i < view.quests;
        const cell = (s: Seat) => {
          const round = row.rounds[s], other = row.rounds[s === 0 ? 1 : 0];
          if (round === null) return { tone: 'none' as const, text: UK2.revQuestNone };
          const first = other === null || other >= round;
          return { tone: first ? 'gold' as const : 'silver' as const, text: fmt2(first ? UK2.revQuestFirst : UK2.revQuestSecond, { n: round, p: row.points[s] }) };
        };
        return (
          <div className={`rv-quest${flipped ? ' flipped' : ''}`} key={row.id} data-testid={`quest-row-${row.id}`}>
            <div className="rv-qtitle">{UK2.questTitle[row.id]}</div>
            {([seat, opp] as const).map((s, k) => {
              const c = flipped ? cell(s) : null;
              return (
                <div key={k} className={`rv-qcell ${k === 0 ? 'own' : 'opp'}${c ? ` ${c.tone}` : ' back'}`} data-testid={`quest-${row.id}-${k === 0 ? 'own' : 'opp'}`}>
                  <Rosette2 tone={c ? c.tone : 'none'} />
                  <span>{c ? c.text : UK2.revHidden}</span>
                </div>
              );
            })}
          </div>
        );
      })}
    </div>
  );
}

export function TotalPanel({ step, view, seat, names }: PanelProps) {
  const v = step.visual;
  if (v.t !== 'total') return null;
  const opp: Seat = seat === 0 ? 1 : 0;
  const win = v.winner;
  const text = !view.verdict ? '' : win === 'tie' ? UK2.results2Tie : win === seat ? UK2.results2Win : fmt2(UK2.results2Lose, { name: names[opp] });
  const margin = Math.abs(v.totals[0] - v.totals[1]);
  return (
    <div className="rv-panel rv-total" data-testid="total-panel" data-winner={String(win)}>
      <div className="rv-totals">
        {([seat, opp] as const).map((s, k) => (
          <div key={k} className={`rv-tcol ${k === 0 ? 'own' : 'opp'}${view.verdict && win === s ? ' winner' : ''}`} data-testid={`total-${k === 0 ? 'own' : 'opp'}`}>
            <span className="rv-tname">{names[s]}</span>
            <b className="rv-tnum">{view.roll[s]}</b>
          </div>
        ))}
      </div>
      <div className={`rv-verdict${view.verdict ? ' on' : ''}`} data-testid="verdict">
        <span>{text}</span>
        {view.verdict && win !== 'tie' && margin > 0 && <small>{fmt2(UK2.results2Margin, { n: margin })}</small>}
        {view.verdict && win !== 'tie' && margin === 0 && <small>{UK2.results2TieBreak}</small>}
      </div>
    </div>
  );
}
