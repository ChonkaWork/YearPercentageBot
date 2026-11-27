import { useMemo, useState } from 'react';
import { ALL_CARDS } from '../../content/cards';
import { HERO_LIST, HEROES } from '../../content/heroes';
import { ALL_RELICS, getRelicDef } from '../../content/relics';
import type { CardPool, HeroId } from '../../engine/types';
import { useGame } from '../../state/store';
import { RUNS_FOR_GRAVEBOUND } from '../../state/profile';
import { Backdrop } from '../components/Atmosphere';
import { CardBack, CardView } from '../components/Card';
import { Button, Modal, Portrait, RelicIcon, RelicTip, Tip, UiIcon } from '../components/common';
import { ConfirmDialog } from '../components/TopBar';
import { DreadPicker } from '../components/DreadPicker';
import { CodexContent } from './CodexScreen';
import { CardDetailModal, sortCards } from '../components/DeckViews';

// -------------------------------------------------------------- main menu

export function MainMenu() {
  const g = useGame();
  const [confirmNew, setConfirmNew] = useState(false);
  const p = g.profile;
  return (
    <div className="screen menu" data-testid="main-menu">
      <Backdrop id="menu" />
      <div className="menu__content">
        <div className="logo">
          <div className="logo__sigil" aria-hidden>
            <svg viewBox="0 0 120 120">
              <circle cx="60" cy="60" r="52" fill="none" stroke="currentColor" strokeWidth="1" opacity="0.5" />
              <circle cx="60" cy="60" r="44" fill="none" stroke="currentColor" strokeWidth="0.6" opacity="0.35" strokeDasharray="2 4" />
              <path d="M60 10 L68 60 L60 110 L52 60 Z" fill="currentColor" opacity="0.55" />
              <path d="M18 60 L60 54 L102 60 L60 66 Z" fill="currentColor" opacity="0.3" />
              <circle cx="60" cy="60" r="6" fill="currentColor" />
            </svg>
          </div>
          <h1 className="logo__title">
            Ashen <span>Veil</span>
          </h1>
          <p className="logo__tag">A roguelike of cards, ash and ruin</p>
        </div>
        <nav className="menu__nav">
          {g.hasSave && (
            <Button variant="primary" onClick={g.continueRun} testId="menu-continue">
              Continue
            </Button>
          )}
          <Button variant={g.hasSave ? undefined : 'primary'} onClick={() => (g.hasSave ? setConfirmNew(true) : g.go('heroSelect'))} testId="menu-new-run">
            New Run
          </Button>
          <Button onClick={() => g.go('collection')} testId="menu-collection">
            Collection
          </Button>
          <Button onClick={() => g.go('chronicle')} testId="menu-chronicle">
            Chronicle
          </Button>
          <Button onClick={() => g.go('codex')} testId="menu-codex">
            How to Play
          </Button>
          <Button onClick={g.openSettings} testId="menu-settings">
            Settings
          </Button>
          <Button onClick={() => g.go('credits')} testId="menu-credits">
            Credits
          </Button>
        </nav>
        <div className="menu__stats">
          <span>Runs {p.runs}</span>
          <span>Victories {p.wins}</span>
          <span>Deepest floor {p.bestFloor}</span>
        </div>
      </div>
      {confirmNew && (
        <ConfirmDialog
          title="Begin anew?"
          text="Starting a new run will abandon your current journey. It will count as a defeat."
          confirm="Abandon & Begin"
          danger
          onCancel={() => setConfirmNew(false)}
          onConfirm={() => {
            setConfirmNew(false);
            g.continueRun();
            g.abandonRun();
            g.returnToMenu();
            g.go('heroSelect');
          }}
        />
      )}
    </div>
  );
}

// ------------------------------------------------------------ hero select

