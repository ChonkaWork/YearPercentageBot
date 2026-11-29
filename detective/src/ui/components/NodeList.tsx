// The investigation list: nodes of my role grouped by place; available first, then opened.
import { useEffect } from 'react';
import type { ReactElement } from 'react';
import { UK } from '../../content/uk';
import { costText } from '../../game/format';
import { send } from '../../game/sessionHost';
import type { GameView } from '../../shared/types';
import { useApp } from '../../state/store';
import { IconChevron, IconLock, IconPin } from './Icons';

const SEEN_DWELL_MS = 1500;

/** Sends `seen` for a fresh node once it has been on screen for 1.5 s (PLAN 3.3). */
function useSeenWhenVisible(view: GameView, active: boolean): void {
  const freshKey = view.available.filter((n) => n.fresh).map((n) => n.id).join(',');
  useEffect(() => {
    if (!active || !freshKey) return;
    const timers = new Map<string, ReturnType<typeof setTimeout>>();
    const io = typeof IntersectionObserver === 'undefined' ? null : new IntersectionObserver((entries) => {
      for (const e of entries) {
        const id = (e.target as HTMLElement).dataset.nodeId ?? '';
        const t = timers.get(id);
        if (e.isIntersecting && !t) timers.set(id, setTimeout(() => send({ t: 'seen', node: id }), SEEN_DWELL_MS));
        else if (!e.isIntersecting && t) { clearTimeout(t); timers.delete(id); }
      }
    }, { threshold: 0.6 });
    const els = Array.from(document.querySelectorAll<HTMLElement>('[data-fresh="1"]'));
    if (io) els.forEach((el) => io.observe(el));
    else els.forEach((el) => timers.set(el.dataset.nodeId ?? '', setTimeout(() => send({ t: 'seen', node: el.dataset.nodeId ?? '' }), SEEN_DWELL_MS)));
    return () => { io?.disconnect(); timers.forEach(clearTimeout); };
  }, [active, freshKey]);
}

export function NodeList({ view, active = true }: { view: GameView; active?: boolean }): ReactElement {
  const openSheet = useApp((s) => s.openSheet);
  useSeenWhenVisible(view, active && view.phase === 'play');
  const groups = view.places
    .map((p) => ({
      place: p,
      avail: view.available.filter((n) => n.place === p.id),
      done: view.opened.filter((n) => n.place === p.id),
    }))
    .filter((g) => g.avail.length + g.done.length > 0);
  return (
    <>
      {view.available.length === 0 ? <div className="empty" data-testid="list-empty">{UK.emptyAvailable}</div> : null}
      {groups.map((g) => (
        <section key={g.place.id} data-testid={`place-${g.place.id}`}>
          <h3 className="place">{g.place.name}</h3>
          <div className="nodes">
            {g.avail.map((n) => (
              <button type="button" key={n.id} className="row node" data-testid={`node-${n.id}`} data-node-id={n.id} data-fresh={n.fresh ? '1' : '0'}
                data-state="available" onClick={() => openSheet(n.id)}>
                <span className="grow t">{n.title}</span>
                {n.fresh ? <span className="badge">{UK.badgeNew}</span> : null}
                {n.lock ? <IconLock /> : null}
                <span className="meta">{costText(n.cost)}</span>
                <IconChevron />
              </button>
            ))}
            {g.done.map((n) => (
              <button type="button" key={n.id} className="row node opened" data-testid={`node-${n.id}`} data-node-id={n.id} data-state="opened" onClick={() => openSheet(n.id)}>
                <span className="grow t">{n.title}</span>
                {n.pinned ? <span aria-label={UK.pinnedNote} title={UK.pinnedNote}><IconPin /></span> : null}
              </button>
            ))}
          </div>
        </section>
      ))}
    </>
  );
}
