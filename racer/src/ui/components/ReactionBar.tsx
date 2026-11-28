import { useState } from 'react';
import { REACTION_EMOJI, REACTION_LABELS } from '../../shared/reactions';
import { SHAKE_MS } from '../reactions';

/** The 5 horn / reaction buttons of the room screen. `send` returns false when the tap was rate limited. */
export function ReactionBar(props: { send(kind: number): boolean; disabled?: boolean }): JSX.Element {
  const [shake, setShake] = useState(-1);
  return (
    <div className="react-bar" data-testid="react-bar" role="group" aria-label="Horn and reactions">
      {REACTION_EMOJI.map((emoji, kind) => (
        <button
          key={kind}
          type="button"
          className={`react-btn${shake === kind ? ' is-shake' : ''}`}
          data-testid={`room-react-${kind}`}
          aria-label={REACTION_LABELS[kind]}
          disabled={props.disabled}
          onClick={() => {
            if (props.send(kind)) return;
            setShake(kind);
            window.setTimeout(() => setShake((k) => (k === kind ? -1 : k)), SHAKE_MS);
          }}
        >
          <span aria-hidden="true">{emoji}</span>
        </button>
      ))}
    </div>
  );
}
