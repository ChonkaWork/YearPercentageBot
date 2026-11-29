// The battle overlay (docs/PLAN.md 3.4 and 4.3): plays the beats of a BattleRecord from my side.
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import type { CSSProperties, ReactElement } from 'react';
import { card, emp } from '../../content/cards';
import { BRANCH, fmt, UI } from '../../content/uk';
import { X } from '../../content/ws3';
import { battleRegistry, createBattlePlayer, rowsBefore } from '../../game/battlePlayer';
import type { Speed } from '../../game/battlePlayer';
import { applyEvent, battleScript } from '../../game/battleScript';
import type { Rows } from '../../game/battleScript';
import { send } from '../../game/sessionHost';
import { RULES } from '../../shared/constants';
import type { BattleEvent, BUnitSnap, GameView, Keyword, Seat } from '../../shared/types';
import { loadSpeed, saveSpeed } from '../../state/profile';
import { useApp } from '../../state/store';
import { IconBolt, IconSkip, KwGlyph } from '../art/glyphs';
import { BudgetBar } from '../components/BudgetBar';
import { ConnectionBanner } from '../components/ConnectionBanner';
import { Frame } from '../components/Frame';
import { InspectUnit } from '../components/Inspect';
import { UnitTile } from '../components/UnitTile';

interface Floater { id: number; x: number; y: number; text: string; kind: 'dmg' | 'block' | 'up' | 'down' | 'kw'; kw?: Keyword }

let floaterSeq = 0;
const reducedMotion = (): boolean => { try { return window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch { return false; } };
const sgn = (n: number): string => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : '0');

