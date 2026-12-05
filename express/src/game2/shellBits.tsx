// Small night-ruleset pieces that the v1 shell screens (Title, Lobby, Settings) render. They live in `game2` because the
// import rules let `ui` reach `game2` only through `game` (re-exported by `game/sessionHost.ts`).
import { UK2 } from '../content2/uk2';
import { gameAudio } from '../game/audioHost';
import { useGame } from '../state';
import { expansionsOf, hintsOn, rulesetOf } from '../state/settings';
import type { RulesetId } from '../shared/ruleset';

/** The «Пасажири / Нічний рейс» switch (Title and Lobby). `hint` adds the one-line `rules-hint` under it. */
export function RulesSwitch({ hint = false }: { hint?: boolean }) {
  const rules = useGame((s) => rulesetOf(s.settings));
  const update = useGame((s) => s.updateSettings);
  const opts: { id: RulesetId; label: string }[] = [{ id: 'pax', label: UK2.rulesPax }, { id: 'night', label: UK2.rulesNight }];
  return (
    <div className="rules-switch" data-testid="rules-switch">
      <div className="seg" role="group" aria-label={UK2.rulesLabel}>
        {opts.map((o) => (
          <button key={o.id} type="button" aria-pressed={rules === o.id} data-testid={`rules-${o.id}`}
            onClick={() => { gameAudio.playSfx('click'); update({ ruleset: o.id }); }}>{o.label}</button>
        ))}
      </div>
      {hint && <p className="hint" data-testid="rules-hint">{rules === 'night' ? UK2.rulesNightHint : UK2.rulesPaxHint}</p>}
    </div>
  );
}

/**
 * The two expansion toggles «Річки» and «Озера» (Title and Lobby, night only; off by default). Chosen by whoever creates the game: they
 * apply to a solo game and to a room created from the lobby, and the game state carries them.
 */
export function ExpansionsSwitch() {
  const rules = useGame((s) => rulesetOf(s.settings));
  const on = useGame((s) => expansionsOf(s.settings));
  const update = useGame((s) => s.updateSettings);
  if (rules !== 'night') return null;
  const items = [
    { id: 'rivers' as const, label: UK2.expRivers, key: 'expRivers' as const },
    { id: 'lakes' as const, label: UK2.expLakes, key: 'expLakes' as const },
  ];
  return (
    <div className="exp-switch" data-testid="exp-switch" data-rivers={on.rivers ? '1' : '0'} data-lakes={on.lakes ? '1' : '0'}>
      <span className="exp-title">{UK2.expTitle}</span>
      <div className="seg exp-seg" role="group" aria-label={UK2.expTitle}>
        {items.map((it) => (
          <button key={it.id} type="button" aria-pressed={on[it.id]} data-testid={`exp-${it.id}`}
            onClick={() => { gameAudio.playSfx('click'); update({ [it.key]: !on[it.id] ? true : undefined }); }}>{it.label}</button>
        ))}
      </div>
      <p className="hint exp-hint" data-testid="exp-hint">{UK2.expHint}</p>
    </div>
  );
}

/** Badge text of an open room in the lobby list. */
export const roomBadgeText = (rules: 'night' | undefined, exp?: { rivers: boolean; lakes: boolean }): string => {
  if (rules !== 'night') return UK2.roomBadgePax;
  const list: string[] = [];
  if (exp?.rivers) list.push(UK2.expRivers);
  if (exp?.lakes) list.push(UK2.expLakes);
  return list.length > 0 ? `${UK2.roomBadgeNight} + ${list.join(' + ')}` : UK2.roomBadgeNight;
};
export const nightName = (): string => UK2.rulesNight;

/** Settings row `set-hints`: numbers in the notebook on or off. */
export function HintsRow() {
  const on = useGame((s) => hintsOn(s.settings));
  const update = useGame((s) => s.updateSettings);
  return (
    <div className="set-row stack">
      <span className="lab">{UK2.set.hints}</span>
      <div className="seg" data-testid="set-hints" role="group">
        {([true, false] as const).map((v) => (
          <button key={String(v)} type="button" aria-pressed={on === v} data-testid={`set-hints-${v ? 'on' : 'off'}`}
            onClick={() => { gameAudio.playSfx('click'); update({ hints: v }); }}>{v ? 'Так' : 'Ні'}</button>
        ))}
      </div>
    </div>
  );
}
