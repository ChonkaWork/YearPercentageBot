// Minimal fake AudioContext for node tests: records node creation and automation.
export interface ParamCall {
  kind: string;
  value: number;
  time: number;
}

export class FakeParam {
  value: number;
  calls: ParamCall[] = [];
  constructor(v = 0) {
    this.value = v;
  }
  private rec(kind: string, value: number, time = 0): this {
    this.calls.push({ kind, value, time });
    return this;
  }
  setValueAtTime(v: number, t: number): this {
    return this.rec('set', v, t);
  }
  linearRampToValueAtTime(v: number, t: number): this {
    return this.rec('lin', v, t);
  }
  exponentialRampToValueAtTime(v: number, t: number): this {
    return this.rec('exp', v, t);
  }
  setTargetAtTime(v: number, t: number): this {
    return this.rec('target', v, t);
  }
  cancelScheduledValues(): this {
    return this;
  }
  lastTarget(): number | undefined {
    for (let i = this.calls.length - 1; i >= 0; i--) if (this.calls[i]!.kind === 'target') return this.calls[i]!.value;
    return undefined;
  }
}

export class FakeNode {
  kind: string;
  connections: unknown[] = [];
  started: number[] = [];
  stopped: number[] = [];
  type = '';
  loop = false;
  buffer: unknown = null;
  onended: (() => void) | null = null;
  gain = new FakeParam(1);
  frequency = new FakeParam(440);
  detune = new FakeParam(0);
  Q = new FakeParam(1);
  threshold = new FakeParam();
  knee = new FakeParam();
  ratio = new FakeParam();
  attack = new FakeParam();
  release = new FakeParam();
  constructor(
    kind: string,
    owner: FakeAudioContext,
  ) {
    this.kind = kind;
    owner.created.push(this);
  }
  connect<T>(dest: T): T {
    this.connections.push(dest);
    return dest;
  }
  disconnect(): void {
    this.connections = [];
  }
  start(t = 0): void {
    this.started.push(t);
  }
  stop(t = 0): void {
    this.stopped.push(t);
  }
}

export class FakeAudioContext {
  created: FakeNode[] = [];
  currentTime = 0;
  sampleRate = 8000;
  state: 'suspended' | 'running' | 'closed' = 'suspended';
  resumeCalls = 0;
  suspendCalls = 0;
  destination = new FakeNode('destination', this);
  constructor() {
    this.created.length = 0;
  }
  resumeFails = false;
  resume(): Promise<void> {
    this.resumeCalls++;
    if (this.resumeFails) return Promise.reject(new Error('blocked'));
    this.state = 'running';
    return Promise.resolve();
  }
  suspend(): Promise<void> {
    this.suspendCalls++;
    this.state = 'suspended';
    return Promise.resolve();
  }
  createGain(): FakeNode {
    return new FakeNode('gain', this);
  }
  createOscillator(): FakeNode {
    return new FakeNode('osc', this);
  }
  createBiquadFilter(): FakeNode {
    return new FakeNode('biquad', this);
  }
  createBufferSource(): FakeNode {
    return new FakeNode('bufsrc', this);
  }
  createMediaElementSource(el: unknown): FakeNode {
    const n = new FakeNode('mediasrc', this);
    (n as FakeNode & { el: unknown }).el = el;
    return n;
  }
  createDynamicsCompressor(): FakeNode {
    return new FakeNode('comp', this);
  }
  createBuffer(_ch: number, len: number): { getChannelData(): Float32Array } {
    const d = new Float32Array(len);
    return { getChannelData: () => d };
  }
  count(): number {
    return this.created.length;
  }
}

export function asCtx(f: FakeAudioContext): AudioContext {
  return f as unknown as AudioContext;
}

/** Fake media element: tests fire events by hand. */
export class FakeMedia {
  loop = false;
  preload = '';
  paused = true;
  readyState = 0;
  srcHistory: string[] = [];
  private _src = '';
  get src(): string {
    return this._src;
  }
  set src(v: string) {
    this._src = v;
    this.readyState = 0;
    this.srcHistory.push(v);
  }
  playCalls = 0;
  pauseCalls = 0;
  rejectPlay = false;
  private ls: Record<string, (() => void)[]> = {};
  get url(): string {
    return this._src;
  }
  addEventListener(t: string, fn: () => void): void {
    (this.ls[t] ??= []).push(fn);
  }
  fire(t: string): void {
    if (t === 'canplay') this.readyState = 4;
    for (const f of this.ls[t] ?? []) f();
  }
  play(): Promise<void> {
    this.playCalls++;
    if (this.rejectPlay) return Promise.reject(new Error('NotAllowedError'));
    this.paused = false;
    return Promise.resolve();
  }
  pause(): void {
    this.pauseCalls++;
    this.paused = true;
  }
}

/** Manual timer queue so tests can advance the load timeout and fade cleanup. */
export class FakeTimers {
  now = 0;
  private q: { id: number; at: number; fn: () => void }[] = [];
  private n = 0;
  set = (fn: () => void, ms: number): unknown => {
    const id = ++this.n;
    this.q.push({ id, at: this.now + ms, fn });
    return id;
  };
  clear = (h: unknown): void => {
    this.q = this.q.filter((t) => t.id !== h);
  };
  advance(ms: number): void {
    const end = this.now + ms;
    for (;;) {
      this.q.sort((a, b) => a.at - b.at);
      const t = this.q[0];
      if (!t || t.at > end) break;
      this.q.shift();
      this.now = t.at;
      t.fn();
    }
    this.now = end;
  }
}
