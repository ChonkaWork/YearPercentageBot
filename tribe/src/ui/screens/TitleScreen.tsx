// The bare Title of step 0 (PLAN 4.1): everything works, nothing is styled. WS-B replaces it.
import { useEffect, useState, type ReactElement } from 'react';
import { TitleArt } from '../../art/theme';
import { errorText, fmt, UK } from '../../content/theme/uk';
import { currentSession, openOnline, startLocal, urlParams } from '../../game/sessionHost';
import { NAME_MAX } from '../../shared/constants';
import type { BotLevel } from '../../shared/types';
import { cleanName, howToSeen, loadName, saveName, savedLocal } from '../../state/profile';
import { useApp } from '../../state/store';
import { Frame } from '../common/Frame';

export function TitleScreen(): ReactElement {
  const snap = useApp((s) => s.snap);
  const hints = useApp((s) => s.hints);
  const setHints = useApp((s) => s.setHints);
  const openShellSheet = useApp((s) => s.openShellSheet);
  const [name, setName] = useState(loadName);
  const [code, setCode] = useState(() => (urlParams().get('room') ?? '').toUpperCase().slice(0, 4));
  const saved = savedLocal();
  useEffect(() => { void openOnline(); }, []);
  useEffect(() => { if (!howToSeen()) openShellSheet('howto'); }, [openShellSheet]);
  const online = snap.link === 'online';
  const commit = (): string => { const n = cleanName(name); saveName(n); return n; };
  const local = (mode: 'bot' | 'hotseat', level?: BotLevel, resume?: boolean): void => { void startLocal(mode, { level, resume }, commit()); };

  return (
    <Frame testId="title-screen" className="stub-title">
      <div className="stub-art"><TitleArt width={300} /></div>
      <h1>{UK.appTitle}</h1>
      <label className="field">{UK.nameLabel}
        <input data-testid="name-input" value={name} maxLength={NAME_MAX} placeholder={UK.namePlaceholder} autoComplete="off" onChange={(e) => setName(e.target.value)} onBlur={() => saveName(cleanName(name))} />
      </label>
      <button type="button" className="btn primary" data-testid="btn-create" disabled={!online} onClick={() => currentSession()?.create(commit())}>{UK.btnCreate}</button>
      <p className="note">{UK.openRooms}</p>
      {snap.link === 'reconnecting' ? <p className="note err">{UK.offline}</p>
        : !online ? <p className="note">{UK.connecting}</p>
        : snap.rooms.length === 0 ? <p className="note">{UK.noOpenRooms}</p>
        : <ul className="stub-list">{snap.rooms.map((r) => (
            <li key={r.code}><button type="button" className="btn" data-testid={`room-${r.code}`} onClick={() => currentSession()?.join(r.code, commit())}>{fmt(UK.openRoomLine, { code: r.code, name: r.name })}</button></li>
          ))}</ul>}
      <div className="stub-row">
        <label className="field grow">{UK.codeLabel}
          <input data-testid="code-input" value={code} maxLength={4} autoCapitalize="characters" placeholder={UK.codePlaceholder} onChange={(e) => setCode(e.target.value.toUpperCase())} />
        </label>
        <button type="button" className="btn" data-testid="btn-join" disabled={!online || code.length < 1} onClick={() => currentSession()?.join(code, commit())}>{UK.btnJoin}</button>
      </div>
      {snap.lastError && snap.status === 'idle' ? <p className="note err">{errorText(snap.lastError)}</p> : null}
      <p className="note">{UK.soloTitle}</p>
      {saved ? <button type="button" className="btn primary" data-testid="btn-resume" onClick={() => local(saved.mode, saved.level ?? undefined, true)}>{UK.btnResume}</button> : null}
      <button type="button" className="btn" data-testid="btn-bot-greedy" onClick={() => local('bot', 'greedy')}>{UK.btnBotGreedy}</button>
      <button type="button" className="btn" data-testid="btn-bot-strong" onClick={() => local('bot', 'strong')}>{UK.btnBotStrong}</button>
      <button type="button" className="btn" data-testid="btn-hotseat" onClick={() => local('hotseat')}>{UK.btnHotseat}</button>
      <div className="stub-row">
        <button type="button" className="btn" data-testid="btn-howto" onClick={() => openShellSheet('howto')}>{UK.btnHowTo}</button>
        <button type="button" role="switch" aria-checked={!hints.off} className="btn" data-testid="hints-toggle" onClick={() => setHints({ ...hints, off: !hints.off, seen: hints.off ? [] : hints.seen })}>
          {UK.hintsToggle}: {hints.off ? UK.hintsOff : UK.hintsOn}
        </button>
      </div>
    </Frame>
  );
}
