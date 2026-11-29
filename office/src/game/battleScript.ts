// The battle log grouped into animation beats (docs/PLAN.md 4.2). Pure: no clock, no DOM.
import type { BattleEvent, BattleRecord, BUnitSnap } from '../shared/types';

export type Rows = [BUnitSnap[], BUnitSnap[]];

export interface Beat {
  kind: 'intro' | 'event' | 'ability' | 'attack' | 'deaths' | 'summon' | 'end';
  ms: number;                               // duration at speed x1
  events: BattleEvent[];                    // what plays inside this beat
  after: Rows;                              // both rows once the beat is over
}

export const BEAT_MS: Record<Beat['kind'], number> = { intro: 900, event: 1000, ability: 650, attack: 700, deaths: 450, summon: 450, end: 1200 };

const copyRows = (r: Rows): Rows => [r[0].map((u) => ({ ...u, kw: [...u.kw] })), r[1].map((u) => ({ ...u, kw: [...u.kw] }))];

/** Applies one log event to both rows and returns new rows (the input is not touched). */
export function applyEvent(rows: Rows, e: BattleEvent): Rows {
  const next = copyRows(rows);
  const find = (uid: number): BUnitSnap | undefined => next[0].find((u) => u.uid === uid) ?? next[1].find((u) => u.uid === uid);
  switch (e.t) {
    case 'hit': { const u = find(e.uid); if (u) u.hp = e.hp; break; }
    case 'stat': { const u = find(e.uid); if (u) { u.atk = e.atk; u.hp = e.hp; } break; }
    case 'kw': { const u = find(e.uid); if (u) u.kw = [...e.kw]; break; }
    case 'die': { const gone = new Set(e.uids); next[0] = next[0].filter((u) => !gone.has(u.uid)); next[1] = next[1].filter((u) => !gone.has(u.uid)); break; }
    case 'summon': { const row = next[e.seat]; row.splice(Math.max(0, Math.min(e.at, row.length)), 0, { ...e.unit, kw: [...e.unit.kw] }); break; }
    default: break;                         // event, trigger, attack, end change nothing on the rows
  }
  return next;
}

/** Groups the log into beats. `after` of the last beat equals `record.final`. */
export function battleScript(b: BattleRecord): Beat[] {
  const beats: Beat[] = [];
  beats.push({ kind: 'intro', ms: BEAT_MS.intro, events: [], after: copyRows(b.start) });

  const open = (kind: Beat['kind'], e: BattleEvent): void => {
    beats.push({ kind, ms: BEAT_MS[kind], events: [e], after: [[], []] });
  };
  for (const e of b.log) {
    const cur = beats[beats.length - 1];
    switch (e.t) {
      case 'event': open('event', e); break;
      case 'attack': open('attack', e); break;
      case 'die': open('deaths', e); break;
      case 'end': open('end', e); break;
      case 'trigger': {
        const stays = (e.why === 'hurt' || e.why === 'friendFired') && (cur.kind === 'attack' || cur.kind === 'deaths');
        if (stays) cur.events.push(e); else open('ability', e);
        break;
      }
      default:
        if (cur.kind === 'intro') open('summon', e); else cur.events.push(e);
    }
  }
  // snapshots: replay the beats in order
  let r: Rows = copyRows(b.start);
  for (const beat of beats) {
    for (const e of beat.events) r = applyEvent(r, e);
    beat.after = copyRows(r);
  }
  return beats;
}
