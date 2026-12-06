// Dev page (never built): one document of case.json in the real viewer. /src/ui/doc/dev/docs.html?id=a_news36&flags=stash:heart
import '@fontsource/alegreya/cyrillic-400.css';
import '@fontsource/alegreya/latin-400.css';
import '@fontsource/alegreya/cyrillic-700.css';
import '@fontsource/alegreya/latin-700.css';
import '../../../styles/tokens.css';
import '../../../styles/base.css';
import { createRoot } from 'react-dom/client';
import { Suspense, lazy, useState } from 'react';
import caseData from '../../../content/case.json';
import { resolveDoc, revOf } from '../../../engine/view';
import type { CaseData, OpenNode } from '../../../shared/types';
import { installDebugApi } from '../../../game/debugApi';

installDebugApi();
const Viewer = lazy(() => import('../DocViewer').then((m) => ({ default: m.DocViewer })));
const c = caseData as unknown as CaseData;
const q = new URLSearchParams(location.search);
const flags = new Set((q.get('flags') ?? '').split(',').filter(Boolean));

function node(id: string): OpenNode {
  const n = c.nodes.find((x) => x.id === id)!;
  const doc = n.doc ? resolveDoc(n.doc, flags) : null;
  return { id: n.id, kind: n.kind, at: n.at, title: n.title, text: n.text, doc, pin: n.pin, pinned: false, seq: 1, rev: revOf(n.text, doc) };
}

function App(): JSX.Element {
  const [id, setId] = useState(q.get('id') ?? 'a_news36');
  const docs = c.nodes.filter((n) => n.kind === 'doc');
  return (
    <>
      <Suspense fallback={null}><Viewer key={id} n={node(id)} side="Dev" onClose={() => setId(docs[(docs.findIndex((d) => d.id === id) + 1) % docs.length].id)} /></Suspense>
    </>
  );
}
createRoot(document.getElementById('root') as HTMLElement).render(<App />);
