// The Title (docs/PLAN.md 3.1): the attic window, the name, create / join, the open rooms, the solo ghosts, hot seat, how-to, gallery.
import { useEffect, useState, type ReactElement } from 'react';
import { NAME_MAX } from '../../shared/constants';
import { fmt, UK } from '../../content/uk';
import { currentSession, openOnline, startLocal, urlParams } from '../../game/sessionHost';
import { cleanName, howToSeen, loadDeck, loadName, saveDeck, saveName, savedLocal } from '../../state/profile';
import type { Deck } from '../../shared/types';
import { useApp } from '../../state/store';
import { Frame } from '../common/Frame';
import { TitleArt } from './TitleArt';

/** «Мовчун уважний · насилає найясніший сон» -> the name and what it is like. */
function parts(line: string): [string, string] {
  const i = line.indexOf(' · ');
  return i < 0 ? [line, ''] : [line.slice(0, i), line.slice(i + 3)];
}

/** The gallery is its own page (`?gallery`), so that it has no game state at all. */
export function galleryHref(on: boolean): string {
  const p = urlParams();
  if (on) p.set('gallery', ''); else p.delete('gallery');
  const q = p.toString().replace(/gallery=(&|$)/, 'gallery$1');
  return q ? `?${q}` : location.pathname;
}

export function TitleScreen(): ReactElement {
  const snap = useApp((s) => s.snap);
  const openShellSheet = useApp((s) => s.openShellSheet);
  const [name, setName] = useState(loadName);
  const [code, setCode] = useState(() => (urlParams().get('room') ?? '').toUpperCase().slice(0, 4));
  const saved = savedLocal();
  const [deck, setDeck] = useState<Deck>(() => (urlParams().get('deck') === 'art' ? 'art' : loadDeck()));
  const chooseDeck = (d: Deck): void => { setDeck(d); saveDeck(d); };
  useEffect(() => { void openOnline(); }, []);
  useEffect(() => { if (!howToSeen()) openShellSheet('howto'); }, [openShellSheet]);
  const online = snap.link === 'online';
  const commit = (): string => { const n = cleanName(name); saveName(n); return n; };
  const err = snap.lastError && snap.status === 'idle' ? snap.lastError : null;
  const [kindName, kindAbout] = parts(UK.btnSoloKind);
  const [slyName, slyAbout] = parts(UK.btnSoloSly);
  return (
    <Frame testId="title-screen" className="title">
      <header className="hero">
        <TitleArt />
        <h1>{UK.appTitle}</h1>
        <p className="subtitle">{UK.appSubtitle}</p>
        <p className="tagline">{UK.titleTagline}</p>
      </header>
      <section className="panel">
        <label className="field"><span>{UK.nameLabel}</span>
          <input data-testid="name-input" value={name} maxLength={NAME_MAX} placeholder={UK.namePlaceholder} autoComplete="off" onChange={(e) => setName(e.target.value)} onBlur={() => saveName(cleanName(name))} />
        </label>
        <div className="deck-pick" data-testid="deck-pick" role="radiogroup" aria-label={UK.deckLabel}>
          <span className="deck-label">{UK.deckLabel}</span>
          {(['compose', 'art'] as const).map((d) => (
            <button key={d} type="button" role="radio" aria-checked={deck === d} className={'deck-opt' + (deck === d ? ' on' : '')} data-testid={`deck-${d}`} onClick={() => chooseDeck(d)}>
              {d === 'art' ? UK.deckArt : UK.deckCompose}
            </button>
          ))}
        </div>
        <p className="note soft deck-about" data-testid="deck-about">{deck === 'art' ? UK.deckArtAbout : UK.deckComposeAbout}</p>
        <button type="button" className="btn primary big" data-testid="btn-create" disabled={!online} onClick={() => currentSession()?.create(commit(), deck)}>{UK.btnCreate}</button>
      </section>
      <section className="panel">
        <h2 className="sec">{UK.openRooms}</h2>
        {snap.link === 'offline' ? <p className="note err">{UK.offline}</p>
          : snap.rooms.length === 0 ? <p className="note">{UK.noOpenRooms}</p>
          : <ul className="rooms">{snap.rooms.map((r) => (
              <li key={r.code}><button type="button" className="room" data-testid={`room-${r.code}`} onClick={() => currentSession()?.join(r.code, commit())}>
                <span className="room-mark" aria-hidden="true" /><span className="room-line">{fmt(UK.openRoomLine, { code: r.code, name: r.name })}</span><span className="room-go" aria-hidden="true">›</span>
              </button></li>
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
        <button type="button" className="btn solo" data-testid="btn-solo-kind" onClick={() => { void startLocal('solo', { level: 'kind', deck }, commit()); }}><b>{kindName}</b><small>{kindAbout}</small></button>
        <button type="button" className="btn solo" data-testid="btn-solo-sly" onClick={() => { void startLocal('solo', { level: 'sly', deck }, commit()); }}><b>{slyName}</b><small>{slyAbout}</small></button>
        <button type="button" className="btn" data-testid="btn-hotseat" onClick={() => { void startLocal('hotseat', { deck }, commit()); }}>{UK.btnHotseat}</button>
      </section>
      <div className="title-links">
        <button type="button" className="btn btn-ghost" data-testid="btn-howto" onClick={() => openShellSheet('howto')}>{UK.btnHowTo}</button>
        <button type="button" className="btn btn-ghost" data-testid="btn-gallery" onClick={() => location.assign(galleryHref(true))}>{UK.btnGallery}</button>
      </div>
      <p className="note soft center">{UK.howItWorks}</p>
    </Frame>
  );
}
