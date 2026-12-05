// The four dice of a round: three identical route dice (a face of rail or road: straight, curve or three-way; silver ink for rail,
// amber ink for road) and the special die (violet with gold ink: station, curve station or overpass). Tumble animation, used
// (dimmed with a tick) and dead (a small cross: no legal action) states. Test ids `die2-0`..`die2-3`.
import type { PointerEvent as RPE } from 'react';
import { UK2 } from '../../content2/uk2';
import { kindsForDie2 } from '../../engine2/legal';
import type { Dice2 as DiceFaces, DieIndex } from '../../shared/types2';
import { Glyph2 } from '../board/Glyph2';

export interface DiceRow2Props {
  dice: DiceFaces;
  /** Length 4: dice already used this round. */
  used: boolean[];
  /** Length 4: dice with no legal action (shown with a cross). */
  dead: boolean[];
  selected: number | null;
  /** A new key replays the tumble. */
  tumbleKey: string;
  tumble: boolean;
  hidden?: boolean;
  onSelect(i: 0 | 1 | 2 | 3): void;
  onDown?(i: 0 | 1 | 2 | 3, e: RPE): void;
}

const Tick = () => <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>;
const Cross = () => <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>;

/** The face of a die as SVG on a 100x100 tile. */
export function DieFace({ die, dice }: { die: DieIndex; dice: DiceFaces }) {
  const kind = kindsForDie2(dice, die)[0];
  const bg = die === 3 ? '#3a2478' : die >= 6 ? '#2a6aa8' : die >= 4 ? '#1c4673' : '#1f2750';
  return (
    <svg className="face2" viewBox="0 0 100 100" aria-hidden="true">
      <Glyph2 kind={kind} rot={kind === 'stC' ? 1 : 0} flip={false} tone="die" bg={bg} />
    </svg>
  );
}

const dieClass = (dice: DiceFaces, i: 0 | 1 | 2 | 3): string => (i === 3 ? 'magic' : dice.routes[i].startsWith('rail') ? 'rail' : 'road');

export function DiceRow2({ dice, used, dead, selected, tumbleKey, tumble, hidden, onSelect, onDown }: DiceRow2Props) {
  return (
    <div className="dice2" data-testid="dice2">
      {([0, 1, 2, 3] as const).map((i) => {
        const kind = kindsForDie2(dice, i)[0];
        return (
          <button
            key={i}
            type="button"
            className={`die2 ${dieClass(dice, i)}${selected === i ? ' sel' : ''}${used[i] ? ' used' : ''}${dead[i] && !used[i] ? ' dead' : ''}${hidden ? ' hidden' : ''}`}
            data-testid={`die2-${i}`}
            data-face={kind}
            data-used={used[i] ? '1' : '0'}
            data-dead={dead[i] && !used[i] ? '1' : '0'}
            aria-label={`${i === 3 ? UK2.dieSpecial : UK2.dieRoute}: ${UK2.kind[kind]}`}
            aria-pressed={selected === i}
            onClick={() => onSelect(i)}
            onPointerDown={onDown ? (e) => onDown(i, e) : undefined}
          >
            <span key={tumbleKey} className={`cube2${tumble ? ' tumble' : ''}`} style={{ animationDelay: `${i * 80}ms` }}>
              <DieFace die={i} dice={dice} />
            </span>
            {used[i] && <span className="tick2"><Tick /></span>}
            {dead[i] && !used[i] && <span className="dead2"><Cross /></span>}
          </button>
        );
      })}
    </div>
  );
}

export interface ExpDice2Props {
  dice: DiceFaces;
  /** Length 8: dice already used this round (only 4..7 are read). */
  used: boolean[];
  /** Length 8: dice with no legal action. */
  dead: boolean[];
  selected: number | null;
  tumbleKey: string;
  tumble: boolean;
  hidden?: boolean;
  onSelect(i: DieIndex): void;
  onDown?(i: DieIndex, e: RPE): void;
}

/**
 * The expansion dice (river dice 4 and 5, lake dice 6 and 7): drawn by the same rules as the route dice except that each may be
 * skipped, so they sit in a row of their own, in water blue with a dashed edge, under the label «можна пропустити».
 */
export function ExpDice2({ dice, used, dead, selected, tumbleKey, tumble, hidden, onSelect, onDown }: ExpDice2Props) {
  const groups: { id: 'river' | 'lake'; ids: DieIndex[] }[] = [];
  if (dice.rivers) groups.push({ id: 'river', ids: [4, 5] });
  if (dice.lakes) groups.push({ id: 'lake', ids: [6, 7] });
  if (groups.length === 0) return null;
  return (
    <div className="dice2-exp" data-testid="dice2-exp">
      <div className="dice2 exp">
        {groups.map((gr) => (
          <div className="exp-group" key={gr.id}>
            {gr.ids.map((i) => {
              const kind = kindsForDie2(dice, i)[0];
              const isDead = dead[i] && !used[i];
              return (
                <button
                  key={i}
                  type="button"
                  className={`die2 exp ${gr.id}${selected === i ? ' sel' : ''}${used[i] ? ' used' : ''}${isDead ? ' dead' : ''}${hidden ? ' hidden' : ''}`}
                  data-testid={`die2-${i}`}
                  data-face={kind}
                  data-used={used[i] ? '1' : '0'}
                  data-dead={isDead ? '1' : '0'}
                  aria-label={`${gr.id === 'river' ? UK2.dieRiver : UK2.dieLake}: ${UK2.kind[kind]}. ${UK2.diceOptional}`}
                  aria-pressed={selected === i}
                  onClick={() => onSelect(i)}
                  onPointerDown={onDown ? (e) => onDown(i, e) : undefined}
                >
                  <span key={tumbleKey} className={`cube2${tumble ? ' tumble' : ''}`} style={{ animationDelay: `${(i - 2) * 80}ms` }}>
                    <DieFace die={i} dice={dice} />
                  </span>
                  {used[i] && <span className="tick2"><Tick /></span>}
                  {isDead && <span className="dead2"><Cross /></span>}
                </button>
              );
            })}
          </div>
        ))}
      </div>
      <div className="dice2-exp-label" data-testid="dice2-exp-label">{UK2.diceExpLabel}</div>
    </div>
  );
}
