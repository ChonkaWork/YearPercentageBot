// A small flight: a clone of one element travels to another (a dream into the strip, a photograph into the album).
export function flyClone(from: Element | null, to: Element | null, ms: number, reduced: boolean, onEnd?: () => void): void {
  try {
    if (!from || !to || reduced || typeof (from as HTMLElement).animate !== 'function') { onEnd?.(); return; }
    const a = from.getBoundingClientRect(); const b = to.getBoundingClientRect();
    if (a.width < 2 || b.width < 2) { onEnd?.(); return; }
    const box = document.createElement('div');
    box.className = 'fly-clone';
    box.setAttribute('aria-hidden', 'true');
    box.style.cssText = `position:fixed;left:${a.left}px;top:${a.top}px;width:${a.width}px;height:${a.height}px;margin:0;z-index:70;pointer-events:none;transform-origin:0 0;`;
    box.innerHTML = (from as HTMLElement).innerHTML;
    document.body.appendChild(box);
    const sx = b.width / a.width; const sy = b.height / a.height;
    const anim = box.animate([
      { transform: 'translate(0,0) scale(1,1)', opacity: 1 },
      { transform: `translate(${b.left - a.left}px,${b.top - a.top}px) scale(${sx},${sy})`, opacity: 0.9 },
    ], { duration: ms, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'forwards' });
    const end = (): void => { box.remove(); onEnd?.(); };
    anim.onfinish = end; anim.oncancel = end;
  } catch { onEnd?.(); }
}
