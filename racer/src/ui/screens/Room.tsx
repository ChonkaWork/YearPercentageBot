import { useMemo, useState, useSyncExternalStore } from 'react';
import { CAR_IDS, TRACK_IDS } from '../../shared/constants';
import type { CarId, TrackId } from '../../shared/types';
import type { CoopSession } from '../../net/session';
import { enterFullscreen, fullscreenSupported, isTouchDevice } from '../../platform';
import { useGame } from '../../state';
import { CampaignBrowser } from '../components/CampaignBrowser';
import { Button, Icon, PaintDot, PreviewCanvas, ScreenFrame } from '../components/common';
import { useEnv } from '../env';
import { codeCells, roomVM, trackAtIndex, trackIndexOf } from '../model';

function PlayerCard(props: {
  testid: string;
  who: 'me' | 'partner';
  nick: string;
  carId: CarId;
  paint: number;
  ready: boolean | null;
  link: 'ok' | 'weak' | 'lost' | null;
  empty?: boolean;
  role: string;
}): JSX.Element {
  const { content, previews } = useEnv();
  const paint = content.paints[props.paint] ?? content.paints[0];
  const car = content.getCar(props.carId);
  return (
    <div className={`player-card panel ${props.who}${props.empty ? ' is-empty' : ''}`} data-testid={props.testid} data-ready={props.ready ? '1' : '0'} data-link={props.link ?? ''}>
      <div className="player-head">
        <span className="eyebrow">{props.role}</span>
        {props.ready !== null && !props.empty ? (
          <span className={`ready-lamp${props.ready ? ' is-on' : ''}`} title={props.ready ? 'Ready' : 'Not ready'}>
            <i /> {props.ready ? 'Ready' : 'Not ready'}
          </span>
        ) : null}
      </div>
      {props.empty ? (
        <div className="player-wait">
          <span className="wait-dots" aria-hidden="true">
            <i />
            <i />
            <i />
          </span>
          <span className="muted">Waiting for your partner</span>
        </div>
      ) : (
        <>
          <div className="player-car">
            <PreviewCanvas draw={(c) => previews.drawCarPreview(c, props.carId, props.paint)} drawKey={`${props.carId}:${props.paint}`} w={200} h={100} label={car.name} />
          </div>
          <div className="player-nick display">{props.nick}</div>
          <div className="player-sub muted">
            <PaintDot paint={paint} size={12} /> {car.name}
            {props.link ? (
              <span className={`link-chip link-${props.link}`} data-testid={`${props.testid}-link`}>
                {props.link === 'ok' ? 'Link good' : props.link === 'weak' ? 'Link weak' : 'Link lost'}
              </span>
            ) : null}
          </div>
        </>
      )}
    </div>
  );
}

