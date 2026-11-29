import { useState } from 'react';
import { UK } from '../../content/uk';
import { gameAudio } from '../../game/audioHost';
import { HintsRow, runtime } from '../../game/sessionHost';
import { BOT_LEVELS, MAP_MODES, MUSIC_SOURCES, REDUCED_MOTION, TRAIN_AFTER, useGame } from '../../state';
import { BackIcon } from '../components/Icons';

function Seg<K extends string>({ id, value, options, labels, onChange }: { id: string; value: K; options: readonly K[]; labels: Record<K, string>; onChange(v: K): void }) {
  return (
    <div className="seg" data-testid={`set-${id}`} role="group">
      {options.map((o) => (
        <button key={o} type="button" aria-pressed={value === o} data-testid={`set-${id}-${o}`} onClick={() => { gameAudio.playSfx('click'); onChange(o); }}>{labels[o]}</button>
      ))}
    </div>
  );
}

function Switch({ id, on, onChange, label }: { id: string; on: boolean; onChange(v: boolean): void; label: string }) {
  return <button type="button" role="switch" className="switch" aria-checked={on} aria-label={label} data-testid={`set-${id}`} onClick={() => { gameAudio.playSfx('click'); onChange(!on); }} />;
}

export function SettingsScreen() {
  const s = useGame((x) => x.settings);
  const update = useGame((x) => x.updateSettings);
  const reset = useGame((x) => x.resetAll);
  const nav = useGame((x) => x.nav);
  const session = useGame((x) => x.session);
  const session2 = useGame((x) => x.session2);
  const [ask, setAsk] = useState(false);
  const back = (): void => { gameAudio.playSfx('back'); nav(session2 && session2.status === 'playing' ? 'game2' : session && session.status === 'playing' ? 'game' : 'title'); };
  const set = (patch: Parameters<typeof update>[0]): void => { update(patch); queueMicrotask(() => runtime.refresh()); };

  return (
    <div className="screen settings-screen" data-testid="settings-screen">
      <div className="topnav">
        <button className="iconbtn" onClick={back} aria-label={UK.back} data-testid="btn-back"><BackIcon /></button>
        <h2 className="display" style={{ fontSize: 30 }}>{UK.btnSettings}</h2>
        <span style={{ width: 44 }} />
      </div>
      <div className="screen-inner">
        <div className="panel">
          <div className="set-row">
            <label htmlFor="set-name">{UK.set.name}</label>
            <input id="set-name" className="field" style={{ maxWidth: 200, minHeight: 40, fontSize: 18 }} data-testid="set-name" value={s.name} maxLength={16}
              onChange={(e) => update({ name: e.target.value })} onBlur={(e) => { if (!e.target.value.trim()) update({ name: UK.defaultName }); }} />
          </div>
          <div className="set-row">
            <span className="lab">{UK.set.sound}</span>
            <span className="row">
              <input type="range" min={0} max={1} step={0.05} value={s.sfx} data-testid="set-sfx" aria-label={UK.set.sound} onChange={(e) => update({ sfx: Number(e.target.value) })} />
              <Switch id="sound" on={!s.muted} onChange={(v) => update({ muted: !v })} label={UK.set.sound} />
            </span>
          </div>
          <div className="set-row">
            <span className="lab">{UK.set.music}</span>
            <input type="range" min={0} max={1} step={0.05} value={s.music} data-testid="set-music" aria-label={UK.set.music} onChange={(e) => update({ music: Number(e.target.value) })} />
          </div>
          <div className="set-row stack">
            <span className="lab">{UK.set.musicSource}</span>
            <Seg id="musicSource" value={s.musicSource} options={MUSIC_SOURCES} labels={UK.setOptions.musicSource} onChange={(v) => update({ musicSource: v })} />
          </div>
          <div className="set-row">
            <span className="lab">{UK.set.haptics}</span>
            <Switch id="haptics" on={s.haptics} onChange={(v) => update({ haptics: v })} label={UK.set.haptics} />
          </div>
          <div className="set-row stack">
            <span className="lab">{UK.set.trainAfter}</span>
            <Seg id="trainAfter" value={s.trainAfter} options={TRAIN_AFTER} labels={UK.setOptions.trainAfter} onChange={(v) => set({ trainAfter: v })} />
          </div>
          <div className="set-row stack">
            <span className="lab">{UK.set.reducedMotion}</span>
            <Seg id="reducedMotion" value={s.reducedMotion} options={REDUCED_MOTION} labels={UK.setOptions.reducedMotion} onChange={(v) => set({ reducedMotion: v })} />
          </div>
          <div className="set-row stack">
            <span className="lab">{UK.set.botLevel}</span>
            <Seg id="botLevel" value={s.botLevel} options={BOT_LEVELS} labels={UK.setOptions.botLevel} onChange={(v) => update({ botLevel: v })} />
          </div>
          <div className="set-row stack">
            <span className="lab">{UK.set.mapMode}</span>
            <Seg id="mapMode" value={s.mapMode} options={MAP_MODES} labels={UK.setOptions.mapMode} onChange={(v) => update({ mapMode: v })} />
          </div>
          <HintsRow />
        </div>
        {ask ? (
          <button className="btn" data-testid="set-reset-confirm" onClick={() => { reset(); setAsk(false); }}>{UK.confirmReset}</button>
        ) : (
          <button className="btn quiet" data-testid="set-reset" onClick={() => setAsk(true)}>{UK.set.reset}</button>
        )}
      </div>
    </div>
  );
}
