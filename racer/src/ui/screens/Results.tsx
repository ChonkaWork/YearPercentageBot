import { useEffect, useMemo, useSyncExternalStore } from 'react';
import { audio } from '../../audio';
import type { CoopSession } from '../../net/session';
import { useGame } from '../../state';
import { Button, Icon, PaintDot, Stars } from '../components/common';
import { useEnv } from '../env';
import { formatTime } from '../format';
import { nextTrackId, resultsVM } from '../model';

const TAGLINE = ['Not this time', 'On the board', 'Podium finish', 'Flawless'];

export function ResultsScreen({ session }: { session: CoopSession }): JSX.Element {
  const { content } = useEnv();
  const outcome = useGame((s) => s.lastOutcome);
  const unlocks = useGame((s) => s.lastUnlocks);
  const profile = useGame((s) => s.profile);
  const nav = useGame((s) => s.nav);
  const requestRace = useGame((s) => s.requestRace);
  const view = useSyncExternalStore(session.subscribe, session.view);

  const vm = useMemo(() => (outcome ? resultsVM(outcome, unlocks, content, formatTime) : null), [outcome, unlocks, content]);
  const room = view.room;
  const guest = room?.role === 'guest';

  // Star and unlock jingles follow the pop-in animation.
  useEffect(() => {
    if (!vm) return;
    const timers: number[] = [];
    for (let i = 0; i < vm.stars; i++) timers.push(window.setTimeout(() => audio.playSfx('star', (i + 1) / 3), 700 + i * 380));
    if (vm.unlocks.length > 0) timers.push(window.setTimeout(() => audio.playSfx('unlock'), 700 + vm.stars * 380 + 250));
    return () => timers.forEach((t) => window.clearTimeout(t));
  }, [vm]);

  // The guest follows the host back into the room lobby.
  useEffect(() => {
    if (vm?.coop && guest && room?.phase === 'lobby') nav('room');
  }, [vm?.coop, guest, room?.phase, nav]);

  if (!outcome || !vm) {
    return (
      <div className="screen results-screen" data-testid="results-screen">
        <p className="muted">No result yet.</p>
        <Button onClick={() => nav('title')}>Title</Button>
      </div>
    );
  }

  const next = nextTrackId(content, outcome.trackId);
  const nextOpen = next ? content.isTrackUnlocked(profile.results, next) : false;
  const track = content.getTrack(outcome.trackId);
  const num = vm.placeLabel.replace(/\D/g, '');
  const suffix = vm.placeLabel.replace(/\d/g, '');

  return (
    <div className="screen results-screen" data-testid="results-screen" data-mode={outcome.mode}>
      <header className="screen-head">
        <h1>{vm.coop ? 'Team result' : 'Race result'}</h1>
        <div className="spacer" />
        <span className="chip">{track.name}</span>
      </header>

      <div className="results-grid">
        <section className="results-main scroll-y">
          <div className="place-block">
            <div className={`place-num place-${Math.min(vm.place, 4)}`} data-testid="result-place" data-place={vm.place}>
              <span className="place-digits display">{num}</span>
              <span className="place-suffix display">{suffix}</span>
            </div>
            <div className="place-side">
              <span className="eyebrow">{TAGLINE[vm.stars]}</span>
              <span className="result-stars" data-testid="result-stars" data-stars={vm.stars}>
                <Stars value={vm.stars} pop size={34} delayMs={500} />
              </span>
            </div>
          </div>

          <div className="result-lines">
            {vm.badge ? (
              <div className="result-line badge-line" data-testid="result-badge">
                <span className="badge-pill big">GLOW</span> Glow badge earned
              </div>
            ) : null}
            {vm.tandem ? (
              <div className="result-line tandem-line" data-testid="result-tandem">
                <span className="badge-pill teal big">TANDEM</span> Both in the top 4: +1 star
              </div>
            ) : null}
            {vm.split ? (
              <div className="result-line muted" data-testid="result-split">
                Partner disconnected. Your place counts for the team.
              </div>
            ) : null}
            {vm.duel ? (
              <div className={`result-line duel-line ${vm.duel.verdict}`} data-testid="result-duel" data-verdict={vm.duel.verdict}>
                <span className="eyebrow">Duel</span>
                <b className="display">
                  {vm.duel.me} : {vm.duel.partner}
                </b>
                <span className="muted">{vm.duel.verdict === 'win' ? 'You won the duel' : vm.duel.verdict === 'loss' ? 'Partner won the duel' : 'Level on points'}</span>
              </div>
            ) : null}
            <dl className="result-stats">
              <div>
                <dt>Time</dt>
                <dd data-testid="result-time">{formatTime(vm.timeMs)}</dd>
              </div>
              <div>
                <dt>Best lap</dt>
                <dd>{formatTime(vm.bestLapMs)}</dd>
              </div>
              <div>
                <dt>Orbs</dt>
                <dd>{vm.orbsText}</dd>
              </div>
            </dl>
            {vm.unlocks.length > 0 ? (
              <ul className="unlock-list" data-testid="result-unlocks">
                {vm.unlocks.map((u) => (
                  <li key={`${u.kind}-${u.label}`} className={`unlock-chip kind-${u.kind}`}>
                    <Icon name="lock" />
                    <span className="eyebrow">Unlocked</span> {u.label}
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
        </section>

        <section className="results-table panel scroll-y" data-testid="result-table">
          <table>
            <thead>
              <tr>
                <th>Pos</th>
                <th>Driver</th>
                <th className="col-car">Car</th>
                <th className="num">Time</th>
              </tr>
            </thead>
            <tbody>
              {vm.rows.map((r) => (
                <tr key={r.place} className={`${r.isLocal ? 'is-me' : ''}${r.isPartner ? ' is-partner' : ''}${r.dnf ? ' is-dnf' : ''}`} data-testid={r.isLocal ? 'row-me' : r.isPartner ? 'row-partner' : undefined}>
                  <td className="pos display">{r.place}</td>
                  <td>
                    <span className="driver">
                      <PaintDot paint={{ hex: r.paintHex, hex2: r.paintHex2 }} size={12} />
                      <span className="driver-name">{r.name}</span>
                      {r.isLocal ? <em>YOU</em> : r.isPartner ? <em className="teal">PARTNER</em> : null}
                    </span>
                  </td>
                  <td className="muted col-car">{r.carName}</td>
                  <td className="num">{r.timeText}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      </div>

      <footer className="results-actions">
        {!vm.coop ? (
          <>
            <Button variant="ghost" data-testid="btn-results-campaign" onClick={() => nav('campaign')}>
              Campaign
            </Button>
            <Button data-testid="btn-retry-results" onClick={() => requestRace(outcome.trackId, 'solo')}>
              Retry
            </Button>
            <Button variant="primary" size="lg" data-testid="btn-next" disabled={!next || !nextOpen} onClick={() => next && requestRace(next, 'solo')}>
              {next ? (nextOpen ? 'Next track' : 'Next is locked') : 'Campaign end'}
            </Button>
          </>
        ) : room ? (
          <>
            <Button
              variant="ghost"
              sfx="back"
              data-testid="btn-results-leave"
              onClick={() => {
                session.leave();
                nav('campaign');
              }}
            >
              Leave room
            </Button>
            {guest ? (
              <span className="waiting-host" data-testid="waiting-host">
                <span className="spinner small" aria-hidden="true" /> Waiting for host
              </span>
            ) : (
              <Button
                variant="primary"
                size="lg"
                data-testid="btn-continue"
                onClick={() => {
                  session.continueToLobby();
                  nav('room');
                }}
              >
                Continue
              </Button>
            )}
          </>
        ) : (
          <>
            <Button variant="ghost" data-testid="btn-results-campaign" onClick={() => nav('campaign')}>
              Campaign
            </Button>
            <Button variant="primary" size="lg" data-testid="btn-results-mp" onClick={() => nav('multiplayer')}>
              Play together
            </Button>
          </>
        )}
      </footer>
    </div>
  );
}
