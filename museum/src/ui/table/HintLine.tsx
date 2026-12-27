// What can be done now; never empty (docs/PLAN.md 3.3, 4.5). WS-A owns this file.
import type { ReactElement } from 'react';
import { guideFor, points } from '../../ai/guide.ts';
import { UK, cardName, fmt, hintText, type Names } from '../../content/uk.ts';
import { useApp } from '../../state/store.ts';

export function HintLine(): ReactElement | null {
  const snap = useApp((s) => s.snap);
  const botWants = useApp((s) => s.botWants);
  const v = snap.view;
  if (!v || v.phase !== 'play') return null;
  const names: Names = [snap.names[0] ?? '', snap.names[1] ?? ''];
  const wanted = v.players[v.you].hand.find((c) => c.u === botWants);
  const text = wanted ? fmt(UK.now.botWants, { card: cardName(wanted.c) }) : hintText(v, v.yourTurn ? guideFor(v) : null, points(v), names);
  return <p data-testid="hint">{text}</p>;
}
