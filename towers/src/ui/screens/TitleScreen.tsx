// The Title (docs/PLAN.md 4.1): name, the charm switch, create / join, the open rooms, the bots, hot seat, resume, how-to.
import { useEffect, useState, type ReactElement } from 'react';
import { fmt, UK } from '../../content/uk.ts';
import { currentSession, openOnline, startLocal, urlParams } from '../../game/sessionHost.ts';
import { NAME_MAX } from '../../shared/constants.ts';
import { cleanName, howToSeen, loadCharms, loadName, saveCharms, saveName, savedLocal } from '../../state/profile.ts';
import { useApp } from '../../state/store.ts';
import { TitleArt } from '../components/TitleArt.tsx';

/** «Кума Химка · мурує, як бачить» -> the bot's name and what it is like. */
function botParts(line: string): [string, string] {
  const i = line.indexOf(' · ');
  return i < 0 ? [line, ''] : [line.slice(0, i), line.slice(i + 3)];
}

export function TitleScreen(): ReactElement {
  const snap = useApp((s) => s.snap);
  const openSheet = useApp((s) => s.openSheet);
  const [name, setName] = useState(loadName);
  const [code, setCode] = useState(() => (urlParams().get('room') ?? '').toUpperCase().slice(0, 4));
  const [charms, setCharms] = useState(loadCharms);
  const saved = savedLocal();
  useEffect(() => { void openOnline(); }, []);
  useEffect(() => { if (!howToSeen()) openSheet({ k: 'howto' }); }, [openSheet]);
  const online = snap.link === 'online';
  const commit = (): string => { const n = cleanName(name); saveName(n); return n; };
  const err = snap.lastError && snap.status === 'idle' ? snap.lastError : null;
  const [greedyName, greedyAbout] = botParts(UK.btnBotGreedy);
  const [strongName, strongAbout] = botParts(UK.btnBotStrong);
  const flip = (): void => { const next = !charms; setCharms(next); saveCharms(next); };

  return (
    <main className="screen title" data-testid="title-screen">
      <header className="title-head">
        <TitleArt />
        <h1>{UK.appTitle}</h1>
        <p className="subtitle">{UK.appSubtitle}</p>
      </header>
      <p className="tagline">{UK.titleTagline}</p>

      <section className="panel">
        <label className="field"><span>{UK.nameLabel}</span>
          <input data-testid="input-name" value={name} maxLength={NAME_MAX} placeholder={UK.namePlaceholder} autoComplete="off" onChange={(e) => setName(e.target.value)} onBlur={() => saveName(cleanName(name))} />
        </label>
        <button type="button" className="switch" role="switch" aria-checked={charms} data-testid="switch-charms" onClick={flip}>
          <span className="track" aria-hidden="true" /><span>{UK.charmsSwitch}</span>
        </button>
        <p className="hint">{UK.charmsSwitchHint}</p>
        <button type="button" className="btn primary big" data-testid="btn-create" disabled={!online} onClick={() => currentSession()?.create(commit(), charms)}>{UK.btnCreate}</button>
      </section>

      <section className="panel">
        <h2 className="sec">{UK.openRooms}</h2>
        {snap.link === 'offline' ? <p className="note err" data-testid="offline-note">{UK.offline}</p>
          : snap.link !== 'online' ? <p className="note" data-testid="connecting-note">{UK.connecting}</p>
          : snap.rooms.length === 0 ? <p className="note">{UK.noOpenRooms}</p>
          : <ul className="rooms">{snap.rooms.map((r) => (
              <li key={r.code}>
                <button type="button" className="room" data-testid={`room-${r.code}`} onClick={() => currentSession()?.join(r.code, commit())}>
                  <span>{fmt(UK.openRoomLine, { code: r.code, name: r.name })}</span>
                  {r.powers ? <span className="tag">· {UK.openRoomCharms}</span> : null}
                  <span className="go" aria-hidden="true">›</span>
                </button>
              </li>
            ))}</ul>}
        <div className="join-row">
          <label className="field grow"><span>{UK.codeLabel}</span>
            <input data-testid="input-code" value={code} maxLength={4} inputMode="text" autoCapitalize="characters" placeholder={UK.codePlaceholder} onChange={(e) => setCode(e.target.value.toUpperCase())} />
          </label>
          <button type="button" className="btn" data-testid="btn-join" disabled={!online || code.length < 1} onClick={() => currentSession()?.join(code, commit())}>{UK.btnJoin}</button>
        </div>
        {err ? <p className="note err" data-testid="title-error">{UK.errors[err as keyof typeof UK.errors] ?? UK.errors.unknown}</p> : null}
      </section>

      <section className="panel">
        <h2 className="sec">{UK.soloTitle}</h2>
        {saved ? <button type="button" className="btn primary" data-testid="btn-resume" onClick={() => { void startLocal(saved.mode, { level: saved.level ?? undefined, resume: true }, commit()); }}>{UK.btnResume}</button> : null}
        <button type="button" className="btn bot" data-testid="btn-bot-greedy" aria-label={UK.btnBotGreedy} onClick={() => { void startLocal('bot', { level: 'greedy', powers: charms }, commit()); }}>
          <span><b>{greedyName}</b><small>{greedyAbout}</small></span>
        </button>
        <button type="button" className="btn bot" data-testid="btn-bot-strong" aria-label={UK.btnBotStrong} onClick={() => { void startLocal('bot', { level: 'strong', powers: charms }, commit()); }}>
          <span><b>{strongName}</b><small>{strongAbout}</small></span>
        </button>
        <h2 className="sec">{UK.hotseatTitle}</h2>
        <button type="button" className="btn bot" data-testid="btn-hotseat" onClick={() => { void startLocal('hotseat', { powers: charms }, commit()); }}>
          <span><b>{UK.btnHotseat}</b></span>
        </button>
      </section>

      <button type="button" className="btn ghost" data-testid="btn-howto" onClick={() => openSheet({ k: 'howto' })}>{UK.btnHowTo}</button>
      <p className="note soft">{UK.howItWorks}</p>
    </main>
  );
}
