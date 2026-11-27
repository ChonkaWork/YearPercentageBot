import type { HeroId } from '../../engine/types';

/** Dread level picker (stub; WS3 fills this in). */
export function DreadPicker(_props: { heroId: HeroId; value: number; onChange: (level: number) => void }) {
  return <div className="dread-picker" data-testid="dread-picker" hidden />;
}

/** Dread badge shown in the top bar (stub; WS3 fills this in). */
export function DreadBadge() {
  return null;
}
