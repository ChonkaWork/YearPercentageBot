// Six small animated SVG demos for the how-to cards (PLAN 5.1). They reuse the board drawing code.
import type { ReactNode } from 'react';
import { PieceGlyph } from '../board/PieceGlyph';
import { MagicIcon } from '../board/MagicIcons';
import { PieceIcon } from '../board/PieceGlyph';
import { depotIcon, stationIcon } from '../board/stationIcons';
import { ColorSymbol, COLOR_VAR } from '../board/symbols';
import { Fireplace } from '../board/terrain';
import { Engine } from '../train/sprites';
import { Rosette } from '../components/Icons';
import { TUNING } from '../../engine';

const Frame = ({ children }: { children: ReactNode }) => (
  <svg className="demo" viewBox="0 0 300 150" role="img" aria-hidden="true">{children}</svg>
);

const Cell = ({ x, y, children, wash }: { x: number; y: number; children?: ReactNode; wash?: string }) => (
  <g transform={`translate(${x} ${y}) scale(.6)`}>
    {wash && <rect x={3} y={3} width={94} height={94} rx={11} fill={wash} stroke="#8a7a60" strokeDasharray="5 4" />}
    {children}
  </g>
);

/** 1. Two maps, two trains. */
function Board2() {
  return (
    <Frame>
      {[0, 1].map((k) => (
        <g key={k}>
          <rect x={14 + k * 146} y={14} width={126} height={122} rx={8} fill="#f6ead0" stroke="#8a6a3a" strokeWidth={2} />
          <path d={`M${26 + k * 146} 76 H${128 + k * 146}`} stroke="#2b2140" strokeWidth={9} />
          <path d={`M${26 + k * 146} 76 H${128 + k * 146}`} stroke="#f6ead0" strokeWidth={4.6} />
          <g transform={`translate(${34 + k * 146} 100) scale(.55)`}>{depotIcon()}</g>
          <g transform={`translate(${112 + k * 146} 100) scale(.55)`}>{stationIcon(k === 0 ? 'village' : 'castle')}</g>
          <g className="drive" style={{ animationDelay: `${k * 0.8}s` }}>
            <g transform={`translate(${44 + k * 146} 76) scale(.6)`}><Engine color={k === 0 ? 'r' : 'b'} /></g>
          </g>
        </g>
      ))}
    </Frame>
  );
}

/** 2. Dice, then a ghost on the map. */
function DiceDemo() {
  return (
    <Frame>
      {(['straight', 'curve', 'switch'] as const).map((k, i) => (
        <g key={k} transform={`translate(${14 + i * 50} 20)`}>
          <g className="tumble-demo" style={{ animationDelay: `${i * 0.25}s` }}>
            <rect width={44} height={44} rx={9} fill="#f6ead0" stroke="#7a5a2e" strokeWidth={2.4} />
            <g transform="translate(2 2)"><PieceIcon kind={k} size={40} /></g>
          </g>
        </g>
      ))}
      <g transform="translate(164 20)">
        <rect width={44} height={44} rx={9} fill="#2a2870" stroke="#d9a642" strokeWidth={2.4} />
        <g transform="translate(2 2)"><MagicIcon face="wand" size={40} /></g>
      </g>
      <path d="M232 42 H262" stroke="#8a6a3a" strokeWidth={3} strokeDasharray="4 5" />
      <path d="M256 36 L266 42 L256 48" fill="none" stroke="#8a6a3a" strokeWidth={3} />
      <g transform="translate(84 80)">
        {[0, 1, 2].map((i) => <rect key={i} x={i * 38} y={0} width={36} height={36} rx={4} fill="#f6ead0" stroke="#b79d6a" strokeDasharray="2 4" />)}
        <g transform="translate(0 0) scale(.36)"><PieceGlyph kind="straight" rot={1} tone="old" /></g>
        <g transform="translate(38 0) scale(.36)" className="ghost-blink"><PieceGlyph kind="curve" rot={2} tone="ghost" bg="#fbf1d6" /></g>
        <circle cx={92} cy={18} r={5} fill="#e9b44c" className="dot-blink" />
      </g>
      <text x={150} y={142} textAnchor="middle" fontFamily="var(--font-display)" fontWeight={700} fontSize={18} fill="#2b2140" />
    </Frame>
  );
}

/** 3. Where a piece may go. */
function RulesDemo() {
  return (
    <Frame>
      <Cell x={10} y={22} wash="var(--lake-wash)"><PieceGlyph kind="bridge" rot={1} tone="die" bg="var(--lake-wash)" /></Cell>
      <Cell x={80} y={22} wash="var(--forest-wash)"><PieceGlyph kind="tunnelS" rot={1} tone="die" bg="var(--forest-wash)" /></Cell>
      <Cell x={150} y={22}><PieceGlyph kind="straight" rot={1} tone="die" /></Cell>
      <g transform="translate(222 18) scale(.5)">{stationIcon('village')}</g>
      <g transform="translate(222 18)"><circle cx={30} cy={36} r={0} /></g>
      <path d="M210 52 H222" stroke="#2b2140" strokeWidth={5} />
      <g transform="translate(60 100)">
        <circle r={13} fill="#c2402e" opacity={0.15} /><path d="M-7 -7 L7 7 M7 -7 L-7 7" stroke="#c2402e" strokeWidth={4} strokeLinecap="round" />
      </g>
      <text x={150} y={106} textAnchor="middle" fontFamily="var(--font-display)" fontWeight={700} fontSize={20} fill="#5b4f73">+ + +</text>
      <g transform="translate(240 100)"><circle r={13} fill="#2f8a5f" opacity={0.18} /><path d="M-7 0 L-2 6 L8 -6" fill="none" stroke="#2f8a5f" strokeWidth={4.4} strokeLinecap="round" strokeLinejoin="round" /></g>
    </Frame>
  );
}

