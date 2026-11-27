import type { CSSProperties } from 'react';

/** Props shared by large illustrations (portraits, backdrops). */
export interface ArtProps {
  className?: string;
  style?: CSSProperties;
  /** Accessible label; when omitted the SVG is aria-hidden. */
  title?: string;
}

/** Props shared by icons. */
export interface IconProps {
  /** Rendered size in px (width = height). Defaults to 1em-ish sizing via CSS when omitted. */
  size?: number;
  className?: string;
  style?: CSSProperties;
  title?: string;
}
