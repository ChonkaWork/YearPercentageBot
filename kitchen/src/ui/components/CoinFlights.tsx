// Coins that fly in an arc from the bank (the board) or the payer's purse to the receiver's purse.
import { useLayoutEffect, useRef, type ReactElement } from 'react';
import { useStage, type Flight } from '../../game/player';
import { Coin } from '../art/Coin';

function centre(sel: string): { x: number; y: number } | null {
  const el = document.querySelector(sel);
  if (!el) return null;
  const r = el.getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
}

function OneCoin({ f, i }: { f: Flight; i: number }): ReactElement {
  const ref = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    const from = centre(f.from === 'bank' ? '[data-testid="board"]' : `[data-testid="purse-${f.from}"]`);
    const to = centre(`[data-testid="purse-${f.to}"]`);
    if (!el || !from || !to || typeof el.animate !== 'function') return;
    const dx = (i - (f.n - 1) / 2) * 7;
    const mx = (from.x + to.x) / 2 + dx;
    const my = Math.min(from.y, to.y) - 46;
    const at = (p: { x: number; y: number }, s: number, o: number): Keyframe => ({ transform: `translate(${p.x - 9}px, ${p.y - 9}px) scale(${s})`, opacity: o });
    const a = el.animate([at(from, 0.7, 0), { ...at(from, 0.9, 1), offset: 0.12 }, { ...at({ x: mx, y: my }, 1.1, 1), offset: 0.55 }, at(to, 0.8, 1)], { duration: 350, delay: i * 70, easing: 'cubic-bezier(.3,.7,.4,1)', fill: 'both' });
    return () => a.cancel();
  }, [f, i]);
  return <span ref={ref} className="flycoin" style={{ opacity: 0 }}><Coin size={18} /></span>;
}

export function CoinFlights(): ReactElement {
  const flights = useStage((s) => s.flights);
  return (
    <div className="flights" aria-hidden="true">
      {flights.map((f) => Array.from({ length: f.n }, (_, i) => <OneCoin key={`${f.id}-${i}`} f={f} i={i} />))}
    </div>
  );
}
