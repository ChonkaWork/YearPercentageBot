// The night track (docs/PLAN.md 3.3): one SVG with 41 ticks, bells above the line, bonus patches on it, a rooster at the end, my hat above, theirs below.
import type { ReactElement } from 'react';
import { RULES } from '../../content/pieces';
import { fmt, NOUNS, plural, UK } from '../../content/uk';
import type { MovePreview } from '../../engine/preview';
import type { GameView } from '../../shared/types';
import { Bell, Hat, Rooster } from './Icons';

const W = 344, H = 38, X0 = 10, STEP = 7.9, LY = 22;
const xAt = (p: number): number => X0 + p * STEP;

export function Track({ v, preview }: { v: GameView; preview: MovePreview | null }): ReactElement {
  const me = v.players[v.you];
  const other = v.players[v.you === 0 ? 1 : 0];
  const crossed = (x: number): boolean => !!preview && preview.from < x && x <= preview.to;
  const nextBell = RULES.bells.find((b) => b > me.pos);
  const nextLatka = v.latky.find((b) => b > me.pos);
  const text = [
    nextBell === undefined ? UK.trackNoBells : fmt(UK.trackNextBell, { steps: plural(nextBell - me.pos, NOUNS.step) }),
    nextLatka === undefined ? UK.trackNoLatky : fmt(UK.trackNextLatka, { steps: plural(nextLatka - me.pos, NOUNS.step) }),
  ].join(' · ');

  return (
    <div className="track" data-testid="track" data-me={me.pos} data-other={other.pos}>
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label={fmt(UK.trackAria, { me: me.pos, end: RULES.end, other: other.pos })} focusable="false">
        <path d={`M${X0} ${LY}H${xAt(RULES.end)}`} className="track-line" />
        {Array.from({ length: RULES.end + 1 }, (_, p) => <path key={p} d={`M${xAt(p)} ${LY - (p % 5 === 0 ? 3.5 : 2)}V${LY + (p % 5 === 0 ? 3.5 : 2)}`} className="track-tick" />)}
        {RULES.bells.map((b) => (
          <g key={b} transform={`translate(${xAt(b) - 5.5} 0)`} className={'track-bell' + (crossed(b) ? ' pulse' : '') + (b <= me.pos ? ' rung' : '')} data-bell={b}><Bell size={11} /></g>
        ))}
        {v.latky.map((b) => (
          <rect key={b} x={xAt(b) - 3.5} y={LY - 3.5} width="7" height="7" rx="1.4" className={'track-latka' + (crossed(b) ? ' pulse' : '')} data-latka={b} />
        ))}
        <g transform={`translate(${xAt(RULES.end) + 3} ${LY - 4})`} className="track-rooster"><Rooster size={15} /></g>
        {preview && preview.to !== me.pos ? (
          <g className="track-ghost" style={{ transform: `translate(${xAt(preview.to)}px, 0)` }} data-testid="track-ghost"><g transform="translate(-6 9)"><Hat size={12} /></g></g>
        ) : null}
        <g className="tok tok-me" style={{ transform: `translate(${xAt(me.pos)}px, 0)` }} data-testid="tok-me"><g transform="translate(-6 9)"><Hat size={12} /></g></g>
        <g className="tok tok-other" style={{ transform: `translate(${xAt(other.pos)}px, 0)` }} data-testid="tok-other"><g transform="translate(-6 24.5)"><Hat size={12} /></g></g>
      </svg>
      <p className="track-text" data-testid="track-text">{text}</p>
    </div>
  );
}
