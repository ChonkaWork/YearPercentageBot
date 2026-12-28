// The small moving example of a night's idea (docs/PLAN.md 4.4), for the intro and the help: a picture of 328 x 132 that
// plays in a loop, and under it one sentence about the frame on the screen, in the very words the game will use later.
// Under reduced motion the last frame stands still. WS-B owns this file.
import type { ReactElement, ReactNode } from 'react';
import { Exhibit, HallArt, Icon, Keeper as KeeperArt } from '../../art/index.ts';
import { HALL_UK, KEEPER_UK, UK, cardName, cardLine, fmt, signed, stepText, NOUNS, type Names } from '../../content/uk.ts';
import type { Step } from '../../engine/replay.ts';
import type { Keeper, LogEntry, NightNo, Seat } from '../../shared/types.ts';
import { useApp } from '../../state/store.ts';
import { CardBack, MiniCard } from './MiniCard.tsx';
import { useFrames } from './useFrames.ts';

/** The sentence of the game for something that happens in an example (the log entry is made up). */
function said(names: Names, head: Partial<LogEntry> & { k: LogEntry['k'] }, then: (Partial<LogEntry> & { k: LogEntry['k'] })[] = []): string {
  const entry = (e: object): LogEntry => ({ seq: 0, seat: 0, turn: 1, ...e }) as LogEntry;
  return stepText({ head: entry(head), then: then.map(entry) } as Step, names);
}
const BY = { k: 'card', c: 'rag' } as const;
const card = (c: string): { u: number; c: string } => ({ u: 0, c });

function Frame({ night, who, frame, caption, children }: { night: NightNo; who: Keeper; frame: number; caption: string; children: ReactNode }): ReactElement {
  return (
    <figure className="idea-scene" data-testid="idea-scene" data-night={night} data-who={who} data-frame={frame}>
      <div className={'scene scene-' + night} aria-hidden="true">{children}</div>
      <figcaption data-testid="idea-caption">{caption}</figcaption>
    </figure>
  );
}

/** Something that stands at (x, y) of the scene. `show` = it is there in this frame. */
function At({ x, y, show = true, className, children }: { x: number; y: number; show?: boolean; className?: string; children: ReactNode }): ReactElement {
  return <div className={'at ' + (className ?? '')} style={{ transform: `translate(${x}px, ${y}px)`, opacity: show ? 1 : 0 }}>{children}</div>;
}
/** A number that rises and stays: «+2 сили». */
const Rise = ({ x, y, show, children, kind }: { x: number; y: number; show: boolean; children: ReactNode; kind: 'str' | 'mess' }): ReactElement =>
  <At x={x} y={show ? y : y + 16} show={show} className={'rise ' + kind}>{children}</At>;

/** Ten places of a hall's meter, the first `n` full. */
function Meter({ n, places = 6 }: { n: number; places?: number }): ReactElement {
  return <div className="meter">{Array.from({ length: places }, (_, i) => <i key={i}><s className={i < n ? 'on' : ''} /></i>)}</div>;
}
function Hall({ x, y, w, mess, show = true }: { x: number; y: number; w: number; mess: number; show?: boolean }): ReactElement {
  return (
    <At x={x} y={y} show={show} className="mini-hall">
      <div style={{ width: w }}><span className="plate">{HALL_UK.nature.name}</span><Meter n={mess} /></div>
    </At>
  );
}

// ---------- night 2: a card is tossed into the partner's turn ----------

