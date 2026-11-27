import { useState, type FC, type ReactNode } from 'react';
import { ALL_VIALS } from '../../content/vials';
import { BALANCE } from '../../engine/balance';
import { DREAD_LEVELS } from '../../engine/dread';
import { KEYWORDS } from '../../engine/describe';
import { STATUSES } from '../../engine/statuses';
import type { NodeType, StatusId } from '../../engine/types';
import { useGame } from '../../state/store';
import { NODE_ICONS, STATUS_ICONS } from '../art';
import { Backdrop } from '../components/Atmosphere';
import { Button } from '../components/common';

type IconComp = FC<{ size?: number; className?: string }>;

const NODES: { type: NodeType; name: string; text: string }[] = [
  { type: 'combat', name: 'Battle', text: 'Creatures of the Veil bar the way. Win gold, a choice of cards, and sometimes a vial.' },
  { type: 'elite', name: 'Elite', text: 'A deadly foe guarding a relic. It hits harder, and it never leaves you empty-handed.' },
  { type: 'event', name: 'Unknown', text: 'Something strange lies ahead. Your choice may bless you or cost you, and it cannot be undone.' },
  { type: 'shop', name: 'Merchant', text: 'Trade gold for cards, relics and vials, or pay to strike a card from your deck.' },
  { type: 'rest', name: 'Campfire', text: 'Rest to mend your wounds, or temper a card so it burns brighter for good.' },
  { type: 'treasure', name: 'Treasure', text: 'A guarded cache holding a relic and a purse of gold.' },
  { type: 'boss', name: 'Boss', text: 'A Warden of the Veil. Defeat it to open the next act. Arrive healed and well armed.' },
];

function Entry({ icon, name, tag, text, flavor, tone, testId }: { icon?: ReactNode; name: string; tag?: string; text: string; flavor?: string; tone?: string; testId?: string }) {
  return (
    <li className={`codex-entry ${icon ? '' : 'codex-entry--plain'} ${tone ? `codex-entry--${tone}` : ''}`} data-testid={testId}>
      {icon && <span className="codex-entry__icon">{icon}</span>}
      <div>
        <div className="codex-entry__name">
          {name}
          {tag && <small>{tag}</small>}
        </div>
        <p className="codex-entry__text">{text}</p>
        {flavor && <p className="codex-entry__flavor">{flavor}</p>}
      </div>
    </li>
  );
}

function Basics() {
  const { hand, energy } = BALANCE;
  return (
    <>
      <p>
        <b>The goal.</b> Walk the ruined road, fight what the Veil throws at you, and fell the Warden and the final guardian. Your deck, relics and vials are all you carry. When your health is gone, the run is over.
      </p>
      <p>
        <b>Your turn.</b> You draw {hand.drawPerTurn} cards, play as many as you can afford, then end the turn. Enemies act in turn after you. Cards you did not play are discarded, and your hand holds at most {hand.maxHandSize}.
      </p>
      <p>
        <b>Energy.</b> Every card costs Energy. You begin each turn with {energy.base}, and what you do not spend is lost.
      </p>
      <p>
        <b>Block.</b> Block absorbs damage before your health does. It fades at the start of your next turn, so raise it only against blows that are coming.
      </p>
      <p>
        <b>Intents.</b> The mark above each enemy shows its next action and, for attacks, how much damage it will deal. Weigh it before you spend your Energy.
      </p>
      <p>
        <b>Your piles.</b> You draw from the draw pile. Played and discarded cards go to the discard pile, which is shuffled back in when the draw pile runs dry. Exhausted cards leave play until the fight ends.
      </p>
    </>
  );
}

function Keywords() {
  const all = Object.values(KEYWORDS);
  const kindOf = (key: string) => STATUSES[key as StatusId]?.kind;
  const groups: { title: string; tone?: string; items: typeof all }[] = [
    { title: 'Card words', items: all.filter((k) => !kindOf(k.key)) },
    { title: 'Boons', tone: 'buff', items: all.filter((k) => kindOf(k.key) === 'buff') },
    { title: 'Afflictions', tone: 'debuff', items: all.filter((k) => kindOf(k.key) === 'debuff') },
    { title: 'Other marks', items: all.filter((k) => kindOf(k.key) && kindOf(k.key) !== 'buff' && kindOf(k.key) !== 'debuff') },
  ];
  return (
    <>
      <p>Hover or tap any status icon in a fight to read it. Here is every word the cards speak.</p>
      {groups
        .filter((g) => g.items.length > 0)
        .map((g) => (
          <section key={g.title}>
            <h3 className="codex-sub">{g.title}</h3>
            <ul className="codex-list">
              {g.items.map((k) => {
                const Icon = (STATUS_ICONS as Record<string, IconComp | undefined>)[k.key];
                return <Entry key={k.key} icon={Icon ? <Icon size={32} /> : undefined} name={k.name} text={k.text} tone={g.tone} testId={`codex-keyword-${k.key}`} />;
              })}
            </ul>
          </section>
        ))}
    </>
  );
}

