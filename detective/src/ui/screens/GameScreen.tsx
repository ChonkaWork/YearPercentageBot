import { useEffect } from 'react';
import type { ReactElement } from 'react';
import { fmt, UK } from '../../content/uk';
import { isDawn, leftText } from '../../game/format';
import { partnerName, send } from '../../game/sessionHost';
import type { GameView } from '../../shared/types';
import { notebookSignature, useApp } from '../../state/store';
import type { Tab } from '../../state/store';
import { Candle } from '../components/Candle';
import { Frame } from '../components/Frame';
import { IconBook, IconFlag, IconFootprints, IconHelp } from '../components/Icons';
import { NodeList } from '../components/NodeList';
import { NodeSheet } from '../components/NodeSheet';
import { Notebook } from '../components/Notebook';

function Header({ v }: { v: GameView }): ReactElement {
  const setTab = useApp((s) => s.setTab);
  const dawn = isDawn(v.budget, v.spent);
  return (
    <div className={`ghead${dawn ? ' dawn' : ''}`} data-testid="game-header" data-dawn={dawn ? '1' : '0'}>
      <Candle budget={v.budget} spent={v.spent} />
      <div className="times">
        <div className="clock" data-testid="clock">{fmt(UK.clockNow, { clock: v.clock })}</div>
        <div className="left" data-testid="clock-left">{dawn ? UK.clockDawn : leftText(v.budget, v.spent)}</div>
      </div>
      <button type="button" className="iconbtn hint" data-testid="header-hint" aria-label={UK.hintsTitle} onClick={() => setTab('notebook')}><IconHelp /></button>
    </div>
  );
}

function Progress({ v, partner }: { v: GameView; partner: string }): ReactElement {
  const partnerRole = v.role === 'scout' ? 'scribe' : 'scout';
  return (
    <div className={`progress role-${v.role}`} data-testid="progress">
      <span><b>{v.roles[v.role].name}</b> · {fmt(UK.progressMine, { n: v.mine.opened, total: v.mine.total })}</span>
      <span title={partner}>{fmt(UK.progressPartner, { role: v.roles[partnerRole].name, n: v.partner.opened, total: v.partner.total })}</span>
    </div>
  );
}

function FinalTab({ v }: { v: GameView }): ReactElement {
  const me = v.seat;
  const other = me === 0 ? 1 : 0;
  const snap = useApp((s) => s.snap);
  const pName = partnerName(snap);
  const voted = v.finalVote[me];
  return (
    <>
      <h2 className="sec-title" style={{ fontSize: 32 }}>{UK.tabFinal}</h2>
      <p style={{ fontSize: 18 }}>{UK.finalTeaser}</p>
      <div className="card"><p>{UK.finalVoteWarn}</p></div>
      <button type="button" className={`btn ${voted ? 'quiet' : 'primary'}`} data-testid="btn-final-vote" aria-pressed={voted}
        onClick={() => send({ t: 'final', on: !voted })}>{voted ? UK.btnFinalUnvote : UK.btnFinalVote}</button>
      <div className="votes status-line" data-testid="final-votes">
        {voted ? <p>{UK.finalVoteYou}</p> : null}
        {v.finalVote[other] && snap.link !== 'local' ? <p>{fmt(UK.finalVotePartner, { name: pName })}</p> : null}
      </div>
    </>
  );
}

const TABS: { id: Tab; label: string; Icon: () => ReactElement }[] = [
  { id: 'investigate', label: UK.tabInvestigate, Icon: IconFootprints },
  { id: 'notebook', label: UK.tabNotebook, Icon: IconBook },
  { id: 'final', label: UK.tabFinal, Icon: IconFlag },
];

export function GameScreen({ v }: { v: GameView }): ReactElement {
  const tab = useApp((s) => s.tab);
  const setTab = useApp((s) => s.setTab);
  const nbSeen = useApp((s) => s.nbSeen);
  const setNbSeen = useApp((s) => s.setNbSeen);
  const snap = useApp((s) => s.snap);
  const sig = notebookSignature(v);
  // the dot: the notebook changed since it was last looked at (the first view of a game is the baseline)
  useEffect(() => { if (tab === 'notebook' || nbSeen === null) setNbSeen(sig); }, [tab, sig, nbSeen, setNbSeen]);
  const dot = tab !== 'notebook' && nbSeen !== null && nbSeen !== sig;
  const heading = v.role === 'scout' ? UK.tabScout : UK.tabScribe;
  return (
    <Frame testId="game-screen" noScroll
      head={<><Header v={v} /><Progress v={v} partner={partnerName(snap)} /></>}
      foot={(
        <div className="tabbar" role="tablist">
          {TABS.map(({ id, label, Icon }) => (
            <button type="button" key={id} role="tab" className="tab" aria-selected={tab === id} data-testid={`tab-${id}`} onClick={() => setTab(id)}>
              <Icon />{label}
              {id === 'notebook' && dot ? <span className="dot" data-testid="notebook-dot" /> : null}
            </button>
          ))}
        </div>
      )}>
      <div className={`frame-scroll role-${v.role}`} data-testid={`pane-${tab}`}>
        {tab === 'investigate' ? (
          <>
            <h2 className="sec-title" style={{ fontSize: 28 }}>{heading}</h2>
            <NodeList view={v} />
          </>
        ) : null}
        {tab === 'notebook' ? <Notebook view={v} /> : null}
        {tab === 'final' ? <FinalTab v={v} /> : null}
      </div>
      <NodeSheet view={v} />
    </Frame>
  );
}
