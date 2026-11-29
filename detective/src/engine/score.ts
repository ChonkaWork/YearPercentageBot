import type { CaseData, GameState, Result } from '../shared/types';

/** The result of a finished game (meaningful in phase 'done'; unanswered questions count as wrong). */
export function resultOf(c: CaseData, s: GameState): Result {
  const lines = c.questions.map((q) => {
    const chosen = s.answers[q.id] ?? '';
    const ok = chosen === q.answer;
    const text = (id: string) => q.options.find((o) => o.id === id)?.text ?? '';
    return { q: q.id, text: q.text, chosen, chosenText: text(chosen), correctText: text(q.answer), ok, points: ok ? q.points : 0, explain: q.explain };
  });
  const sc = c.scoring;
  const base = lines.reduce((sum, l) => sum + l.points, 0);
  const dawnBonus = s.spent <= c.budget ? sc.dawnBonus : 0;
  const hintPenalty = s.hints.reduce((sum, h) => sum + sc.hintCosts[h.level - 1], 0);
  const overtimePenalty = Math.min(sc.overtimeMax, sc.overtimePerMark * Math.max(0, s.spent - c.budget));
  const score = Math.max(0, Math.min(100, base + dawnBonus - hintPenalty - overtimePenalty));
  const whoOk = lines.find((l) => l.q === 'who')?.ok ?? false;
  const star = sc.stars.find((x) => score >= x.min && (whoOk || x.stars <= 1)) ?? sc.stars[sc.stars.length - 1];
  const opened = new Set(s.opened.map((o) => o.id));
  const ms = s.startedAt !== null && s.finishedAt !== null ? s.finishedAt - s.startedAt : 0;
  return {
    score, stars: star.stars, title: star.title, lines, dawnBonus, hintPenalty, overtimePenalty,
    minutes: Math.max(0, Math.ceil(ms / 60000)),
    epilogue: c.epilogue,
    missed: c.nodes.filter((n) => !opened.has(n.id)).map((n) => ({ role: n.role, title: n.title, pin: n.pin })),
  };
}
