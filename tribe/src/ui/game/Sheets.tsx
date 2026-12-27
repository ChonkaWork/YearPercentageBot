// The sheets of the game (docs/PLAN.md 4.4, 5.5): both fires, a job, a craft, the score, the log.
import { Fragment, type ReactElement } from 'react';
import { CraftChip, Icon, JobCard, PersonCard, Points } from '../../art/theme';
import { CARDS, RULES, roleOf, taskOf } from '../../content/cards';
import { crewText, fmt, logText, missingText, nick, NOUNS, plural, taskName, UK } from '../../content/theme/uk';
import { ROLE_UK } from '../../content/theme/names';
import { callMax, countRoles, covered, doable, other } from '../../engine/rules';
import { pipsOf } from '../../game/pick';
import { ROLES, type Camp, type GameView, type LogEntry, type Role, type Seat } from '../../shared/types';
import type { GameSheet } from '../../state/store';
import { Sheet } from '../common/Sheet';

function Done({ camp }: { camp: Camp }): ReactElement {
  if (camp.done.length === 0) return <p className="note">{UK.doneEmpty}</p>;
  return (
    <ul className="g-done">
      {camp.done.map((t) => <li key={t}><span>{taskName(t)}</span><Points n={taskOf(t).points} size={26} /></li>)}
    </ul>
  );
}

function CampSheet({ id, title, camp, order, empty, onClose }: { id: string; title: string; camp: Camp; order: string | null; empty: string; onClose: () => void }): ReactElement {
  return (
    <Sheet testId={id} title={title} onClose={onClose}>
      {camp.home.length === 0 ? <p className="note">{empty}</p> : (
        <>
          <div className="g-people">{camp.home.map((c) => <PersonCard key={c} id={c} width={76} />)}</div>
          {order ? <p className="note">{order}</p> : null}
        </>
      )}
      <h3 className="g-sub">{UK.doneTitle}</h3>
      <Done camp={camp} />
    </Sheet>
  );
}

function TaskSheet({ v, id, name, onClose }: { v: GameView; id: string; name: string; onClose: () => void }): ReactElement {
  const task = taskOf(id);
  const mine = v.camps[v.you].home;
  const theirs = v.camps[other(v.you)].home;
  const pips = pipsOf(task, mine);
  const short = (home: string[]): Record<Role, number> => {
    const got = covered(home, task);
    return Object.fromEntries(ROLES.map((r) => [r, task.crew[r] - got[r]])) as Record<Role, number>;
  };
  const missing = short(mine);
  const need = short(theirs);
  const lacks = ROLES.reduce((n, r) => n + need[r], 0);
  return (
    <Sheet testId="task-sheet" title={taskName(id)} onClose={onClose}>
      <div className="g-bigjob"><JobCard name={taskName(id)} points={task.points} crew={pips.crew} have={pips.have} width={224} hot={doable([id], mine).length > 0} /></div>
      <p>{fmt(UK.taskNeeds, { crew: crewText(task.crew) })}</p>
      <p>{doable([id], mine).length ? UK.taskMine : fmt(UK.taskMiss, { crew: crewText(missing) })}</p>
      <p>{lacks === 0 ? fmt(UK.taskTheirsReady, { name: nick(name) }) : fmt(UK.taskTheirsMiss, { name: nick(name), n: missingText(lacks) })}</p>
      <p className="note">{UK.taskAfter}</p>
      <p className="note">{fmt(UK.taskPile, { n: v.pileLeft })}</p>
    </Sheet>
  );
}

