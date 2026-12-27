// `?debug&gallery`: every drawing of the game on one page; not part of the app.
import type { CSSProperties, ReactElement, ReactNode } from 'react';
import { TASK_UK } from '../content/theme/names.ts';
import { ROLES, type Role } from '../shared/types.ts';
import {
  BlanketBorder, CakeCard, CraftCell, CraftChip, CraftIcon, Icon, JobCard, Ornament, PersonCard, Points, Portrait, ResultFire, SunBar, TitleArt, type CardState, type IconName,
} from './theme/index.ts';

const PEOPLE = Array.from({ length: 60 }, (_, i) => `p${String(i + 1).padStart(2, '0')}`);
const ICONS: IconName[] = ['cake', 'spark', 'log', 'question', 'cross', 'tick', 'undo', 'eye', 'back', 'people'];
const STATES: [CardState | undefined, string | undefined, number | undefined][] = [
  [undefined, undefined, undefined], ['coming', undefined, 1], ['staying', undefined, undefined], ['dim', undefined, undefined],
  ['new', 'нова', undefined], ['oldest', 'найстарша', undefined], ['pushed', 'випаде', undefined],
];
// The jobs of docs/RECOVERED.md 2.8 (the game has its own table; this one only feeds the gallery): crew as craft digits, points.
const JOBS: [string, string, number][] = [
  ['t01', '112', 3], ['t02', '224', 3], ['t03', '335', 3], ['t04', '443', 3], ['t05', '551', 3], ['t06', '1114', 5], ['t07', '2223', 5],
  ['t08', '3355', 5], ['t09', '4455', 5], ['t10', '1122', 5], ['t11', '11133', 7], ['t12', '22211', 7], ['t13', '33344', 7], ['t14', '55534', 7],
  ['t15', '334455', 10], ['t16', '111222', 10], ['t17', '134', 3], ['t18', '235', 3], ['t19', '2235', 5], ['t20', '11554', 7],
];

