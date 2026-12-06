// The bottom tab bar (docs/PLAN.md 3.3): four tabs, a «нове» dot on the ones that changed while I was elsewhere.
import type { ReactElement } from 'react';
import { UK } from '../../content/uk';
import { useApp, type Tab } from '../../state/store';
import { TabIcon } from './TabIcons';

const TABS: { id: Tab; label: string }[] = [
  { id: 'scene', label: UK.tabScene }, { id: 'clock', label: UK.tabClock }, { id: 'papers', label: UK.tabPapers }, { id: 'notebook', label: UK.tabNotebook },
];

export function TabBar(): ReactElement {
  const tab = useApp((s) => s.tab);
  const setTab = useApp((s) => s.setTab);
  const dots = useApp((s) => s.dots);
  return (
    <nav className="tabbar" aria-label="tabs">
      {TABS.map((t) => {
        const dot = t.id !== 'scene' && dots[t.id];
        return (
          <button key={t.id} type="button" className={'tab' + (tab === t.id ? ' on' : '')} data-testid={`tab-${t.id}`} aria-current={tab === t.id ? 'page' : undefined} onClick={() => setTab(t.id)}>
            <span className="tab-ico"><TabIcon tab={t.id} />{dot ? <i className="dot" data-testid={`dot-${t.id}`} aria-label={UK.spotNew} /> : null}</span>
            <span className="tab-label">{t.label}</span>
          </button>
        );
      })}
    </nav>
  );
}