const TOSS_MS = [1100, 900, 900, 1900];
function Toss({ who, names, seat }: { who: Keeper; names: Names; seat: Seat }): ReactElement {
  const f = useFrames(TOSS_MS);
  const mate = names[seat === 0 ? 1 : 0];
  const caption = [
    fmt(UK.now.toss, { name: mate }),
    said(names, { k: 'toss', seat: seat === 0 ? 1 : 0, card: card('mop'), pick: 0 }),
    said(names, { k: 'calm', id: 'boar', at: 'nature', n: 2 }),
    said(names, { k: 'end' }, [{ k: 'back', id: 'boar' }, { k: 'mess', hall: 'nature', n: -3, now: 0, by: { k: 'back', id: 'boar' } }]).replace(said(names, { k: 'end' }), '').trim(),
  ][f];
  // the mop: in my hand, then up on the partner's table, then on its way to my discard pile
  const mop = [{ x: 4, y: 76 }, { x: 140, y: 40 }, { x: 140, y: 40 }, { x: 156, y: 76 }][f];
  return (
    <Frame night={2} who={who} frame={f} caption={caption}>
      <At x={0} y={2} className="who theirs"><b>{fmt(UK.turnTheirs, { name: mate })}</b></At>
      {[0, 1, 2].map((i) => <CardBack key={i} x={8 + i * 34} y={22} h={38} />)}
      <At x={0} y={62} className="who"><b>{UK.you}</b></At>
      <At x={156} y={62} className="who small">{fmt(UK.discardShort, { n: f >= 3 ? 1 : 0 })}</At>
      <CardBack x={156} y={76} w={68} h={54} hidden />
      <div className="at pile" style={{ transform: 'translate(156px, 76px)' }} />
      <MiniCard c="change" x={78} y={76} />
      <MiniCard c="mop" x={mop.x} y={mop.y} glow={f < 2} faded={f === 3} />
      <At x={236} y={0} className="exhibit-box">
        <div className="exhibit-stack">
          <span className="layer" style={{ opacity: f < 3 ? 1 : 0 }}><Exhibit id="boar" state={f === 2 ? 'act' : 'awake'} size={92} /></span>
          <span className="layer" style={{ opacity: f === 3 ? 1 : 0, transform: f === 3 ? 'none' : 'translateY(-28px)' }}><Exhibit id="boar" state="back" size={92} /></span>
        </div>
        <div className="bar"><s style={{ transform: `scaleX(${f >= 2 ? 1 : 0.67})` }} /><b>{f >= 2 ? '6/6' : '4/6'}</b></div>
      </At>
      <Rise x={244} y={62} show={f === 2} kind="str">{signed(2, NOUNS.str)}</Rise>
    </Frame>
  );
}

// ---------- night 3: the knack of my caretaker ----------

const Who = ({ id, mood = 'calm', shake }: { id: Keeper; mood?: 'calm' | 'glad'; shake?: boolean }): ReactElement => (
  <At x={6} y={10} className="portrait">
    <div className={shake ? 'shake' : ''}><KeeperArt id={id} mood={mood} size={88} /></div>
    <b>{KEEPER_UK[id].short}</b>
  </At>
);

const WIPE_MS = [1100, 1000, 1200, 1400];
function Stefa({ names }: { names: Names }): ReactElement {
  const f = useFrames(WIPE_MS);
  const caption = [
    said(names, { k: 'play', card: card('rag'), pick: 0 }),
    said(names, { k: 'play', card: card('rag'), pick: 0 }, [{ k: 'mess', hall: 'nature', n: -1, now: 3, by: BY }]),
    said(names, { k: 'knack', who: 'stefa' }, [{ k: 'mess', hall: 'nature', n: -1, now: 2, by: { k: 'knack', who: 'stefa' } }]),
    said(names, { k: 'knack', who: 'stefa' }, [{ k: 'mess', hall: 'nature', n: -1, now: 2, by: { k: 'knack', who: 'stefa' } }]),
  ][f];
  return (
    <Frame night={3} who="stefa" frame={f} caption={caption}>
      <Who id="stefa" mood={f >= 2 ? 'glad' : 'calm'} shake={f === 2} />
      <MiniCard c="rag" x={112} y={f === 0 ? 66 : 42} w={74} h={84} art glow={f === 0} />
      <Hall x={198} y={10} w={124} mess={f === 0 ? 4 : f === 1 ? 3 : 2} />
      <Rise x={214} y={64} show={f >= 1} kind="mess">{signed(-1, NOUNS.mess)}</Rise>
      <Rise x={244} y={90} show={f >= 2} kind="mess">{signed(-1, NOUNS.mess)}</Rise>
    </Frame>
  );
}

const COUGH_MS = [1200, 900, 2200];
function Hnat({ names }: { names: Names }): ReactElement {
  const f = useFrames(COUGH_MS);
  const caption = f === 0 ? UK.toastYourTurn : said(names, { k: 'knack', who: 'hnat' }, [{ k: 'pool', coins: 0, str: 1, by: { k: 'knack', who: 'hnat' } }]);
  return (
    <Frame night={3} who="hnat" frame={f} caption={caption}>
      <Who id="hnat" shake={f === 1} />
      <At x={130} y={14} className="who theirs"><b>{UK.toastYourTurn}</b></At>
      <At x={150} y={52} className="pool">
        <Icon name="str" size={40} />
        <b>{f === 0 ? 0 : 1}</b>
        <small>{UK.poolStr}</small>
      </At>
      <Rise x={214} y={66} show={f >= 1} kind="str">{signed(1, NOUNS.str)}</Rise>
    </Frame>
  );
}

