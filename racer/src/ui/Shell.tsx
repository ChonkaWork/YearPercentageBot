import { useEffect, useRef, useSyncExternalStore, type ReactNode } from 'react';
import './ui.css';
import { audio } from '../audio';
import type { CoopSession } from '../net/session';
import { useGame } from '../state';
import { SvgDefs } from './components/common';
import { CampaignScreen } from './screens/Campaign';
import { GarageScreen } from './screens/Garage';
import { MultiplayerScreen } from './screens/Multiplayer';
import { ResultsScreen } from './screens/Results';
import { RoomScreen } from './screens/Room';
import { SettingsScreen } from './screens/Settings';
import { TitleScreen } from './screens/Title';

const TOAST_MS = 3400;

/** Routes on `useGame().screen`. Content and previews come from the surrounding `EnvProvider`. */
export function Shell(props: { session: CoopSession; raceSlot: ReactNode }): JSX.Element {
  const { session } = props;
  const screen = useGame((s) => s.screen);
  const nav = useGame((s) => s.nav);
  const toast = useGame((s) => s.toast);
  const showToast = useGame((s) => s.showToast);
  const reduced = useGame((s) => s.settings.reducedMotion);
  const master = useGame((s) => s.settings.master);
  const music = useGame((s) => s.settings.music);
  const sfx = useGame((s) => s.settings.sfx);
  const muted = useGame((s) => s.settings.muted);
  const setLastRoomCode = useGame((s) => s.setLastRoomCode);
  const view = useSyncExternalStore(session.subscribe, session.view);
  const lastCode = useRef('');

  useEffect(() => {
    audio.setVolumes({ master, music, sfx, muted });
  }, [master, music, sfx, muted]);

  // Menu and results music; the race screen belongs to the game controller.
  useEffect(() => {
    if (screen === 'results') audio.playMusic('results');
    else if (screen !== 'race') audio.playMusic('menu');
  }, [screen]);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => showToast(null), TOAST_MS);
    return () => window.clearTimeout(t);
  }, [toast, showToast]);

  // Remember the room code of every room we are in (offered as "Rejoin" later).
  const code = view.room?.code ?? '';
  useEffect(() => {
    if (code && code !== lastCode.current) {
      lastCode.current = code;
      setLastRoomCode(code);
    }
  }, [code, setLastRoomCode]);

  // Multiplayer <-> room follow the session.
  const inRoom = view.status === 'in-room' && view.room !== null;
  useEffect(() => {
    if (screen === 'multiplayer' && inRoom) nav('room');
    else if (screen === 'room' && !inRoom) nav('multiplayer');
  }, [screen, inRoom, nav]);

  let body: ReactNode;
  switch (screen) {
    case 'title':
      body = <TitleScreen />;
      break;
    case 'campaign':
      body = <CampaignScreen />;
      break;
    case 'garage':
      body = <GarageScreen />;
      break;
    case 'settings':
      body = <SettingsScreen />;
      break;
    case 'multiplayer':
      body = <MultiplayerScreen session={session} />;
      break;
    case 'room':
      body = <RoomScreen session={session} />;
      break;
    case 'results':
      body = <ResultsScreen session={session} />;
      break;
    case 'race':
      body = (
        <div className="race-wrap" data-testid="race-screen">
          {props.raceSlot}
        </div>
      );
      break;
    default:
      body = <TitleScreen />;
  }

  return (
    <div
      className={`ag-root${reduced ? ' reduced' : ''}`}
      onPointerDownCapture={() => audio.unlock()}
      onKeyDownCapture={() => audio.unlock()}
    >
      <SvgDefs />
      {body}
      {toast ? (
        <div className="toast" role="status" data-testid="toast" key={toast}>
          <span>{toast}</span>
        </div>
      ) : null}
    </div>
  );
}
