import { useEffect, useState } from 'react';
import { HINTS, type HintDef } from '../../content/hints';
import { useGame } from '../../state/store';

const SHOW_DELAY_MS = 600;

function useModalOpen(): boolean {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const check = () => setOpen(!!document.querySelector('.modal-backdrop, .vial-target'));
    check();
    const obs = new MutationObserver(check);
    obs.observe(document.body, { childList: true, subtree: true });
    return () => obs.disconnect();
  }, []);
  return open;
}

/** Pulsing ring around the anchored element; silently absent when it does not exist. */
function AnchorRing({ selector }: { selector: string }) {
  const [rect, setRect] = useState<{ x: number; y: number; w: number; h: number } | null>(null);
  useEffect(() => {
    const measure = () => {
      const r = document.querySelector(selector)?.getBoundingClientRect();
      if (!r || r.width < 2 || r.height < 2) return setRect((p) => (p ? null : p));
      setRect((p) => (p && p.x === r.left && p.y === r.top && p.w === r.width && p.h === r.height ? p : { x: r.left, y: r.top, w: r.width, h: r.height }));
    };
    measure();
    const t = window.setInterval(measure, 250);
    window.addEventListener('resize', measure);
    return () => {
      window.clearInterval(t);
      window.removeEventListener('resize', measure);
    };
  }, [selector]);
  if (!rect) return null;
  return <div className="hint-ring" style={{ left: rect.x - 6, top: rect.y - 6, width: rect.w + 12, height: rect.h + 12 }} aria-hidden />;
}

/** Contextual first-run tips: one at a time, non-modal, never during the enemy phase. */
export function HintLayer() {
  const screen = useGame((s) => s.screen);
  const run = useGame((s) => s.run);
  const profile = useGame((s) => s.profile);
  const enabled = useGame((s) => s.settings.hints);
  const enemyPhaseRunning = useGame((s) => s.enemyPhaseRunning);
  const markHintSeen = useGame((s) => s.markHintSeen);
  const updateSettings = useGame((s) => s.updateSettings);
  const modalOpen = useModalOpen();
  const [shownId, setShownId] = useState<string | null>(null);

  const combat = screen === 'run' && run?.room === 'combat' ? run.combat : null;
  const blocked = modalOpen || enemyPhaseRunning || (!!combat && (combat.phase !== 'player' || !!combat.pending || !!combat.resolving));
  const candidate: HintDef | null =
    enabled && !blocked && screen !== 'settings'
      ? (HINTS.find((h) => !profile.seenHints.includes(h.id) && h.when({ screen, run, profile })) ?? null)
      : null;
  const candidateId = candidate?.id ?? null;

  useEffect(() => {
    if (!candidateId) {
      setShownId(null);
      return;
    }
    const t = window.setTimeout(() => setShownId(candidateId), SHOW_DELAY_MS);
    return () => window.clearTimeout(t);
  }, [candidateId]);

  if (!candidate || shownId !== candidate.id) return null;
  const where = combat ? 'combat' : screen === 'heroSelect' ? 'hero' : 'plain';
  return (
    <div className="hint-layer" data-where={where}>
      {candidate.anchor && <AnchorRing selector={candidate.anchor} />}
      <aside className="hint-card" role="note" data-testid="hint-card" data-hint={candidate.id} key={candidate.id}>
        <h3 className="hint-card__title">{candidate.title}</h3>
        <p className="hint-card__text">{candidate.text}</p>
        <div className="hint-card__actions">
          <button className="hint-card__off" onClick={() => updateSettings({ hints: false })} data-testid="hint-off">
            Turn off tips
          </button>
          <button className="btn btn--small btn--primary" onClick={() => markHintSeen(candidate.id)} data-testid="hint-dismiss">
            Got it
          </button>
        </div>
      </aside>
    </div>
  );
}