/** 4. Passengers: a train between two red stations. */
function PassengersDemo() {
  return (
    <Frame>
      <path d="M30 80 H270" stroke="#2b2140" strokeWidth={14} />
      <path d="M30 80 H270" stroke="#f6ead0" strokeWidth={8} />
      <g transform="translate(34 78) scale(.7)">{depotIcon()}</g>
      <g transform="translate(150 78) scale(.7)">{stationIcon('village')}</g>
      <g transform="translate(266 78) scale(.7)">{stationIcon('castle')}</g>
      {[150, 266].map((x) => (
        <g key={x} transform={`translate(${x + 16} 44)`}><circle r={12} fill="var(--c-r)" stroke="#2b2140" strokeWidth={2} /><g transform="scale(.8)"><ColorSymbol color="r" fill="#fff7e0" ink="#2b2140" /></g></g>
      ))}
      <g className="drive2"><g transform="translate(40 82) scale(.9)"><Engine color="r" /></g></g>
      <text x={266} y={34} textAnchor="middle" fontFamily="var(--font-display)" fontWeight={700} fontSize={22} fill="var(--c-r)" className="pop-demo">+{TUNING.DELIVERY}</text>
      <text x={150} y={134} textAnchor="middle" fontFamily="var(--font-display)" fontWeight={700} fontSize={20} fill="#5b4f73">{`+${TUNING.DELIVERY} +${TUNING.DELIVERY} +${TUNING.DELIVERY} ...`}</text>
    </Frame>
  );
}

/** 5. Magic. */
function MagicDemo() {
  const faces = ['floo', 'wand', 'owl', 'willow'] as const;
  return (
    <Frame>
      {faces.map((f, i) => (
        <g key={f} transform={`translate(${14 + i * 70} 36)`}>
          <g className="float" style={{ animationDelay: `${i * 0.3}s` }}>
            <rect width={58} height={58} rx={11} fill="#2a2870" stroke="#d9a642" strokeWidth={2.6} />
            <g transform="translate(4 4)"><MagicIcon face={f} size={50} /></g>
          </g>
        </g>
      ))}
      <g transform="translate(36 112) scale(.9)"><Fireplace /></g>
      <path d="M62 112 H108" stroke="#4fd08a" strokeWidth={3} strokeDasharray="3 6" />
      <g transform="translate(120 112) scale(.4)">{depotIcon()}</g>
    </Frame>
  );
}

/** 6. Orders. */
function OrdersDemo() {
  return (
    <Frame>
      <g transform="translate(40 50) scale(2.4)"><Rosette own /></g>
      <text x={104} y={92} fontFamily="var(--font-display)" fontWeight={700} fontSize={44} fill="#2b2140">{TUNING.ORDER_FIRST}</text>
      <g transform="translate(160 50) scale(2.4)"><Rosette own={false} /></g>
      <text x={224} y={92} fontFamily="var(--font-display)" fontWeight={700} fontSize={44} fill="#2b2140">{TUNING.ORDER_SECOND}</text>
    </Frame>
  );
}

/** 7. The end: loose ends. */
function EndDemo() {
  return (
    <Frame>
      <g transform="translate(60 108)">
        <rect x={-14} y={-3} width={28} height={6} rx={2} fill="#c2402e" stroke="#2b2140" strokeWidth={1.6} />
        <rect x={-10} y={3} width={4} height={9} fill="#c2402e" stroke="#2b2140" strokeWidth={1.4} /><rect x={6} y={3} width={4} height={9} fill="#c2402e" stroke="#2b2140" strokeWidth={1.4} />
        <path d="M-40 0 H-14" stroke="#2b2140" strokeWidth={9} /><path d="M-40 0 H-14" stroke="#f6ead0" strokeWidth={4} />
      </g>
      <text x={110} y={116} fontFamily="var(--font-display)" fontWeight={700} fontSize={32} fill="#c2402e">-{TUNING.LOOSE_END}</text>
      <g transform="translate(226 112) scale(.55)">{stationIcon('castle')}</g>
      {(['r', 'g', 'b', 'y'] as const).map((c, i) => (
        <g key={c} transform={`translate(${250 + (i % 2) * 22} ${96 + Math.floor(i / 2) * 22}) scale(.9)`}><ColorSymbol color={c} fill={COLOR_VAR[c]} ink="#2b2140" /></g>
      ))}
    </Frame>
  );
}

export const DEMOS: (() => JSX.Element)[] = [Board2, DiceDemo, RulesDemo, PassengersDemo, MagicDemo, OrdersDemo, EndDemo];
