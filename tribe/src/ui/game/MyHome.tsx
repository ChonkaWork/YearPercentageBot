// My fire: five craft cells with the count and «до N». A tap calls the craft, a long press tells about it (docs/PLAN.md 4.3).
// While a cake is taken, the lure panel stands in its place (5.2).
import { useRef, type ReactElement } from 'react';
import { CraftCell, CraftChip, PersonCard } from '../../art/theme';
import { RULES } from '../../content/cards';
import { cardName, fmt, UK } from '../../content/theme/uk';
import { ROLE_UK } from '../../content/theme/names';
import { callMax, countRoles, whoIsLured } from '../../engine/rules';
import { ZONE } from '../../game/layout';
import { ROLES, type CardId, type Role } from '../../shared/types';

const LONG_MS = 450;

function Cell({ role, home, count, width, bright, crew, bump, onTap, onLong }: {
  role: Role; home: CardId[]; count: number; width: number; bright: boolean; crew: boolean; bump: boolean; onTap: () => void; onLong: () => void;
}): ReactElement {
  const hold = useRef<{ timer: ReturnType<typeof setTimeout>; x: number; y: number } | null>(null);
  const long = useRef(false);
  const stop = (): void => { if (hold.current) clearTimeout(hold.current.timer); hold.current = null; };
  const max = callMax(RULES, home, role);
  return (
    <button type="button" className={'g-cell' + (crew ? ' crew' : '') + (bump ? ' g-bump-late' : '')} data-testid={`home-${role}`}
      style={{ width, height: ZONE.home }} aria-label={fmt(UK.homeAria, { role: ROLE_UK[role].many, n: count, max })}
      onPointerDown={(e) => { long.current = false; stop(); hold.current = { x: e.clientX, y: e.clientY, timer: setTimeout(() => { long.current = true; onLong(); }, LONG_MS) }; }}
      onPointerMove={(e) => { if (hold.current && Math.hypot(e.clientX - hold.current.x, e.clientY - hold.current.y) > 12) stop(); }}
      onPointerUp={stop} onPointerCancel={stop} onPointerLeave={stop}
      onClick={() => { stop(); if (long.current) { long.current = false; return; } onTap(); }}>
      <CraftCell role={role} count={count} upTo={max} width={width} height={ZONE.home} bright={bright} />
    </button>
  );
}

export function MyHome({ home, row, crew, width, bump, onTap, onLong }: {
  home: CardId[]; row: CardId[]; crew: Set<Role>; width: number; bump: Role | null; onTap: (r: Role) => void; onLong: (r: Role) => void;
}): ReactElement {
  const n = countRoles(home);
  const onPath = countRoles(row);
  return (
    <div className="g-home" data-testid="my-home">
      {ROLES.map((r) => <Cell key={`${r}-${n[r]}`} role={r} home={home} count={n[r]} width={width} bright={onPath[r] > 0} crew={crew.has(r)} bump={bump === r} onTap={() => onTap(r)} onLong={() => onLong(r)} />)}
    </div>
  );
}

export function LurePanel({ theirs, chosen, onTap }: { theirs: CardId[]; chosen: Role | null; onTap: (r: Role) => void }): ReactElement {
  return (
    <div className="g-home g-lure" data-testid="lure-panel">
      {ROLES.map((r) => {
        const guest = whoIsLured(theirs, r);
        if (!guest) return null;
        return (
          <button key={r} type="button" className={'g-guest' + (chosen === r ? ' on' : '')} data-testid={`lure-${r}`} aria-pressed={chosen === r}
            aria-label={fmt(UK.cardAria, { name: cardName(guest), role: ROLE_UK[r].one })} onClick={() => onTap(r)}>
            <PersonCard id={guest} width={42} height={50} />
            <CraftChip role={r} size={16} />
          </button>
        );
      })}
    </div>
  );
}
