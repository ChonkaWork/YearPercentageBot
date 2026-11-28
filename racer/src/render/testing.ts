// A recording stand-in for CanvasRenderingContext2D so renderer logic can run in node.
export interface FakeStats {
  counts: Map<string, number>;
  /** When enabled, every call is appended as [name, ...args]. */
  log: unknown[][] | null;
  draws(): number;
  total(): number;
  reset(): void;
}

export type FakeContext = CanvasRenderingContext2D & { fake: FakeStats };

const DRAW_CALLS = ['fill', 'stroke', 'fillRect', 'strokeRect', 'drawImage', 'fillText'];

export function createFakeContext(opts: { log?: boolean } = {}): FakeContext {
  const counts = new Map<string, number>();
  const props: Record<string, unknown> = {};
  const stats: FakeStats = {
    counts,
    log: opts.log ? [] : null,
    draws() {
      let n = 0;
      for (const k of DRAW_CALLS) n += counts.get(k) ?? 0;
      return n;
    },
    total() {
      let n = 0;
      for (const v of counts.values()) n += v;
      return n;
    },
    reset() {
      counts.clear();
      if (stats.log) stats.log.length = 0;
    },
  };
  const methods = new Map<string, (...a: unknown[]) => unknown>();
  const method = (name: string): ((...a: unknown[]) => unknown) => {
    let fn = methods.get(name);
    if (!fn) {
      fn = (...a: unknown[]): unknown => {
        counts.set(name, (counts.get(name) ?? 0) + 1);
        if (stats.log) stats.log.push([name, ...a]);
        if (name === 'createLinearGradient' || name === 'createRadialGradient') return { addColorStop() {} };
        if (name === 'measureText') return { width: String(a[0] ?? '').length * 9 };
        return undefined;
      };
      methods.set(name, fn);
    }
    return fn;
  };
  return new Proxy({} as FakeContext, {
    get(_t, p: string | symbol) {
      if (typeof p !== 'string') return undefined;
      if (p === 'fake') return stats;
      if (p in props) return props[p];
      return method(p);
    },
    set(_t, p: string | symbol, v: unknown) {
      if (typeof p === 'string') {
        props[p] = v;
        if (stats.log) stats.log.push(['set:' + p, v]);
      }
      return true;
    },
  });
}

export interface FakeCanvas extends HTMLCanvasElement {
  fakeCtx: FakeContext;
}

export function createFakeCanvas(w = 960, h = 540, ctx: FakeContext = createFakeContext()): FakeCanvas {
  const c = {
    width: w,
    height: h,
    style: {},
    fakeCtx: ctx,
    getContext() {
      return ctx;
    },
  };
  return c as unknown as FakeCanvas;
}

/** Canvas factory for the renderer's offscreen surfaces; each one gets its own fake context. */
export function fakeCanvasFactory(): (w: number, h: number) => HTMLCanvasElement {
  return (w, h) => createFakeCanvas(w, h);
}
