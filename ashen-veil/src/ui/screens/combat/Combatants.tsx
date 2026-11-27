import { getEnemyDef } from '../../../content/enemies';
import { HEROES } from '../../../content/heroes';
import { describeIntent, incomingDamage } from '../../../engine/describe';
import type { CombatState, EnemyState } from '../../../engine/types';
import { INTENT_ICONS } from '../../art';
import { HpBar, Portrait, StatusRow, Tip, UiIcon } from '../../components/common';
import type { CombatFx, Floater } from './useCombatFx';

function Floaters({ items }: { items: Floater[] }) {
  return (
    <div className="floaters" aria-hidden>
      {items.map((f, i) => (
        <span
          key={f.id}
          className={`floater floater--${f.kind} ${f.big ? 'floater--big' : ''}`}
          style={{ ['--fx' as string]: `${((f.id * 37) % 60) - 30}px`, animationDelay: `${(i % 4) * 70}ms` }}
        >
          {f.text}
        </span>
      ))}
    </div>
  );
}

function IncomingChip({ combat }: { combat: CombatState }) {
  const inc = incomingDamage(combat);
  const show = combat.phase === 'player' && inc.total > 0;
  const covered = inc.afterBlock === 0;
  const hasBlock = combat.player.block > 0;
  return (
    <div className="incoming-slot">
      {show && (
        <Tip content={<div className="tip-body">Total attack damage enemies intend this turn, and what gets past your Block.</div>}>
          <div
            className={`incoming-chip ${covered ? 'incoming-chip--covered' : ''} ${inc.lethal ? 'incoming-chip--lethal' : ''}`}
            data-testid="incoming-chip"
            data-total={inc.total}
            data-after-block={inc.afterBlock}
            data-lethal={inc.lethal ? 'true' : 'false'}
          >
            {inc.lethal ? <UiIcon id="skull" size={14} /> : covered ? <UiIcon id="block" size={16} /> : null}
            <span>Incoming {inc.total}</span>
            {hasBlock && <span className="incoming-chip__after">→ {inc.afterBlock}</span>}
          </div>
        </Tip>
      )}
    </div>
  );
}

export function HeroView({ combat, fx }: { combat: CombatState; fx: CombatFx }) {
  const p = combat.player;
  const hero = HEROES[p.heroId];
  const floaters = fx.floaters.filter((f) => f.uid === p.uid);
  return (
    <div className={`combatant combatant--hero combatant--${hero.accent}`} data-entity="player" data-testid="hero">
      <div className="combatant__figure">
        <div key={`h${fx.hits[p.uid] ?? 0}`} className={fx.hits[p.uid] ? 'shake' : ''}>
          <div key={`b${fx.blocks[p.uid] ?? 0}`} className={`combatant__portrait ${fx.blocks[p.uid] ? 'block-pulse' : ''}`}>
            <Portrait id={hero.portrait} title={hero.name} />
          </div>
        </div>
        <Floaters items={floaters} />
      </div>
      <div className="combatant__info">
        <HpBar hp={p.hp} maxHp={p.maxHp} block={p.block} />
        <IncomingChip combat={combat} />
        <StatusRow statuses={p.statuses} owner="player" />
      </div>
    </div>
  );
}

function IntentBadge({ combat, enemy }: { combat: CombatState; enemy: EnemyState }) {
  const intent = describeIntent(combat, enemy);
  if (!intent) return <div className="intent intent--empty" />;
  const Icon = INTENT_ICONS[intent.icon];
  const dmg = intent.damage !== null ? (intent.hits > 1 ? `${intent.damage}×${intent.hits}` : `${intent.damage}`) : null;
  return (
    <Tip
      content={
        <div>
          <div className="tip-title">{intent.moveName}</div>
          {intent.lines.map((l, i) => (
            <div key={i} className="tip-body">
              {l}
            </div>
          ))}
        </div>
      }
    >
      <div className={`intent intent--${intent.icon}`} data-testid="intent">
        <Icon size={38} />
        {dmg && <span className="intent__dmg">{dmg}</span>}
      </div>
    </Tip>
  );
}

export function EnemyView({
  combat,
  enemy,
  fx,
  targetable,
  targeted,
  onClick,
  onHover,
  index,
}: {
  combat: CombatState;
  enemy: EnemyState;
  fx: CombatFx;
  targetable: boolean;
  targeted: boolean;
  onClick: () => void;
  onHover: (hover: boolean) => void;
  index: number;
}) {
  const def = getEnemyDef(enemy.defId);
  const floaters = fx.floaters.filter((f) => f.uid === enemy.uid);
  const cls = [
    'combatant',
    'combatant--enemy',
    `combatant--${def.size}`,
    `combatant--kind-${def.kind}`,
    enemy.alive ? '' : 'combatant--dead',
    targetable ? 'combatant--targetable' : '',
    targeted ? 'combatant--targeted' : '',
  ]
    .filter(Boolean)
    .join(' ');
  return (
    <div
      className={cls}
      data-enemy-uid={enemy.alive ? enemy.uid : undefined}
      data-testid={`enemy-${index}`}
      onClick={enemy.alive ? onClick : undefined}
      onMouseEnter={() => onHover(true)}
      onMouseLeave={() => onHover(false)}
      role={targetable ? 'button' : undefined}
      aria-label={targetable ? `Target ${enemy.name}` : enemy.name}
    >
      <div className="combatant__top">{enemy.alive && <IntentBadge combat={combat} enemy={enemy} />}</div>
      <div className="combatant__figure">
        <div key={`s${fx.summons[enemy.uid] ?? 0}-${fx.revives[enemy.uid] ?? 0}`} className={fx.summons[enemy.uid] ? 'rise' : fx.revives[enemy.uid] ? 'revive' : ''}>
          <div key={`l${fx.lunges[enemy.uid] ?? 0}`} className={fx.lunges[enemy.uid] ? 'lunge' : ''}>
            <div key={`h${fx.hits[enemy.uid] ?? 0}`} className={fx.hits[enemy.uid] ? 'shake hit-flash' : ''}>
              <div key={`b${fx.blocks[enemy.uid] ?? 0}`} className={`combatant__portrait ${fx.blocks[enemy.uid] ? 'block-pulse' : ''}`}>
                <Portrait id={def.portrait} title={enemy.name} />
              </div>
            </div>
          </div>
        </div>
        {targeted && <div className="target-reticle" aria-hidden />}
        <Floaters items={floaters} />
      </div>
      {enemy.alive && (
        <div className="combatant__info">
          <Tip
            content={
              <div className="tip-enemy">
                <div className="tip-title">
                  {enemy.name}
                  {def.title ? <span className="tip-sub"> {def.title}</span> : null}
                </div>
                <div className="tip-flavor">{def.lore}</div>
                {def.passives?.map((p, i) => (
                  <div key={i} className="tip-body">
                    • {p}
                  </div>
                ))}
              </div>
            }
          >
            <div className="combatant__name">{enemy.name}</div>
          </Tip>
          <HpBar hp={enemy.hp} maxHp={enemy.maxHp} block={enemy.block} compact={def.size === 'small'} />
          <StatusRow statuses={enemy.statuses} owner="enemy" />
        </div>
      )}
    </div>
  );
}