const row: CSSProperties = { display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' };
const grid = (width: number): CSSProperties => ({ display: 'grid', gridTemplateColumns: `repeat(5, ${width}px)`, gap: '8px 4px', marginBottom: 18 });

function Section({ title, children }: { title: string; children: ReactNode }): ReactElement {
  return <section style={{ marginBottom: 18 }}><h2 style={{ fontSize: 13, margin: '0 0 8px', color: '#FFB347' }}>{title}</h2>{children}</section>;
}

export function Gallery(): ReactElement {
  return (
    <main data-testid="gallery" style={{ background: '#15262E', color: '#F6EBD3', fontFamily: 'Rubik, sans-serif', minHeight: '100dvh' }}>
      <style>{'body{margin:0;background:#15262E}'}</style>
      <div data-testid="gallery-people" style={{ padding: 8, width: 'max-content' }}>
        <Section title="Люди, 83 × 116"><div style={grid(83)}>{PEOPLE.map((id) => <PersonCard key={id} id={id} width={83} height={116} />)}</div></Section>
        <Section title="Люди, 83 × 140"><div style={grid(83)}>{PEOPLE.map((id) => <PersonCard key={id} id={id} width={83} height={140} />)}</div></Section>
        <Section title="Люди, 150 заввишки"><div style={grid(107)}>{PEOPLE.map((id) => <PersonCard key={id} id={id} width={107} height={150} />)}</div></Section>
      </div>
      <div data-testid="gallery-parts" style={{ padding: 8, width: 380 }}>
        <Section title="Титул"><BlanketBorder width={360} /><div style={{ height: 8 }} /><TitleArt width={360} /></Section>
        <Section title="Стани: звичайна, кличу, лишається, бліда, нова, найстарша, випаде">
          <div style={{ ...row, gap: '14px 8px', paddingTop: 6 }}>
            {STATES.map(([state, tag, order], i) => <PersonCard key={i} id="p59" width={83} height={116} state={state} tag={tag} order={order} />)}
          </div>
        </Section>
        <Section title="Коржик">
          <div style={{ ...row, alignItems: 'flex-start', paddingTop: 6 }}>
            <CakeCard width={83} height={116} /><CakeCard width={83} height={140} /><CakeCard width={83} height={116} state="coming" order={2} /><CakeCard width={83} height={116} state="oldest" tag="найстарша" />
          </div>
        </Section>
        <Section title="Малі картки, найнижча картка, портрети">
          <div style={{ ...row, alignItems: 'flex-end' }}>
            {['p08', 'p12', 'p46'].map((id) => <PersonCard key={id} id={id} width={56} />)}
            <PersonCard id="p25" width={40} /><CakeCard width={56} />
            <PersonCard id="p33" width={83} height={104} />
            <Portrait id="p49" width={74} />
          </div>
        </Section>
        <Section title="Справи">
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 112px)', gap: 8 }}>
            {JOBS.map(([id, digits, points], i) => {
              const crew = [...digits].map((d) => `r${d}` as Role);
              const have = crew.map((_, j) => (i % 4 === 2 ? true : (i + j) % 3 !== 0));
              return <JobCard key={id} name={TASK_UK[id]!.name} points={points} crew={crew} have={have} width={112} hot={i % 4 === 2} theirs={i % 5 === 1} />;
            })}
          </div>
          <div style={{ marginTop: 10 }}><JobCard name={TASK_UK.t15!.name} points={10} crew={['r3', 'r3', 'r4', 'r4', 'r5', 'r5']} have={[true, false, true, false, true, false]} width={224} /></div>
          <div style={{ ...row, marginTop: 8 }}><Points n={3} size={26} /><Points n={10} size={26} /><Points n={7} size={44} /></div>
        </Section>
        <Section title="Орнаменти">
          {ROLES.map((r) => <div key={r} style={{ ...row, marginBottom: 6 }}><Ornament role={r} width={240} height={10} /><Ornament role={r} width={100} height={20} /></div>)}
        </Section>
        <Section title="Значки">
          {[24, 48].map((size) => (
            <div key={size}>
              <div style={{ ...row, marginBottom: 8, gap: 4 }}>
                {ROLES.map((r) => <CraftChip key={r} role={r} size={size} />)}
                {ROLES.map((r) => <CraftIcon key={r} role={r} size={size} />)}
              </div>
              <div style={{ ...row, marginBottom: 8, gap: size > 30 ? 2 : 8 }}>{ICONS.map((n) => <Icon key={n} name={n} size={size > 30 ? 34 : size} />)}</div>
            </div>
          ))}
        </Section>
        <Section title="Моє вогнище">
          {[[2, 0, 1, 1, 3], [0, 3, 0, 2, 0]].map((counts, k) => (
            <div key={k} style={{ display: 'flex', gap: 4, padding: 5, background: '#1F3640', borderRadius: 10, marginBottom: 6, width: 'max-content' }}>
              {ROLES.map((r, i) => <CraftCell key={r} role={r} count={counts[i]!} upTo={counts[i]! + 2} width={64} height={60} bright={i === 1 || (k === 1 && i === 3)} />)}
            </div>
          ))}
        </Section>
        <Section title="Сонце">
          {[0, .5, 1].map((p) => <div key={p} style={{ marginBottom: 6 }}><SunBar progress={p} left={Math.round(40 * (1 - p))} width={360} /></div>)}
          <div style={{ marginBottom: 6 }}><SunBar progress={1} left={0} width={360} last="Останнє коло" /></div>
          <SunBar progress={.6} left={16} width={412} />
        </Section>
        <Section title="Підсумок"><div style={row}><ResultFire big size={96} /><ResultFire big={false} size={96} /></div></Section>
        <Section title="Значок застосунку">
          <div style={row}><img src="./favicon.svg" width={32} height={32} alt="" /><img src="./icon.svg" width={128} height={128} alt="" /></div>
        </Section>
      </div>
    </main>
  );
}
