// The three halls as columns: the brass plate, the meter, and the exhibit that is awake (docs/PLAN.md 4.5, 9.3, 9.4).
import type { ReactElement } from 'react';
import { Exhibit, HallArt, Icon } from '../../art/index.ts';
import { EXHIBIT_UK, HALL_UK, UK, exhibitLine, fmt } from '../../content/uk.ts';
import { ZONE } from '../../game/layout.ts';
import { HALLS, type Awake, type ExhibitId, type Hall } from '../../shared/types.ts';
import { openSheet, tap } from './actions.ts';
import type { Table } from './data.ts';
import { font } from './places.ts';
import { usePress } from './press.ts';

/** The places of a meter: filled, and outlined red as far as the next danger phase can reach. */
export function Meter({ hall, mess, limit, reach, risky, at, testId }: { hall: Hall; mess: number; limit: number; reach: number; risky: boolean; at?: boolean; testId?: string }): ReactElement {
  return (
    <span className={'t-meter' + (risky ? ' risky' : '')} data-testid={testId} data-mess={mess} data-reach={reach} data-at={at ? `mess-${hall}` : undefined}>
      {Array.from({ length: limit }, (_, i) => (
        <i key={i} className={(i < mess ? 'full' : i < reach ? 'red' : '') + (risky && i >= limit - 3 ? ' last' : '')} data-at={at ? `cell-${hall}-${i}` : undefined} />
      ))}
    </span>
  );
}

/** The strength an exhibit has and needs; what was put this turn is hatched. */
export function Bar({ e, at }: { e: Awake; at?: string }): ReactElement {
  const part = (n: number): string => `${Math.min(100, (100 * n) / e.need)}%`;
  return (
    <span className="t-bar" data-at={at}>
      <i style={{ transform: `scaleX(${Math.min(1, e.put / e.need)})` }} />
      {e.now > 0 ? <i className="now" style={{ left: part(e.put - e.now), width: part(e.now) }} /> : null}
      <b>{e.put}/{e.need}</b>
    </span>
  );
}

function AwakeCard({ hall, e, t, acting }: { hall: Hall; e: Awake; t: Table; acting: boolean }): ReactElement {
  const { L } = t;
  const scene = L.exH - 28 - 14 - 28 - 3;
  const press = usePress(() => tap.exhibit(hall), () => openSheet({ k: 'exhibit', at: hall }));
  return (
    <button type="button" {...press} className="ex-card" data-testid={`exhibit-${hall}`} data-state={e.fresh ? 'fresh' : 'awake'} data-id={e.id}
      aria-label={fmt(UK.exhibitAria, { name: EXHIBIT_UK[e.id].name, put: e.put, need: e.need, line: exhibitLine(e.id) })}>
      <span className="paper ex-name" style={font('exhibitName')}>{EXHIBIT_UK[e.id].name}</span>
      <span className="ex-scene" style={{ height: scene }}>
        <HallArt hall={hall} w={L.colW} h={scene} />
        <span className={'ex-figure' + (acting ? ' acting' : '')} data-at={`figure-${hall}`} key={e.id}>
          <Exhibit id={e.id} state={acting ? 'act' : e.fresh ? 'fresh' : 'awake'} size={Math.min(L.figure, scene - 5)} />
        </span>
        {e.fresh && !acting ? <span className="ex-fresh">{UK.exhibitFresh}</span> : null}
      </span>
      <Bar e={e} at={`bar-${hall}`} />
      <span className="paper ex-line" style={font('exhibitLine')}>{exhibitLine(e.id)}</span>
    </button>
  );
}

/** Nobody is awake here: how many still sleep, and who is back. `gone` = the one that is going behind the glass right now. */
function QuietCard({ hall, t, gone }: { hall: Hall; t: Table; gone: ExhibitId | null }): ReactElement {
  const { L, v } = t; const { asleep, back } = v.halls[hall]; const done = asleep === 0;
  const press = usePress(() => tap.exhibit(hall));
  if (gone) return (
    <div className="ex-card gone" data-testid={`exhibit-${hall}`} data-state="back" data-id={gone}>
      <span className="paper ex-name" style={font('exhibitName')}>{EXHIBIT_UK[gone].name}</span>
      <HallArt hall={hall} w={L.colW} h={L.exH - 30} />
      <span className="ex-figure dome" data-at={`figure-${hall}`}><Exhibit id={gone} state="back" size={Math.min(L.colW - 8, L.exH - 56)} /></span>
    </div>
  );
  return (
    <button type="button" {...press} className={'ex-card quiet' + (done ? ' done' : '')} data-testid={`exhibit-${hall}`} data-state={done ? 'done' : 'quiet'}
      aria-label={`${HALL_UK[hall].name}. ${done ? UK.hallDone : `${UK.hallQuiet}. ${fmt(UK.hallNext, { n: asleep })}`}`}>
      <HallArt hall={hall} w={L.colW} h={L.exH} dark={!done} />
      <span className="quiet-in">
        {done
          ? <span className="domes">{back.map((id) => <Exhibit key={id} id={id} state="back" size={Math.min(46, Math.floor((L.colW - 12) / 2))} />)}</span>
          : <span className="sleepers">{Array.from({ length: asleep }, (_, i) => <Icon key={i} name="asleep" size={24} />)}</span>}
        <b>{done ? UK.hallDone : UK.hallQuiet}</b>
        {done ? null : <small>{fmt(UK.hallNext, { n: asleep })}</small>}
        {!done && back.length > 0 ? <span className="t-medals">{back.map((id) => <Exhibit key={id} id={id} state="back" size={26} />)}</span> : null}
      </span>
    </button>
  );
}

