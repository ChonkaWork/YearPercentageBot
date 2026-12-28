// The mammoth of night 6: three doors under the three halls, he stands in one of them (docs/PLAN.md 4.5).
import type { ReactElement } from 'react';
import { Exhibit, Icon } from '../../art/index.ts';
import { EXHIBIT_UK, HALL_UK, UK, exhibitLine, fmt } from '../../content/uk.ts';
import { HALLS } from '../../shared/types.ts';
import { openSheet, tap } from './actions.ts';
import type { Table } from './data.ts';
import { Bar } from './Halls.tsx';
import { usePress } from './press.ts';
import { Words } from './Words.tsx';

export function RoamStrip({ t }: { t: Table }): ReactElement {
  const { roam } = t.v; const step = t.beat?.step;
  const press = usePress(() => tap.exhibit('roam'), () => { if (roam) openSheet({ k: 'exhibit', at: 'roam' }); });
  const picking = t.glow.halls.length > 0;
  const i = roam ? HALLS.indexOf(roam.hall) : -1;
  const next = roam ? HALLS[(i + 1) % 3] : null;
  const left = step?.then.find((e) => e.k === 'back' && e.at === 'roam');
  const cheer = left?.k === 'back' && !roam ? left.hall : null;
  const acting = step?.head.k === 'walk';
  const size = Math.min(30, t.L.roamH - 2);
  return (
    <div className={['roam', t.glow.spots.includes('roam') ? 't-glow' : '', t.stage && !acting ? 'dark' : ''].filter(Boolean).join(' ')} data-testid="roam-strip" data-at="roam" style={{ height: t.L.roamH }}>
      {HALLS.map((h) => (
        <span key={h} className={`t-door ${h}` + (roam?.hall === h ? ' here' : '') + (cheer === h ? ' cheer' : '')} style={{ width: t.L.colW }}>
          {roam?.hall === h ? (
            <>
              <span className={'roam-face' + (acting ? ' acting' : '')} data-at="figure-roam" key={h}><Exhibit id={roam.id} state={acting ? 'act' : 'awake'} size={size} /></span>
              <span className="roam-in"><Bar e={roam} at="bar-roam" /><span className="roam-line"><Words text={exhibitLine(roam.id)} /></span></span>
            </>
          ) : null}
          {next === h ? <span className={'roam-next' + (i === 2 ? ' wrap' : '')}><Icon name="arrow" size={14} /><small>{fmt(UK.roamNext, { to: HALL_UK[h].to })}</small></span> : null}
          {cheer === h || (!roam && !cheer && h === 'antiq') ? <span className="roam-back"><Exhibit id="mammoth" state="back" size={size} /><small>{UK.hallSheet.back}</small></span> : null}
        </span>
      ))}
      {roam && !picking ? (
        <button type="button" {...press} className="roam-btn" data-testid="exhibit-roam" data-hall={roam.hall} data-state={roam.fresh ? 'fresh' : 'awake'}
          aria-label={`${fmt(UK.exhibitAria, { name: EXHIBIT_UK[roam.id].name, put: roam.put, need: roam.need, line: exhibitLine(roam.id) })} ${fmt(UK.roamHere, { at: HALL_UK[roam.hall].at })}`} />
      ) : null}
      {picking ? HALLS.map((h, k) => <button key={h} type="button" className="roam-door" style={{ left: k * (t.L.colW + 4), width: t.L.colW }} aria-label={HALL_UK[h].name} onClick={() => tap.hall(h)} />) : null}
      {roam && roam.now > 0 && t.mine && !picking
        ? <button type="button" className="take" data-testid="take-roam" style={{ left: ((i + (i === 2 ? -1 : 1)) % 3) * (t.L.colW + 4) + 4 }} onClick={() => tap.take('roam')}><span>{fmt(UK.exhibitTake, { n: roam.now })}</span></button> : null}
    </div>
  );
}
