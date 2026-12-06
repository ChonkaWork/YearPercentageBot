// docs/PLAN.md 2.7
import type { CaseData, GameState, Result } from '../shared/types.ts';

export function penalties(c: CaseData, s: GameState): { hints: number; wrong: number; lab: number } {
  const sc = c.scoring;
  return {
    hints: s.hints.reduce((sum, h) => sum + sc.hintCosts[h.level - 1], 0),
    wrong: Math.min(sc.wrongMax, sc.wrongCost * (s.tried.length + s.wrongSeq)),
    lab: Math.min(sc.labMax, sc.labCost * Math.max(0, s.labs.length - 1)),
  };
}

/** The cost of the NEXT analysis in points (0 for the first). */
export function nextLabCost(c: CaseData, s: GameState): number {
  const sc = c.scoring;
  const now = Math.min(sc.labMax, sc.labCost * Math.max(0, s.labs.length - 1));
  const then = Math.min(sc.labMax, sc.labCost * s.labs.length);
  return then - now;
}

/** The result of a finished game (meaningful in phase 'done'; an unanswered question counts as wrong). */
export function resultOf(c: CaseData, s: GameState): Result {
  const lines = c.questions.map((q) => {
    const chosen = s.answers[q.id] ?? '';
    const ok = chosen === q.answer;
    const text = (id: string): string => q.options.find((o) => o.id === id)?.text ?? '';
    return { q: q.id, text: q.text, chosen, chosenText: text(chosen), correctText: text(q.answer), ok, points: ok ? q.points : 0, explain: q.explain };
  });
  const base = lines.reduce((sum, l) => sum + l.points, 0);
  const p = penalties(c, s);
  const score = Math.max(0, Math.min(100, base - p.hints - p.wrong - p.lab));
  const whoOk = lines.find((l) => l.q === 'who')?.ok ?? false;
  const star = c.scoring.stars.find((x) => score >= x.min && (whoOk || x.stars <= 1)) ?? c.scoring.stars[c.scoring.stars.length - 1];
  const opened = new Set(s.opened.map((o) => o.id));
  const ms = s.startedAt !== null && s.finishedAt !== null ? s.finishedAt - s.startedAt : 0;
  return {
    score, stars: star.stars, title: star.title, lines,
    hintPenalty: p.hints, wrongPenalty: p.wrong, labPenalty: p.lab,
    minutes: Math.max(0, Math.ceil(ms / 60000)),
    epilogue: c.epilogue,
    missed: c.nodes.filter((n) => !opened.has(n.id)).map((n) => ({ side: n.side, title: n.title, pin: n.pin })),
  };
}
