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
