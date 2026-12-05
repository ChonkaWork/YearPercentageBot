import { useEffect, useRef, useState } from 'react';
import { errorText, UK } from '../../content/uk';
import { gameAudio } from '../../game/audioHost';
import { currentSession, ExpansionsSwitch, leave, openOnline, roomBadgeText, RulesSwitch, urlParams } from '../../game/sessionHost';
import { useUi } from '../../game/uiStore';
import { MAP_MODES, sanitizeName, useGame } from '../../state';
import { expansionsOf } from '../../state/settings';
import { BackIcon } from '../components/Icons';

/** Renders `code` segments (between backticks) as <code>. */
function ticks(text: string): (string | JSX.Element)[] {
  return text.split('`').map((part, i) => (i % 2 === 1 ? <code key={i}>{part}</code> : part));
}

export function LobbyScreen() {
  const snap = useGame((s) => s.session);
  const settings = useGame((s) => s.settings);
  const update = useGame((s) => s.updateSettings);
  const hubError = useUi((s) => s.hubError);
  const [name, setName] = useState(settings.name);
  const [code, setCode] = useState(() => (urlParams().get('room') ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4));
  const opened = useRef(false);

  useEffect(() => {
    if (!opened.current) { opened.current = true; openOnline(); }
  }, []);

  // the name is sent with create/join, so a typed name only needs saving (no reconnect, which could drop a fresh room)
  useEffect(() => {
    const clean = sanitizeName(name);
    if (!clean || clean === settings.name) return undefined;
    const t = setTimeout(() => update({ name: clean }), 400);
    return () => clearTimeout(t);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [name]);

  const typedName = (): string => {
    const clean = sanitizeName(name);
    if (clean && clean !== settings.name) update({ name: clean });
    return clean || settings.name;
  };

  const night = settings.ruleset === 'night';
  const inRoom = !!snap?.code && snap.status === 'lobby';
  const sess = currentSession();
  const noHub = hubError || (!!snap && snap.link === 'offline' && !inRoom);
  const connecting = !!snap && (snap.status === 'connecting' || snap.link === 'reconnecting');

  let status = '';
  if (noHub) status = UK.lobbyNoHub;
  else if (snap?.lastError) status = errorText(snap.lastError);
  else if (connecting) status = UK.connecting;

  const back = (): void => { gameAudio.playSfx('back'); leave(); };
  const create = (): void => { gameAudio.playSfx('click'); sess?.create?.(typedName(), night ? { rules: 'night', expansions: expansionsOf(settings) } : settings.mapMode); };
  const join = (c: string): void => { gameAudio.playSfx('click'); sess?.join?.(c, typedName()); };

  return (
    <div className="screen lobby-screen" data-testid="lobby-screen">
      <div className="topnav">
        <button className="iconbtn" onClick={back} aria-label={UK.back} data-testid="btn-back"><BackIcon /></button>
        <h2 className="display" style={{ fontSize: 30 }}>{UK.btnTogether}</h2>
        <span style={{ width: 44 }} />
      </div>
      <div className="screen-inner">
        {inRoom ? (
          <div className="panel" style={{ textAlign: 'center' }}>
            <p className="hint" style={{ fontSize: 20, margin: '0 0 6px' }}>{UK.lobbyWaiting}</p>
            <div className="room-code" data-testid="room-code">{snap?.code}</div>
            <p className="hint" style={{ margin: '8px 0 0' }} data-testid="lobby-map-note">{snap?.rules === 'night' ? roomBadgeText('night', expansionsOf(settings)) : snap?.mapMode === 'different' ? UK.mapNoteDifferent : UK.mapNoteSame}</p>
          </div>
        ) : (
          <>
            <div className="panel">
              <label className="display" style={{ fontSize: 24, display: 'block', marginBottom: 6 }} htmlFor="name-input">{UK.lobbyName}</label>
              <input id="name-input" className="field" data-testid="name-input" value={name} maxLength={16} autoComplete="off"
                onChange={(e) => setName(e.target.value)} />
            </div>
            <div className="panel">
              <RulesSwitch hint />
              <ExpansionsSwitch />
            </div>
            {!night && <div className="panel">
              <span className="display" style={{ fontSize: 24, display: 'block', marginBottom: 6 }}>{UK.mapTitle}</span>
              <div className="seg stack-seg" data-testid="map-mode" role="group">
                {MAP_MODES.map((m) => (
                  <button key={m} type="button" aria-pressed={settings.mapMode === m} data-testid={`map-mode-${m}`}
                    onClick={() => { gameAudio.playSfx('click'); update({ mapMode: m }); }}>{m === 'same' ? UK.mapSame : UK.mapDifferent}</button>
                ))}
              </div>
            </div>}
            <button className="btn primary" data-testid="btn-create" onClick={create} disabled={noHub || connecting}>{UK.lobbyCreate}</button>
            <div className="panel">
              <h2>{UK.lobbyOpen}</h2>
              {snap && snap.openRooms.length > 0 ? (
                <ul className="room-list">
                  {snap.openRooms.map((r) => (
                    <li key={r.code}>
                      <button className="room-item" data-testid={`room-item-${r.code}`} onClick={() => join(r.code)}>
                        <span className="rname">{r.name}<small data-testid={`room-rules-${r.code}`} data-rules={r.rules ?? 'pax'}>{roomBadgeText(r.rules, r.exp)}</small>{r.rules !== 'night' && <small data-testid={`room-map-${r.code}`}>{r.mapMode === 'different' ? UK.mapNoteDifferent : UK.mapNoteSame}</small>}</span><span className="code">{r.code}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              ) : <p className="hint" style={{ margin: 0 }}>{UK.lobbyNone}</p>}
            </div>
            <div className="panel">
              <h2>{UK.lobbyCode}</h2>
              <div className="row">
                <input className="field code-input" data-testid="code-input" value={code} placeholder="1111" maxLength={4} autoCapitalize="characters" autoCorrect="off" spellCheck={false}
                  aria-label={UK.codeHint} onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4))} />
                <button className="btn primary small" data-testid="btn-join" disabled={code.length < 4 || noHub} onClick={() => join(code)}>{UK.lobbyJoin}</button>
              </div>
            </div>
          </>
        )}
        <div className={`status-line${noHub || snap?.lastError ? ' err' : ''}`} data-testid="lobby-status">{inRoom ? '' : ticks(status)}</div>
      </div>
    </div>
  );
}
