// Small night-ruleset pieces that the v1 shell screens (Title, Lobby, Settings) render. They live in `game2` because the
// import rules let `ui` reach `game2` only through `game` (re-exported by `game/sessionHost.ts`).
import { UK2 } from '../content2/uk2';
import { gameAudio } from '../game/audioHost';
import { useGame } from '../state';
import { hintsOn, rulesetOf } from '../state/settings';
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

/** Badge text of an open room in the lobby list. */
export const roomBadgeText = (rules: 'night' | undefined): string => (rules === 'night' ? UK2.roomBadgeNight : UK2.roomBadgePax);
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
