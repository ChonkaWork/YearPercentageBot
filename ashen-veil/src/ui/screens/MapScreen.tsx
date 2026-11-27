import { useEffect, useMemo, useRef } from 'react';
import { getEncounter, getEnemyDef } from '../../content/enemies';
import type { NodeIconId } from '../../content/artIds';
import { reachableNodeIds } from '../../engine/run';
import type { MapNode, NodeType, RunState } from '../../engine/types';
import { NODE_ICONS } from '../art';
import { Portrait, Tip } from '../components/common';

export const NODE_LABEL: Record<NodeType, { name: string; text: string }> = {
  combat: { name: 'Battle', text: 'Fight creatures of the Veil. Earn gold and a card.' },
  elite: { name: 'Elite', text: 'A deadly foe guarding a relic. Dangerous, but rewarding.' },
  event: { name: 'Unknown', text: 'Something strange lies ahead. Choices and consequences.' },
  shop: { name: 'Merchant', text: 'Buy cards and relics, or pay to remove a card.' },
  rest: { name: 'Campfire', text: 'Rest to heal, temper a card, or purge your deck.' },
  treasure: { name: 'Treasure', text: 'A guarded cache. Contains a relic and gold.' },
  boss: { name: 'Boss', text: 'A Warden of the Veil. Prepare yourself.' },
};

/** Horizontal position: column centre plus (reduced on narrow screens) jitter, kept clear of the frame edges. */
function mapXFor(n: MapNode, cols: number, narrow: boolean): number {
  const base = (n.col + 0.5) / cols;
  const jitter = (n.x - base) * (narrow ? 0.15 : 1);
  return 0.08 + (base + jitter) * 0.84;
}

function bossPortrait(run: RunState, node: MapNode) {
  const enc = getEncounter(node.row === run.map.wardenRow ? run.bosses.warden : run.bosses.final);
  const leader = enc.enemies.map(getEnemyDef).find((d) => d.kind === 'boss')!;
  return leader;
}

