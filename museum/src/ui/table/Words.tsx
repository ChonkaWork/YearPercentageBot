// A sentence of the game with its numbers in their colours: strength, coins, disorder (docs/PLAN.md 9.3). The words stay as they are.
import type { ReactElement } from 'react';

const NUMBER = /([+−]\d+[\s\u00A0][\p{L}']+)/u;
const STEMS: [RegExp, string][] = [[/сил/, 'w-str'], [/монет/, 'w-coin'], [/безлад/, 'w-mess'], [/бадьор/, 'w-pep'], [/карт/, 'w-card']];

export function Words({ text }: { text: string }): ReactElement {
  return <>{text.split(NUMBER).map((part, i) => (i % 2 ? <b key={i} className={'w ' + (STEMS.find(([re]) => re.test(part))?.[1] ?? '')}>{part}</b> : part))}</>;
}
