// The title (docs/PLAN.md 3.1): name, create, the open rooms, the code. The socket opens when it mounts.
import { useEffect, useState, type ReactElement } from 'react';
import { UK, fmt } from '../../content/uk';
import { clearSavedSession, cleanName, loadName, saveName, savedLocal } from '../../state/profile';
import { currentSession, openOnline, startSolo, urlParams } from '../../game/sessionHost';
import { NAME_MAX } from '../../shared/constants';
import { useApp } from '../../state/store';
import { Frame } from '../common/Frame';
import { TitleClock } from './TitleArt';

export function TitleScreen(): ReactElement {
  const snap = useApp((s) => s.snap);
  const debug = useApp((s) => s.debug);
  const [name, setName] = useState(() => loadName());
  const [code, setCode] = useState(() => (urlParams().get('room') ?? '').toUpperCase());
  useEffect(() => { void openOnline(); }, []);
  const online = snap.link === 'online';
  const me = (): string => { const n = cleanName(name); saveName(n); return n; };
  const solo = debug || urlParams().has('solo');
  return (
    <Frame testId="title-screen" className="title">
      <div className="title-hero">
        <TitleClock />
        <h1>{UK.appTitle}</h1>
        <p className="subtitle">{UK.appSubtitle}</p>
        <p className="tagline">{UK.titleTagline}</p>
      </div>

      <div className="card form">
        <label className="field">{UK.nameLabel}
          <input data-testid="name-input" value={name} maxLength={NAME_MAX} placeholder={UK.namePlaceholder} autoComplete="off" onChange={(e) => setName(e.target.value)} />
        </label>
        <button type="button" className="btn primary big" data-testid="btn-create" disabled={!online} onClick={() => currentSession()?.create(me())}>{UK.btnCreate}</button>
      </div>

      <div className="card form">
        <h2>{UK.openRooms}</h2>
        {snap.rooms.length === 0 ? <p className="muted">{UK.noOpenRooms}</p> : null}
        <ul className="rooms">
          {snap.rooms.map((r) => (
            <li key={r.code}><button type="button" className="btn room" data-testid={`room-${r.code}`} disabled={!online} onClick={() => currentSession()?.join(r.code, me())}>
              <span>{fmt(UK.openRoomLine, r)}</span><span aria-hidden="true">›</span>
            </button></li>
          ))}
        </ul>
        <div className="join-row">
          <label className="field grow">{UK.codeLabel}
            <input data-testid="code-input" value={code} maxLength={8} placeholder={UK.codePlaceholder} inputMode="text" autoCapitalize="characters" autoComplete="off" onChange={(e) => setCode(e.target.value.toUpperCase())} />
          </label>
          <button type="button" className="btn" data-testid="btn-join" disabled={!online || code.trim() === ''} onClick={() => currentSession()?.join(code, me())}>{UK.btnJoin}</button>
        </div>
        {snap.lastError ? <p className="note err" role="alert" data-testid="title-error">{snap.lastError}</p> : null}
      </div>

      <div className="fine">
        <p>{UK.howItWorks}</p>
        <p>{UK.spoilerNote}</p>
      </div>
      {solo ? (
        <div className="card form">
          <button type="button" className="btn" data-testid="btn-solo" onClick={() => { clearSavedSession(); void startSolo({ resume: false }, me()); }}>{UK.btnSolo}</button>
          {savedLocal() ? <button type="button" className="btn" data-testid="btn-solo-resume" onClick={() => void startSolo({ resume: true }, me())}>{UK.btnResume}</button> : null}
        </div>
      ) : null}
    </Frame>
  );
}
