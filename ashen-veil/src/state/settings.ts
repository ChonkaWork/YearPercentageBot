export interface Settings {
  sfxVolume: number;
  musicVolume: number;
  muted: boolean;
  animations: boolean;
  reducedMotion: boolean;
  fastCombat: boolean;
  showLog: boolean;
  hints: boolean;
}

export function defaultSettings(): Settings {
  const prefersReduced =
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
      : false;
  return {
    sfxVolume: 0.7,
    musicVolume: 0.45,
    muted: false,
    animations: true,
    reducedMotion: prefersReduced,
    fastCombat: false,
    showLog: true,
    hints: true,
  };
}

export function sanitizeSettings(raw: unknown): Settings {
  const d = defaultSettings();
  if (!raw || typeof raw !== 'object') return d;
  const r = raw as Record<string, unknown>;
  const num = (v: unknown, fallback: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : fallback);
  const bool = (v: unknown, fallback: boolean) => (typeof v === 'boolean' ? v : fallback);
  return {
    sfxVolume: num(r.sfxVolume, d.sfxVolume),
    musicVolume: num(r.musicVolume, d.musicVolume),
    muted: bool(r.muted, d.muted),
    animations: bool(r.animations, d.animations),
    reducedMotion: bool(r.reducedMotion, d.reducedMotion),
    fastCombat: bool(r.fastCombat, d.fastCombat),
    showLog: bool(r.showLog, d.showLog),
    hints: bool(r.hints, d.hints),
  };
}
