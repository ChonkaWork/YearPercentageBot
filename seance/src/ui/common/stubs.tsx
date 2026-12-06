// Step-0 placeholders for the screens WS-A and WS-B own. Each one is swapped for the real thing with ONE import line in App.tsx
// (`GameScreen` from ui/game, `TitleScreen`, `LobbyScreen`, `ResultScreen` from ui/screens). Nothing else imports this file.
import { useEffect, useState, type ReactElement } from 'react';
import { MemoryCard, VisionCard } from '../../art/Cards';
import { NAME_MAX } from '../../shared/constants';
import { fmt, UK } from '../../content/uk';
import { currentSession, forgetLocal, leaveGame, openOnline, send, setSeat, startLocal, urlParams } from '../../game/sessionHost';
import type { GameView } from '../../shared/types';
import { cleanName, loadName, saveName, savedLocal } from '../../state/profile';
import { useApp } from '../../state/store';
import { Frame } from './Frame';

export function TitleScreen(): ReactElement {
  const snap = useApp((s) => s.snap);
  const [name, setName] = useState(loadName);
  const [code, setCode] = useState(() => (urlParams().get('room') ?? '').toUpperCase().slice(0, 4));
  const saved = savedLocal();
  useEffect(() => { void openOnline(); }, []);
  const online = snap.link === 'online';
  const commit = (): string => { const n = cleanName(name); saveName(n); return n; };
  const err = snap.lastError && snap.status === 'idle' ? snap.lastError : null;
  return (
    <Frame testId="title-screen" className="title">
      <h1>{UK.appTitle}</h1>
      <p className="subtitle">{UK.appSubtitle}</p>
      <p className="tagline">{UK.titleTagline}</p>
      <section className="panel">
        <label className="field"><span>{UK.nameLabel}</span>
          <input data-testid="name-input" value={name} maxLength={NAME_MAX} placeholder={UK.namePlaceholder} autoComplete="off" onChange={(e) => setName(e.target.value)} onBlur={() => saveName(cleanName(name))} />
        </label>
        <button type="button" className="btn primary" data-testid="btn-create" disabled={!online} onClick={() => currentSession()?.create(commit())}>{UK.btnCreate}</button>
      </section>
      <section className="panel">
        <h2 className="sec">{UK.openRooms}</h2>
        {snap.link === 'offline' ? <p className="note err">{UK.offline}</p>
          : snap.rooms.length === 0 ? <p className="note">{UK.noOpenRooms}</p>
          : <ul className="rooms">{snap.rooms.map((r) => (
              <li key={r.code}><button type="button" className="btn" data-testid={`room-${r.code}`} onClick={() => currentSession()?.join(r.code, commit())}>{fmt(UK.openRoomLine, { code: r.code, name: r.name })}</button></li>
            ))}</ul>}
        <div className="join-row">
          <label className="field grow"><span>{UK.codeLabel}</span>
            <input data-testid="code-input" value={code} maxLength={4} autoCapitalize="characters" placeholder={UK.codePlaceholder} onChange={(e) => setCode(e.target.value.toUpperCase())} />
          </label>
          <button type="button" className="btn" data-testid="btn-join" disabled={!online || code.length < 1} onClick={() => currentSession()?.join(code, commit())}>{UK.btnJoin}</button>
        </div>
        {err ? <p className="note err" data-testid="title-error">{UK.errors[err as keyof typeof UK.errors] ?? UK.errors.unknown}</p> : null}
      </section>
      <section className="panel">
        <h2 className="sec">{UK.soloTitle}</h2>
        <p className="note">{UK.soloNote}</p>
        {saved ? <button type="button" className="btn primary" data-testid="btn-resume" onClick={() => { void startLocal(saved.mode, { level: saved.level ?? undefined, resume: true }, commit()); }}>{UK.btnResume}</button> : null}
        <button type="button" className="btn" data-testid="btn-solo-kind" onClick={() => { void startLocal('solo', { level: 'kind' }, commit()); }}>{UK.btnSoloKind}</button>
        <button type="button" className="btn" data-testid="btn-solo-sly" onClick={() => { void startLocal('solo', { level: 'sly' }, commit()); }}>{UK.btnSoloSly}</button>
        <button type="button" className="btn" data-testid="btn-hotseat" onClick={() => { void startLocal('hotseat', {}, commit()); }}>{UK.btnHotseat}</button>
      </section>
      <p className="note soft">{UK.howItWorks}</p>
    </Frame>
  );
}

