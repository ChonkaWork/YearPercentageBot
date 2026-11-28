// Pure formatters. No React, no DOM.

/** Race clock: `m:ss.cc`. Negative or non-finite values (DNF, countdown) render as dashes. */
export function formatTime(ms: number): string {
  if (!Number.isFinite(ms) || ms < 0) return '-:--.--';
  const cs = Math.floor(ms / 10);
  const m = Math.floor(cs / 6000);
  const s = Math.floor((cs % 6000) / 100);
  return `${m}:${String(s).padStart(2, '0')}.${String(cs % 100).padStart(2, '0')}`;
}

/** HUD clock: like formatTime but clamps the countdown (negative time) to zero. */
export function formatClock(ms: number): string {
  return formatTime(Math.max(0, ms));
}

/** Signed distance to the partner: `+120 m`, `-45 m`, `0 m`, `+1.2 km`. */
export function formatGap(m: number): string {
  if (!Number.isFinite(m)) return '0 m';
  const r = Math.round(m);
  if (Math.abs(r) >= 1000) return `${r > 0 ? '+' : '-'}${(Math.abs(r) / 1000).toFixed(1)} km`;
  if (r === 0) return '0 m';
  return `${r > 0 ? '+' : '-'}${Math.abs(r)} m`;
}

/** 1 -> `1st`, 2 -> `2nd`, 11 -> `11th`, 22 -> `22nd`. */
export function formatPlace(n: number): string {
  const v = Math.max(0, Math.round(n));
  const t = v % 100;
  if (t >= 11 && t <= 13) return `${v}th`;
  switch (v % 10) {
    case 1:
      return `${v}st`;
    case 2:
      return `${v}nd`;
    case 3:
      return `${v}rd`;
    default:
      return `${v}th`;
  }
}

/** Up to two upper-case initials, for the partner dot on the progress strip. */
export function initials(name: string): string {
  const words = name.trim().split(/[\s_-]+/).filter(Boolean);
  if (words.length === 0) return '?';
  if (words.length === 1) return Array.from(words[0]).slice(0, 2).join('').toUpperCase();
  return (Array.from(words[0])[0] + Array.from(words[1])[0]).toUpperCase();
}

export function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

/** `3.4 km` style lap length. */
export function formatKm(km: number): string {
  return `${km.toFixed(1)} km`;
}
