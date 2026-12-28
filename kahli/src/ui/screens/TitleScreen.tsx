// The Title (docs/PLAN.md 3.1): the first thing the owner sees. Walnut table, three painted tiles, the name of the game in gold,
// then a panel for «a game for two» and panels for the open games and for the bots. Every string is from uk.ts.
import { useEffect, useState, type ReactElement } from 'react';
import { NAME_MAX } from '../../shared/constants';
import { fmt, UK } from '../../content/uk';
import { currentSession, openOnline, startLocal, urlParams } from '../../game/sessionHost';
import { withHintsOn } from '../../game/tips';
import { cleanName, howToSeen, loadFree, loadName, saveFree, saveName, savedLocal } from '../../state/profile';
import { useApp } from '../../state/store';
import { Frame } from '../common/Frame';
import { Chevron, HintsSwitch, Stitch, StoveGlyph, TileFan } from './shellParts';

/** «Підмайстер Гриць · бере, що ближче» → the name and what it does, on two lines. */
function botLines(s: string): [string, string] {
  const i = s.indexOf(' · ');
  return i < 0 ? [s, ''] : [s.slice(0, i), s.slice(i + 3)];
}

export function TitleScreen(): ReactElement {
  const snap = useApp((s) => s.snap);
  const hints = useApp((s) => s.hints);
  const setHints = useApp((s) => s.setHints);
  const openShellSheet = useApp((s) => s.openShellSheet);
  const [name, setName] = useState(loadName);
  const [free, setFree] = useState(() => (urlParams().has('free') ? true : loadFree()));
  const [code, setCode] = useState(() => (urlParams().get('room') ?? '').toUpperCase().slice(0, 4));
  const saved = savedLocal();
  useEffect(() => { void openOnline(); }, []);
  useEffect(() => { if (!howToSeen()) openShellSheet('howto'); }, [openShellSheet]);
  const online = snap.link === 'online';
  const commit = (): string => { const n = cleanName(name); saveName(n); return n; };
  const pickStove = (f: boolean): void => { setFree(f); saveFree(f); };
  const hasRooms = online && snap.rooms.length > 0;
  const err = snap.lastError && snap.status === 'idle' ? snap.lastError : null;
  const local = (mode: 'bot' | 'hotseat', level?: 'greedy' | 'strong'): void => { void startLocal(mode, { level, free }, commit()); };
  const bot = (level: 'greedy' | 'strong', text: string): ReactElement => {
    const [who, what] = botLines(text);
    return (
      <button type="button" className="btn btn-row" data-testid={`btn-bot-${level}`} onClick={() => local('bot', level)}>
        <span className="btn-who">{who}</span>{what ? <span className="btn-what">{what}</span> : null}
      </button>
    );
  };

  return (
    <Frame testId="title-screen" className={'title' + (hasRooms ? ' has-rooms' : '')}>
      <header className="hero">
        <TileFan size={56} />
        <h1>{UK.appTitle}</h1>
        <Stitch />
        <p className="subtitle">{UK.appSubtitle}</p>
        <p className="tagline">{UK.titleTagline}</p>
      </header>

      <section className="panel p-name">
        <label className="field"><span className="z">{UK.nameLabel}</span>
          <input data-testid="name-input" value={name} maxLength={NAME_MAX} placeholder={UK.namePlaceholder} autoComplete="off" onChange={(e) => setName(e.target.value)} onBlur={() => saveName(cleanName(name))} />
        </label>
      </section>

      <section className="panel p-setup">
        <span className="z">{UK.setupTitle}</span>
        <div className="segmented" role="radiogroup" aria-label={UK.setupTitle}>
          <button type="button" role="radio" aria-checked={!free} className={'seg' + (!free ? ' on' : '')} data-testid="setup-painted" onClick={() => pickStove(false)}>{UK.setupPainted}</button>
          <button type="button" role="radio" aria-checked={free} className={'seg' + (free ? ' on' : '')} data-testid="setup-free" onClick={() => pickStove(true)}>{UK.setupFree}</button>
        </div>
        <div className="setup-sub"><StoveGlyph free={free} /><p>{free ? UK.setupFreeSub : UK.setupPaintedSub}</p></div>
        <button type="button" className="btn primary big" data-testid="btn-create" disabled={!online} onClick={() => currentSession()?.create(commit(), free)}>{UK.btnCreate}</button>
      </section>

      <section className={'panel p-rooms' + (hasRooms ? ' open' : '')}>
        <span className="z">{UK.openRooms}</span>
        {snap.link === 'offline' ? <p className="note err" data-testid="offline-note">{UK.offline}</p>
          : snap.link !== 'online' ? <p className="note" data-testid="connecting-note">{UK.connecting}</p>
          : snap.rooms.length === 0 ? <p className="note">{UK.noOpenRooms}</p>
          : <ul className="rooms">{snap.rooms.map((r) => (
              <li key={r.code}>
                <button type="button" className="btn btn-room" data-testid={`room-${r.code}`} onClick={() => currentSession()?.join(r.code, commit())}>
                  <span className="room-line">{fmt(r.live ? UK.openRoomLine : UK.openRoomEmpty, { code: r.code, name: r.name })}{r.free ? <em className="tag">{UK.openRoomFree}</em> : null}</span>
                  <Chevron />
                </button>
              </li>
            ))}</ul>}
        <div className="join-row">
          <label className="field grow"><span className="z">{UK.codeLabel}</span>
            <input data-testid="code-input" value={code} maxLength={4} autoCapitalize="characters" inputMode="text" placeholder={UK.codePlaceholder} onChange={(e) => setCode(e.target.value.toUpperCase())} />
          </label>
          <button type="button" className="btn" data-testid="btn-join" disabled={!online || code.length < 1} onClick={() => currentSession()?.join(code, commit())}>{UK.btnJoin}</button>
        </div>
        {err ? <p className="note err" data-testid="title-error">{UK.errors[err as keyof typeof UK.errors] ?? UK.errors.unknown}</p> : null}
      </section>

      <section className="panel p-solo">
        <span className="z">{UK.soloTitle}</span>
        {saved ? <button type="button" className="btn primary" data-testid="btn-resume" onClick={() => { void startLocal(saved.mode, { level: saved.level ?? undefined, resume: true, free: saved.free }, commit()); }}>{UK.btnResume}</button> : null}
        {bot('greedy', UK.btnBotGreedy)}
        {bot('strong', UK.btnBotStrong)}
        <button type="button" className="btn btn-row" data-testid="btn-hotseat" onClick={() => local('hotseat')}><span className="btn-who">{UK.btnHotseat}</span></button>
      </section>

      <section className="title-foot p-foot">
        <button type="button" className="btn" data-testid="btn-howto" onClick={() => openShellSheet('howto')}>{UK.btnHowTo}</button>
        <HintsSwitch testId="hints-toggle" on={!hints.off} onToggle={() => setHints(withHintsOn(hints, hints.off))} />
      </section>
      <p className="note soft foot-note p-foot">{UK.howItWorks}</p>
    </Frame>
  );
}
