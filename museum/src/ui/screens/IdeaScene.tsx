// The small moving example of a night's idea (docs/PLAN.md 4.4), for the intro and the help. WS-B fills this in.
import type { ReactElement } from 'react';
import type { Keeper, NightNo } from '../../shared/types.ts';

/** `who` = the caretaker I play (night 3 shows my own ability). */
export function IdeaScene({ night, who }: { night: NightNo; who: Keeper }): ReactElement {
  return <div className="idea-scene" data-testid="idea-scene" data-night={night} data-who={who} />;
}
