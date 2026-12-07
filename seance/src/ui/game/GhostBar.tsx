// The ghost's action bar (docs/PLAN.md 3.4): the draft and the send.
import type { ReactElement } from 'react';
import { fmt, UK } from '../../content/uk.ts';

export function GhostBar({ drafts, canAct, ready, pickLabel, onDraft, onSend }: { drafts: number; canAct: boolean; ready: boolean; pickLabel: string; onDraft: () => void; onSend: () => void }): ReactElement {
  return (
    <div className="action-bar" data-testid="action-bar">
      <button type="button" className="btn draft" data-testid="btn-draft" disabled={!canAct || drafts <= 0} aria-label={fmt(UK.draftAria, { n: drafts })} onClick={onDraft}>
        <span>{UK.btnDraft}</span><b className="count" data-testid="draft-count">{drafts}</b>
      </button>
      <button type="button" className="btn primary grow" data-testid="btn-send" disabled={!canAct || !ready} onClick={onSend}>{ready ? UK.btnSend : pickLabel}</button>
    </div>
  );
}
