// The quest strip (PLAN-V2 7.2): three chips with an icon, 0-3 progress dots (my board only) and rosettes showing who has the
// quest (gold = first, silver = second). A tap opens the quest sheet. No score numbers anywhere in the strip.
import { UK2 } from '../../content2/uk2';
import type { QuestId } from '../../shared/types2';

export type QuestRank = 'first' | 'second';
type Done = Partial<Record<QuestId, number>>;

/** Gold for the earlier round (or the same round), silver for the later one; null when the seat does not have the quest. */
export function questRank(id: QuestId, mine: Done, theirs: Done, who: 'mine' | 'theirs'): QuestRank | null {
  const a = who === 'mine' ? mine[id] : theirs[id];
  const b = who === 'mine' ? theirs[id] : mine[id];
  if (a === undefined) return null;
  return b !== undefined && b < a ? 'second' : 'first';
}

/** 0..3 filled dots for a progress value in [0, 1]. */
export const progressDots = (p: number): number => (p >= 1 ? 3 : Math.max(0, Math.min(3, Math.floor(p * 3.4))));

const stroke = { fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;

/** One small code-drawn icon per quest. */
export function QuestIcon({ id }: { id: QuestId }) {
  let inner;
  switch (id) {
    case 'express': inner = <g><path d="M3 9h18M3 15h18" {...stroke} /><path d="M6 6v12M10 6v12M14 6v12M18 6v12" {...stroke} strokeWidth={1.2} opacity={0.7} /></g>; break;
    case 'nightBus': inner = <g><path d="M3 18L21 6" {...stroke} strokeWidth={5} opacity={0.35} /><rect x={5} y={7} width={14} height={9} rx={2.4} {...stroke} /><path d="M5 11h14" {...stroke} strokeWidth={1.4} /><circle cx={8.5} cy={17.5} r={1.4} fill="currentColor" /><circle cx={15.5} cy={17.5} r={1.4} fill="currentColor" /></g>; break;
    case 'crossTown': inner = <g><path d="M3 8h8M13 16h8" {...stroke} /><path d="M11 8l2 8" {...stroke} strokeDasharray="1 3" /><circle cx={12} cy={12} r={2.4} {...stroke} /></g>; break;
    case 'fiveStops': inner = <g>{[4, 8.5, 12, 15.5, 20].map((x, i) => <circle key={x} cx={x} cy={i % 2 ? 15 : 9} r={2} {...stroke} />)}<path d="M4 9L8.5 15L12 9L15.5 15L20 9" {...stroke} strokeWidth={1.2} opacity={0.7} /></g>; break;
    case 'fourSides': inner = <g><circle cx={12} cy={12} r={3.2} {...stroke} /><path d="M12 3v4M12 17v4M3 12h4M17 12h4" {...stroke} /></g>; break;
    case 'heart': inner = <g><path d="M5 20V10l3-3 2 2 2-4 2 4 2-2 3 3v10z" {...stroke} /><rect x={10.5} y={13} width={3} height={7} {...stroke} strokeWidth={1.4} /></g>; break;
    case 'threeTransfers': inner = <g>{[6, 12, 18].map((x) => <g key={x}><rect x={x - 2.4} y={8} width={4.8} height={8} rx={1.4} {...stroke} /><path d={`M${x} 17.5v2.5`} {...stroke} /></g>)}</g>; break;
    case 'ring': inner = <g><path d="M19 12a7 7 0 1 1-2.2-5.1" {...stroke} /><path d="M19 4v4h-4" {...stroke} /></g>; break;
    case 'tidy': inner = <path d="M5 12.5l4.5 4.5L19 7" {...stroke} strokeWidth={2.8} />; break;
    default: inner = <g><path d="M3 9h10M3 15h10" {...stroke} /><path d="M14 18l7-12" {...stroke} strokeWidth={4} opacity={0.4} /><path d="M14 9h7M14 15h7" {...stroke} strokeWidth={1.6} /></g>;
  }
  return <svg viewBox="0 0 24 24" aria-hidden="true" className="qicon">{inner}</svg>;
}

/** A small rosette: gold or silver centre; blue ribbons for me, red for the opponent. */
export function Rosette2({ rank, mine }: { rank: QuestRank; mine: boolean }) {
  const centre = rank === 'first' ? '#e9b44c' : '#c9d0e6';
  const inner = rank === 'first' ? '#fff1c2' : '#f2f4fb';
  return (
    <svg className={`rosette2 ${rank}`} viewBox="0 0 24 24" aria-hidden="true" data-rank={rank}>
      <path d="M8 14l-3 8 5-2 2 3 2-9z M16 14l3 8-5-2-2 3-2-9z" fill={mine ? '#3a62c8' : '#b8483a'} stroke="#10142a" strokeWidth={1} strokeLinejoin="round" />
      <circle cx={12} cy={9} r={7} fill={centre} stroke="#10142a" strokeWidth={1.2} />
      <circle cx={12} cy={9} r={3.4} fill={inner} stroke="#10142a" strokeWidth={1} />
    </svg>
  );
}

export interface QuestStripProps {
  quests: readonly QuestId[];
  /** Progress of each quest on my board, 0..1. */
  progress: Record<QuestId, number>;
  mine: Done;
  theirs: Done;
  /** A quest whose rosette is flipping in right now. */
  flip?: Partial<Record<QuestId, boolean>>;
  onOpen(id: QuestId): void;
}

export function QuestStrip({ quests, progress, mine, theirs, flip, onOpen }: QuestStripProps) {
  return (
    <div className="quests2" data-testid="quest-strip">
      {quests.map((id) => {
        const rm = questRank(id, mine, theirs, 'mine');
        const ro = questRank(id, mine, theirs, 'theirs');
        const dots = progressDots(progress[id] ?? 0);
        return (
          <button
            key={id} type="button" data-testid={`quest-${id}`} data-mine={rm ?? ''} data-theirs={ro ?? ''}
            className={`qchip${rm ? ' has' : ''}${flip?.[id] ? ' flip' : ''}`} onClick={() => onOpen(id)} aria-label={UK2.questTitle[id]}
          >
            <QuestIcon id={id} />
            <span className="qttl">{UK2.questTitle[id]}</span>
            {!rm && <span className="qpips" aria-hidden="true">{[0, 1, 2].map((i) => <i key={i} className={i < dots ? 'on' : ''} />)}</span>}
            <span className="qros">
              {rm && <Rosette2 rank={rm} mine />}
              {ro && <Rosette2 rank={ro} mine={false} />}
            </span>
          </button>
        );
      })}
    </div>
  );
}
