import { useRef, useState } from 'react';
import { HEROES } from '../../content/heroes';
import { getRelicDef } from '../../content/relics';
import { getVialDef, hasVialDef } from '../../content/vials';
import { DREAD_LEVELS } from '../../engine/dread';
import { floorNumber } from '../../engine/run';
import { useGame } from '../../state/store';
import { Button, Modal, Portrait, RelicIcon, UiIcon } from './common';

/** Seed text with a Copy button. Falls back to selecting the text when the clipboard is unavailable. */
export function SeedCopy({ seed, testId }: { seed: string; testId?: string }) {
  const [state, setState] = useState<'idle' | 'copied' | 'selected'>('idle');
  const ref = useRef<HTMLElement>(null);
  const select = () => {
    const el = ref.current;
    if (!el) return;
    const sel = window.getSelection();
    const range = document.createRange();
    range.selectNodeContents(el);
    sel?.removeAllRanges();
    sel?.addRange(range);
    setState('selected');
  };
  const copy = async () => {
    try {
      if (!navigator.clipboard?.writeText) throw new Error('no clipboard');
      await navigator.clipboard.writeText(seed);
      setState('copied');
      window.setTimeout(() => setState('idle'), 1600);
    } catch {
      select();
    }
  };
  return (
    <span className="seed-copy">
      <code ref={ref} className="seed-copy__text" data-testid={testId}>
        {seed}
      </code>
      <Button small variant="ghost" onClick={copy} title="Copy seed">
        {state === 'copied' ? 'Copied' : state === 'selected' ? 'Press Ctrl+C' : 'Copy'}
      </Button>
    </span>
  );
}

/** In-run info button and panel. */
export function RunInfoButton() {
  const run = useGame((s) => s.run);
  const [open, setOpen] = useState(false);
  if (!run) return null;
  return (
    <>
      <button className="btn btn--icon btn--ghost" onClick={() => setOpen(true)} aria-label="Run info" title="Run info" data-testid="run-info">
        <UiIcon id="flag" size={26} />
      </button>
      {open && <RunInfoPanel onClose={() => setOpen(false)} />}
    </>
  );
}

function RunInfoPanel({ onClose }: { onClose: () => void }) {
  const run = useGame((s) => s.run);
  if (!run) return null;
  const hero = HEROES[run.heroId];
  const act = run.currentNodeId && run.map.nodes[run.currentNodeId].row > run.map.wardenRow ? 'II' : 'I';
  const dread = DREAD_LEVELS.filter((d) => d.level > 0 && d.level <= run.dread);
  const s = run.stats;
  const stats: [string, number][] = [
    ['Turns taken', s.turns],
    ['Damage dealt', s.damageDealt],
    ['Damage taken', s.damageTaken],
    ['Biggest hit', s.maxHit],
    ['Enemies slain', s.enemiesKilled],
    ['Gold earned', s.goldEarned],
    ['Gold spent', s.goldSpent],
    ['Cards added', s.cardsAdded],
    ['Cards removed', s.cardsRemoved],
    ['Cards upgraded', s.cardsUpgraded],
  ];
  const vials = run.vials.filter(hasVialDef);
  return (
    <Modal title="Run Info" onClose={onClose} className="runinfo">
      <div className="runinfo__body" data-testid="run-info-panel">
        <div className="runinfo__hero">
          <div className="runinfo__portrait">
            <Portrait id={hero.portrait} />
          </div>
          <div>
            <div className="runinfo__name">{hero.name}</div>
            <div className="runinfo__meta">
              Floor {floorNumber(run)} of {run.map.finalRow + 1} &middot; Act {act}
            </div>
            <div className="runinfo__meta">
              Seed <SeedCopy seed={run.seed} testId="run-info-seed" />
            </div>
          </div>
        </div>

        <section className="runinfo__sec">
          <h3 className="runinfo__h">Dread {run.dread}</h3>
          {dread.length === 0 ? (
            <p className="runinfo__empty">No hardships. The Known Road.</p>
          ) : (
            <ul className="runinfo__list">
              {dread.map((d) => (
                <li key={d.level}>
                  <b>{d.name}</b>
                  <span>{d.text}</span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="runinfo__sec">
          <h3 className="runinfo__h">Relics</h3>
          <ul className="runinfo__list">
            {run.relics.map((id) => {
              const def = getRelicDef(id);
              return (
                <li key={id} className="runinfo__relic">
                  <RelicIcon id={id} size={36} />
                  <div>
                    <b>{def.name}</b>
                    <span>{def.description}</span>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>

        <section className="runinfo__sec">
          <h3 className="runinfo__h">
            Vials {vials.length}/{run.vialSlots}
          </h3>
          {vials.length === 0 ? (
            <p className="runinfo__empty">The belt is empty.</p>
          ) : (
            <ul className="runinfo__list">
              {vials.map((id, i) => {
                const def = getVialDef(id);
                return (
                  <li key={`${id}-${i}`}>
                    <b>{def.name}</b>
                    <span>{def.description}</span>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section className="runinfo__sec">
          <h3 className="runinfo__h">This Journey</h3>
          <div className="runinfo__stats">
            {stats.map(([k, v]) => (
              <div key={k} className="end__stat">
                <span>{k}</span>
                <b>{v}</b>
              </div>
            ))}
          </div>
        </section>
      </div>
    </Modal>
  );
}
