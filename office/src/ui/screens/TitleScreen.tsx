import { useEffect, useState } from 'react';
import type { ReactElement } from 'react';
import type { BotLevel } from '../../ai/bots';
import { errorText, GAME_SUBTITLE, GAME_TITLE, UI } from '../../content/uk';
import { X } from '../../content/ws3';
import { openOnline, startSolo } from '../../game/sessionHost';
import { NAME_MAX } from '../../shared/constants';
import { HOME_ROOM } from '../../shared/wire';
import { cleanName, loadName, saveName, savedLocal } from '../../state/profile';
import { useApp } from '../../state/store';
import { IconChevron } from '../art/glyphs';
import { Frame } from '../components/Frame';
import { HowTo } from '../components/HowTo';

const LEVELS: { id: BotLevel; name: string; hint: string }[] = [
  { id: 'intern', name: UI.botIntern, hint: UI.botInternHint },
  { id: 'assistant', name: UI.botAssistant, hint: UI.botAssistantHint },
  { id: 'manager', name: UI.botManager, hint: UI.botManagerHint },
];

function Hero(): ReactElement {
  return (
    <svg viewBox="0 0 120 84" className="hero-art" aria-hidden="true" focusable="false">
      <g fill="none" stroke="#22303c" strokeWidth="2.4" strokeLinejoin="round" strokeLinecap="round">
        <rect x="14" y="58" width="84" height="12" rx="2" fill="#e7dcc5" />
        <rect x="18" y="48" width="78" height="11" rx="2" fill="#fbf4e2" />
        <rect x="22" y="38" width="72" height="11" rx="2" fill="#f2a7b5" />
        <path d="M44 38V16a3 3 0 0 1 3-3h26a3 3 0 0 1 3 3v22a8 8 0 0 1-8 8H52a8 8 0 0 1-8-8z" fill="#fff" />
        <path d="M76 20h5a6 6 0 0 1 0 13h-5" strokeWidth="3.4" />
        <rect x="44" y="23" width="32" height="9" fill="#2f5fa8" stroke="none" />
        <path d="M51 29v-4M56 29v-4M61 29v-4M66 29v-4" stroke="#fff" strokeWidth="1.8" />
        <path d="M54 9c-2-3 2-4 0-7M64 9c-2-3 2-4 0-7" stroke="#aeb8c0" strokeWidth="2" />
      </g>
    </svg>
  );
}

export function TitleScreen(): ReactElement {
  const snap = useApp((s) => s.snap);
  const sheet = useApp((s) => s.sheet);
  const openSheet = useApp((s) => s.openSheet);
  const [name, setName] = useState(loadName);
  const [codeOpen, setCodeOpen] = useState(false);
  const [code, setCode] = useState('');
  const canNet = snap.link === 'online';
  const resume = savedLocal();

  useEffect(() => { void openOnline(); }, []);

  const withName = (fn: (n: string) => void): void => { const n = cleanName(name); saveName(n); fn(n); };
  // «Кімната 1111»: the first phone creates it (the hub gives the free home code to a new room), the second joins it
  const home = (): void => withName((n) => { void openOnline().then((s) => { if (!s) return; if (s.get().rooms.some((r) => r.code === HOME_ROOM)) s.join(HOME_ROOM, n); else s.create(n); }); });
  const create = (): void => withName((n) => { void openOnline().then((s) => s?.create(n)); });
  const join = (c: string): void => withName((n) => { void openOnline().then((s) => s?.join(c.trim().toUpperCase(), n)); });
  const solo = (level: BotLevel): void => withName((n) => { void startSolo(level, n); });

  return (
    <Frame testId="title-screen">
      <div className="screen-scroll title">
        <div className="hero">
          <Hero />
          <h1>{GAME_TITLE}</h1>
          <div className="sub">{GAME_SUBTITLE}</div>
          <p className="tagline">{UI.titleTagline}</p>
        </div>

        {snap.lastError ? <div className="err" role="alert" data-testid="title-error">{errorText(snap.lastError)}</div> : null}

        <div className="field">
          <input id="name" className="input" data-testid="name-input" aria-label={UI.namePlaceholder} value={name} maxLength={NAME_MAX} placeholder={UI.namePlaceholder}
            autoComplete="off" onChange={(e) => setName(e.target.value)} onBlur={() => { if (name.trim()) saveName(cleanName(name)); }} />
        </div>

        {resume ? <button type="button" className="btn primary wide" data-testid="btn-resume" onClick={() => solo(resume.level)}>{UI.resume}</button> : null}

        <section className="block" aria-label={UI.playTogether}>
          <button type="button" className="roomcard" data-testid="btn-home-room" disabled={!canNet} onClick={home}>
            <b>{UI.roomHome}</b>
            <span>{UI.roomHomeHint}</span>
          </button>
          {snap.link === 'offline' ? <div className="err" role="status" data-testid="title-offline">{UI.linkOffline}</div> : null}
          <div className="row2">
            <button type="button" className="btn" data-testid="btn-create" disabled={!canNet} onClick={create}>{UI.roomCreate}</button>
            <button type="button" className="btn" data-testid="btn-code" disabled={!canNet} onClick={() => setCodeOpen((o) => !o)}>{UI.roomJoin}</button>
          </div>
          {codeOpen ? (
            <div className="row2 joinline">
              <input className="input code" data-testid="code-input" aria-label={UI.roomCode} placeholder={UI.roomCode} maxLength={4} autoCapitalize="characters" autoComplete="off"
                value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} />
              <button type="button" className="btn primary" data-testid="btn-join" disabled={!canNet || code.trim().length < 4} onClick={() => join(code)}>{X.join}</button>
            </div>
          ) : null}
          {snap.rooms.length > 0 ? (
            <div className="room-list" data-testid="room-list">
              <h3 className="sec-sub">{UI.roomsOpen}</h3>
              {snap.rooms.map((r) => (
                <button type="button" key={r.code} className="roomrow" data-testid={`room-item-${r.code}`} disabled={!canNet} onClick={() => join(r.code)}>
                  <span className="grow">{r.name} · {r.code}</span><IconChevron />
                </button>
              ))}
            </div>
          ) : null}
        </section>

        <section className="block" aria-label={UI.playSolo}>
          <h2 className="sec-title">{UI.playSolo}</h2>
          {LEVELS.map((l) => (
            <button type="button" key={l.id} className="botrow" data-testid={`btn-bot-${l.id}`} onClick={() => solo(l.id)}>
              <b>{l.name}</b><span>{l.hint}</span><IconChevron />
            </button>
          ))}
        </section>

        <button type="button" className="btn wide" data-testid="btn-howto" onClick={() => openSheet('howto')}>{UI.howTo}</button>
      </div>
      {sheet === 'howto' ? <HowTo onClose={() => openSheet(null)} /> : null}
    </Frame>
  );
}

