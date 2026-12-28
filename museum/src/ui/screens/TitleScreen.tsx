// The Title (docs/PLAN.md 4.1): the picture, the name, the two ways to meet on two phones, the two ways without a second
// phone, the nights won here and the how-to. The page scrolls. WS-B owns this file.
import { useEffect, useState, type ReactElement } from 'react';
import { TitleArt } from '../../art/index.ts';
import { UK, errorText, fmt } from '../../content/uk.ts';
import { openOnline, startLocal, urlParams } from '../../game/sessionHost.ts';
import { useViewport } from '../../platform/useViewport.ts';
import { NAME_MAX } from '../../shared/constants.ts';
import { cleanName, loadCampaign, loadName, saveName, savedLocal } from '../../state/profile.ts';
import { useApp } from '../../state/store.ts';
import { Button } from '../common/Button.tsx';
import { Lamps } from './Lamps.tsx';
import { Shell } from './Shell.tsx';

export function TitleScreen(): ReactElement {
  const link = useApp((s) => s.snap.link);
  const rooms = useApp((s) => s.snap.rooms);
  const lastError = useApp((s) => (s.snap.status === 'idle' ? s.snap.lastError : null));
  const off = useApp((s) => s.hints.off);
  const [name, setName] = useState(loadName);
  const [code, setCode] = useState(() => (urlParams().get('room') ?? '').toUpperCase().slice(0, 4));
  const { w } = useViewport();
  const saved = savedLocal();
  useEffect(() => { void openOnline(); }, []);
  const online = link === 'online';
  const open = online ? rooms : [];
  const named = (): string => { const n = cleanName(name); saveName(n); return n; };
  const join = (c: string): void => { void openOnline().then((s) => s?.join(c, named())); };
  return (
    <Shell testId="title-screen" className="title">
      <div className="art-frame"><TitleArt w={Math.min(w, 520) - 20} /></div>
      <h1>{UK.appTitle}</h1>
      <p className="subtitle">{UK.appSubtitle}</p>
      <p className="note tagline">{UK.titleTagline}</p>
      <label className="field">{UK.nameLabel}
        <input data-testid="name-input" value={name} maxLength={NAME_MAX} placeholder={UK.namePlaceholder} autoComplete="off"
          onChange={(e) => setName(e.target.value)} onBlur={() => saveName(cleanName(name))} />
      </label>
      <Button kind="primary" className="big" testId="btn-create" disabled={!online} onClick={() => { void openOnline().then((s) => s?.create(named())); }}>{UK.btnCreate}</Button>
      {online ? <p className="note">{UK.howItWorks}</p>
        : link === 'reconnecting' ? <p className="note err" data-testid="offline-note">{UK.offline}</p>
        : <p className="note" data-testid="connecting-note">{UK.connecting}</p>}

      {online ? (
        <section className="rooms">
          <h3>{UK.openRooms}</h3>
          {open.length === 0 ? <p className="note">{UK.noOpenRooms}</p> : null}
          {open.map((r) => <Button key={r.code} className={'room' + (r.live ? ' glow' : '')} testId={`room-${r.code}`} onClick={() => join(r.code)}>{fmt(r.live ? UK.openRoomLine : UK.openRoomEmpty, { code: r.code, name: r.name })}</Button>)}
        </section>
      ) : null}
      {lastError ? <p className="note err" data-testid="title-error">{errorText(lastError)}</p> : null}

      <h3 className="rule">{UK.soloTitle}</h3>
      {saved ? <Button kind="primary" className="big" testId="btn-resume" onClick={() => { void startLocal(saved.mode, { resume: true }); }}>{UK.btnResume}</Button> : null}
      <Button className="two" testId="btn-bot" onClick={() => { void startLocal('bot', {}, named()); }}><span>{UK.btnBot}</span><small>{UK.btnBotSub}</small></Button>
      <Button className="two" testId="btn-hotseat" onClick={() => { void startLocal('hotseat', {}, named()); }}><span>{UK.btnHotseat}</span><small>{UK.btnHotseatSub}</small></Button>

      {/* the list above shows every room one can join: the code is the rare way, so the ways without a phone come first */}
      <div className="join-row">
        <label className="field">{UK.codeLabel}
          <input data-testid="code-input" value={code} maxLength={4} placeholder={UK.codePlaceholder} autoCapitalize="characters" autoComplete="off"
            onChange={(e) => setCode(e.target.value.toUpperCase())} />
        </label>
        <Button testId="btn-join" disabled={!online || code.length !== 4} onClick={() => join(code)}>{UK.btnJoin}</Button>
      </div>

      <h3 className="rule">{UK.campaignTitle}</h3>
      <Lamps campaign={loadCampaign()} />
      <p className="note center">{UK.campaignLocal}</p>
      <div className="title-foot">
        <Button testId="btn-howto" onClick={() => { useApp.getState().setHelpTab('how'); useApp.getState().openHelp(true); }}>{UK.btnHowTo}</Button>
        <Button testId="hints-toggle" onClick={() => useApp.getState().setHints({ ...useApp.getState().hints, off: !off })}>{`${UK.hintsToggle}: ${off ? UK.hintsOff : UK.hintsOn}`}</Button>
      </div>
    </Shell>
  );
}