function Column({ hall, t }: { hall: Hall; t: Table }): ReactElement {
  const { v, L, beat } = t; const h = v.halls[hall]; const { risky, reach } = t;
  const step = beat?.step; const head = step?.head;
  const acting = head?.k === 'act' && head.at === hall;
  // the exhibit that has just gone back stands under its dome until the step is over
  const left = step?.then.find((e) => e.k === 'back' && e.at === hall);
  const gone = left?.k === 'back' && h.awake === null && h.back.includes(left.id) ? left.id : null;
  // where the light falls in the danger phase
  const touched = step ? [step.head, ...step.then].some((e) => (e.k === 'mess' && e.hall === hall) || ((e.k === 'rest' || e.k === 'act' || e.k === 'wake') && e.at === hall) || (e.k === 'walk' && e.hall === hall)) : false;
  const lost = head?.k === 'lost' && head.hall === hall;
  const dark = t.stage && !touched && !lost;
  const picking = t.glow.halls.includes(hall); const change = t.changes?.[hall] ?? null;
  const glow = t.glow.spots.includes(hall) || picking;
  const best = t.glow.best === null || t.glow.best === hall;
  const warn = risky[hall] && !lost;
  const top = ZONE.halls + L.gap;
  return (
    <section className={['column', glow ? (best ? 't-glow' : 't-glow faint') : '', dark ? 'dark' : '', touched && t.stage ? 'lit' : '', warn ? 'warn' : '', lost ? 'fallen' : ''].filter(Boolean).join(' ')}
      style={{ width: L.colW, height: top + L.exH }} data-hall={hall} data-at={`col-${hall}`}>
      <span className="hall-head" data-at={`head-${hall}`} aria-hidden="true">
        <span className="hall-top">
          <span className="plate hall-plate" style={{ ...font('hallPlate'), fontSize: L.colW < 116 ? 10.5 : 11 }}>{HALL_UK[hall].name}</span>
          <b className="hall-n" key={h.mess}>{h.mess}</b><small>/{v.limit}</small>
        </span>
        <Meter hall={hall} mess={h.mess} limit={v.limit} reach={reach[hall]} risky={risky[hall]} at testId={`mess-${hall}`} />
      </span>
      <div className="ex" style={{ top, height: L.exH }} data-at={`exhibit-${hall}`}>
        {h.awake ? <AwakeCard hall={hall} e={h.awake} t={t} acting={acting} /> : <QuietCard hall={hall} t={t} gone={gone} />}
        {warn ? <span className="risk-tag">{UK.hallRisk}</span> : null}
        {picking && change !== null ? <span className={'change' + (change === 0 ? ' none' : '')}><Icon name="mess" size={18} />{change === 0 ? '0' : `−${-change}`}</span> : null}
        {lost ? <span className="cracks" aria-hidden="true">{Array.from({ length: 7 }, (_, i) => <Icon key={i} name="mess" size={34} />)}</span> : null}
        {h.awake && h.awake.now > 0 && t.mine && !picking
          ? <button type="button" className="take" data-testid={`take-${hall}`} onClick={() => tap.take(hall)}><span>{fmt(UK.exhibitTake, { n: h.awake.now })}</span></button> : null}
      </div>
      <button type="button" className="hall-btn" data-testid={`hall-${hall}`} aria-label={fmt(UK.hallAria, { hall: HALL_UK[hall].name, mess: h.mess, limit: v.limit }) + (warn ? ` ${UK.hallRisk}` : '')}
        onClick={(ev) => {
          // it reaches a little over the exhibit's name (44 px high): there it stands for the exhibit
          const y = ev.clientY - (ev.currentTarget.parentElement?.getBoundingClientRect().top ?? 0);
          if (ev.detail > 0 && y > top) tap.exhibit(hall); else tap.hall(hall);
        }} />
    </section>
  );
}

export function Halls({ t }: { t: Table }): ReactElement {
  return <div className="halls" data-at="halls" style={{ height: ZONE.halls + t.L.gap + t.L.exH }}>{HALLS.map((h) => <Column key={h} hall={h} t={t} />)}</div>;
}
