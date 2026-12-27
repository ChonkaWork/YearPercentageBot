// The Title (docs/PLAN.md 4.1). Bare in step 0; WS-B owns this file.
import { useEffect, useState, type ReactElement } from 'react';
import { TitleArt } from '../../art/index.ts';
import { UK, fmt } from '../../content/uk.ts';
import { openOnline, startLocal, urlParams } from '../../game/sessionHost.ts';
import { NAME_MAX } from '../../shared/constants.ts';
import { cleanName, loadCampaign, loadName, saveName, savedLocal } from '../../state/profile.ts';
import { useApp } from '../../state/store.ts';
import { Button } from '../common/Button.tsx';
import { Lamps } from './Lamps.tsx';

export function TitleScreen(): ReactElement {
  const link = useApp((s) => s.snap.link);
  const rooms = useApp((s) => s.snap.rooms);
  const off = useApp((s) => s.hints.off);
  const [name, setName] = useState(loadName);
  const [code, setCode] = useState(() => (urlParams().get('room') ?? '').toUpperCase().slice(0, 4));
  const saved = savedLocal();
  useEffect(() => { void openOnline(); }, []);
  const online = link === 'online';
  const named = (): string => { const n = cleanName(name); saveName(n); return n; };
  const join = (c: string): void => { void openOnline().then((s) => s?.join(c, named())); };
  return (
    <main className="screen" data-testid="title-screen">
      <TitleArt w={320} />
      <h1>{UK.appTitle}</h1>
      <p>{UK.appSubtitle}</p>
      <p className="note">{UK.titleTagline}</p>
      <label className="field">{UK.nameLabel}
        <input data-testid="name-input" value={name} maxLength={NAME_MAX} placeholder={UK.namePlaceholder} onChange={(e) => setName(e.target.value)} />
      </label>
      {link === 'reconnecting' ? <p className="note err">{UK.offline}</p> : null}
      <Button kind="primary" testId="btn-create" disabled={!online} onClick={() => { void openOnline().then((s) => s?.create(named())); }}>{UK.btnCreate}</Button>
      <p className="note">{rooms.length === 0 ? UK.noOpenRooms : UK.openRooms}</p>
      {rooms.map((r) => <Button key={r.code} testId={`room-${r.code}`} disabled={!online} onClick={() => join(r.code)}>{fmt(UK.openRoomLine, { code: r.code, name: r.name })}</Button>)}
      <div className="row">
        <label className="field">{UK.codeLabel}
          <input data-testid="code-input" value={code} maxLength={4} placeholder={UK.codePlaceholder} onChange={(e) => setCode(e.target.value.toUpperCase())} />
        </label>
        <Button testId="btn-join" disabled={!online || code.length !== 4} onClick={() => join(code)}>{UK.btnJoin}</Button>
      </div>
      <p className="note">{UK.soloTitle}</p>
      {saved ? <Button kind="primary" testId="btn-resume" onClick={() => { void startLocal(saved.mode, { resume: true }); }}>{UK.btnResume}</Button> : null}
      <Button testId="btn-bot" onClick={() => { void startLocal('bot', {}, named()); }}>{UK.btnBot}</Button>
      <Button testId="btn-hotseat" onClick={() => { void startLocal('hotseat', {}, named()); }}>{UK.btnHotseat}</Button>
      <p className="note">{UK.campaignLocal}</p>
      <Lamps campaign={loadCampaign()} />
      <div className="row">
        <Button testId="btn-howto" onClick={() => useApp.getState().openHelp(true)}>{UK.btnHowTo}</Button>
        <Button testId="hints-toggle" onClick={() => useApp.getState().setHints({ ...useApp.getState().hints, off: !off })}>{`${UK.hintsToggle}: ${off ? UK.hintsOff : UK.hintsOn}`}</Button>
      </div>
    </main>
  );
}
