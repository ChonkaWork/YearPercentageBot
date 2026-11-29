import { useEffect, useState } from 'react';
import type { ReactElement } from 'react';
import { errorText, fmt, UK } from '../../content/uk';
import { openOnline, startSolo, urlParams } from '../../game/sessionHost';
import { NAME_MAX } from '../../shared/constants';
import { cleanName, hasSavedSolo, loadName, saveName } from '../../state/profile';
import { useApp } from '../../state/store';
import { IconChevron } from '../components/Icons';
import { Frame } from '../components/Frame';

function Candle(): ReactElement {
  return (
    <svg viewBox="0 0 60 90" width="60" height="90" aria-hidden="true" focusable="false">
      <ellipse cx="30" cy="86" rx="24" ry="4" fill="#6b5a3a" />
      <rect x="20" y="38" width="20" height="48" rx="3" fill="#f1e4c2" />
      <rect x="20" y="38" width="6" height="48" fill="rgba(0,0,0,.08)" />
      <path d="M26 44c-2 6 0 14 2 18M36 40c1 4 0 8-1 11" stroke="#e5d3a6" strokeWidth="2" fill="none" strokeLinecap="round" />
      <line x1="30" y1="38" x2="30" y2="31" stroke="#3a2a22" strokeWidth="2" />
      <g className="flame"><path d="M30 6c6 8 10 14 10 20a10 10 0 0 1-20 0c0-6 4-12 10-20z" fill="#f2a24a" /></g>
      <g className="flame-in"><path d="M30 15c3 4 5 8 5 11a5 5 0 0 1-10 0c0-3 2-7 5-11z" fill="#ffe7a8" /></g>
    </svg>
  );
}

export function TitleScreen(): ReactElement {
  const snap = useApp((s) => s.snap);
  const params = urlParams();
  const [name, setName] = useState(loadName);
  const [code, setCode] = useState((params.get('room') ?? '').toUpperCase().slice(0, 4));
  const showSolo = params.has('debug') || params.has('solo');
  const canNet = snap.link === 'online';

  useEffect(() => { void openOnline(); }, []);

  const withName = (fn: (n: string) => void): void => {
    const n = cleanName(name);
    saveName(n);
    fn(n);
  };
  const create = (): void => withName((n) => { void openOnline().then((s) => s?.create(n)); });
  const join = (c: string): void => withName((n) => { void openOnline().then((s) => s?.join(c.trim().toUpperCase(), n)); });

  return (
    <Frame testId="title-screen" solo={false}>
      <div className="center-col">
        <div className="hero">
          <Candle />
          <h1>{UK.appTitle}</h1>
          <div className="sub">{UK.appSubtitle}</div>
          <p className="tag">{UK.titleTagline}</p>
        </div>

        {!canNet && snap.link !== 'local' && snap.status === 'idle' ? <div className="err" role="status" data-testid="title-offline">{UK.offline}</div> : null}
        {snap.lastError ? <div className="err" role="alert" data-testid="title-error">{errorText(snap.lastError)}</div> : null}

        <div className="field">
          <label htmlFor="name">{UK.nameLabel}</label>
          <input id="name" className="input" data-testid="name-input" value={name} maxLength={NAME_MAX} placeholder={UK.namePlaceholder}
            autoComplete="off" onChange={(e) => setName(e.target.value)} onBlur={() => saveName(cleanName(name))} />
        </div>

        <button type="button" className="btn primary" data-testid="btn-create" disabled={!canNet} onClick={create}>{UK.btnCreate}</button>

        <div className="room-list" data-testid="room-list">
          <h2 className="sec-title">{UK.openRooms}</h2>
          {snap.rooms.length === 0
            ? <p className="note" style={{ textAlign: 'left' }}>{UK.noOpenRooms}</p>
            : snap.rooms.map((r) => (
              <button type="button" key={r.code} className="row" data-testid={`room-${r.code}`} disabled={!canNet} onClick={() => join(r.code)}>
                <span className="grow">{fmt(UK.openRoomLine, { code: r.code, name: r.name })}</span>
                <IconChevron />
              </button>
            ))}
        </div>

        <div className="joinline">
          <div className="field">
            <label htmlFor="code">{UK.codeLabel}</label>
            <input id="code" className="input code" data-testid="code-input" value={code} maxLength={4} placeholder={UK.codePlaceholder}
              autoComplete="off" inputMode="text" onChange={(e) => setCode(e.target.value.toUpperCase())} />
          </div>
          <button type="button" className="btn" data-testid="btn-join" disabled={!canNet || code.trim().length === 0} onClick={() => join(code)}>{UK.btnJoin}</button>
        </div>

        <p className="note">{UK.howItWorks}</p>
        {showSolo ? (
          <button type="button" className="btn quiet" data-testid="btn-solo" onClick={() => withName((n) => { void startSolo(n); })}>
            {hasSavedSolo() ? UK.btnResume : UK.btnSolo}
          </button>
        ) : null}
        <p className="note">{UK.spoilerNote}</p>
      </div>
    </Frame>
  );
}