export function MapView({ run, onSelect, readOnly }: { run: RunState; onSelect?: (id: string) => void; readOnly?: boolean }) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const mobile = typeof window !== 'undefined' && window.innerWidth < 760;
  const rowGap = mobile ? 74 : 88;
  const bossGap = mobile ? 30 : 40;
  const pad = 92;
  const rows = run.map.rows;
  const isBossRow = (r: number) => r === run.map.wardenRow || r === run.map.finalRow;
  // y position of each row, top (final boss) to bottom (row 0), with extra room around boss rows.
  const rowY = useMemo(() => {
    const ys: number[] = new Array(rows).fill(0);
    let y = pad;
    for (let r = rows - 1; r >= 0; r--) {
      ys[r] = y;
      if (r > 0) y += rowGap + (isBossRow(r) || isBossRow(r - 1) ? bossGap : 0);
    }
    return ys;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rows, rowGap, bossGap, run.map.wardenRow, run.map.finalRow]);
  const height = rowY[0] + pad;
  const reachable = useMemo(() => new Set(readOnly ? [] : reachableNodeIds(run)), [run, readOnly]);
  const visited = useMemo(() => new Set(run.visited), [run.visited]);
  const nodes = Object.values(run.map.nodes);
  const yOf = (n: MapNode) => rowY[n.row];
  const mapX = (n: MapNode) => (n.type === 'boss' ? 0.5 : mapXFor(n, run.map.cols, mobile));

  const traversed = useMemo(() => {
    const set = new Set<string>();
    for (let i = 1; i < run.visited.length; i++) set.add(`${run.visited[i - 1]}>${run.visited[i]}`);
    return set;
  }, [run.visited]);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const cur = run.currentNodeId ? run.map.nodes[run.currentNodeId] : null;
    const y = cur ? yOf(cur) : height - pad;
    el.scrollTop = Math.max(0, y - el.clientHeight * 0.65);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const wardenR = mobile ? 42 : 52;
  const nodeR = mobile ? 23 : 29;
  const actLabels = [
    { y: rowY[0] + nodeR + 26, text: 'Act I — The Ashen Marches', boss: false },
    { y: (rowY[run.map.wardenRow + 1] + nodeR + rowY[run.map.wardenRow] - wardenR) / 2, text: 'Act II — The Shrouded Reach', boss: false },
    { y: rowY[run.map.finalRow] + wardenR + 18, text: 'Heart of the Veil', boss: true },
  ];

  return (
    <div className="map-scroll" ref={scrollRef} data-testid="map">
      <div className="map-sheet" style={{ height }}>
        <svg className="map-paths" viewBox={`0 0 1000 ${height}`} preserveAspectRatio="none" aria-hidden>
          {nodes.flatMap((n) =>
            n.next.map((to) => {
              const m = run.map.nodes[to];
              const x1 = mapX(n) * 1000;
              const y1 = yOf(n);
              const x2 = mapX(m) * 1000;
              const y2 = yOf(m);
              const key = `${n.id}>${to}`;
              const done = traversed.has(key);
              const open = n.id === run.currentNodeId && reachable.has(to);
              const firstRowOpen = false;
              const cls = done ? 'map-path map-path--done' : open || firstRowOpen ? 'map-path map-path--open' : 'map-path';
              const my = (y1 + y2) / 2;
              return <path key={key} className={cls} d={`M ${x1} ${y1} C ${x1} ${my}, ${x2} ${my}, ${x2} ${y2}`} vectorEffect="non-scaling-stroke" />;
            }),
          )}
        </svg>
        {actLabels.map((l) => (
          <div key={l.text} className={`map-act ${l.boss ? 'map-act--boss' : ''}`} style={{ top: l.y - 8 }}>
            {l.text}
          </div>
        ))}
        {nodes.map((n) => {
          const Icon = NODE_ICONS[n.type as NodeIconId];
          const isReach = reachable.has(n.id);
          const isVisited = visited.has(n.id);
          const isCurrent = run.currentNodeId === n.id;
          const label = NODE_LABEL[n.type];
          const boss = n.type === 'boss' ? bossPortrait(run, n) : null;
          const cls = [
            'map-node',
            `map-node--${n.type}`,
            isReach ? 'map-node--reachable' : '',
            isVisited ? 'map-node--visited' : '',
            isCurrent ? 'map-node--current' : '',
            !isReach && !isVisited ? 'map-node--locked' : '',
          ]
            .filter(Boolean)
            .join(' ');
          return (
            <div key={n.id} className="map-node-wrap" style={{ left: `${mapX(n) * 100}%`, top: yOf(n) }}>
              <Tip
                content={
                  <div>
                    <div className="tip-title">{boss ? `${boss.name}` : label.name}</div>
                    <div className="tip-body">{boss ? boss.title : label.text}</div>
                    {boss && <div className="tip-flavor">{boss.lore}</div>}
                  </div>
                }
              >
                <button
                  className={cls}
                  disabled={!isReach || readOnly}
                  onClick={() => isReach && onSelect?.(n.id)}
                  aria-label={`${boss ? boss.name : label.name}${isReach ? ' (reachable)' : ''}`}
                  data-testid={isReach ? 'map-node-reachable' : undefined}
                  data-node-type={n.type}
                >
                  {boss ? (
                    <span className="map-node__boss">
                      <Portrait id={boss.portrait} />
                    </span>
                  ) : (
                    <Icon size={mobile ? 38 : 44} />
                  )}
                  {isVisited && !isCurrent && <span className="map-node__mark" aria-hidden />}
                </button>
              </Tip>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function MapScreen({ run, onSelect }: { run: RunState; onSelect: (id: string) => void }) {
  return (
    <div className="room room--map">
      <div className="map-frame panel">
        <MapView run={run} onSelect={onSelect} />
      </div>
      <aside className="map-legend panel">
        <h3 className="title">Legend</h3>
        {(['combat', 'elite', 'event', 'shop', 'rest', 'treasure'] as NodeType[]).map((t) => {
          const Icon = NODE_ICONS[t as NodeIconId];
          return (
            <div key={t} className="map-legend__row">
              <Icon size={28} />
              <span>{NODE_LABEL[t].name}</span>
            </div>
          );
        })}
        <p className="map-legend__hint">{run.currentNodeId ? 'Choose your next destination.' : 'Choose where your journey begins.'}</p>
      </aside>
    </div>
  );
}