export function HeroSelect() {
  const g = useGame();
  const [chosen, setChosen] = useState<HeroId>('knight');
  const [seed, setSeed] = useState('');
  const [seedOpen, setSeedOpen] = useState(false);
  const [dread, setDread] = useState(0);
  const hero = HEROES[chosen];
  const unlocked = g.profile.unlockedHeroes.includes(chosen);
  const deck = useMemo(() => sortCards(hero.startingDeck.map((id, i) => ({ id, upgraded: false, uid: `${id}-${i}` }))), [hero]);
  const uniqueDeck = deck.filter((c, i) => deck.findIndex((d) => d.id === c.id) === i);
  return (
    <div className="screen hero-select" data-testid="hero-select">
      <Backdrop id="menu" dim />
      <header className="screen-head">
        <Button variant="ghost" small onClick={() => g.go('menu')}>
          ◂ Back
        </Button>
        <h1 className="title">Choose Your Wanderer</h1>
        <span />
      </header>
      <div className="hero-select__row">
        {HERO_LIST.map((h) => {
          const isUnlocked = g.profile.unlockedHeroes.includes(h.id);
          return (
            <button
              key={h.id}
              className={`hero-card hero-card--${h.accent} ${chosen === h.id ? 'hero-card--chosen' : ''} ${isUnlocked ? '' : 'hero-card--locked'}`}
              onClick={() => {
                setChosen(h.id);
                setDread((d) => Math.min(d, g.profile.maxDread[h.id] ?? 0));
              }}
              data-testid={`hero-${h.id}`}
            >
              <div className="hero-card__portrait">
                <Portrait id={h.portrait} />
              </div>
              <div className="hero-card__name">{h.name}</div>
              <div className="hero-card__epithet">{h.epithet}</div>
              {!isUnlocked && (
                <div className="hero-card__lock">
                  <UiIcon id="lock" size={28} />
                  <span>{h.unlockText}</span>
                  <small>
                    Runs completed: {Math.min(g.profile.runs, RUNS_FOR_GRAVEBOUND)}/{RUNS_FOR_GRAVEBOUND}
                  </small>
                </div>
              )}
            </button>
          );
        })}
      </div>
      <div className="hero-detail panel panel--ornate">
        <div className="hero-detail__main">
          <h2 className="title">{hero.name}</h2>
          <p className="subtitle">{hero.lore}</p>
          <p className="hero-detail__summary">{hero.summary}</p>
          <ul className="hero-detail__play">
            {hero.playstyle.map((p) => (
              <li key={p}>{p}</li>
            ))}
          </ul>
          <div className="hero-detail__stats">
            <span>
              <UiIcon id="hp" size={20} /> {hero.maxHp} HP
            </span>
            <span>
              <UiIcon id="energy" size={20} /> 3 Energy
            </span>
            <span>
              <UiIcon id="deck" size={20} /> {hero.startingDeck.length} cards
            </span>
          </div>
          <Tip content={<RelicTip id={hero.startingRelic} />}>
            <div className="hero-detail__relic">
              <RelicIcon id={hero.startingRelic} size={44} />
              <div>
                <b>{getRelicDef(hero.startingRelic).name}</b>
                <span>{getRelicDef(hero.startingRelic).description}</span>
              </div>
            </div>
          </Tip>
        </div>
        <div className="hero-detail__deck">
          {uniqueDeck.map((c) => (
            <div key={c.id} className="hero-detail__card">
              <CardView card={c} size="sm" />
              <span className="hero-detail__count">×{hero.startingDeck.filter((id) => id === c.id).length}</span>
            </div>
          ))}
        </div>
        <div className="hero-detail__actions">
          <DreadPicker heroId={chosen} value={dread} onChange={setDread} />
          {seedOpen ? (
            <input
              className="seed-input"
              placeholder="Seed (optional)"
              value={seed}
              maxLength={24}
              onChange={(e) => setSeed(e.target.value.toUpperCase().replace(/[^A-Z0-9-]/g, ''))}
              aria-label="Custom seed"
            />
          ) : (
            <button className="link-btn" onClick={() => setSeedOpen(true)}>
              Custom seed…
            </button>
          )}
          <Button variant="primary" disabled={!unlocked} onClick={() => g.newRun(chosen, seed, dread)} testId="begin-run">
            {unlocked ? 'Begin the Journey' : 'Locked'}
          </Button>
        </div>
      </div>
    </div>
  );
}

// ------------------------------------------------------------- collection

const POOLS: { id: CardPool | 'all'; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'knight', label: 'Knight' },
  { id: 'witch', label: 'Veilwitch' },
  { id: 'gravebound', label: 'Gravebound' },
  { id: 'neutral', label: 'Neutral' },
  { id: 'curse', label: 'Curses' },
];

