// STUB (step 0): functional and unstyled. WS-A replaces it with the real Title (docs/PLAN.md 3.1); keep the test ids.
import { useEffect, useState, type ReactElement } from 'react';
import { UK, fmt } from '../../content/uk';
import { clearSavedSession, cleanName, loadName, saveName, savedLocal } from '../../state/profile';
import { currentSession, openOnline, startSolo, urlParams } from '../../game/sessionHost';
import { NAME_MAX } from '../../shared/constants';
import { useApp } from '../../state/store';
import { Frame } from '../common/Frame';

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
    <Frame testId="title-screen">
      <h1>{UK.appTitle}</h1>
      <p>{UK.appSubtitle}</p>
      <p className="note">{UK.titleTagline}</p>
      <label>{UK.nameLabel}
        <input data-testid="name-input" value={name} maxLength={NAME_MAX} placeholder={UK.namePlaceholder} onChange={(e) => setName(e.target.value)} />
      </label>
      <button type="button" className="btn primary" data-testid="btn-create" disabled={!online} onClick={() => currentSession()?.create(me())}>{UK.btnCreate}</button>
      <h2>{UK.openRooms}</h2>
      {snap.rooms.length === 0 ? <p className="note">{UK.noOpenRooms}</p> : null}
      <ul className="rooms">
        {snap.rooms.map((r) => (
          <li key={r.code}><button type="button" className="btn" data-testid={`room-${r.code}`} disabled={!online} onClick={() => currentSession()?.join(r.code, me())}>{fmt(UK.openRoomLine, r)}</button></li>
        ))}
      </ul>
      <label>{UK.codeLabel}
        <input data-testid="code-input" value={code} maxLength={8} placeholder={UK.codePlaceholder} onChange={(e) => setCode(e.target.value.toUpperCase())} />
      </label>
      <button type="button" className="btn" data-testid="btn-join" disabled={!online || code.trim() === ''} onClick={() => currentSession()?.join(code, me())}>{UK.btnJoin}</button>
      {snap.lastError ? <p className="note err" data-testid="title-error">{snap.lastError}</p> : null}
      <p className="note">{UK.howItWorks}</p>
      <p className="note">{UK.spoilerNote}</p>
      {solo ? (
        <>
          <button type="button" className="btn" data-testid="btn-solo" onClick={() => { clearSavedSession(); void startSolo({ resume: false }, me()); }}>{UK.btnSolo}</button>
          {savedLocal() ? <button type="button" className="btn" data-testid="btn-solo-resume" onClick={() => void startSolo({ resume: true }, me())}>{UK.btnResume}</button> : null}
        </>
      ) : null}
    </Frame>
  );
}
