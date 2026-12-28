// The Title (docs/PLAN.md 4.1). The first screenful is the picture, the name, four of the tribe and the two ways to start;
// below them the saved game, the name, the games in this network, the bots and the how-to. The page scrolls.
import { useEffect, useRef, useState, type ReactElement } from 'react';
import { PersonCard, TitleArt } from '../../art/theme';
import { errorText, fmt, UK } from '../../content/theme/uk';
import { currentSession, openOnline, startLocal, urlParams } from '../../game/sessionHost';
import { NAME_MAX } from '../../shared/constants';
import type { BotLevel } from '../../shared/types';
import { cleanName, howToSeen, loadName, saveName, savedLocal } from '../../state/profile';
import { useApp } from '../../state/store';
import { Frame } from '../common/Frame';
import { HintsSwitch, TopBorder } from './shellParts';

const FACES = ['p08', 'p24', 'p33', 'p54'] as const;

export function TitleScreen(): ReactElement {
  const snap = useApp((s) => s.snap);
  const openShellSheet = useApp((s) => s.openShellSheet);
  const [name, setName] = useState(loadName);
  const [code, setCode] = useState(() => (urlParams().get('room') ?? '').toUpperCase().slice(0, 4));
  const saved = savedLocal();
  const solo = useRef<HTMLElement>(null);
  useEffect(() => { void openOnline(); }, []);
  useEffect(() => { if (!howToSeen()) openShellSheet('howto'); }, [openShellSheet]);
  const online = snap.link === 'online';
  const rooms = online ? snap.rooms : [];
  const commit = (): string => { const n = cleanName(name); saveName(n); return n; };
  const local = (mode: 'bot' | 'hotseat', level?: BotLevel, resume?: boolean): void => { void startLocal(mode, { level, resume }, commit()); };
  const bot = (level: BotLevel, title: string, sub: string): ReactElement => (
    <button type="button" className="btn btn-two" data-testid={`btn-bot-${level}`} onClick={() => local('bot', level)}>
      <span>{title}</span><small>{sub}</small>
    </button>
  );

  return (
    <Frame testId="title-screen" className="title">
      <TopBorder />
      <div className="title-art"><TitleArt width={328} /></div>
      <h1 className="title-name">{UK.appTitle}</h1>
      <p className="title-tag">{UK.appSubtitle}</p>
      <div className="title-faces" aria-hidden="true">
        {FACES.map((id) => <span key={id}><PersonCard id={id} width={80} /></span>)}
      </div>

      {rooms.length > 0 ? (
        <section className="title-open">
          <h2>{UK.openRooms}</h2>
          {rooms.map((r) => (
            <button key={r.code} type="button" className={'btn btn-room' + (r.live ? '' : ' away')} data-testid={`room-${r.code}`} onClick={() => currentSession()?.join(r.code, commit())}>
              {fmt(r.live ? UK.openRoomLine : UK.openRoomEmpty, { code: r.code, name: r.name })}
            </button>
          ))}
        </section>
      ) : null}

      <div className="title-main">
        <button type="button" className="btn primary big" data-testid="btn-create" disabled={!online} onClick={() => currentSession()?.create(commit())}>{UK.btnCreate}</button>
        {online ? null
          : snap.link === 'reconnecting' ? <p className="note err" data-testid="offline-note">{UK.offline}</p>
          : <p className="note" data-testid="connecting-note">{UK.connecting}</p>}
        <button type="button" className="btn big" data-testid="btn-solo" onClick={() => solo.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })}>{UK.soloTitle}</button>
      </div>

      {saved ? <button type="button" className="btn big btn-resume" data-testid="btn-resume" onClick={() => local(saved.mode, saved.level ?? undefined, true)}>{UK.btnResume}</button> : null}

      <label className="field">{UK.nameLabel}
        <input data-testid="name-input" value={name} maxLength={NAME_MAX} placeholder={UK.namePlaceholder} autoComplete="off" onChange={(e) => setName(e.target.value)} onBlur={() => saveName(cleanName(name))} />
      </label>

      <section className="panel">
        {rooms.length === 0 ? <h2>{UK.openRooms}</h2> : null}
        {online && rooms.length === 0 ? <p className="note">{UK.noOpenRooms}</p> : null}
        <div className="join-row">
          <label className="field">{UK.codeLabel}
            <input data-testid="code-input" value={code} maxLength={4} autoCapitalize="characters" autoComplete="off" placeholder={UK.codePlaceholder} onChange={(e) => setCode(e.target.value.toUpperCase())} />
          </label>
          <button type="button" className="btn" data-testid="btn-join" disabled={!online || code.length < 1} onClick={() => currentSession()?.join(code, commit())}>{UK.btnJoin}</button>
        </div>
        {snap.lastError && snap.status === 'idle' ? <p className="note err" data-testid="title-error">{errorText(snap.lastError)}</p> : null}
      </section>

      <section className="panel" ref={solo}>
        <h2>{UK.soloTitle}</h2>
        {bot('greedy', UK.btnBotGreedy, UK.btnBotGreedySub)}
        {bot('strong', UK.btnBotStrong, UK.btnBotStrongSub)}
        <button type="button" className="btn" data-testid="btn-hotseat" onClick={() => local('hotseat')}>{UK.btnHotseat}</button>
      </section>

      <button type="button" className="btn" data-testid="btn-howto" onClick={() => openShellSheet('howto')}>{UK.btnHowTo}</button>
      <HintsSwitch testId="hints-toggle" />
      <p className="note title-foot">{UK.howItWorks}</p>
    </Frame>
  );
}
