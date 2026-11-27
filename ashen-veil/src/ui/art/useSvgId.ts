import { useId } from 'react';

/**
 * Returns a function producing document-unique ids for SVG defs (gradients, filters, masks).
 * React's useId contains colons which are unsafe inside url(#...) references, so they are stripped.
 */
export function useSvgId(): (name: string) => string {
  const raw = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  return (name: string) => `av${raw}-${name}`;
}
