// The Scene tab (docs/PLAN.md 3.3, 11): the illustrated room, hotspots laid over it as real buttons, the chips under it, and the sheets it owns
// (`spot` and `index`, from `useApp(s => s.sheet)`). Contract: `<SceneTab v={view} />`, rendered by src/ui/slots.ts.
import { useEffect, type CSSProperties, type ReactElement } from 'react';
import { UK } from '../../content/uk';
import type { GameView } from '../../shared/types';
import { useApp } from '../../state/store';
import { IndexSheet } from './IndexSheet';
import { ScenePast } from './ScenePast';
import { ScenePresent } from './ScenePresent';
import { SpotSheet } from './SpotSheet';
import { entriesAt, hasExtras, hasNew, HOTSPOTS, SCENE_H, SCENE_W } from './spots';
import '../../styles/scene.css';

export function SceneTab({ v }: { v: GameView }): ReactElement {
  const sheet = useApp((s) => s.sheet);
  const openSheet = useApp((s) => s.openSheet);
  const closeSheet = useApp((s) => s.closeSheet);
  const showNode = useApp((s) => s.showNode);
  const setTab = useApp((s) => s.setTab);

  // a sheet of this tab does not outlive the tab
  useEffect(() => () => {
    const s = useApp.getState().sheet;
    if (s && (s.k === 'spot' || s.k === 'index')) useApp.getState().closeSheet();
  }, []);

  const rects = HOTSPOTS[v.side];
  const tap = (id: string): void => {
    if (id === 'clock') { setTab('clock'); return; }
    if (id === 'index') { openSheet({ k: 'index' }); return; }
    const list = entriesAt(v, id);
    if (list.length === 1 && !hasExtras(v, id)) { showNode(list[0].id); return; }
    openSheet({ k: 'spot', id });
  };

  const spot = sheet && sheet.k === 'spot' ? v.spots.find((s) => s.id === sheet.id) : undefined;
  return (
    <div className="scene-tab" data-testid="scene" data-side={v.side}>
      <p className="scene-cap" data-testid="scene-caption">{v.sides[v.side].scene}</p>
      <div className={'scene-frame' + (v.synced ? '' : ' dim')} style={{ '--sw': SCENE_W, '--sh': SCENE_H } as CSSProperties}>
        {v.side === 'past' ? <ScenePast hands={v.clock.hands} /> : <ScenePresent hands={v.clock.hands} />}
        {v.spots.map((s) => {
          const r = rects[s.id];
          if (!r) return null;
          const fresh = hasNew(v, s.id);
          return (
            <button
              key={s.id} type="button" className={'hot' + (fresh ? ' pulse' : '')} data-testid={`spot-${s.id}`} data-new={fresh ? '1' : '0'}
              aria-label={s.name} onClick={() => tap(s.id)}
              style={{ left: `${(r[0] / SCENE_W) * 100}%`, top: `${(r[1] / SCENE_H) * 100}%`, width: `${(r[2] / SCENE_W) * 100}%`, height: `${(r[3] / SCENE_H) * 100}%` }}
            />
          );
        })}
      </div>
      <p className="note scene-hint">{UK.sceneHint}</p>
      <h3 className="scene-list-title">{UK.spotListTitle}</h3>
      <div className="chips" data-testid="chips">
        {v.spots.map((s) => {
          const fresh = hasNew(v, s.id);
          return (
            <button key={s.id} type="button" className={'chip' + (fresh ? ' fresh' : '')} data-testid={`chip-${s.id}`} data-new={fresh ? '1' : '0'} onClick={() => tap(s.id)}>
              {s.name}{fresh ? <span className="chip-dot" role="img" aria-label={UK.spotNew}>●</span> : null}
            </button>
          );
        })}
      </div>
      {sheet && sheet.k === 'spot' && spot ? <SpotSheet v={v} spot={spot.id} name={spot.name} onClose={closeSheet} /> : null}
      {sheet && sheet.k === 'index' ? <IndexSheet v={v} onClose={closeSheet} /> : null}
    </div>
  );
}