function Road() {
  return (
    <>
      <p>The map shows the road ahead. You may only step to a node connected to where you stand, so every choice closes some doors.</p>
      <ul className="codex-list">
        {NODES.map((n) => {
          const Icon = NODE_ICONS[n.type];
          return <Entry key={n.type} icon={<Icon size={34} />} name={n.name} text={n.text} />;
        })}
      </ul>
    </>
  );
}

function Vials() {
  const { slots } = BALANCE.vials;
  return (
    <>
      <p>
        Vials are one-shot draughts. Your belt holds {slots}. Using one costs no Energy and is allowed any time it is your turn, and the vial is consumed. A full belt must make room first: use or discard a vial.
      </p>
      <p>
        A vial&rsquo;s effect is flat. Might, Weak, Resolve, Brittle and Vulnerable do not change it. Some vials can also be used on the map.
      </p>
      <ul className="codex-list">
        {ALL_VIALS.map((v) => (
          <Entry key={v.id} name={v.name} tag={v.rarity} text={v.description} flavor={v.flavor} testId="codex-vial" />
        ))}
      </ul>
    </>
  );
}

function Dread() {
  return (
    <>
      <p>
        Dread is a vow you take before the road. Each level adds a hardship and stacks on the ones before it. Win a run with a hero to open the next level for that hero, up to level {BALANCE.dread.max}.
      </p>
      <ul className="codex-list">
        {DREAD_LEVELS.map((d) => (
          <Entry key={d.level} name={d.name} tag={`Dread ${d.level}`} text={d.text} />
        ))}
      </ul>
    </>
  );
}

function Controls() {
  return (
    <div className="codex-controls">
      <div>
        <h4>Mouse</h4>
        <p>Click a card to select it, then click an enemy to strike. Drag a card up from your hand to play it. Hover cards, icons and enemies for details.</p>
      </div>
      <div>
        <h4>Keyboard</h4>
        <p className="codex-keys">
          <span>
            <kbd>1</kbd>&ndash;<kbd>0</kbd> select a card
          </span>
          <span>
            <kbd>Enter</kbd> play it
          </span>
          <span>
            <kbd>E</kbd> end turn
          </span>
          <span>
            <kbd>Esc</kbd> back or close
          </span>
        </p>
      </div>
      <div>
        <h4>Touch</h4>
        <p>Tap a card to preview it, then tap Play. Swipe a card upward to play it at once. Tap an enemy to target it, and tap an icon to read it.</p>
      </div>
    </div>
  );
}

const TABS: { id: string; label: string; body: FC }[] = [
  { id: 'basics', label: 'Basics', body: Basics },
  { id: 'keywords', label: 'Keywords', body: Keywords },
  { id: 'road', label: 'The Road', body: Road },
  { id: 'vials', label: 'Vials', body: Vials },
  { id: 'dread', label: 'Dread', body: Dread },
  { id: 'controls', label: 'Controls', body: Controls },
];

/** Codex body, reused by the screen and the settings modal. Generated from game data. */
export function CodexContent() {
  const [tab, setTab] = useState('basics');
  const Body = (TABS.find((t) => t.id === tab) ?? TABS[0]).body;
  return (
    <div className="codex-content">
      <div className="codex-tabs tabs" role="tablist">
        {TABS.map((t) => (
          <button key={t.id} role="tab" aria-selected={tab === t.id} className={`tab ${tab === t.id ? 'tab--on' : ''}`} onClick={() => setTab(t.id)} data-testid={`codex-tab-${t.id}`}>
            {t.label}
          </button>
        ))}
      </div>
      <section className="codex-section" data-testid={`codex-section-${tab}`}>
        <Body />
      </section>
    </div>
  );
}

export function CodexScreen() {
  const g = useGame();
  return (
    <div className="screen codex" data-testid="codex-screen">
      <Backdrop id="menu" dim />
      <header className="screen-head">
        <Button variant="ghost" small onClick={() => g.go('menu')}>
          ◂ Back
        </Button>
        <h1 className="title">How to Play</h1>
        <span />
      </header>
      <div className="panel">
        <CodexContent />
      </div>
    </div>
  );
}