export function RoomScreen({ session }: { session: CoopSession }): JSX.Element | null {
  const { content } = useEnv();
  const view = useSyncExternalStore(session.subscribe, session.view);
  const profile = useGame((s) => s.profile);
  const autoFs = useGame((s) => s.settings.autoFullscreen);
  const nav = useGame((s) => s.nav);
  const room = view.room;
  const [copied, setCopied] = useState(false);
  const [browse, setBrowse] = useState<TrackId | null>(null);
  const [suggested, setSuggested] = useState<TrackId | null>(null);

  const myMask = useMemo(() => content.unlockedTrackMask(profile.results), [content, profile.results]);
  if (!room) return null;
  const vm = roomVM(room);
  const partner = room.partner;
  const mask = { a: myMask, b: partner?.progMask ?? 0 };
  const hostPick: TrackId = TRACK_IDS[Math.max(0, Math.min(TRACK_IDS.length - 1, room.trackIndex))];
  const selected: TrackId = vm.isHost ? hostPick : (browse ?? hostPick);
  const hostTrack = trackAtIndex(content, room.trackIndex);

  const tags: Partial<Record<TrackId, string>> = {};
  if (!vm.isHost) tags[hostPick] = 'HOST PICK';
  if (vm.isHost && partner && partner.suggest >= 0 && TRACK_IDS[partner.suggest]) tags[TRACK_IDS[partner.suggest]] = 'PARTNER SUGGESTS';
  if (!vm.isHost && suggested && suggested !== hostPick) tags[suggested] = 'YOU SUGGEST';

  const copy = (): void => {
    try {
      void navigator.clipboard?.writeText(room.code.toUpperCase());
    } catch {
      /* clipboard may be blocked; the code is on screen anyway */
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1600);
  };
  const goFullscreen = (): void => {
    if (autoFs && isTouchDevice() && fullscreenSupported()) void enterFullscreen();
  };
  const notice = room.notice ?? view.error;
  const cars = CAR_IDS;
  const partnerCar: CarId = cars[Math.max(0, Math.min(cars.length - 1, partner?.carIndex ?? 0))];

  const pickPanel = ((): JSX.Element => {
    if (vm.mode === 'spectate') {
      return (
        <div className="panel panel-pad status-panel" data-testid="spectate-panel">
          <div className="race-lights" aria-hidden="true">
            <i />
            <i />
            <i />
          </div>
          <h2 className="panel-title">Race in progress</h2>
          <p className="muted">You will join the next race as soon as this one ends. Hang tight.</p>
        </div>
      );
    }
    if (vm.mode !== 'lobby') {
      return (
        <div className="panel panel-pad status-panel" data-testid="room-loading">
          <div className="spinner" aria-hidden="true" />
          <h2 className="panel-title">{vm.mode === 'loading' ? 'Loading the race' : vm.mode === 'racing' ? 'Race under way' : 'Wrapping up'}</h2>
          <p className="muted">{hostTrack ? hostTrack.name : 'Get ready'}</p>
        </div>
      );
    }
    return (
      <div className="room-picker scroll-y" data-testid="room-picker">
        {!vm.isHost ? (
          <div className="picker-bar panel">
            <span className="muted">Host picked</span>
            <b className="display">{hostTrack?.name ?? '...'}</b>
            <div className="spacer" />
            <Button
              size="sm"
              variant="teal"
              data-testid="btn-suggest"
              disabled={selected === hostPick}
              onClick={() => {
                const i = trackIndexOf(selected);
                if (i >= 0) {
                  session.suggestTrack(i);
                  setSuggested(selected);
                }
              }}
            >
              Suggest this track
            </Button>
          </div>
        ) : null}
        <CampaignBrowser
          results={profile.results}
          selected={selected}
          mask={mask}
          tags={tags}
          onSelect={(id) => {
            if (vm.isHost) {
              if (content.trackFromMask(mask.a, mask.b, id)) session.selectTrack(trackIndexOf(id));
            } else setBrowse(id);
          }}
        />
      </div>
    );
  })();

  return (
    <ScreenFrame
      testid="room-screen"
      title="Room"
      className="room-screen"
      right={
        <>
          {!view.connected ? (
            <span className="chip chip-red" data-testid="room-reconnecting">
              Reconnecting...
            </span>
          ) : null}
          <span className="duel-score chip" data-testid="duel-score" data-me={room.duel[0]} data-partner={room.duel[1]}>
            <span className="eyebrow">Duel</span>
            <span className="duel-num display">
              <b className="me">{room.duel[0]}</b>
              <i>:</i>
              <b className="them">{room.duel[1]}</b>
            </span>
          </span>
          <Button
            variant="ghost"
            sfx="back"
            data-testid="btn-leave"
            onClick={() => {
              session.leave();
              nav('multiplayer');
            }}
          >
            Leave
          </Button>
        </>
      }
    >
      <div className="room-grid">
        <aside className="room-left scroll-y">
          <div className="room-code-card panel">
            <div className="room-code-label">
              <span className="eyebrow">Room code</span>
              <span className="eyebrow role-chip">{vm.isHost ? 'You host' : 'You joined'}</span>
            </div>
            <div className="room-code-row">
              <div className="code-boxes big" data-testid="room-code" data-code={room.code} aria-label={`Room code ${room.code.toUpperCase()}`}>
                {codeCells(room.code).map((c, i) => (
                  <span key={i} className="code-cell display is-filled">
                    {c}
                  </span>
                ))}
              </div>
              <Button iconOnly variant="ghost" data-testid="btn-copy-code" aria-label="Copy code" onClick={copy}>
                <Icon name={copied ? 'check' : 'copy'} />
              </Button>
            </div>
          </div>

          <div className="players">
            <PlayerCard testid="player-me" who="me" role="You" nick={profile.nickname} carId={profile.carId} paint={profile.paint} ready={vm.isHost ? true : room.meReady} link={null} />
            <PlayerCard
              testid="player-partner"
              who="partner"
              role="Partner"
              nick={partner?.nick ?? ''}
              carId={partnerCar}
              paint={partner?.paint ?? 0}
              ready={partner ? (vm.isHost ? partner.ready : true) : null}
              link={partner?.link ?? null}
              empty={!partner}
            />
          </div>

          <div className="room-actions">
            {vm.isHost ? (
              <>
                <Button
                  variant="primary"
                  size="lg"
                  block
                  data-testid="btn-start-coop"
                  disabled={!vm.startEnabled}
                  onClick={() => {
                    goFullscreen();
                    session.start();
                  }}
                >
                  {vm.startLabel}
                </Button>
                {vm.waitingForReady ? <p className="muted action-hint">Waiting for your partner to ready up</p> : null}
              </>
            ) : (
              <Button
                variant={room.meReady ? 'teal' : 'primary'}
                size="lg"
                block
                data-testid="btn-ready"
                aria-pressed={room.meReady}
                disabled={vm.mode !== 'lobby'}
                onClick={() => {
                  if (!room.meReady) goFullscreen();
                  session.setReady(!room.meReady);
                }}
              >
                {room.meReady ? (
                  <>
                    <Icon name="check" /> Ready
                  </>
                ) : (
                  'Ready up'
                )}
              </Button>
            )}
          </div>
        </aside>
        <section className="room-right">
          {notice ? (
            <p className="notice-banner room-notice" role="status" data-testid="room-notice">
              {notice}
            </p>
          ) : null}
          {pickPanel}
        </section>
      </div>
    </ScreenFrame>
  );
}