export function BattleScreen({ v }: { v: GameView }): ReactElement {
  const rec = v.battle!;
  const snap = useApp((s) => s.snap);
  const fb = useApp((s) => s.fixtureBattle);
  const me = v.seat;
  const opp: Seat = me === 0 ? 1 : 0;
  const beats = useMemo(() => battleScript(rec), [rec]);
  const player = useMemo(() => createBattlePlayer(beats, { speed: loadSpeed(), paused: fb?.paused, beat: fb?.beat, finished: fb?.finished }), [beats, fb]);
  const ps = useSyncExternalStore(player.subscribe, player.get);

  useEffect(() => { battleRegistry.player = player; battleRegistry.beats = beats.length; return () => { player.dispose(); if (battleRegistry.player === player) { battleRegistry.player = null; battleRegistry.beats = 0; } }; }, [player, beats.length]);

  const startRows = (): Rows => (ps.finished && ps.jumped ? beats[beats.length - 1].after : rowsBefore(beats, ps.beat));
  const [rows, setRows] = useState<Rows>(startRows);
  const rowsRef = useRef<Rows>(rows);
  const putRows = (r: Rows): void => { rowsRef.current = r; setRows(r); };

  const lossBefore = (s: Seat): number => rec.health[s] + (rec.winner !== null && rec.winner !== s ? rec.damage : 0);
  const [budget, setBudget] = useState<[number, number]>(() => (ps.finished && ps.jumped ? [rec.health[0], rec.health[1]] : [lossBefore(0), lossBefore(1)]));
  const [dying, setDying] = useState<Set<number>>(new Set());
  const [entering, setEntering] = useState<Set<number>>(new Set());
  const [glow, setGlow] = useState<Map<number, string>>(new Map());
  const [flash, setFlash] = useState<Map<number, 'up' | 'down'>>(new Map());
  const [wave, setWave] = useState<Set<number>>(new Set());
  const [shake, setShake] = useState<Set<number>>(new Set());
  const [pops, setPops] = useState<{ id: number; seat: Seat; uid: number; kind: string }[]>([]);
  const [floaters, setFloaters] = useState<Floater[]>([]);
  const [note, setNote] = useState<{ id: number; seat: Seat; text: string } | null>(null);
  const [inspect, setInspect] = useState<BUnitSnap | null>(null);
  const resumeAfter = useRef(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const prevRects = useRef<Map<number, number>>(new Map());

  const nameOf = (s: Seat): string => snap.names[s] ?? (s === me ? X.you : BRANCH[s === me ? v.me.branch : v.opp.branch].name);
  const branchOf = (s: Seat): string => BRANCH[s === me ? v.me.branch : v.opp.branch].name;

  const clearTimers = (): void => { for (const t of timers.current) clearTimeout(t); timers.current = []; };
  const at = (ms: number, fn: () => void): void => { timers.current.push(setTimeout(fn, ms)); };

  const tileEl = (uid: number): HTMLElement | null => rootRef.current?.querySelector<HTMLElement>(`[data-uid="${uid}"]`) ?? null;
  const posOf = (uid: number): { x: number; y: number } | null => {
    const el = rootRef.current?.querySelector<HTMLElement>(`[data-slot="${uid}"]`) ?? null; const root = rootRef.current;
    if (!el || !root) return null;
    const r = el.getBoundingClientRect(); const b = root.getBoundingClientRect();
    return { x: r.left - b.left + r.width / 2, y: r.top - b.top + r.height * 0.3 };
  };
  const seatOfUid = (uid: number, i: number): Seat | null => {
    for (let k = i; k >= 0; k--) {
      const after = k === 0 ? rec.start : beats[k - 1].after;
      for (const s of [0, 1] as const) if (after[s].some((u) => u.uid === uid)) return s;
    }
    return null;
  };
  const addFloater = (f: Omit<Floater, 'id'>, life = 950, sp = 1): void => {
    const id = ++floaterSeq;
    setFloaters((l) => [...l.slice(-12), { ...f, id }]);
    at(life / sp, () => setFloaters((l) => l.filter((x) => x.id !== id)));
  };
  const mark = <T,>(set: React.Dispatch<React.SetStateAction<Set<T>>>, key: T, ms: number): void => {
    set((s) => new Set(s).add(key));
    at(ms, () => set((s) => { const n = new Set(s); n.delete(key); return n; }));
  };

  /** Applies events one after the other to the displayed rows, with their numbers and flashes. */
  const applyAll = (events: BattleEvent[], i: number, sp: number): void => {
    for (const e of events) {
      const before = rowsRef.current;
      const after = applyEvent(before, e);
      const find = (rs: Rows, uid: number): BUnitSnap | undefined => rs[0].find((u) => u.uid === uid) ?? rs[1].find((u) => u.uid === uid);
      if (e.t === 'hit') {
        const p = posOf(e.uid);
        if (p) addFloater({ ...p, text: e.blocked ? '0' : `−${e.n}`, kind: e.blocked ? 'block' : 'dmg', kw: e.blocked ? 'shield' : undefined }, 950, sp);
        mark(setShake, e.uid, 260 / sp);
      } else if (e.t === 'stat') {
        const a = find(before, e.uid); const p = posOf(e.uid);
        if (a && p) {
          const da = e.atk - a.atk, dh = e.hp - a.hp;
          if (da !== 0 || dh !== 0) {
            const up = da + dh > 0;
            addFloater({ ...p, text: `${sgn(da)}/${sgn(dh)}`, kind: up ? 'up' : 'down' }, 950, sp);
            setFlash((m) => new Map(m).set(e.uid, up ? 'up' : 'down'));
            at(520 / sp, () => setFlash((m) => { const n = new Map(m); n.delete(e.uid); return n; }));
          }
        }
      } else if (e.t === 'kw') {
        const a = find(before, e.uid); const p = posOf(e.uid);
        const added = a ? e.kw.filter((k) => !a.kw.includes(k)) : [];
        if (a && p && added.length) addFloater({ ...p, text: '', kind: 'kw', kw: added[0] }, 950, sp);
      } else if (e.t === 'summon') {
        mark(setEntering, e.unit.uid, 450 / sp);
      } else if (e.t === 'trigger') {
        const s = seatOfUid(e.uid, i);
        const u = find(before, e.uid);
        const def = u ? emp(u.id) : null;
        if (def) setGlow((m) => new Map(m).set(e.uid, `var(--d-${def.dept})`));
        if (s !== null) {
          const id = ++floaterSeq;
          setPops((l) => [...l, { id, seat: s, uid: e.uid, kind: e.why }]);
          at(650 / sp, () => setPops((l) => l.filter((x) => x.id !== id)));
        }
        at(560 / sp, () => setGlow((m) => { const n = new Map(m); n.delete(e.uid); return n; }));
      }
      putRows(after);
    }
  };

  // ---- the director: starts the effects of a beat once per entry ----
  useEffect(() => {
    const st = player.get();
    const i = st.beat;
    const beat = beats[i];
    const sp = st.speed;
    clearTimers();
    setDying(new Set()); setNote(null); setWave(new Set());
    if (st.jumped) {
      putRows(beat.after);
      setBudget([rec.health[0], rec.health[1]]);
      setFloaters([]); setPops([]); setGlow(new Map()); setFlash(new Map()); setShake(new Set()); setEntering(new Set());
      return clearTimers;
    }
    const pre = rowsBefore(beats, i);
    putRows(i === 0 ? rec.start : pre);
    if (i === 0) setBudget([lossBefore(0), lossBefore(1)]);
    if (!st.playing) return clearTimers;               // a fixture frozen at a beat: show where the beat starts
    const reduced = reducedMotion();
    const end = beat.ms / sp;
    const finish = (): void => putRows(beat.after);

    if (reduced) {
      // no lunges or falls: the whole beat lands at once and the rows cross-fade
      const first = beat.events[0];
      if (beat.kind === 'event' && first?.t === 'event') setNote({ id: ++floaterSeq, seat: first.seat, text: fmt(UI.battleEvent, { name: nameOf(first.seat), card: card(first.card).name }) });
      putRows(beat.after);
      if (beat.kind === 'end') setBudget([rec.health[0], rec.health[1]]);
      return clearTimers;
    }

    switch (beat.kind) {
      case 'intro': break;
      case 'event': {
        const first = beat.events[0];
        if (first?.t === 'event') setNote({ id: ++floaterSeq, seat: first.seat, text: fmt(UI.battleEvent, { name: nameOf(first.seat), card: card(first.card).name }) });
        at(420 / sp, () => applyAll(beat.events.slice(1), i, sp));
        break;
      }
      case 'ability': {
        at(0, () => applyAll(beat.events.slice(0, 1), i, sp));
        at(160 / sp, () => applyAll(beat.events.slice(1), i, sp));
        break;
      }
      case 'attack': {
        const a = beat.events[0];
        if (a?.t === 'attack') {
          const from = tileEl(a.uid); const to = tileEl(a.target);
          if (from && to) {
            const fr = from.getBoundingClientRect(); const tr = to.getBoundingClientRect();
            const dx = (tr.left + tr.width / 2 - (fr.left + fr.width / 2)) * 0.7;
            const dy = (tr.top + tr.height / 2 - (fr.top + fr.height / 2)) * 0.7;
            from.style.zIndex = '30';
            const anim = from.animate([
              { transform: 'translate(0,0) scale(1)', offset: 0 },
              { transform: `translate(${dx}px, ${dy}px) scale(1.12)`, offset: 180 / 480 },
              { transform: `translate(${dx}px, ${dy}px) scale(1.12)`, offset: 300 / 480 },
              { transform: 'translate(0,0) scale(1)', offset: 1 },
            ], { duration: 480 / sp, easing: 'ease-in-out' });
            anim.onfinish = () => { from.style.zIndex = ''; };
          }
          if (a.also.length) for (const [k, uid] of a.also.entries()) at((150 + k * 50) / sp, () => mark(setWave, uid, 380 / sp));
          at(180 / sp, () => applyAll(beat.events.slice(1), i, sp));
        }
        break;
      }
      case 'deaths': {
        const d = beat.events[0];
        if (d?.t === 'die') setDying(new Set(d.uids));
        at(120 / sp, () => applyAll(beat.events.filter((e) => e.t === 'trigger'), i, sp));
        break;
      }
      case 'summon': {
        applyAll(beat.events, i, sp);
        break;
      }
      case 'end': {
        const from: [number, number] = [lossBefore(0), lossBefore(1)];
        const to: [number, number] = [rec.health[0], rec.health[1]];
        const steps = 10;
        for (let k = 1; k <= steps; k++) at((end * 0.1) + (k / steps) * end * 0.6, () => setBudget([Math.round(from[0] + (to[0] - from[0]) * (k / steps)), Math.round(from[1] + (to[1] - from[1]) * (k / steps))]));
        break;
      }
    }
    at(end - 20, finish);
    return clearTimers;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ps.run]);

  // after a replay or skip the rows come from the state, not from the timers
  useEffect(() => { if (ps.finished && !ps.playing && ps.jumped) { putRows(beats[beats.length - 1].after); setBudget([rec.health[0], rec.health[1]]); } }, [ps.finished, ps.jumped, ps.run]); // eslint-disable-line react-hooks/exhaustive-deps

  // the row re-centres with a short slide when somebody leaves or arrives
  useLayoutEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const now = new Map<number, number>();
    root.querySelectorAll<HTMLElement>('.bslot[data-slot]').forEach((el) => {
      const uid = Number(el.dataset.slot);
      const x = el.getBoundingClientRect().left;
      now.set(uid, x);
      const old = prevRects.current.get(uid);
      if (old !== undefined && Math.abs(old - x) > 1 && !reducedMotion()) {
        el.animate([{ transform: `translateX(${old - x}px)` }, { transform: 'translateX(0)' }], { duration: 200 / player.get().speed, easing: 'ease-out' });
      }
    });
    prevRects.current = now;
  }, [rows, player]);

  const setSpeed = (n: Speed): void => { player.setSpeed(n); saveSpeed(n); };
  const openInspect = useCallback((u: BUnitSnap) => {
    resumeAfter.current = player.get().playing;
    player.pause();
    setInspect(u);
  }, [player]);
  const closeInspect = (): void => { setInspect(null); if (resumeAfter.current) player.play(); resumeAfter.current = false; };

  const beat = beats[ps.beat];
  const outcome: 'win' | 'lose' | 'draw' = rec.winner === null ? 'draw' : rec.winner === me ? 'win' : 'lose';
  const pressure = rec.round >= RULES.pressureFrom ? fmt(UI.battlePressure, { n: rec.round - RULES.pressureFrom + 1 }) : '';
  const firstName = nameOf(rec.first);
  const renderRow = (s: Seat): ReactElement => (
    <div className={`brow ${s === me ? 'mine' : 'theirs'}`} data-testid={s === me ? 'battle-row-me' : 'battle-row-opp'} aria-label={nameOf(s)}>
      {rows[s].map((u) => {
        const g = glow.get(u.uid);
        const cls = [dying.has(u.uid) ? 'dying' : '', entering.has(u.uid) ? 'entering' : '', g ? 'glow' : '', flash.has(u.uid) ? `flash-${flash.get(u.uid)}` : '', wave.has(u.uid) ? 'wave' : '', shake.has(u.uid) ? 'shake' : ''].filter(Boolean).join(' ');
        return (
          <div className="bslot" key={u.uid} data-slot={u.uid}>
            <UnitTile unit={u} size="board" uid={u.uid} state={cls} testId={`bt-${u.uid}`} style={g ? ({ '--glow': g } as CSSProperties) : undefined} onClick={() => openInspect(u)} />
            {pops.filter((p) => p.uid === u.uid).map((p) => <span key={p.id} className={`pop why-${p.kind}`}>{p.kind === 'reborn' ? <KwGlyph kw="reborn" size={16} /> : <IconBolt size={14} />}</span>)}
          </div>
        );
      })}
    </div>
  );

  return (
    <Frame testId="battle-screen" phase="battle" className="battle">
      <div className="battle-root" ref={rootRef} style={{ '--sp': ps.speed } as CSSProperties} data-beat={ps.beat} data-kind={beat.kind} data-finished={ps.finished ? 'true' : 'false'}>
        <header className="bctl">
          <h1 data-testid="battle-title">{fmt(UI.battleTitle, { n: rec.round })}</h1>
          <div className="speeds" role="group" aria-label={fmt(UI.battleSpeed, { n: ps.speed })}>
            {([1, 2, 4] as Speed[]).map((n) => <button type="button" key={n} className={`spd ${ps.speed === n ? 'on' : ''}`} data-testid={`btn-speed-${n}`} aria-pressed={ps.speed === n} aria-label={fmt(UI.battleSpeed, { n })} onClick={() => setSpeed(n)}>×{n}</button>)}
          </div>
          <button type="button" className="iconbtn" data-testid="btn-battle-skip" aria-label={UI.battleSkip} disabled={ps.finished} onClick={() => player.skip()}><IconSkip /></button>
        </header>
        <ConnectionBanner />

        <div className="arena">
        <div className="bbar" data-testid="bbar-opp"><span className="bname">{nameOf(opp)} · {branchOf(opp)}</span><BudgetBar health={budget[opp]} testId="budget-opp" /></div>
        {renderRow(opp)}

        <div className="band" data-testid="battle-band">
          <div className="table" aria-hidden="true" />
          {ps.beat === 0 && !ps.finished ? <p className="intro" key="intro"><b>{fmt(UI.battleTitle, { n: rec.round })}</b><span>{fmt(UI.battleFirst, { name: firstName })}</span></p> : null}
          {note ? <div key={note.id} className={`sticky ${note.seat === me ? 'from-me' : 'from-opp'}`} data-testid="battle-note"><IconBolt size={14} /> {note.text}</div> : null}
        </div>

        {renderRow(me)}
        <div className="bbar" data-testid="bbar-me"><span className="bname">{nameOf(me)} · {branchOf(me)}</span><BudgetBar health={budget[me]} testId="budget-me" /></div>
        </div>

        <div className="floaters" aria-hidden="true">
          {floaters.map((f) => (
            <span key={f.id} className={`floater ${f.kind}`} style={{ left: f.x, top: f.y }}>
              {f.kw ? <KwGlyph kw={f.kw} size={18} /> : null}{f.text}
            </span>
          ))}
        </div>

        {ps.finished ? (
          <div className={`result-card ${outcome}`} data-testid="battle-result" role="status">
            <h2 data-testid="battle-result-title">{outcome === 'win' ? UI.battleWin : outcome === 'lose' ? UI.battleLose : UI.battleDraw}</h2>
            {outcome !== 'draw' ? (
              <>
                <p className="dmg">{fmt(outcome === 'win' ? UI.battleDamageWin : UI.battleDamageLose, { n: rec.damage })}</p>
                <p className="how">{fmt(UI.battleDamageHow, { floor: rec.floors[rec.winner as Seat], pressure })}</p>
              </>
            ) : null}
            <div className="row2">
              <button type="button" className="btn" data-testid="btn-battle-replay" onClick={() => player.replay()}>{UI.battleReplay}</button>
              <button type="button" className="btn primary" data-testid="btn-battle-next" onClick={() => send({ t: 'seen' })}>{UI.battleContinue}</button>
            </div>
          </div>
        ) : null}
      </div>
      {inspect ? <InspectUnit unit={inspect} onClose={closeInspect} testId="battle-inspect" /> : null}
    </Frame>
  );
}
