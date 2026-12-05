import type { ReactElement } from 'react';
import { useApp } from '../../state/store';
import { useTable } from '../hooks';
import { HowToSheet } from './HowToSheet';
import { LogSheet } from './LogSheet';
import { MarkSheet } from './MarkSheet';
import { MarketSheet } from './MarketSheet';
import { Confirm, MenuSheet } from './MenuSheet';
import { TableauSheet } from './TableauSheet';

export function Sheets(): ReactElement {
  const sheet = useApp((s) => s.sheet);
  const c = useTable();
  let body: ReactElement | null = null;
  if (sheet?.k === 'howto') body = <HowToSheet />;
  else if (sheet?.k === 'menu') body = <MenuSheet />;
  else if (sheet && c) {
    if (sheet.k === 'market') body = <MarketSheet c={c} />;
    else if (sheet.k === 'mark') body = <MarkSheet c={c} id={sheet.id} />;
    else if (sheet.k === 'tableau') body = <TableauSheet c={c} seat={sheet.seat} />;
    else if (sheet.k === 'log') body = <LogSheet c={c} />;
  }
  return <>{body}<Confirm /></>;
}
