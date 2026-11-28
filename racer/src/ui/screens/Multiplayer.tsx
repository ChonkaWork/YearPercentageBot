import { useRef, useState, useSyncExternalStore } from 'react';
import { audio } from '../../audio';
import type { CoopSession } from '../../net/session';
import { useGame } from '../../state';
import { Button, PaintDot, ScreenFrame } from '../components/common';
import { useEnv } from '../env';
import { codeCells, connectionLabel, isCodeComplete, normalizeCode, openGameVMs } from '../model';

export function MultiplayerScreen({ session }: { session: CoopSession }): JSX.Element {
  const { content } = useEnv();
  const view = useSyncExternalStore(session.subscribe, session.view);
  const nav = useGame((s) => s.nav);
  const lastRoomCode = useGame((s) => s.profile.lastRoomCode);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const run = (p: Promise<void>): void => {
    setBusy(true);
    p.catch(() => undefined).finally(() => setBusy(false));
  };
  const status = connectionLabel(view, busy);

  if (view.status === 'unavailable') {
    return (
      <ScreenFrame testid="mp-screen" title="Play together" onBack={() => nav('title')}>
        <div className="mp-body">
          <div className="panel panel-pad mp-unavailable" data-testid="mp-unavailable">
            <div className="mp-un-icon" aria-hidden="true">
              <i />
              <i />
            </div>
            <div>
              <h2 className="panel-title">Needs the home hub</h2>
              <p className="mp-un-text">
                Playing together needs the home hub: on a computer on your Wi-Fi run <code>npm run lan</code> and open the address it prints on both phones. Solo is fully playable right here.
              </p>
            </div>
          </div>
          <p className="mp-status-line muted" data-testid="mp-status">
            {status.text}
          </p>
        </div>
      </ScreenFrame>
    );
  }

  const games = openGameVMs(view, content);
  const complete = isCodeComplete(code);
  const disabled = busy || view.status === 'joining';
  const rejoin = lastRoomCode && normalizeCode(lastRoomCode).length === 4 ? normalizeCode(lastRoomCode) : '';
  const cells = codeCells(code);
  const focusIdx = Math.min(normalizeCode(code).length, 3);

  return (
    <ScreenFrame
      testid="mp-screen"
      title="Play together"
      onBack={() => nav('title')}
      right={
        <span className={`chip conn-chip tone-${status.tone}`} data-testid="mp-status" data-tone={status.tone}>
          <i className="conn-dot" /> {status.text}
        </span>
      }
    >
      <div className="mp-grid scroll-y">
        <section className="panel panel-pad mp-card">
          <h2 className="panel-title">Host a game</h2>
          <p className="muted">You pick the track. Your partner joins with a four-letter code.</p>
          <Button variant="magenta" size="lg" block data-testid="btn-create" disabled={disabled} onClick={() => run(session.create())}>
            Create game
          </Button>
          {rejoin ? (
            <button type="button" className="chip chip-teal" data-testid="btn-rejoin" disabled={disabled} onClick={() => { audio.playSfx('click'); run(session.join(rejoin)); }}>
              Rejoin {rejoin.toUpperCase()}
            </button>
          ) : null}
        </section>

        <section className="panel panel-pad mp-card">
          <h2 className="panel-title">Join with a code</h2>
          <div
            className="code-boxes"
            onClick={() => inputRef.current?.focus()}
            role="presentation"
          >
            {cells.map((c, i) => (
              <span key={i} className={`code-cell display${c ? ' is-filled' : ''}${i === focusIdx ? ' is-next' : ''}`}>
                {c}
              </span>
            ))}
            <input
              ref={inputRef}
              className="code-input"
              data-testid="code-input"
              aria-label="Room code"
              value={code.toUpperCase()}
              inputMode="text"
              autoCapitalize="characters"
              autoComplete="off"
              autoCorrect="off"
              spellCheck={false}
              maxLength={12}
              onChange={(e) => setCode(normalizeCode(e.target.value))}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && complete && !disabled) run(session.join(normalizeCode(code)));
              }}
            />
          </div>
          <Button variant="teal" size="lg" block data-testid="btn-join" disabled={!complete || disabled} onClick={() => run(session.join(normalizeCode(code)))}>
            Join
          </Button>
        </section>

        <section className="panel panel-pad mp-games">
          <h2 className="panel-title">Open games nearby</h2>
          {games.length === 0 ? (
            <p className="muted mp-empty" data-testid="mp-empty">
              No open games yet. Create one, or enter a code.
            </p>
          ) : (
            <ul className="game-list">
              {games.map((g) => (
                <li key={g.code} className="game-row" data-testid={`open-game-${g.code}`}>
                  <PaintDot paint={{ hex: g.paintHex, hex2: g.paintHex2 }} size={18} />
                  <span className="game-nick">{g.nick}</span>
                  <span className="game-track muted">{g.trackName}</span>
                  <Button size="sm" variant="teal" disabled={disabled} data-testid={`btn-join-${g.code}`} onClick={() => run(session.join(g.code))}>
                    Join
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </section>

        {view.error ? (
          <p className="error-banner" role="alert" data-testid="mp-error">
            {view.error}
          </p>
        ) : null}
      </div>
    </ScreenFrame>
  );
}
