import { useEffect, useState } from 'react';
import { audio, type MusicTrack } from '../../audio/audio';
import type { BackdropId } from '../../content/artIds';
import type { RunState } from '../../engine/types';
import { useGame } from '../../state/store';
import { Backdrop } from '../components/Atmosphere';
import { Modal } from '../components/common';
import { DeckActionOverlay } from '../components/DeckViews';
import { TopBar } from '../components/TopBar';
import { CombatScreen } from './combat/CombatScreen';
import { MapScreen, MapView } from './MapScreen';
import { EndScreen } from './EndScreen';
import { EventScreen, RestScreen, RewardScreen, ShopScreen, TreasureScreen } from './Rooms';

function actBackdrop(run: RunState): BackdropId {
  const node = run.currentNodeId ? run.map.nodes[run.currentNodeId] : null;
  return node && node.row > run.map.wardenRow ? 'reach' : 'marches';
}

export function musicFor(run: RunState | null): MusicTrack {
  if (!run) return 'menu';
  switch (run.room) {
    case 'combat':
      return run.combat?.kind === 'boss' ? 'boss' : 'combat';
    case 'rest':
      return 'camp';
    case 'victory':
    case 'defeat':
      return 'menu';
    default:
      return 'map';
  }
}

export function RunScreen() {
  const run = useGame((s) => s.run);
  const endedCombat = useGame((s) => s.endedCombat);
  const clearEnded = useGame((s) => s.clearEndedCombat);
  const animations = useGame((s) => s.settings.animations);
  const selectNode = useGame((s) => s.selectNode);
  const [mapOpen, setMapOpen] = useState(false);

  // Keep the finished combat on screen briefly so the final blow and deaths can be seen.
  useEffect(() => {
    if (!endedCombat) return;
    const t = window.setTimeout(clearEnded, animations ? (endedCombat.phase === 'victory' ? 1300 : 1700) : 150);
    return () => window.clearTimeout(t);
  }, [endedCombat, clearEnded, animations]);

  const lingering = !!endedCombat && run?.room !== 'combat';
  useEffect(() => {
    if (!lingering) audio.setMusic(musicFor(run));
  }, [run?.room, run?.combat?.kind, lingering, run]);

  if (!run) return null;

  let body: JSX.Element;
  let backdrop: BackdropId | null = actBackdrop(run);
  if (lingering) {
    body = <CombatScreen combat={endedCombat!} readOnly />;
    backdrop = null;
  } else {
    switch (run.room) {
      case 'combat':
        body = <CombatScreen combat={run.combat!} />;
        backdrop = null;
        break;
      case 'map':
        body = <MapScreen run={run} onSelect={selectNode} />;
        break;
      case 'reward':
        body = <RewardScreen run={run} />;
        break;
      case 'shop':
        body = <ShopScreen run={run} />;
        break;
      case 'rest':
        body = <RestScreen run={run} />;
        backdrop = 'camp';
        break;
      case 'event':
        body = <EventScreen run={run} />;
        break;
      case 'treasure':
        body = <TreasureScreen run={run} />;
        break;
      default:
        body = <EndScreen run={run} />;
        backdrop = run.outcome?.victory ? 'menu' : 'sanctum';
        break;
    }
  }
  const ended = run.room === 'victory' || run.room === 'defeat';
  return (
    <div className="screen run-screen" data-room={lingering ? 'combat' : run.room}>
      {backdrop && <Backdrop id={backdrop} dim={run.room !== 'rest'} />}
      {!(ended && !lingering) && <TopBar onShowMap={run.room !== 'map' ? () => setMapOpen(true) : undefined} />}
      <main className="run-body" key={lingering ? 'combat' : run.room}>
        {body}
      </main>
      {run.deckAction && !lingering && <DeckActionOverlay />}
      {mapOpen && (
        <Modal title="The Road Ahead" onClose={() => setMapOpen(false)} wide className="map-modal">
          <MapView run={run} readOnly />
        </Modal>
      )}
    </div>
  );
}