const PRICE_MS = [1200, 800, 2200];
function Maryana({ names }: { names: Names }): ReactElement {
  const f = useFrames(PRICE_MS);
  const caption = f === 0 ? `${cardName('ladder')}: ${cardLine('ladder')}.` : said(names, { k: 'knack', who: 'maryana' });
  return (
    <Frame night={3} who="maryana" frame={f} caption={caption}>
      <Who id="maryana" mood={f >= 1 ? 'glad' : 'calm'} shake={f === 1} />
      <MiniCard c="ladder" x={150} y={18} w={96} h={108} art />
      <At x={132} y={6} className="price"><b className={f > 0 ? 'old' : ''}>5</b></At>
      <At x={f > 0 ? 116 : 132} y={f > 0 ? 42 : 6} show={f > 0} className="price now"><b>3</b></At>
      <At x={262} y={52} className="pool coins"><Icon name="coin" size={36} /><b>3</b></At>
    </Frame>
  );
}

const RUN_MS = [1100, 1000, 800, 1800];
function Tymko({ names, seat }: { names: Names; seat: Seat }): ReactElement {
  const f = useFrames(RUN_MS);
  const mine: Names = [names[seat], names[seat === 0 ? 1 : 0]];
  const toss = said(mine, { k: 'toss', seat: 1, card: card('mop'), pick: 0 });
  const caption = [
    fmt(UK.now.toss, { name: mine[1] }),
    toss,
    said(mine, { k: 'knack', who: 'tymko' }, [{ k: 'draw', who: 0, cards: [card('change')], shuffled: false }]),
    said(mine, { k: 'knack', who: 'tymko' }, [{ k: 'draw', who: 0, cards: [card('change')], shuffled: false }]),
  ][f];
  return (
    <Frame night={3} who="tymko" frame={f} caption={caption}>
      <Who id="tymko" mood={f >= 2 ? 'glad' : 'calm'} shake={f === 2} />
      <At x={198} y={2} className="who theirs"><b>{fmt(UK.turnTheirs, { name: mine[1] })}</b></At>
      <MiniCard c="mop" x={f === 0 ? 108 : 228} y={f === 0 ? 70 : 24} glow={f === 0} faded={f >= 2} />
      <CardBack x={288} y={82} w={34} h={46} />
      <At x={244} y={114} className="who small">{fmt(UK.deckShort, { n: f >= 2 ? 4 : 5 })}</At>
      <MiniCard c="change" x={f >= 2 ? 108 : 270} y={70} glow={f === 2} style={{ opacity: f >= 2 ? 1 : 0 }} />
    </Frame>
  );
}

// ---------- night 4: pep runs out ----------

const PEP_MS = [700, 300, 300, 300, 300, 400, 1500, 1300];
function Pep({ who, names, seat }: { who: Keeper; names: Names; seat: Seat }): ReactElement {
  const f = useFrames(PEP_MS);
  const lit = f <= 5 ? 5 - f : f === 6 ? 0 : 5;
  const doze = f === 5 || f === 6;
  const dust = f >= 6 ? 1 : 0;
  const caption = f < 6 ? fmt(UK.pepAria, { n: lit }) : f === 6 ? said(names, { k: 'end', seat }, [{ k: 'doze', who: seat, now: 5 }]).replace(said(names, { k: 'end', seat }), '').trim() : fmt(UK.pepAria, { n: 5 });
  return (
    <Frame night={4} who={who} frame={f} caption={caption}>
      <At x={8} y={6} className="portrait"><KeeperArt id={who} mood={doze ? 'doze' : 'calm'} size={88} /></At>
      <At x={88} y={doze ? 0 : 12} show={doze} className="snore">
        <svg width="44" height="40" viewBox="0 0 44 40"><g fill="none" stroke="var(--lamp)" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="M3 26h9L3 36h9" /><path d="M18 14h11L18 26h11" /><path d="M31 2h10L31 13h10" /></g></svg>
      </At>
      <At x={6} y={100} className="bulbs">{[0, 1, 2, 3, 4].map((i) => <Icon key={i} name={i < lit ? 'bulb' : 'bulbOff'} size={19} />)}</At>
      {(['nature', 'antiq', 'home'] as const).map((h, i) => (
        <At key={h} x={142} y={6 + i * 42} className="mini-hall row-hall">
          <span className="plate">{HALL_UK[h].name}</span>
          <Meter n={[1, 2, 0][i] + dust} places={5} />
          <span className="puff" style={{ opacity: f === 6 ? 1 : 0, transform: f === 6 ? 'none' : 'scale(.4)' }}><Icon name="mess" size={28} /></span>
        </At>
      ))}
    </Frame>
  );
}

// ---------- night 5: a helper stays on the table ----------

