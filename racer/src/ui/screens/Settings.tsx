import { useEffect, useState } from 'react';
import { fullscreenSupported } from '../../platform';
import { useGame } from '../../state';
import { Button, Field, ScreenFrame, Segmented, Slider, Toggle } from '../components/common';

export function SettingsScreen(): JSX.Element {
  const nav = useGame((s) => s.nav);
  const settings = useGame((s) => s.settings);
  const nickname = useGame((s) => s.profile.nickname);
  const update = useGame((s) => s.updateSettings);
  const setNickname = useGame((s) => s.setNickname);
  const resetProfile = useGame((s) => s.resetProfile);
  const showToast = useGame((s) => s.showToast);
  const [draft, setDraft] = useState(nickname);
  const [confirm, setConfirm] = useState(false);

  useEffect(() => setDraft(nickname), [nickname]);
  const commitName = (): void => {
    const clean = Array.from(draft.replace(/[\u0000-\u001f\u007f-\u009f]/g, '').trim()).slice(0, 12).join('');
    if (clean && clean !== nickname) setNickname(clean);
    else setDraft(nickname);
  };

  return (
    <ScreenFrame testid="settings-screen" title="Settings" onBack={() => nav('title')}>
      <div className="settings-grid scroll-y">
        <section className="panel panel-pad">
          <h2 className="panel-title">Sound</h2>
          <Field label="Master volume">
            <Slider value={settings.master} onChange={(v) => update({ master: v })} label="Master volume" testid="set-master" />
          </Field>
          <Field label="Music">
            <Slider value={settings.music} onChange={(v) => update({ music: v })} label="Music volume" testid="set-music" />
          </Field>
          <Field label="Effects">
            <Slider value={settings.sfx} onChange={(v) => update({ sfx: v })} label="Effects volume" testid="set-sfx" />
          </Field>
          <Field label="Mute everything">
            <Toggle checked={settings.muted} onChange={(v) => update({ muted: v })} label="Mute" testid="set-mute" />
          </Field>
        </section>

        <section className="panel panel-pad">
          <h2 className="panel-title">Controls</h2>
          <Field label="Touch layout" hint="Buttons or a slide pad on the left">
            <Segmented
              label="Touch layout"
              testid="set-scheme"
              value={settings.controlScheme}
              onChange={(v) => update({ controlScheme: v })}
              options={[
                { value: 'buttons', label: 'Buttons' },
                { value: 'slide', label: 'Slide' },
              ]}
            />
          </Field>
          <Field label="Auto-accelerate" hint="Gas is always on. Off adds a GAS button.">
            <Toggle checked={settings.autoAccel} onChange={(v) => update({ autoAccel: v })} label="Auto-accelerate" testid="set-autoaccel" />
          </Field>
          <Field label="Vibration" hint="Short buzz on bumps and boosts">
            <Toggle checked={settings.haptics} onChange={(v) => update({ haptics: v })} label="Haptics" testid="set-haptics" />
          </Field>
        </section>

        <section className="panel panel-pad">
          <h2 className="panel-title">Display</h2>
          <Field label="Quality" hint="Auto lowers detail if frames drop">
            <Segmented
              label="Quality"
              testid="set-quality"
              value={settings.quality}
              onChange={(v) => update({ quality: v })}
              options={[
                { value: 'auto', label: 'Auto' },
                { value: 'low', label: 'Low' },
                { value: 'medium', label: 'Med' },
                { value: 'high', label: 'High' },
              ]}
            />
          </Field>
          <Field label="Reduce motion" hint="No shake, speed lines or menu animation">
            <Toggle checked={settings.reducedMotion} onChange={(v) => update({ reducedMotion: v })} label="Reduce motion" testid="set-reduced" />
          </Field>
          <Field label="Play sideways" hint="For phones with rotation lock on">
            <Toggle checked={settings.forceRotate} onChange={(v) => update({ forceRotate: v })} label="Play sideways" testid="set-rotate" />
          </Field>
          <Field label="Fullscreen on race start">
            <Toggle checked={settings.autoFullscreen} onChange={(v) => update({ autoFullscreen: v })} label="Fullscreen on race start" testid="set-autofs" />
          </Field>
          <Field label="Show FPS">
            <Toggle checked={settings.showFps} onChange={(v) => update({ showFps: v })} label="Show FPS" testid="set-fps" />
          </Field>
          {fullscreenSupported() ? null : (
            <p className="help-line muted" data-testid="fs-help">
              Fullscreen is not available in this browser. For the biggest view, rotate your phone; on iPhone use Share, then Add to Home Screen, and start the game from the new icon.
            </p>
          )}
        </section>

        <section className="panel panel-pad">
          <h2 className="panel-title">Driver</h2>
          <Field label="Nickname" hint="Shown to your partner. Up to 12 characters.">
            <input
              className="text-input nick-input"
              data-testid="set-nickname"
              value={draft}
              maxLength={12}
              autoComplete="off"
              autoCapitalize="words"
              spellCheck={false}
              aria-label="Nickname"
              onChange={(e) => setDraft(e.target.value)}
              onBlur={commitName}
              onKeyDown={(e) => {
                if (e.key === 'Enter') e.currentTarget.blur();
              }}
            />
          </Field>
          <Field label="Reset profile" hint="Erases stars, badges and the garage. Settings are kept.">
            {confirm ? (
              <span className="confirm-row">
                <Button size="sm" variant="ghost" onClick={() => setConfirm(false)} data-testid="btn-reset-cancel">
                  Cancel
                </Button>
                <Button
                  size="sm"
                  variant="danger"
                  data-testid="btn-reset-confirm"
                  onClick={() => {
                    resetProfile();
                    setConfirm(false);
                    showToast('Profile reset');
                  }}
                >
                  Erase it
                </Button>
              </span>
            ) : (
              <Button size="sm" variant="ghost" data-testid="btn-reset" onClick={() => setConfirm(true)}>
                Reset
              </Button>
            )}
          </Field>
        </section>
      </div>
    </ScreenFrame>
  );
}