export function LobbyScreen(): ReactElement {
  const snap = useApp((s) => s.snap);
  const openShellSheet = useApp((s) => s.openShellSheet);
  return (
    <Frame testId="lobby-screen" className="lobby">
      <h1 className="lobby-title">{UK.lobbyTitle}</h1>
      <p className="room-code" data-testid="room-code" aria-label={fmt(UK.lobbyCode, { code: snap.code ?? '' })}>{snap.code}</p>
      <p className="note">{UK.lobbyWaiting}</p>
      <ul className="seats">
        {([0, 1] as const).map((i) => (
          <li key={i} className={snap.names[i] ? 'seat on' : 'seat'} data-testid={`seat-${i}`}>
            {snap.names[i] ? <><b>{snap.names[i]}</b>{i === snap.seat ? <span> · {UK.seatYou}</span> : null}</> : UK.seatEmpty}
          </li>
        ))}
      </ul>
      <p className="note soft">{UK.lobbyRoles}</p>
      <button type="button" className="btn btn-ghost" data-testid="btn-leave" onClick={() => openShellSheet('leave')}>{UK.btnLeave}</button>
    </Frame>
  );
}

/** Bare game screen: the spread and the dreams as cards, everything else of the view as text. In hot seat the curtain hides the other seat's view. */
export function GameScreen({ v }: { v: GameView }): ReactElement {
  const mode = useApp((s) => s.snap.mode);
  if (mode === 'hotseat' && !v.yourTurn && v.phase !== 'done') {
    const to = v.role === 'ghost' ? 'ToMedium' : 'ToGhost';
    const other = (1 - v.you) as 0 | 1;
    return (
      <Frame testId="curtain" className="curtain">
        <h1 className="lobby-title">{to === 'ToMedium' ? UK.curtainToMedium : UK.curtainToGhost}</h1>
        <button type="button" className="btn primary" data-testid="btn-curtain" onClick={() => setSeat(other)}>{to === 'ToMedium' ? UK.curtainToMediumBtn : UK.curtainToGhostBtn}</button>
      </Frame>
    );
  }
  const r = v.rounds[v.round];
  const { rounds: _rounds, events: _events, ...rest } = v;
  void _rounds; void _events;
  return (
    <Frame testId="game-screen" className="game-stub">
      <div data-testid="game-stub" data-role={v.role} data-phase={v.phase}>
        <p>{v.role === 'ghost' ? UK.roleGhost : UK.roleMedium} · {v.phase} · {v.candle}/{v.candleMax}</p>
        <div className="plain-strip" data-testid="dreams-strip">
          {r.visions.map((id, i) => <div key={id} data-testid={`dream-${i + 1}`}><VisionCard id={id} label={fmt(UK.dreamAria, { n: i + 1 })} /></div>)}
        </div>
        <div className="plain-grid" data-testid="spread">
          {r.cards.map((id, i) => (
            <div key={id} data-testid={`memory-${i}`} data-target={r.target === i ? 'true' : undefined} data-out={r.out.includes(i) ? 'true' : undefined}>
              <MemoryCard id={id} label={fmt(UK.memoryAria, { n: i + 1 })} back={r.out.includes(i)} />
            </div>
          ))}
        </div>
        <pre className="placeholder-view">{JSON.stringify(rest, null, 1)}</pre>
        <button type="button" className="btn" data-testid="btn-leave" onClick={leaveGame}>{UK.btnLeave}</button>
      </div>
    </Frame>
  );
}

export function ResultScreen({ v }: { v: GameView }): ReactElement {
  const res = v.result!;
  const snap = useApp((s) => s.snap);
  const mine = v.again[v.you];
  return (
    <Frame testId="result-screen" className="result">
      <h1 className="lobby-title">{res.outcome === 'won' ? UK.resultWon : UK.resultLost}</h1>
      <p data-testid="stars" aria-label={fmt(UK.resultStarsAria, { n: res.stars })}>{'★'.repeat(res.stars)}{'☆'.repeat(3 - res.stars)}</p>
      <p>{UK.resultStarTitles[res.stars]}</p>
      <button type="button" className="btn primary" data-testid="btn-again" disabled={mine && snap.mode !== 'hotseat'} onClick={() => send({ t: 'again', on: true })}>{mine ? UK.btnAgainWait : UK.btnAgain}</button>
      <button type="button" className="btn" data-testid="btn-title" onClick={() => { forgetLocal(); leaveGame(); }}>{UK.btnToTitle}</button>
    </Frame>
  );
}