function RoleSheet({ v, role, onClose }: { v: GameView; role: Role; onClose: () => void }): ReactElement {
  const info = ROLE_UK[role];
  const rows: [string, number][] = [
    [UK.roleRowPath, countRoles(v.row)[role]],
    [UK.roleRowMine, countRoles(v.camps[v.you].home)[role]],
    [UK.roleRowTheirs, countRoles(v.camps[other(v.you)].home)[role]],
    [UK.roleRowDeck, v.deck.people[role]],
  ];
  return (
    <Sheet testId="role-sheet" title={info.many} onClose={onClose}>
      <div className="g-role-head"><CraftChip role={role} size={44} /><p>{info.about}</p></div>
      <p className="note">{fmt(UK.roleTotal, { n: CARDS.filter((c) => roleOf(c) === role).length })}</p>
      <dl className="g-counts">{rows.map(([k, n]) => <Fragment key={k}><dt>{k}</dt><dd>{n}</dd></Fragment>)}</dl>
      <p>{fmt(UK.roleCap, { n: callMax(RULES, v.camps[v.you].home, role) })}</p>
    </Sheet>
  );
}

function ScoreSheet({ v, names, onClose }: { v: GameView; names: [string, string]; onClose: () => void }): ReactElement {
  return (
    <Sheet testId="score-sheet" title={UK.scoreTitle} onClose={onClose}>
      <div className="g-scores">
        {([v.you, other(v.you)] as Seat[]).map((s) => (
          <section key={s}>
            <h3 className="g-sub">{names[s]}</h3>
            <p className="g-total">{plural(v.camps[s].score, NOUNS.point)}</p>
            <Done camp={v.camps[s]} />
          </section>
        ))}
      </div>
    </Sheet>
  );
}

const mark = (e: LogEntry): ReactElement | null => {
  if (e.k === 'call' || e.k === 'lure') return <CraftChip role={e.role} size={18} />;
  if (e.k === 'task') return <span className="g-logspark"><Icon name="spark" size={16} color="var(--ember)" /></span>;
  return null;
};

function LogSheet({ v, names, onClose }: { v: GameView; names: [string, string]; onClose: () => void }): ReactElement {
  const groups: { turn: number; seat: Seat; entries: LogEntry[] }[] = [];
  for (const e of [...v.log].reverse()) {
    const last = groups[groups.length - 1];
    if (last && last.turn === e.turn) last.entries.push(e);
    else groups.push({ turn: e.turn, seat: e.seat, entries: [e] });
  }
  return (
    <Sheet testId="log-sheet" title={UK.logTitle} onClose={onClose}>
      {v.log.length === 0 ? <p className="note">{UK.logEmpty}</p> : null}
      {groups.map((g) => (
        <section key={g.turn} className="g-log">
          {g.turn > 0 ? <h3 className="g-sub">{fmt(UK.logTurn, { n: g.turn, name: nick(names[g.seat]) })}</h3> : null}
          {g.entries.map((e) => <p key={e.seq}>{mark(e)}<span>{logText(e, names)}</span></p>)}
        </section>
      ))}
    </Sheet>
  );
}

export function GameSheets({ v, names, sheet, arg, onClose }: { v: GameView; names: [string, string]; sheet: GameSheet; arg: string | null; onClose: () => void }): ReactElement | null {
  const foe = other(v.you);
  switch (sheet) {
    case 'opp': return <CampSheet id="opp-sheet" title={fmt(UK.oppTitle, { name: nick(names[foe]) })} camp={v.camps[foe]} order={UK.homeOrder} empty={UK.oppEmpty} onClose={onClose} />;
    case 'home': return <CampSheet id="home-sheet" title={UK.homeTitle} camp={v.camps[v.you]} order={UK.homeOrder} empty={UK.homeEmpty} onClose={onClose} />;
    case 'job': return arg ? <TaskSheet v={v} id={arg} name={names[foe]} onClose={onClose} /> : null;
    case 'craft': return arg ? <RoleSheet v={v} role={arg as Role} onClose={onClose} /> : null;
    case 'score': return <ScoreSheet v={v} names={names} onClose={onClose} />;
    case 'log': return <LogSheet v={v} names={names} onClose={onClose} />;
    default: return null;
  }
}
