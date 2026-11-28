import { useEffect } from 'react';
import { gameAudio } from './game/audioHost';
import { reducedMotion, runtime, urlParams } from './game/sessionHost';
import { useGame } from './state';
import { SvgDefs } from './ui/board/SvgDefs';
import { Gallery2 } from './ui2/Gallery2';
import { Game2Screen } from './ui2/screens/Game2Screen';
import { HowTo2Screen } from './ui2/screens/HowTo2Screen';
import { Results2Screen } from './ui2/screens/Results2Screen';
import { GameScreen } from './ui/screens/GameScreen';
import { HowToScreen } from './ui/screens/HowToScreen';
import { LobbyScreen } from './ui/screens/LobbyScreen';
import { ResultsScreen } from './ui/screens/ResultsScreen';
import { SettingsScreen } from './ui/screens/SettingsScreen';
import { TitleScreen } from './ui/screens/TitleScreen';

/** `?gallery2` shows the night drawing-kit gallery instead of the app (PLAN-V2 8.4). */
export function App() {
  return urlParams().has('gallery2') ? <Gallery2 /> : <AppShell />;
}

function AppShell() {
  const screen = useGame((s) => s.screen);
  const settings = useGame((s) => s.settings);
  const nav = useGame((s) => s.nav);
  const update = useGame((s) => s.updateSettings);

  // first launch: the how-to opens once
  useEffect(() => {
    if (!useGame.getState().settings.seenHowTo) {
      nav('howto');
      update({ seenHowTo: true });
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // unlock audio on every gesture until it runs
  useEffect(() => {
    const unlock = (): void => gameAudio.unlock();
    window.addEventListener('pointerdown', unlock, true);
    window.addEventListener('keydown', unlock, true);
    return () => { window.removeEventListener('pointerdown', unlock, true); window.removeEventListener('keydown', unlock, true); };
  }, []);

  useEffect(() => {
    gameAudio.setVolumes({ master: settings.master, music: settings.music, sfx: settings.sfx, muted: settings.muted });
    gameAudio.setMusicSource(settings.musicSource);
  }, [settings.master, settings.music, settings.sfx, settings.muted, settings.musicSource]);

  useEffect(() => {
    document.documentElement.dataset.reduced = String(reducedMotion());
    runtime.refresh();
  }, [settings.reducedMotion, settings.trainAfter]);
  useEffect(() => {
    const mq = typeof matchMedia !== 'undefined' ? matchMedia('(prefers-reduced-motion: reduce)') : null;
    if (!mq) return undefined;
    const on = (): void => { document.documentElement.dataset.reduced = String(reducedMotion()); };
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);

  useEffect(() => {
    gameAudio.playMusic(screen === 'game' || screen === 'game2' ? 'journey' : 'lobby');
  }, [screen === 'game' || screen === 'game2']);

  return (
    <>
      <SvgDefs />
      <div className="sky" aria-hidden="true" />
      <div className="moon-glow" aria-hidden="true" />
      {screen === 'title' && <TitleScreen />}
      {screen === 'lobby' && <LobbyScreen />}
      {screen === 'game' && <GameScreen />}
      {screen === 'results' && <ResultsScreen />}
      {screen === 'game2' && <Game2Screen />}
      {screen === 'results2' && <Results2Screen />}
      {screen === 'howto2' && <HowTo2Screen />}
      {screen === 'howto' && <HowToScreen />}
      {screen === 'settings' && <SettingsScreen />}
    </>
  );
}
