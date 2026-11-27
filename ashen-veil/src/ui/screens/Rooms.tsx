import { useState } from 'react';
import { getCardDef } from '../../content/cards';
import { getEventDef } from '../../content/events';
import { getRelicDef } from '../../content/relics';
import { HEROES } from '../../content/heroes';
import { BALANCE } from '../../engine/balance';
import { canRestHeal, checkRequirement, isDeckUpgradable, isRemovable, restHealAmount } from '../../engine/run';
import type { RunState } from '../../engine/types';
import { useGame } from '../../state/store';
import { CardArt } from '../art';
import { CardView } from '../components/Card';
import { CardDetailModal } from '../components/DeckViews';
import { Button, Portrait, RelicIcon, RelicTip, Tip, UiIcon } from '../components/common';

// ---------------------------------------------------------------- rewards

export function RewardScreen({ run }: { run: RunState }) {
  const r = run.reward!;
  const g = useGame();
  const [inspect, setInspect] = useState<number | null>(null);
  const title = r.source === 'boss' ? 'The Warden Falls' : r.source === 'elite' ? 'Elite Vanquished' : 'Victory';
  return (
    <div className="room room--reward" data-testid="reward-screen">
      <div className="reward panel panel--ornate">
        <h2 className="title reward__title">{title}</h2>
        <p className="subtitle">The ash settles. Claim what the fallen leave behind.</p>
        {r.notes.length > 0 && (
          <ul className="notes">
            {r.notes.map((n, i) => (
              <li key={i}>{n}</li>
            ))}
          </ul>
        )}
        <div className="reward__items">
          {!r.goldClaimed && (
            <button className="reward-item" onClick={g.claimGold} data-testid="reward-gold">
              <UiIcon id="gold" size={30} />
              <span>{r.gold} Gold</span>
            </button>
          )}
          {r.relic && !r.relicClaimed && (
            <Tip content={<RelicTip id={r.relic} />}>
              <button className="reward-item reward-item--relic" onClick={g.claimRelic} data-testid="reward-relic">
                <RelicIcon id={r.relic} size={36} />
                <span>{getRelicDef(r.relic).name}</span>
              </button>
            </Tip>
          )}
        </div>
        {r.bossRelics && !r.bossRelicClaimed && r.bossRelics.length > 0 && (
          <div className="reward__section">
            <h3 className="title reward__h">Claim a Warden’s Relic</h3>
            <div className="boss-relics">
              {r.bossRelics.map((id, i) => {
                const def = getRelicDef(id);
                return (
                  <button key={id} className="boss-relic panel" onClick={() => g.chooseBossRelic(i)} data-testid="boss-relic">
                    <RelicIcon id={id} size={56} />
                    <b>{def.name}</b>
                    <span>{def.description}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
        {r.cards && !r.cardResolved && (
          <div className="reward__section">
            <h3 className="title reward__h">Choose a Card</h3>
            <div className="reward__cards">
              {r.cards.map((c, i) => (
                <div key={c.uid} className="reward-card" onClick={() => setInspect(i)} data-testid="reward-card">
                  <CardView card={c} size="md" />
                </div>
              ))}
            </div>
            <Button small variant="ghost" onClick={g.skipRewardCard} testId="reward-skip">
              Skip card
            </Button>
          </div>
        )}
        <div className="reward__footer">
          <Button variant="primary" onClick={g.leaveReward} testId="reward-continue">
            Continue
          </Button>
        </div>
      </div>
      {inspect !== null && r.cards && r.cards[inspect] && !r.cardResolved && (
        <CardDetailModal
          card={r.cards[inspect]}
          title="Add to your deck?"
          confirmLabel="Take Card"
          showUpgrade
          onClose={() => setInspect(null)}
          onConfirm={() => {
            g.chooseRewardCard(inspect);
            setInspect(null);
          }}
        />
      )}
    </div>
  );
}

// ------------------------------------------------------------------- shop

const MERCHANT_LINES = [
  'Coin for curios, traveller. The Veil takes everything else for free.',
  'Everything here belonged to someone braver than you. Probably.',
  'No refunds. The previous owners are not in a position to complain.',
];

export function ShopScreen({ run }: { run: RunState }) {
  const shop = run.shop!;
  const g = useGame();
  const [line] = useState(() => MERCHANT_LINES[run.visited.length % MERCHANT_LINES.length]);
  const [inspect, setInspect] = useState<number | null>(null);
  const inspected = inspect !== null ? shop.cards[inspect] : null;
  return (
    <div className="room room--shop" data-testid="shop-screen">
      <div className="shop">
        <div className="shop__merchant">
          <div className="shop__portrait">
            <Portrait id="merchant" />
          </div>
          <div className="speech panel">“{line}”</div>
        </div>
        <div className="shop__wares panel panel--ornate">
          <div className="shop__head">
            <h2 className="title">The Wandering Merchant</h2>
            <div className="shop__gold">
              <UiIcon id="gold" size={24} />
              {run.gold}
            </div>
          </div>
          <div className="shop__cards">
            {shop.cards.map((item, i) => (
              <div key={item.card.uid} className={`shop-item ${item.sold ? 'shop-item--sold' : ''}`}>
                {item.sold ? (
                  <div className="shop-item__sold">Sold</div>
                ) : (
                  <>
                    <div className="shop-item__card" onClick={() => setInspect(i)} data-testid="shop-card">
                      <CardView card={item.card} size="sm" />
                    </div>
                    <div className={`price ${run.gold < item.price ? 'price--cant' : ''} ${item.onSale ? 'price--sale' : ''}`}>
                      <UiIcon id="gold" size={18} />
                      {item.price}
                      {item.onSale && <small>Sale</small>}
                    </div>
                  </>
                )}
              </div>
            ))}
          </div>
          <div className="shop__lower">
            <div className="shop__relics">
              {shop.relics.map((item, i) => (
                <div key={item.relic} className={`shop-relic ${item.sold ? 'shop-relic--sold' : ''}`}>
                  {!item.sold && (
                    <Tip content={<RelicTip id={item.relic} />}>
                      <button className="shop-relic__btn" onClick={() => g.buyRelic(i)} data-testid="shop-relic">
                        <RelicIcon id={item.relic} size={52} />
                      </button>
                    </Tip>
                  )}
                  {item.sold ? (
                    <div className="shop-item__sold">Sold</div>
                  ) : (
                    <div className={`price ${run.gold < item.price ? 'price--cant' : ''}`}>
                      <UiIcon id="gold" size={18} />
                      {item.price}
                    </div>
                  )}
                </div>
              ))}
            </div>
            <button
              className={`shop-service panel ${shop.removalUsed ? 'shop-service--used' : ''}`}
              onClick={g.buyRemoval}
              disabled={shop.removalUsed}
              data-testid="shop-remove"
            >
              <UiIcon id="remove" size={34} />
              <b>Purge a Card</b>
              <span>{shop.removalUsed ? 'Service used' : 'Remove one card from your deck.'}</span>
              {!shop.removalUsed && (
                <div className={`price ${run.gold < shop.removalPrice ? 'price--cant' : ''}`}>
                  <UiIcon id="gold" size={18} />
                  {shop.removalPrice}
                </div>
              )}
            </button>
          </div>
          <div className="room__footer">
            <Button onClick={g.leaveRoom} testId="leave-room">
              Leave
            </Button>
          </div>
        </div>
      </div>
      {inspected && !inspected.sold && (
        <CardDetailModal
          card={inspected.card}
          title={`${inspected.price} Gold`}
          note={run.gold < inspected.price ? `You need ${inspected.price - run.gold} more Gold.` : undefined}
          confirmLabel="Buy"
          confirmDisabled={run.gold < inspected.price}
          showUpgrade
          onClose={() => setInspect(null)}
          onConfirm={() => {
            g.buyCard(inspect!);
            setInspect(null);
          }}
        />
      )}
    </div>
  );
}

// ------------------------------------------------------------------- rest

export function RestScreen({ run }: { run: RunState }) {
  const g = useGame();
  const heal = restHealAmount(run);
  const canHeal = canRestHeal(run);
  const canUpgrade = run.deck.some(isDeckUpgradable);
  const canPurge = run.deck.some(isRemovable) && run.hp > BALANCE.rest.purgeHpCost;
  return (
    <div className="room room--rest" data-testid="rest-screen">
      <div className="rest panel panel--ornate">
        <h2 className="title">A Moment’s Respite</h2>
        <p className="subtitle">The fire is small, but it is yours. Choose how to spend the night.</p>
        {!run.restUsed ? (
          <div className="rest__options">
            <button className="rest-option" onClick={g.restHeal} disabled={!canHeal} data-testid="rest-heal">
              <UiIcon id="hp" size={40} />
              <b>Rest</b>
              <span>{canHeal ? `Heal ${Math.min(heal, run.maxHp - run.hp)} HP` : 'The Crown of Cinders forbids sleep'}</span>
            </button>
            <button className="rest-option" onClick={g.restUpgrade} disabled={!canUpgrade} data-testid="rest-upgrade">
              <UiIcon id="upgrade" size={40} />
              <b>Temper</b>
              <span>{canUpgrade ? 'Upgrade a card' : 'Nothing left to upgrade'}</span>
            </button>
            <button className="rest-option" onClick={g.restPurge} disabled={!canPurge} data-testid="rest-purge">
              <UiIcon id="remove" size={40} />
              <b>Purge</b>
              <span>{canPurge ? `Remove a card. Costs ${BALANCE.rest.purgeHpCost} HP` : 'Too weak for the rite'}</span>
            </button>
          </div>
        ) : (
          <p className="rest__done">The embers die down. Dawn, such as it is, approaches.</p>
        )}
        <div className="room__footer">
          <Button variant={run.restUsed ? 'primary' : 'ghost'} onClick={g.leaveRoom} testId="leave-room">
            {run.restUsed ? 'Continue' : 'Leave without resting'}
          </Button>
        </div>
      </div>
    </div>
  );
}

// ------------------------------------------------------------------ event

export function EventScreen({ run }: { run: RunState }) {
  const ev = run.event!;
  const def = getEventDef(ev.id);
  const g = useGame();
  const [inspect, setInspect] = useState<number | null>(null);
  return (
    <div className="room room--event" data-testid="event-screen">
      <div className="event panel panel--ornate">
        <div className="event__art">
          <CardArt motif={def.art.motif} secondary={def.art.secondary} palette={def.art.palette} scene={def.art.scene} seed={def.id} aspect="wide" />
        </div>
        <div className="event__body">
          <h2 className="title">{def.title}</h2>
          {ev.phase === 'choose' ? (
            <>
              <p className="event__text">{def.text}</p>
              <div className="event__choices">
                {def.choices.map((c, i) => {
                  const blocked = checkRequirement(run, c.requires);
                  return (
                    <button key={i} className="event-choice" disabled={!!blocked} onClick={() => g.chooseEvent(i)} data-testid="event-choice">
                      <b>{c.label}</b>
                      <span>{blocked ? blocked : c.detail}</span>
                    </button>
                  );
                })}
              </div>
            </>
          ) : (
            <>
              {ev.result.map((line, i) => (
                <p key={i} className={i === 0 ? 'event__text' : 'event__outcome'}>
                  {line}
                </p>
              ))}
              {ev.cardChoice && (
                <div className="event__cards">
                  <div className="reward__cards">
                    {ev.cardChoice.map((c, i) => (
                      <div key={c.uid} className="reward-card" onClick={() => setInspect(i)} data-testid="event-card">
                        <CardView card={c} size="sm" />
                      </div>
                    ))}
                  </div>
                  <Button small variant="ghost" onClick={() => g.chooseEventCard(null)}>
                    Take nothing
                  </Button>
                </div>
              )}
              {inspect !== null && ev.cardChoice?.[inspect] && (
                <CardDetailModal
                  card={ev.cardChoice[inspect]}
                  title="Add to your deck?"
                  confirmLabel="Take Card"
                  showUpgrade
                  onClose={() => setInspect(null)}
                  onConfirm={() => {
                    g.chooseEventCard(inspect);
                    setInspect(null);
                  }}
                />
              )}
              <div className="room__footer">
                {ev.pendingCombat ? (
                  <Button variant="danger" onClick={g.startEventCombat} testId="event-fight">
                    Fight
                  </Button>
                ) : (
                  !ev.cardChoice &&
                  !run.deckAction && (
                    <Button variant="primary" onClick={g.leaveRoom} testId="leave-room">
                      Continue
                    </Button>
                  )
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

// --------------------------------------------------------------- treasure

export function TreasureScreen({ run }: { run: RunState }) {
  const t = run.treasure!;
  const g = useGame();
  return (
    <div className="room room--treasure" data-testid="treasure-screen">
      <div className="treasure panel panel--ornate">
        <h2 className="title">A Forgotten Cache</h2>
        <div className={`treasure__chest ${t.opened ? 'treasure__chest--open' : ''}`}>
          <CardArt motif="chest" secondary="key" palette="gold" scene="cavern" seed={`chest-${run.currentNodeId}`} aspect="wide" />
        </div>
        {!t.opened ? (
          <>
            <p className="subtitle">An iron-bound chest, half-buried in ash. The lock has rusted through.</p>
            <Button variant="primary" onClick={g.openTreasure} testId="treasure-open">
              Open the chest
            </Button>
          </>
        ) : (
          <>
            <div className="treasure__loot">
              <div className="reward-item">
                <UiIcon id="gold" size={28} />
                <span>{t.gold} Gold</span>
              </div>
              {t.relic && (
                <Tip content={<RelicTip id={t.relic} />}>
                  <div className="reward-item reward-item--relic">
                    <RelicIcon id={t.relic} size={36} />
                    <span>{getRelicDef(t.relic).name}</span>
                  </div>
                </Tip>
              )}
            </div>
            <Button variant="primary" onClick={g.leaveRoom} testId="leave-room">
              Continue
            </Button>
          </>
        )}
      </div>
    </div>
  );
}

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
