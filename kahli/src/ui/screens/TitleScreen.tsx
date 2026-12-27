// STUB (step 0): bare and functional. WS-C styles it and adds the art (docs/PLAN.md 3.1); keeps every test id below.
import { useEffect, useState, type ReactElement } from 'react';
import { NAME_MAX, STORAGE } from '../../shared/constants';
import { fmt, UK } from '../../content/uk';
import { currentSession, openOnline, startLocal, urlParams } from '../../game/sessionHost';
import { cleanName, howToSeen, loadFree, loadName, saveFree, saveName, savedLocal } from '../../state/profile';
import { useApp } from '../../state/store';
import { Frame } from '../common/Frame';

export function TitleScreen(): ReactElement {
  const snap = useApp((s) => s.snap);
  const openShellSheet = useApp((s) => s.openShellSheet);
  const [name, setName] = useState(loadName);
  const [free, setFree] = useState(() => (urlParams().has('free') ? true : loadFree()));
  const [code, setCode] = useState(() => (urlParams().get('room') ?? '').toUpperCase().slice(0, 4));
  const [hintsOn, setHintsOn] = useState(() => { try { return localStorage.getItem(STORAGE.hints) !== 'off'; } catch { return true; } });
  const saved = savedLocal();
  useEffect(() => { void openOnline(); }, []);
  useEffect(() => { if (!howToSeen()) openShellSheet('howto'); }, [openShellSheet]);
  const online = snap.link === 'online';
  const commit = (): string => { const n = cleanName(name); saveName(n); return n; };
  const pickStove = (f: boolean): void => { setFree(f); saveFree(f); };
  const err = snap.lastError && snap.status === 'idle' ? snap.lastError : null;
  const local = (mode: 'bot' | 'hotseat', level?: 'greedy' | 'strong'): void => { void startLocal(mode, { level, free }, commit()); };

  return (
    <Frame testId="title-screen" className="title">
      <h1>{UK.appTitle}</h1>
      <p className="subtitle">{UK.appSubtitle}</p>
      <p className="tagline">{UK.titleTagline}</p>
      <label className="field"><span>{UK.nameLabel}</span>
        <input data-testid="name-input" value={name} maxLength={NAME_MAX} placeholder={UK.namePlaceholder} autoComplete="off" onChange={(e) => setName(e.target.value)} onBlur={() => saveName(cleanName(name))} />
      </label>
      <h2 className="sec">{UK.setupTitle}</h2>
      <div className="segmented" role="radiogroup">
        <button type="button" role="radio" aria-checked={!free} className={'btn' + (!free ? ' on' : '')} data-testid="setup-painted" onClick={() => pickStove(false)}>{UK.setupPainted}</button>
        <button type="button" role="radio" aria-checked={free} className={'btn' + (free ? ' on' : '')} data-testid="setup-free" onClick={() => pickStove(true)}>{UK.setupFree}</button>
      </div>
      <p className="note soft">{free ? UK.setupFreeSub : UK.setupPaintedSub}</p>
      <button type="button" className="btn primary" data-testid="btn-create" disabled={!online} onClick={() => currentSession()?.create(commit(), free)}>{UK.btnCreate}</button>

      <h2 className="sec">{UK.openRooms}</h2>
      {snap.link === 'offline' ? <p className="note err" data-testid="offline-note">{UK.offline}</p>
        : snap.link !== 'online' ? <p className="note" data-testid="connecting-note">{UK.connecting}</p>
        : snap.rooms.length === 0 ? <p className="note">{UK.noOpenRooms}</p>
        : <ul className="rooms">{snap.rooms.map((r) => (
            <li key={r.code}>
              <button type="button" className="btn" data-testid={`room-${r.code}`} onClick={() => currentSession()?.join(r.code, commit())}>
                {fmt(UK.openRoomLine, { code: r.code, name: r.name })}{r.free ? ` · ${UK.openRoomFree}` : ''}
              </button>
            </li>
          ))}</ul>}
      <div className="join-row">
        <label className="field grow"><span>{UK.codeLabel}</span>
          <input data-testid="code-input" value={code} maxLength={4} autoCapitalize="characters" placeholder={UK.codePlaceholder} onChange={(e) => setCode(e.target.value.toUpperCase())} />
        </label>
        <button type="button" className="btn" data-testid="btn-join" disabled={!online || code.length < 1} onClick={() => currentSession()?.join(code, commit())}>{UK.btnJoin}</button>
      </div>
      {err ? <p className="note err" data-testid="title-error">{UK.errors[err as keyof typeof UK.errors] ?? UK.errors.unknown}</p> : null}

      <h2 className="sec">{UK.soloTitle}</h2>
      {saved ? <button type="button" className="btn primary" data-testid="btn-resume" onClick={() => { void startLocal(saved.mode, { level: saved.level ?? undefined, resume: true, free: saved.free }, commit()); }}>{UK.btnResume}</button> : null}
      <button type="button" className="btn" data-testid="btn-bot-greedy" onClick={() => local('bot', 'greedy')}>{UK.btnBotGreedy}</button>
      <button type="button" className="btn" data-testid="btn-bot-strong" onClick={() => local('bot', 'strong')}>{UK.btnBotStrong}</button>
      <button type="button" className="btn" data-testid="btn-hotseat" onClick={() => local('hotseat')}>{UK.btnHotseat}</button>
      <div className="title-foot">
        <button type="button" className="btn" data-testid="btn-howto" onClick={() => openShellSheet('howto')}>{UK.btnHowTo}</button>
        <button type="button" className="btn" data-testid="hints-toggle" aria-pressed={hintsOn}
          onClick={() => { const on = !hintsOn; setHintsOn(on); try { localStorage.setItem(STORAGE.hints, on ? 'on' : 'off'); } catch { /* no storage */ } }}>
          {UK.hintsToggle}: {hintsOn ? UK.hintsOn : UK.hintsOff}
        </button>
      </div>
      <p className="note soft">{UK.howItWorks}</p>
    </Frame>
  );
}
