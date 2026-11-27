import { useState } from 'react';
import { getCardDef, hasCardDef } from '../../content/cards';
import { getEncounter } from '../../content/enemies';
import { HEROES, HERO_LIST } from '../../content/heroes';
import { RELIC_DEFS } from '../../content/relics';
import type { RunSummary } from '../../engine/types';
import { useGame } from '../../state/store';
import { Backdrop } from '../components/Atmosphere';
import { Button, Portrait, RelicIcon, RelicTip, Tip } from '../components/common';
import { SeedCopy } from '../components/RunInfo';

function formatDuration(ms: number): string {
  const total = Math.max(1, Math.round(ms / 60000));
  if (total < 60) return `${total} min`;
  return `${Math.floor(total / 60)} h ${total % 60} min`;
}

function bossName(id: string): string {
  try {
    return getEncounter(id).name;
  } catch {
    return id;
  }
}

function summaryTitle(r: RunSummary): string {
  return r.victory ? 'Victory' : `Fell on floor ${r.floor}${r.killedBy ? ` to ${r.killedBy}` : ''}`;
}

export function ChronicleScreen() {
  const g = useGame();
  const p = g.profile;
  const [open, setOpen] = useState<number | null>(null);
  const history = p.history ?? [];
  const winRate = p.runs > 0 ? Math.round((p.wins / p.runs) * 100) : 0;
  const bosses = Object.entries(p.bossKills ?? {}).filter(([, n]) => n > 0);
  const totals: [string, string | number][] = [
    ['Runs', p.runs],
    ['Victories', p.wins],
    ['Win rate', `${winRate}%`],
    ['Deepest floor', p.bestFloor],
    ['Wardens slain', p.wardenKills],
  ];
  return (
    <div className="screen chronicle" data-testid="chronicle-screen">
      <Backdrop id="menu" dim />
      <header className="screen-head">
        <Button variant="ghost" small onClick={() => g.go('menu')}>
          ◂ Back
        </Button>
        <h1 className="title">Chronicle</h1>
        <span />
      </header>
      <div className="chronicle__scroll">
        <div className="chronicle__body">
          <section className="panel chronicle__lifetime" data-testid="chronicle-lifetime">
            <div className="chronicle__totals">
              {totals.map(([k, v]) => (
                <div key={k} className="chronicle__total">
                  <b>{v}</b>
                  <span>{k}</span>
                </div>
              ))}
            </div>
            <div className="chronicle__heroes">
              {HERO_LIST.filter((h) => p.unlockedHeroes.includes(h.id)).map((h) => (
                <div key={h.id} className="chronicle__hero">
                  <div className="chronicle__hero-art">
                    <Portrait id={h.portrait} />
                  </div>
                  <div>
                    <div className="chronicle__hero-name">{h.name}</div>
                    <div className="chronicle__hero-meta">
                      Wins {p.heroWins?.[h.id] ?? 0} &middot; Dread unlocked {p.maxDread?.[h.id] ?? 0}
                    </div>
                  </div>
                </div>
              ))}
            </div>
            {bosses.length > 0 && (
              <div className="chronicle__bosses">
                <span className="chronicle__label">Wardens felled</span>
                {bosses.map(([id, n]) => (
                  <span key={id} className="chronicle__boss">
                    {bossName(id)} <b>&times;{n}</b>
                  </span>
                ))}
              </div>
            )}
          </section>

          <h2 className="chronicle__sub">Past journeys</h2>
          {history.length === 0 ? (
            <div className="panel chronicle__empty" data-testid="chronicle-empty">
              No journeys recorded yet. The ash is patient.
            </div>
          ) : (
            <ul className="chronicle__list">
              {history.map((r, i) => (
                <HistoryRow key={`${r.date}-${i}`} r={r} open={open === i} onToggle={() => setOpen(open === i ? null : i)} />
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}

function HistoryRow({ r, open, onToggle }: { r: RunSummary; open: boolean; onToggle: () => void }) {
  const hero = HEROES[r.heroId];
  if (!hero) return null;
  const relics = (r.relics ?? []).filter((id) => id in RELIC_DEFS);
  const deck = (r.deck ?? [])
    .map((raw) => {
      const upgraded = raw.endsWith('+');
      return { id: upgraded ? raw.slice(0, -1) : raw, upgraded };
    })
    .filter((c) => hasCardDef(c.id));
  const s = r.stats;
  const hasDetail = relics.length > 0 || deck.length > 0 || !!s;
  const stats: [string, number][] = s
    ? [
        ['Enemies slain', s.enemiesKilled],
        ['Damage dealt', s.damageDealt],
        ['Damage taken', s.damageTaken],
        ['Biggest hit', s.maxHit],
        ['Cards played', s.cardsPlayed],
        ['Gold earned', s.goldEarned],
        ['Vials used', s.vialsUsed ?? 0],
      ]
    : [];
  return (
    <li className={`panel history-row ${r.victory ? 'history-row--win' : 'history-row--loss'} ${open ? 'history-row--open' : ''}`} data-testid="history-row">
      <div className="history-row__head">
        <button className="history-row__toggle" onClick={onToggle} aria-expanded={open} data-testid="history-toggle">
          <span className="history-row__portrait">
            <Portrait id={hero.portrait} />
          </span>
          <span className="history-row__main">
            <span className="history-row__title">
              {summaryTitle(r)}
              {!!r.dread && r.dread > 0 && <span className="history-row__dread">Dread {r.dread}</span>}
            </span>
            <span className="history-row__meta">
              {hero.name} &middot; {new Date(r.date).toLocaleDateString()}
              {r.durationMs ? ` · ${formatDuration(r.durationMs)}` : ''}
            </span>
          </span>
          <span className="history-row__chev" aria-hidden="true">
            {open ? '▴' : '▾'}
          </span>
        </button>
        <div className="history-row__seed">
          <SeedCopy seed={r.seed} />
        </div>
      </div>
      {open && (
        <div className="history-row__detail" data-testid="history-detail">
          {!hasDetail && <p className="runinfo__empty">The details of this journey were not recorded.</p>}
          {relics.length > 0 && (
            <div className="history-row__relics">
              {relics.map((id) => (
                <Tip key={id} content={<RelicTip id={id} />} className="relic-badge">
                  <span className="relic-badge__inner" data-relic={id}>
                    <RelicIcon id={id} size={34} />
                  </span>
                </Tip>
              ))}
            </div>
          )}
          {deck.length > 0 && (
            <div className="end__deck history-row__deck">
              {deck.map((c, i) => (
                <span key={i} className={`deck-chip deck-chip--${getCardDef(c.id).type}`}>
                  {getCardDef(c.id).name}
                  {c.upgraded ? '+' : ''}
                </span>
              ))}
            </div>
          )}
          {stats.length > 0 && (
            <div className="runinfo__stats">
              {stats.map(([k, v]) => (
                <div key={k} className="end__stat">
                  <span>{k}</span>
                  <b>{v}</b>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </li>
  );
}
