// Is this object a game the engine could have produced? Used before a saved game is trusted:
// by the hub's store (server/store.ts) and by the local session (docs/PLAN.md 7). Never throws.
import { COLORS, type Color, type GameState, type Rules } from '../shared/types.ts';
import { tileCensus } from './engine.ts';
import { viewFor } from './view.ts';

export function plausibleGame(rules: Rules, g: unknown): g is GameState {
  try {
    const s = g as GameState;
    if (typeof s !== 'object' || s === null || s.v !== 1) return false;
    if (s.phase !== 'draft' && s.phase !== 'wall' && s.phase !== 'done') return false;
    if (typeof s.free !== 'boolean' || !Number.isInteger(s.round) || s.round < 1) return false;
    for (const n of [s.seed, s.rs, s.game, s.seq, s.startedAt]) if (typeof n !== 'number' || !Number.isFinite(n)) return false;
    const seat = (x: unknown): boolean => x === 0 || x === 1;
    if (!seat(s.first) || !seat(s.turn) || !seat(s.opener)) return false;
    if (s.rooster !== 'center' && !seat(s.rooster)) return false;
    const kind = (x: unknown): x is Color => COLORS.includes(x as Color);
    if (!Array.isArray(s.bag) || !s.bag.every(kind)) return false;
    if (!Array.isArray(s.trays) || s.trays.length !== rules.trays) return false;
    for (const t of s.trays) if (!Array.isArray(t) || t.length > rules.perTray || !t.every(kind)) return false;
    for (const k of COLORS) for (const c of [s.box, s.center]) if (!Number.isInteger(c[k]) || c[k] < 0) return false;
    if (!Array.isArray(s.players) || s.players.length !== 2) return false;
    for (const p of s.players) {
      if (!Number.isInteger(p.score) || p.score < 0 || !Number.isInteger(p.gained) || !Number.isInteger(p.lost)) return false;
      if (!Array.isArray(p.shelves) || p.shelves.length !== rules.shelves.length) return false;
      for (let i = 0; i < p.shelves.length; i++) {
        const sh = p.shelves[i];
        if (!Number.isInteger(sh.n) || sh.n < 0 || sh.n > rules.shelves[i]) return false;
        if ((sh.n === 0) !== (sh.color === null)) return false;
        if (sh.color !== null && (!kind(sh.color) || p.wall[i].includes(sh.color))) return false;
      }
      if (!Array.isArray(p.wall) || p.wall.length !== 5) return false;
      for (let r = 0; r < 5; r++) {
        if (!Array.isArray(p.wall[r]) || p.wall[r].length !== 5) return false;
        for (let c = 0; c < 5; c++) {
          const t = p.wall[r][c];
          if (t === null) continue;
          if (!kind(t)) return false;
          if (!s.free && rules.layout[r][c] !== t) return false;
          for (let q = 0; q < 5; q++) if ((q !== c && p.wall[r][q] === t) || (q !== r && p.wall[q][c] === t)) return false;
        }
      }
      if (!Array.isArray(p.floor) || p.floor.length > rules.floor.length) return false;
      for (const it of p.floor) if (it !== 'rooster' && !kind(it)) return false;
    }
    const roosters = s.players[0].floor.filter((x) => x === 'rooster').length + s.players[1].floor.filter((x) => x === 'rooster').length;
    if (roosters > 1 || (roosters === 1 && s.rooster === 'center')) return false;
    const census = tileCensus(s);
    for (const k of COLORS) if (census[k] !== rules.perColor) return false;
    if (!Array.isArray(s.log) || !Array.isArray(s.again) || s.again.length !== 2) return false;
    viewFor(rules, s, 0); viewFor(rules, s, 1);
    return true;
  } catch {
    return false;
  }
}