const CAT_MS = [900, 1000, 1400, 1700];
function Helper({ who, names }: { who: Keeper; names: Names }): ReactElement {
  const f = useFrames(CAT_MS);
  const work = said(names, { k: 'aide', card: card('cat') }, [{ k: 'mess', hall: 'nature', n: -1, now: 3, by: { k: 'card', c: 'cat' } }]);
  const caption = f < 2 ? `«${cardName('cat')}»: ${cardLine('cat').charAt(0).toLowerCase()}${cardLine('cat').slice(1)}.` : work;
  return (
    <Frame night={5} who={who} frame={f} caption={caption}>
      <div className="at table-top" style={{ transform: 'translate(0, 0)' }} />
      <MiniCard c="cat" x={f === 0 ? 8 : 58} y={f === 0 ? 68 : 6} w={92} h={106} art glow={f === 1} style={f === 1 ? { transform: 'translate(52px, 6px) scale(1.08, .96)' } : undefined} />
      <CardBack x={4} y={98} hidden={f !== 0} w={30} h={42} />
      <At x={160} y={34} className="clock">
        <svg width="54" height="54" viewBox="0 0 54 54">
          <circle cx="27" cy="27" r="24" fill="var(--cream)" stroke="var(--brass)" strokeWidth="5" />
          <path d="M27 9v4M27 41v4M9 27h4M41 27h4" stroke="var(--inkLo)" strokeWidth="2.5" />
          <path d="M27 27V14" stroke="var(--ink)" strokeWidth="3.5" strokeLinecap="round" style={{ transformOrigin: '27px 27px', transform: `rotate(${f < 2 ? 0 : f === 2 ? 120 : 240}deg)`, transition: 'transform .35s' }} />
          <circle cx="27" cy="27" r="3" fill="var(--ink)" />
        </svg>
      </At>
      <Hall x={220} y={18} w={106} mess={f < 2 ? 4 : f === 2 ? 3 : 2} />
      <Rise x={222} y={70} show={f === 2} kind="mess">{signed(-1, NOUNS.mess)}</Rise>
      <Rise x={256} y={96} show={f === 3} kind="mess">{signed(-1, NOUNS.mess)}</Rise>
    </Frame>
  );
}

// ---------- night 6: the mammoth walks ----------

const WALK_MS = [1000, 1000, 1000, 1300];
const DOORS = ['nature', 'antiq', 'home'] as const;
function Mammoth({ who, names }: { who: Keeper; names: Names }): ReactElement {
  const f = useFrames(WALK_MS);
  const at = f % 3;
  const hall = DOORS[at];
  const caption = said(names, { k: 'walk', id: 'mammoth', hall }, [{ k: 'mess', hall, n: 1, now: 1, by: { k: 'exhibit', id: 'mammoth' } }]);
  return (
    <Frame night={6} who={who} frame={f} caption={caption}>
      {DOORS.map((h, i) => (
        <At key={h} x={4 + i * 110} y={4} className="door">
          <span className="plate">{HALL_UK[h].name}</span>
          <div className={'door-frame' + (i === at ? ' here' : '')}><HallArt hall={h} w={92} h={80} dark={i !== at} /></div>
        </At>
      ))}
      {/* the dust he leaves behind: at every door he has been through in this round */}
      {DOORS.map((h, i) => <At key={h} x={60 + i * 110} y={74} show={(f === 3 ? true : i < f) && i !== at} className="puff"><Icon name="mess" size={34} /></At>)}
      {[0, 1].map((i) => <At key={i} x={97 + i * 110} y={48} className="door-arrow"><Icon name="arrow" size={18} /></At>)}
      <At x={14 + at * 110} y={26} className="walker"><div key={f} className="squeeze"><Exhibit id="mammoth" state="act" size={72} /></div></At>
      <At x={10} y={108} className="loop-back">
        <svg width="308" height="24" viewBox="0 0 308 24"><path d="M270 2v10q0 7-8 7H46q-8 0-8-7V5" fill="none" stroke="var(--gold)" strokeWidth="3" strokeDasharray="7 5" /><path d="M31 10l7-9 7 9z" fill="var(--gold)" /></svg>
      </At>
    </Frame>
  );
}

/** `who` = the caretaker I play (night 3 shows my own ability). */
export function IdeaScene({ night, who }: { night: NightNo; who: Keeper }): ReactElement | null {
  const snapNames = useApp((s) => s.snap.names);
  const seat = useApp((s) => s.snap.view?.you ?? 0);
  const names: Names = [snapNames[0] ?? UK.hotseatNames[0], snapNames[1] ?? UK.hotseatNames[1]];
  switch (night) {
    case 1: return null;
    case 2: return <Toss who={who} names={names} seat={seat} />;
    case 3: return who === 'stefa' ? <Stefa names={names} /> : who === 'hnat' ? <Hnat names={names} /> : who === 'maryana' ? <Maryana names={names} /> : <Tymko names={names} seat={seat} />;
    case 4: return <Pep who={who} names={names} seat={seat} />;
    case 5: return <Helper who={who} names={names} />;
    case 6: return <Mammoth who={who} names={names} />;
  }
}
