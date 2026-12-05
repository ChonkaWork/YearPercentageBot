import { useEffect, useState, type ReactElement } from 'react';
import { fmt, UK } from '../../content/uk';
import { currentSession, openOnline, startLocal, urlParams } from '../../game/sessionHost';
import { NAME_MAX } from '../../shared/constants';
import { cleanName, loadName, saveName, savedLocal } from '../../state/profile';
import { useApp } from '../../state/store';
import { TitleArt } from '../art/TitleArt';

export function TitleScreen(): ReactElement {
  const snap = useApp((s) => s.snap);
  const openSheet = useApp((s) => s.openSheet);
  const [name, setName] = useState(loadName);
  const [code, setCode] = useState(() => (urlParams().get('room') ?? '').replace(/\D/g, '').slice(0, 4));
  const saved = savedLocal();
  useEffect(() => { void openOnline(); }, []);
  const online = snap.link === 'online';
  const commit = (): string => { const n = cleanName(name); saveName(n); return n; };
  const err = snap.lastError && snap.status === 'idle' ? snap.lastError : null;
  const joinCode = (): void => currentSession()?.join(code.trim().toUpperCase(), commit());

  return (
    <main className="screen title" data-testid="title-screen">
      <div className="title-hero">
        <TitleArt />
        <h1>{UK.appTitle}</h1>
        <p className="subtitle">{UK.appSubtitle}</p>
        <p className="tagline">{UK.titleTagline}</p>
      </div>
      <label className="field"><span>{UK.nameLabel}</span>
        <input data-testid="name-input" value={name} maxLength={NAME_MAX} placeholder={UK.namePlaceholder} autoComplete="off" onChange={(e) => setName(e.target.value)} onBlur={() => saveName(cleanName(name))} />
      </label>

      <h2 className="sec">{UK.onlineTitle}</h2>
      <button type="button" className="btn primary" data-testid="btn-create" disabled={!online} onClick={() => currentSession()?.create(commit())}>{UK.btnCreate}</button>
      <h3 className="sub">{UK.openRooms}</h3>
      {snap.link === 'offline' ? <p className="note err" data-testid="offline-note">{UK.offline}</p>
        : snap.link !== 'online' ? <p className="note" data-testid="connecting-note">{UK.connecting}</p>
        : snap.rooms.length === 0 ? <p className="note">{UK.noOpenRooms}</p>
        : <ul className="rooms">{snap.rooms.map((r) => (
            <li key={r.code}><button type="button" className="btn room" data-testid={`room-${r.code}`} onClick={() => currentSession()?.join(r.code, commit())}>{fmt(UK.openRoomLine, { code: r.code, name: r.name })}</button></li>
          ))}</ul>}
      <div className="join-row">
        <label className="field grow"><span>{UK.codeLabel}</span>
          <input data-testid="code-input" value={code} maxLength={4} inputMode="text" autoCapitalize="characters" placeholder={UK.codePlaceholder} onChange={(e) => setCode(e.target.value.toUpperCase())} />
        </label>
        <button type="button" className="btn" data-testid="btn-join" disabled={!online || code.length < 1} onClick={joinCode}>{UK.btnJoin}</button>
      </div>
      {err ? <p className="note err" data-testid="title-error">{(UK.errors as Record<string, string>)[err] ?? UK.errors.unknown}</p> : null}

      <h2 className="sec">{UK.soloTitle}</h2>
      {saved ? <button type="button" className="btn primary" data-testid="btn-resume" onClick={() => { void startLocal(saved.mode, { level: saved.level ?? undefined, resume: true }, commit()); }}>{UK.btnResume}</button> : null}
      <button type="button" className="btn" data-testid="btn-bot-greedy" onClick={() => { void startLocal('bot', { level: 'greedy' }, commit()); }}>{UK.btnBotGreedy}</button>
      <button type="button" className="btn" data-testid="btn-bot-smart" onClick={() => { void startLocal('bot', { level: 'smart' }, commit()); }}>{UK.btnBotSmart}</button>
      <button type="button" className="btn" data-testid="btn-hotseat" onClick={() => { void startLocal('hotseat', {}, commit()); }}>{UK.btnHotseat}</button>
      <button type="button" className="btn ghost" data-testid="btn-howto" onClick={() => openSheet({ k: 'howto' })}>{UK.btnHowTo}</button>
      <p className="note soft">{UK.howItWorks}</p>
    </main>
  );
}
