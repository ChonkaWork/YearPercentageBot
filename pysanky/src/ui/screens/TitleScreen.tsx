// The Title (docs/PLAN.md 3.1): name, create / join, the open rooms, the bots, hot seat, resume, how-to.
import { useEffect, useState, type ReactElement } from 'react';
import { Pysanka } from '../../art/Pysanka';
import { CARDS } from '../../content/cards';
import { NAME_MAX } from '../../shared/constants';
import { fmt, UK } from '../../content/uk';
import { currentSession, openOnline, startLocal, urlParams } from '../../game/sessionHost';
import { cleanName, howToSeen, loadName, saveName, savedLocal } from '../../state/profile';
import { useApp } from '../../state/store';
import { Frame } from '../common/Frame';

const card = (id: string) => CARDS.find((c) => c.id === id)!;

/** «Малий Івась · малює, що бачить» -> the bot's name and what it is like. */
function botParts(line: string): [string, string] {
  const i = line.indexOf(' · ');
  return i < 0 ? [line, ''] : [line.slice(0, i), line.slice(i + 3)];
}

function Rule(): ReactElement {
  return (
    <svg className="rule" viewBox="0 0 160 10" width="160" height="10" aria-hidden="true">
      <path d="M0 5 H60 M100 5 H160" stroke="#cbb892" strokeOpacity=".5" strokeWidth="1" />
      {[70, 80, 90].map((x, i) => <path key={x} d={`M${x} 1 L${x + 4.5} 5 L${x} 9 L${x - 4.5} 5 Z`} fill={i === 1 ? '#e8b23a' : '#c8382a'} />)}
    </svg>
  );
}

export function TitleScreen(): ReactElement {
  const snap = useApp((s) => s.snap);
  const openShellSheet = useApp((s) => s.openShellSheet);
  const [name, setName] = useState(loadName);
  const [code, setCode] = useState(() => (urlParams().get('room') ?? '').toUpperCase().slice(0, 4));
  const saved = savedLocal();
  useEffect(() => { void openOnline(); }, []);
  useEffect(() => { if (!howToSeen()) openShellSheet('howto'); }, [openShellSheet]);
  const online = snap.link === 'online';
  const commit = (): string => { const n = cleanName(name); saveName(n); return n; };
  const err = snap.lastError && snap.status === 'idle' ? snap.lastError : null;
  const [greedyName, greedyAbout] = botParts(UK.btnBotGreedy);
  const [strongName, strongAbout] = botParts(UK.btnBotStrong);

  return (
    <Frame testId="title-screen" className="title">
      <header className="hero">
        <div className="hero-eggs" aria-hidden="true">
          <span className="egg egg-l"><Pysanka card={card('n-yellow')} size={64} /></span>
          <span className="egg egg-m"><Pysanka card={card('g-red')} size={84} /></span>
          <span className="egg egg-r"><Pysanka card={card('t-blue')} size={64} /></span>
        </div>
        <h1>{UK.appTitle}</h1>
        <p className="subtitle">{UK.appSubtitle}</p>
        <Rule />
        <p className="tagline">{UK.titleTagline}</p>
      </header>

      <section className="panel">
        <label className="field"><span>{UK.nameLabel}</span>
          <input data-testid="name-input" value={name} maxLength={NAME_MAX} placeholder={UK.namePlaceholder} autoComplete="off" onChange={(e) => setName(e.target.value)} onBlur={() => saveName(cleanName(name))} />
        </label>
        <button type="button" className="btn primary big" data-testid="btn-create" disabled={!online} onClick={() => currentSession()?.create(commit())}>{UK.btnCreate}</button>
      </section>

      <section className="panel">
        <h2 className="sec">{UK.openRooms}</h2>
        {snap.link === 'offline' ? <p className="note err" data-testid="offline-note">{UK.offline}</p>
          : snap.link !== 'online' ? <p className="note" data-testid="connecting-note">{UK.connecting}</p>
          : snap.rooms.length === 0 ? <p className="note">{UK.noOpenRooms}</p>
          : <ul className="rooms">{snap.rooms.map((r) => (
              <li key={r.code}>
                <button type="button" className="room" data-testid={`room-${r.code}`} onClick={() => currentSession()?.join(r.code, commit())}>
                  <span className="room-mark" aria-hidden="true" />
                  <span className="room-line">{fmt(UK.openRoomLine, { code: r.code, name: r.name })}</span>
                  <span className="room-go" aria-hidden="true">›</span>
                </button>
              </li>
            ))}</ul>}
        <div className="join-row">
          <label className="field grow"><span>{UK.codeLabel}</span>
            <input data-testid="code-input" value={code} maxLength={4} inputMode="text" autoCapitalize="characters" placeholder={UK.codePlaceholder} onChange={(e) => setCode(e.target.value.toUpperCase())} />
          </label>
          <button type="button" className="btn" data-testid="btn-join" disabled={!online || code.length < 1} onClick={() => currentSession()?.join(code, commit())}>{UK.btnJoin}</button>
        </div>
        {err ? <p className="note err" data-testid="title-error">{UK.errors[err as keyof typeof UK.errors] ?? UK.errors.unknown}</p> : null}
      </section>

      <section className="panel">
        <h2 className="sec">{UK.soloTitle}</h2>
        {saved ? <button type="button" className="btn primary" data-testid="btn-resume" onClick={() => { void startLocal(saved.mode, { level: saved.level ?? undefined, resume: true }, commit()); }}>{UK.btnResume}</button> : null}
        <button type="button" className="btn bot" data-testid="btn-bot-greedy" aria-label={UK.btnBotGreedy} onClick={() => { void startLocal('bot', { level: 'greedy' }, commit()); }}>
          <span className="bot-egg" aria-hidden="true"><Pysanka card={card('k-yellow')} size={34} /></span>
          <span className="bot-text"><b>{greedyName}</b><small>{greedyAbout}</small></span>
        </button>
        <button type="button" className="btn bot" data-testid="btn-bot-strong" aria-label={UK.btnBotStrong} onClick={() => { void startLocal('bot', { level: 'strong' }, commit()); }}>
          <span className="bot-egg" aria-hidden="true"><Pysanka card={card('b-red')} size={34} /></span>
          <span className="bot-text"><b>{strongName}</b><small>{strongAbout}</small></span>
        </button>
        <button type="button" className="btn bot" data-testid="btn-hotseat" onClick={() => { void startLocal('hotseat', {}, commit()); }}>
          <span className="bot-egg" aria-hidden="true"><Pysanka card={card('d-green')} size={34} /></span>
          <span className="bot-text"><b>{UK.btnHotseat}</b></span>
        </button>
      </section>

      <button type="button" className="btn btn-ghost howto-btn" data-testid="btn-howto" onClick={() => openShellSheet('howto')}>{UK.btnHowTo}</button>
      <p className="note soft center">{UK.howItWorks}</p>
    </Frame>
  );
}
