import { enterFullscreen, exitFullscreen, fullscreenSupported, isFullscreen } from '../../platform';
import { useGame } from '../../state';
import { Button, Field, Segmented, Slider } from '../components/common';

export interface PauseMenuProps {
  /** co-op: no Retry, and the race keeps running behind the menu */
  coop: boolean;
  onResume(): void;
  onRetry(): void;
  onQuit(): void;
  /** defaults to toggling the browser fullscreen */
  onFullscreen?(): void;
}

/** Overlay for the race screen. Mounted by game/GameCanvas inside the race wrapper. */
export function PauseMenu(props: PauseMenuProps): JSX.Element {
  const settings = useGame((s) => s.settings);
  const update = useGame((s) => s.updateSettings);
  const toggleFs = props.onFullscreen ?? ((): void => void (isFullscreen() ? exitFullscreen() : enterFullscreen()));
  return (
    <div className="pause-overlay" data-testid="pause-menu" role="dialog" aria-modal="true" aria-label="Paused">
      <div className="pause-card panel">
        <div className="pause-main">
          <h2 className="pause-title">Paused</h2>
          {props.coop ? <p className="muted pause-note">The race keeps running while you are here. Your car coasts.</p> : null}
          <Button variant="primary" size="lg" block data-testid="btn-resume" onClick={props.onResume}>
            Resume
          </Button>
          {props.coop ? null : (
            <Button block data-testid="btn-retry" onClick={props.onRetry}>
              Retry
            </Button>
          )}
          {fullscreenSupported() ? (
            <Button block variant="ghost" data-testid="btn-pause-fullscreen" onClick={toggleFs}>
              Fullscreen
            </Button>
          ) : null}
          <Button block variant="danger" data-testid="btn-quit" onClick={props.onQuit}>
            Quit race
          </Button>
        </div>
        <div className="pause-side">
          <Field label="Master volume">
            <Slider value={settings.master} onChange={(v) => update({ master: v })} label="Master volume" testid="pause-master" />
          </Field>
          <Field label="Music">
            <Slider value={settings.music} onChange={(v) => update({ music: v })} label="Music volume" testid="pause-music" />
          </Field>
          <Field label="Effects">
            <Slider value={settings.sfx} onChange={(v) => update({ sfx: v })} label="Effects volume" testid="pause-sfx" />
          </Field>
          <Field label="Touch layout">
            <Segmented
              label="Touch layout"
              testid="pause-scheme"
              value={settings.controlScheme}
              onChange={(v) => update({ controlScheme: v })}
              options={[
                { value: 'buttons', label: 'Buttons' },
                { value: 'slide', label: 'Slide' },
              ]}
            />
          </Field>
        </div>
      </div>
    </div>
  );
}
