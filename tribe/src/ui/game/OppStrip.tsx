// The opponent's fire in one line: how many of each craft, how many jobs done (docs/PLAN.md 4.3).
import type { ReactElement } from 'react';
import { CraftChip, Icon } from '../../art/theme';
import { fmt, UK } from '../../content/theme/uk';
import { countRoles } from '../../engine/rules';
import { ROLES, type Camp, type Role } from '../../shared/types';

export function OppStrip({ camp, name, bump, onOpen }: { camp: Camp; name: string; bump: Role | null; onOpen: () => void }): ReactElement {
  const n = countRoles(camp.home);
  return (
    <button type="button" className="g-opp" data-testid="opp-strip" onClick={onOpen} aria-label={fmt(UK.oppAria, { name })}>
      <span className={'g-opp-name' + ([...name].length > 8 ? ' long' : '')}>{name}</span>
      {ROLES.map((r) => (
        <span key={r} className={'g-oc' + (n[r] ? '' : ' zero')} data-testid={`opp-${r}`}>
          <CraftChip role={r} size={20} />
          <b key={n[r]} className={bump === r ? 'g-bump-late' : undefined}>{n[r]}</b>
        </span>
      ))}
      <span className="g-oc g-oc-done" aria-label={fmt(UK.oppDoneAria, { n: camp.done.length })}>
        <Icon name="spark" size={14} color="var(--ember)" /><b>{camp.done.length}</b>
      </span>
    </button>
  );
}
