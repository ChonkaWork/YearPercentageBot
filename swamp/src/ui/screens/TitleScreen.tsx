import { useEffect, useState } from 'react';
import type { ReactElement } from 'react';
import { errorText, fmt, UK } from '../../content/uk';
import { openOnline, startLocal, urlParams } from '../../game/sessionHost';
import { NAME_MAX } from '../../shared/constants';
import { cleanName, loadName, saveName, savedLocal } from '../../state/profile';
import { useApp } from '../../state/store';
import { Frame } from '../components/Frame';
import { HowTo } from '../components/HowTo';
import { IconChevron } from '../components/Icons';
import { sym } from '../board/sprites';

function Hero(): ReactElement {
  return (
    <svg viewBox="-20 -10 140 126" className="hero-hut" aria-hidden="true" focusable="false">
      <ellipse cx="50" cy="100" rx="52" ry="9" fill="#0b100f" opacity=".6" />
      <ellipse cx="50" cy="98" rx="40" ry="6" fill="#47552a" opacity=".7" />
      <use href={sym('hut')} x="0" y="0" width="100" height="100" className="hut-big" />
      <circle cx="-6" cy="30" r="3" fill="#e3ef6b" className="hero-wisp w1" />
      <circle cx="108" cy="18" r="2.6" fill="#e3ef6b" className="hero-wisp w2" />
      <circle cx="112" cy="60" r="2" fill="#e3ef6b" className="hero-wisp w3" />
    </svg>
  );
}

export function TitleScreen(): ReactElement {
  const snap = useApp((s) => s.snap);
  const sheet = useApp((s) => s.sheet);
  const openSheet = useApp((s) => s.openSheet);
  const params = urlParams();
  const [name, setName] = useState(loadName);
  const [code, setCode] = useState((params.get('room') ?? '').toUpperCase().slice(0, 4));
  const canNet = snap.link === 'online';
  const resume = savedLocal();

  useEffect(() => { void openOnline(); }, []);

  const withName = (fn: (n: string) => void): void => { const n = cleanName(name); saveName(n); fn(n); };
  const create = (): void => withName((n) => { void openOnline().then((s) => s?.create(n)); });
  const join = (c: string): void => withName((n) => { void openOnline().then((s) => s?.join(c.trim().toUpperCase(), n)); });
  const local = (mode: 'bot' | 'hotseat', bot?: 'toad' | 'crone'): void => withName((n) => { void startLocal(mode, { bot }, n); });

  return (
    <Frame testId="title-screen">
      <div className="center-col">
        <div className="hero">
          <Hero />
          <h1>{UK.appTitle}</h1>
          <div className="sub">{UK.appSubtitle}</div>
          <p className="tagline">{UK.titleTagline}</p>
        </div>

        {snap.lastError ? <div className="err" role="alert" data-testid="title-error">{errorText(snap.lastError)}</div> : null}

        <div className="field">
          <label htmlFor="name">{UK.nameLabel}</label>
          <input id="name" className="input" data-testid="name-input" value={name} maxLength={NAME_MAX} placeholder={UK.namePlaceholder}
            autoComplete="off" onChange={(e) => setName(e.target.value)} onBlur={() => saveName(cleanName(name))} />
        </div>

        {resume ? (
          <button type="button" className="btn primary" data-testid="btn-resume" onClick={() => local(resume.mode, resume.bot ?? undefined)}>{UK.btnResume}</button>
        ) : null}

        <section className="block" aria-label={UK.modeLan}>
          <h2 className="sec-title">{UK.modeLan}</h2>
          {snap.link === 'offline' ? <div className="err" role="status" data-testid="title-offline">{UK.offline}</div> : null}
          <button type="button" className="btn primary" data-testid="btn-create" disabled={!canNet} onClick={create}>{UK.btnCreate}</button>
          <div className="room-list" data-testid="room-list">
            <h3 className="sec-sub">{UK.openRooms}</h3>
            {snap.rooms.length === 0
              ? <p className="note">{UK.noOpenRooms}</p>
              : snap.rooms.map((r) => (
                <button type="button" key={r.code} className="roomrow" data-testid={`room-item-${r.code}`} disabled={!canNet} onClick={() => join(r.code)}>
                  <span className="grow">{fmt(UK.openRoomLine, { code: r.code, name: r.name })}</span>
                  <IconChevron />
                </button>
              ))}
          </div>
          <div className="joinline">
            <div className="field">
              <label htmlFor="code">{UK.codeLabel}</label>
              <input id="code" className="input code" data-testid="code-input" value={code} maxLength={4} placeholder={UK.codePlaceholder}
                autoComplete="off" onChange={(e) => setCode(e.target.value.toUpperCase())} />
            </div>
            <button type="button" className="btn" data-testid="btn-join" disabled={!canNet || code.trim().length === 0} onClick={() => join(code)}>{UK.btnJoin}</button>
          </div>
        </section>

        <section className="block" aria-label={UK.modeBot}>
          <h2 className="sec-title">{UK.modeBot}</h2>
          <button type="button" className="btn" data-testid="btn-bot-toad" onClick={() => local('bot', 'toad')}>{UK.btnBotToad}</button>
          <p className="note">{UK.botToadBlurb}</p>
          <button type="button" className="btn" data-testid="btn-bot-crone" onClick={() => local('bot', 'crone')}>{UK.btnBotCrone}</button>
          <p className="note">{UK.botCroneBlurb}</p>
        </section>

        <section className="block">
          <button type="button" className="btn" data-testid="btn-hotseat" onClick={() => local('hotseat')}>{UK.btnHotseat}</button>
          <p className="note">{UK.hotseatBlurb}</p>
          <button type="button" className="btn quiet" data-testid="btn-howto" onClick={() => openSheet('howto')}>{UK.btnHowTo}</button>
          <p className="note">{UK.howItWorks}</p>
        </section>
      </div>
      {sheet === 'howto' ? <HowTo onClose={() => openSheet(null)} /> : null}
    </Frame>
  );
}
