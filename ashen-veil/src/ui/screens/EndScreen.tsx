import { getCardDef } from '../../content/cards';
import { HEROES } from '../../content/heroes';
import type { RunState } from '../../engine/types';
import { useGame } from '../../state/store';
import { Button, Portrait, UiIcon } from '../components/common';

// -------------------------------------------------------------- end screen

export function EndScreen({ run }: { run: RunState }) {
  const g = useGame();
  const victory = !!run.outcome?.victory;
  const hero = HEROES[run.heroId];
  const s = run.stats;
  const minutes = Math.max(1, Math.round((Date.now() - run.startedAt) / 60000));
  const stats: [string, string | number][] = [
    ['Floor reached', `${run.visited.length} / ${run.map.finalRow + 1}`],
    ['Enemies slain', s.enemiesKilled],
    ['Elites slain', s.elitesKilled],
    ['Wardens slain', s.bossesKilled],
    ['Damage dealt', s.damageDealt],
    ['Damage taken', s.damageTaken],
    ['Biggest hit', s.maxHit],
    ['Cards played', s.cardsPlayed],
    ['Gold earned', s.goldEarned],
    ['Deck size', run.deck.length],
    ['Relics', run.relics.length],
    ['Time', `${minutes} min`],
  ];
  return (
    <div className={`room room--end ${victory ? 'room--victory' : 'room--defeat'}`} data-testid={victory ? 'victory-screen' : 'defeat-screen'}>
      <div className="end panel panel--ornate">
        <div className="end__portrait">
          <Portrait id={hero.portrait} />
        </div>
        <h1 className="end__title">{victory ? 'The Veil Lifts' : 'Consumed by the Veil'}</h1>
        <p className="subtitle">
          {victory
            ? `${hero.name} stands in the grey dawn. For the first time in a generation, the sky is merely sky.`
            : `${hero.name} fell on floor ${run.visited.length}${run.outcome?.killedBy ? `, slain by ${run.outcome.killedBy}` : ''}. The ash will remember.`}
        </p>
        <div className="end__stats">
          {stats.map(([k, v]) => (
            <div key={k} className="end__stat">
              <span>{k}</span>
              <b>{v}</b>
            </div>
          ))}
        </div>
        {g.unlockNotes.length > 0 && (
          <div className="end__unlocks">
            {g.unlockNotes.map((n, i) => (
              <div key={i} className="unlock-note">
                <UiIcon id="star" size={20} /> {n}
              </div>
            ))}
          </div>
        )}
        <div className="end__deck">
          {run.deck.slice(0, 40).map((c) => (
            <span key={c.uid} className={`deck-chip deck-chip--${getCardDef(c.id).type}`}>
              {getCardDef(c.id).name}
              {c.upgraded ? '+' : ''}
            </span>
          ))}
        </div>
        <div className="room__footer">
          <Button variant="primary" onClick={g.returnToMenu} testId="end-menu">
            Return to Menu
          </Button>
        </div>
      </div>
    </div>
  );
}
