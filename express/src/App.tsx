import { useEffect } from 'react';
import { gameAudio } from './game/audioHost';
import { reducedMotion, runtime } from './game/sessionHost';
import { useGame } from './state';
import { SvgDefs } from './ui/board/SvgDefs';
import { GameScreen } from './ui/screens/GameScreen';
import { HowToScreen } from './ui/screens/HowToScreen';
import { LobbyScreen } from './ui/screens/LobbyScreen';
import { ResultsScreen } from './ui/screens/ResultsScreen';
import { SettingsScreen } from './ui/screens/SettingsScreen';
import { TitleScreen } from './ui/screens/TitleScreen';

export function App() {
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
    gameAudio.playMusic(screen === 'game' ? 'journey' : 'lobby');
  }, [screen === 'game']);

  return (
    <>
      <SvgDefs />
      <div className="sky" aria-hidden="true" />
      <div className="moon-glow" aria-hidden="true" />
      {screen === 'title' && <TitleScreen />}
      {screen === 'lobby' && <LobbyScreen />}
      {screen === 'game' && <GameScreen />}
      {screen === 'results' && <ResultsScreen />}
      {screen === 'howto' && <HowToScreen />}
      {screen === 'settings' && <SettingsScreen />}
    </>
  );
}