export function Collection() {
  const g = useGame();
  const [tab, setTab] = useState<'cards' | 'relics'>('cards');
  const [pool, setPool] = useState<CardPool | 'all'>('all');
  const [inspect, setInspect] = useState<{ id: string; upgraded: boolean } | null>(null);
  // Starting decks and relics of unlocked heroes are always known.
  const known = new Set([...g.profile.discoveredCards, ...g.profile.unlockedHeroes.flatMap((h) => HEROES[h].startingDeck)]);
  const knownRelics = new Set([...g.profile.discoveredRelics, ...g.profile.unlockedHeroes.map((h) => HEROES[h].startingRelic)]);
  const cards = ALL_CARDS.filter((c) => c.pool !== 'status' && (pool === 'all' || c.pool === pool));
  const discoveredCount = ALL_CARDS.filter((c) => c.pool !== 'status' && known.has(c.id)).length;
  const totalCards = ALL_CARDS.filter((c) => c.pool !== 'status').length;
  return (
    <div className="screen collection" data-testid="collection">
      <Backdrop id="menu" dim />
      <header className="screen-head">
        <Button variant="ghost" small onClick={() => g.go('menu')}>
          ◂ Back
        </Button>
        <h1 className="title">Collection</h1>
        <div className="tabs">
          <button className={tab === 'cards' ? 'tab tab--on' : 'tab'} onClick={() => setTab('cards')}>
            Cards {discoveredCount}/{totalCards}
          </button>
          <button className={tab === 'relics' ? 'tab tab--on' : 'tab'} onClick={() => setTab('relics')}>
            Relics {ALL_RELICS.filter((r) => knownRelics.has(r.id)).length}/{ALL_RELICS.length}
          </button>
        </div>
      </header>
      <div className="collection__body panel">
        {tab === 'cards' ? (
          <>
            <div className="chips">
              {POOLS.map((p) => (
                <button key={p.id} className={pool === p.id ? 'chip chip--on' : 'chip'} onClick={() => setPool(p.id)}>
                  {p.label}
                </button>
              ))}
            </div>
            <div className="card-grid card-grid--sm">
              {cards.map((c) =>
                known.has(c.id) ? (
                  <div key={c.id} className="card-grid__cell card-grid__cell--pickable" onClick={() => setInspect({ id: c.id, upgraded: false })}>
                    <CardView card={{ id: c.id, upgraded: false }} size="sm" />
                  </div>
                ) : (
                  <div key={c.id} className="card-grid__cell">
                    <CardBack size="sm" label="Undiscovered" />
                  </div>
                ),
              )}
            </div>
          </>
        ) : (
          <div className="relic-grid">
            {ALL_RELICS.map((r) => {
              const isKnown = knownRelics.has(r.id);
              return (
                <div key={r.id} className={`relic-entry ${isKnown ? '' : 'relic-entry--unknown'}`}>
                  <RelicIcon id={r.id} size={48} />
                  <div>
                    <b>{isKnown ? r.name : '???'}</b>
                    <span className={`rarity rarity--${r.rarity}`}>{r.rarity}</span>
                    <p>{isKnown ? r.description : r.unlock ? 'Locked. Keep pushing deeper into the Veil.' : 'Not yet discovered.'}</p>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
      {inspect && <CardDetailModal card={inspect} showUpgrade onClose={() => setInspect(null)} />}
    </div>
  );
}

// --------------------------------------------------------------- settings

export function SettingsScreen() {
  const g = useGame();
  const s = g.settings;
  const [confirmReset, setConfirmReset] = useState(false);
  const [confirmAbandon, setConfirmAbandon] = useState(false);
  const [codexOpen, setCodexOpen] = useState(false);
  const inRun = g.returnTo === 'run' && g.run && g.run.room !== 'victory' && g.run.room !== 'defeat';
  const slider = (label: string, key: 'sfxVolume' | 'musicVolume') => (
    <label className="setting">
      <span>{label}</span>
      <input
        type="range"
        min={0}
        max={100}
        value={Math.round(s[key] * 100)}
        onChange={(e) => g.updateSettings({ [key]: Number(e.target.value) / 100 })}
        aria-label={label}
      />
      <b>{Math.round(s[key] * 100)}</b>
    </label>
  );
  const toggle = (label: string, key: 'muted' | 'animations' | 'reducedMotion' | 'fastCombat' | 'showLog', hint?: string) => (
    <label className="setting setting--toggle">
      <span>
        {label}
        {hint && <small>{hint}</small>}
      </span>
      <input type="checkbox" checked={s[key]} onChange={(e) => g.updateSettings({ [key]: e.target.checked })} data-testid={`setting-${key}`} />
      <i className="switch" aria-hidden />
    </label>
  );
  return (
    <div className="screen settings" data-testid="settings">
      <Backdrop id="menu" dim />
      <div className="settings__panel panel panel--ornate">
        <h1 className="title">Settings</h1>
        <section>
          <h3>Audio</h3>
          {slider('Sound effects', 'sfxVolume')}
          {slider('Music', 'musicVolume')}
          {toggle('Mute all audio', 'muted')}
        </section>
        <section>
          <h3>Presentation</h3>
          {toggle('Animations', 'animations', 'Card, combat and screen animations')}
          {toggle('Reduced motion', 'reducedMotion', 'No shaking, drifting fog or particles')}
          {toggle('Fast enemy turns', 'fastCombat')}
          {toggle('Show combat chronicle', 'showLog')}
        </section>
        <section>
          <h3>Gameplay</h3>
          <label className="setting setting--toggle">
            <span>
              Gameplay tips
              <small>Short one-time hints as you play</small>
            </span>
            <input type="checkbox" checked={s.hints} onChange={(e) => g.updateSettings({ hints: e.target.checked })} data-testid="setting-hints" />
            <i className="switch" aria-hidden />
          </label>
          <Button small onClick={g.resetHints} testId="reset-hints">
            Show tips again
          </Button>
          <Button small onClick={() => setCodexOpen(true)} testId="settings-codex">
            How to Play
          </Button>
        </section>
        <section>
          <h3>Progress</h3>
          {inRun && (
            <Button variant="danger" small onClick={() => setConfirmAbandon(true)} testId="abandon-run">
              Abandon current run
            </Button>
          )}
          <Button variant="danger" small onClick={() => setConfirmReset(true)} testId="reset-progress">
            Reset all progression
          </Button>
        </section>
        <div className="room__footer">
          <Button variant="primary" onClick={g.closeSettings} testId="settings-back">
            {inRun ? 'Return to the Run' : 'Back'}
          </Button>
          {inRun && (
            <Button
              onClick={() => {
                g.returnToMenu();
              }}
            >
              Save & Quit to Menu
            </Button>
          )}
        </div>
      </div>
      {codexOpen && (
        <Modal title="How to Play" wide onClose={() => setCodexOpen(false)}>
          <CodexContent />
        </Modal>
      )}
      {confirmReset && (
        <ConfirmDialog
          title="Reset everything?"
          text="This erases your unlocked heroes, discoveries, statistics and any saved run. This cannot be undone."
          confirm="Reset"
          danger
          onCancel={() => setConfirmReset(false)}
          onConfirm={() => {
            setConfirmReset(false);
            g.resetProgress();
            g.go('menu');
          }}
        />
      )}
      {confirmAbandon && (
        <ConfirmDialog
          title="Abandon this run?"
          text="Your journey will end here and count as a defeat."
          confirm="Abandon"
          danger
          onCancel={() => setConfirmAbandon(false)}
          onConfirm={() => {
            setConfirmAbandon(false);
            g.abandonRun();
            g.go('run');
          }}
        />
      )}
    </div>
  );
}

// ---------------------------------------------------------------- credits

export function Credits() {
  const g = useGame();
  return (
    <div className="screen credits" data-testid="credits">
      <Backdrop id="menu" dim />
      <div className="credits__panel panel panel--ornate">
        <h1 className="title">Ashen Veil</h1>
        <p className="subtitle">An original dark fantasy roguelike deckbuilder.</p>
        <div className="divider" />
        <dl>
          <dt>Design, code, art & sound</dt>
          <dd>Created for this project. Every illustration is hand-built SVG; every sound and melody is synthesized live in your browser.</dd>
          <dt>Typefaces</dt>
          <dd>Cinzel, Cinzel Decorative and Cormorant Garamond — SIL Open Font License, bundled locally via Fontsource.</dd>
          <dt>Built with</dt>
          <dd>React, TypeScript, Vite, Zustand, Immer, Vitest and Playwright.</dd>
          <dt>Inspiration</dt>
          <dd>The great deckbuilding roguelikes that came before. No assets, names or text were borrowed.</dd>
        </dl>
        <div className="divider" />
        <p className="subtitle">Thank you for walking into the ash.</p>
        <Button onClick={() => g.go('menu')}>Back</Button>
      </div>
    </div>
  );
}
