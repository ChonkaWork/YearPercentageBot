import { useEffect, useRef } from 'react';
import { FIELD_SIZE } from '../../shared/constants';
import type { HudModel } from '../../shared/types';
import { fullscreenSupported } from '../../platform';
import { Icon } from '../components/common';
import { clamp01, formatClock, formatGap, initials } from '../format';

const CELLS = 4;
const MAX_TICKS = 3;

interface Last {
  place: number;
  field: number;
  lap: number;
  laps: number;
  speed: number;
  cells: number;
  fills: number[];
  time: string;
  boosting: boolean | null;
  drafting: boolean | null;
  warn: boolean | null;
  banner: string;
  bannerKind: string;
  partner: string;
  partnerLink: string;
  kinds: string;
  dots: number[];
  tickLaps: number;
}

/** In-race overlay. Everything is written to DOM refs by one rAF loop with compare-and-set: no React re-render per frame. */
export function Hud(props: { modelRef: { current: HudModel }; onPause(): void; onFullscreen(): void }): JSX.Element {
  const { modelRef } = props;
  const root = useRef<HTMLDivElement>(null);
  const placeNum = useRef<HTMLElement>(null);
  const placeField = useRef<HTMLElement>(null);
  const lap = useRef<HTMLSpanElement>(null);
  const speed = useRef<HTMLSpanElement>(null);
  const meter = useRef<HTMLDivElement>(null);
  const cellFill = useRef<(HTMLElement | null)[]>([]);
  const cellBox = useRef<(HTMLElement | null)[]>([]);
  const time = useRef<HTMLSpanElement>(null);
  const dots = useRef<(HTMLElement | null)[]>([]);
  const ticks = useRef<(HTMLElement | null)[]>([]);
  const partner = useRef<HTMLDivElement>(null);
  const banner = useRef<HTMLDivElement>(null);
  const warn = useRef<HTMLDivElement>(null);
  const draft = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const last: Last = {
      place: -1,
      field: -1,
      lap: -1,
      laps: -1,
      speed: -1,
      cells: -1,
      fills: new Array<number>(CELLS).fill(-1),
      time: '',
      boosting: null,
      drafting: null,
      warn: null,
      banner: '\u0000',
      bannerKind: '',
      partner: '\u0000',
      partnerLink: '',
      kinds: '',
      dots: new Array<number>(FIELD_SIZE).fill(-1),
      tickLaps: -1,
    };
    let raf = 0;

    const restart = (el: HTMLElement, cls: string): void => {
      el.classList.remove(cls);
      void el.offsetWidth; // restart the CSS animation
      el.classList.add(cls);
    };

    const frame = (): void => {
      raf = requestAnimationFrame(frame);
      const m = modelRef.current;

      if (m.place !== last.place && placeNum.current) {
        last.place = m.place;
        placeNum.current.textContent = String(m.place);
      }
      if (m.field !== last.field && placeField.current) {
        last.field = m.field;
        placeField.current.textContent = `/${m.field}`;
      }
      if ((m.lap !== last.lap || m.laps !== last.laps) && lap.current) {
        last.lap = m.lap;
        last.laps = m.laps;
        lap.current.textContent = `LAP ${m.lap}/${m.laps}`;
      }
      if (m.speedKmh !== last.speed && speed.current) {
        last.speed = m.speedKmh;
        speed.current.textContent = String(Math.max(0, Math.round(m.speedKmh)));
      }

      // Glow meter: 4 cells, left to right.
      const mv = Math.max(0, Math.min(100, m.meter));
      const full = Math.min(CELLS, Math.floor(mv / 25 + 1e-6));
      for (let i = 0; i < CELLS; i++) {
        const f = Math.round(clamp01((mv - 25 * i) / 25) * 100) / 100;
        if (f !== last.fills[i]) {
          last.fills[i] = f;
          const el = cellFill.current[i];
          if (el) el.style.transform = `scaleX(${f})`;
          const box = cellBox.current[i];
          if (box) box.classList.toggle('is-full', f >= 1);
        }
      }
      if (full !== last.cells) {
        if (last.cells >= 0 && full > last.cells) {
          const box = cellBox.current[full - 1];
          if (box) restart(box, 'flash');
        }
        last.cells = full;
        meter.current?.setAttribute('data-cells', String(full));
      }

      if (m.boosting !== last.boosting && root.current) {
        last.boosting = m.boosting;
        root.current.classList.toggle('is-boosting', m.boosting);
      }
      if (m.drafting !== last.drafting && draft.current) {
        last.drafting = m.drafting;
        draft.current.hidden = !m.drafting;
      }
      if (m.wrongWayOrOffroad !== last.warn && warn.current) {
        last.warn = m.wrongWayOrOffroad;
        warn.current.hidden = !m.wrongWayOrOffroad;
      }

      const t = formatClock(m.timeMs);
      if (t !== last.time && time.current) {
        last.time = t;
        time.current.textContent = t;
      }

      // Progress strip.
      let kindsKey = '';
      for (let i = 0; i < FIELD_SIZE; i++) kindsKey += m.kinds[i];
      if (kindsKey !== last.kinds || (m.partner?.name ?? '') !== last.partnerLink) {
        last.kinds = kindsKey;
        last.partnerLink = m.partner?.name ?? '';
        for (let i = 0; i < FIELD_SIZE; i++) {
          const el = dots.current[i];
          if (!el) continue;
          const k = m.kinds[i];
          el.className = `pdot ${k === 1 ? 'me' : k === 2 ? 'partner' : 'ai'}`;
          el.textContent = k === 2 ? initials(m.partner?.name ?? '') : '';
        }
      }
      for (let i = 0; i < FIELD_SIZE; i++) {
        const p = Math.round(clamp01(m.progress[i]) * 1000) / 10;
        if (p !== last.dots[i]) {
          last.dots[i] = p;
          const el = dots.current[i];
          if (el) el.style.left = `${p}%`;
        }
      }
      if (m.laps !== last.tickLaps) {
        last.tickLaps = m.laps;
        for (let i = 0; i < MAX_TICKS; i++) {
          const el = ticks.current[i];
          if (!el) continue;
          const show = m.laps > 1 && i < m.laps - 1;
          el.hidden = !show;
          if (show) el.style.left = `${((i + 1) / m.laps) * 100}%`;
        }
      }

      // Partner chip.
      const pc = partner.current;
      if (pc) {
        const p = m.partner;
        const key = p ? `${p.name}|${p.link}|${p.finished ? 1 : 0}|${p.finished || p.link === 'lost' ? '' : formatGap(p.gapM)}` : '';
        if (key !== last.partner) {
          last.partner = key;
          if (!p) {
            pc.hidden = true;
          } else {
            pc.hidden = false;
            pc.dataset.link = p.link;
            pc.dataset.finished = p.finished ? '1' : '0';
            const label = p.finished ? 'finished' : p.link === 'lost' ? 'lost' : formatGap(p.gapM);
            const nameEl = pc.firstElementChild as HTMLElement | null;
            const gapEl = pc.lastElementChild as HTMLElement | null;
            if (nameEl) nameEl.textContent = p.name;
            if (gapEl) gapEl.textContent = label;
          }
        }
      }

      // Banner: countdown wins over the text banner.
      const bt = m.countdown >= 0 ? (m.countdown === 0 ? 'GO' : String(m.countdown)) : m.banner;
      if (bt !== last.banner && banner.current) {
        const el = banner.current;
        last.banner = bt;
        const kind = m.countdown >= 0 ? (m.countdown === 0 ? 'go' : 'count') : bt.startsWith('FINAL') ? 'final' : bt.startsWith('WAITING') ? 'wait' : 'text';
        if (kind !== last.bannerKind) {
          last.bannerKind = kind;
          el.dataset.kind = kind;
        }
        el.textContent = bt;
        el.hidden = bt === '';
        if (bt !== '') restart(el, 'pop');
      }
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [modelRef]);

  const fs = fullscreenSupported();
  return (
    <div className="hud" data-testid="hud" ref={root}>
      <div className="hud-tl">
        <div className="hud-place display" data-testid="hud-place">
          <b ref={placeNum}>-</b>
          <small ref={placeField}>/8</small>
        </div>
        <span className="hud-lap" data-testid="hud-lap" ref={lap}>
          LAP -/-
        </span>
      </div>

      <div className="hud-top-c">
        <div className="hud-progress" data-testid="hud-progress">
          <span className="prog-line" />
          {Array.from({ length: MAX_TICKS }, (_, i) => (
            <i key={`t${i}`} className="prog-tick" hidden ref={(el) => (ticks.current[i] = el)} />
          ))}
          {Array.from({ length: FIELD_SIZE }, (_, i) => (
            <span key={`d${i}`} className="pdot ai" ref={(el) => (dots.current[i] = el)} />
          ))}
        </div>
        <div className="hud-partner" data-testid="hud-partner" ref={partner} hidden>
          <b />
          <span />
        </div>
      </div>

      <div className="hud-tr">
        <span className="hud-time display" data-testid="hud-time" ref={time}>
          0:00.00
        </span>
        <button type="button" className="hud-btn" data-testid="btn-pause" aria-label="Pause" onClick={props.onPause}>
          <span>
            <Icon name="pause" />
          </span>
        </button>
        {fs ? (
          <button type="button" className="hud-btn" data-testid="btn-hud-fullscreen" aria-label="Fullscreen" onClick={props.onFullscreen}>
            <span>
              <Icon name="fullscreen" />
            </span>
          </button>
        ) : null}
      </div>

      <div className="hud-banner" data-testid="hud-banner" ref={banner} hidden />

      <div className="hud-bc">
        <div className="hud-flags">
          <div className="hud-flag draft" ref={draft} hidden>
            SLIPSTREAM
          </div>
          <div className="hud-flag warn" ref={warn} hidden>
            OFF ROAD
          </div>
        </div>
        <div className="hud-speed" data-testid="hud-speed">
          <span className="speed-num display" ref={speed}>
            0
          </span>
          <small>km/h</small>
        </div>
        <div className="hud-meter" data-testid="hud-meter" data-cells="0" ref={meter} aria-label="Glow meter">
          {Array.from({ length: CELLS }, (_, i) => (
            <span key={i} className="meter-cell" ref={(el) => (cellBox.current[i] = el)}>
              <i ref={(el) => (cellFill.current[i] = el)} style={{ transform: 'scaleX(0)' }} />
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
