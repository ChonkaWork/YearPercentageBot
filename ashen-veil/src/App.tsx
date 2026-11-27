import { useEffect } from 'react';
import { audio } from './audio/audio';
import { useGame } from './state/store';
import { Particles } from './ui/components/Atmosphere';
import { TooltipLayer } from './ui/components/common';
import { Toasts } from './ui/components/TopBar';
import { ChronicleScreen } from './ui/screens/ChronicleScreen';
import { CodexScreen } from './ui/screens/CodexScreen';
import { HintLayer } from './ui/components/Hints';
import { Collection, Credits, HeroSelect, MainMenu, SettingsScreen } from './ui/screens/MenuScreens';
import { RunScreen } from './ui/screens/RunScreen';

export function App() {
  const screen = useGame((s) => s.screen);
  const settings = useGame((s) => s.settings);
  const room = useGame((s) => s.run?.room);

  // Audio can only start after a user gesture.
  useEffect(() => {
    const unlock = () => audio.unlock();
    window.addEventListener('pointerdown', unlock);
    window.addEventListener('keydown', unlock);
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
    };
  }, []);

  useEffect(() => {
    if (screen !== 'run' && screen !== 'settings') audio.setMusic('menu');
  }, [screen]);

  const particles = settings.animations && !settings.reducedMotion;
  const tint = screen === 'run' && room === 'combat' ? 'ember' : screen === 'menu' ? 'ash' : 'ember';
  const classes = ['app', settings.animations ? '' : 'no-anim', settings.reducedMotion ? 'reduced-motion' : ''].filter(Boolean).join(' ');

  return (
    <div className={classes}>
      {screen === 'menu' && <MainMenu />}
      {screen === 'heroSelect' && <HeroSelect />}
      {screen === 'run' && <RunScreen />}
      {screen === 'collection' && <Collection />}
      {screen === 'settings' && <SettingsScreen />}
      {screen === 'credits' && <Credits />}
      {screen === 'chronicle' && <ChronicleScreen />}
      {screen === 'codex' && <CodexScreen />}
      <Particles enabled={particles} density={screen === 'menu' ? 1.2 : 0.7} tint={tint} />
      <Toasts />
      <HintLayer />
      <TooltipLayer />
    </div>
  );
}
