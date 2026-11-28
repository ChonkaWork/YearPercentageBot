import type { RaceEvent, RaceEventBuffer, RaceEventType } from '../shared/types';

/** Fixed ring of 32 preallocated events; the oldest is overwritten when full. */
export function makeEvents(): RaceEventBuffer {
  const ring: RaceEvent[] = [];
  for (let i = 0; i < 32; i++) ring.push({ type: 'countdown', slot: 0, value: 0 });
  let head = 0;
  let count = 0;
  return {
    push(type: RaceEventType, slot: number, value: number) {
      const e = ring[(head + count) % 32];
      e.type = type;
      e.slot = slot;
      e.value = value;
      if (count < 32) count++;
      else head = (head + 1) % 32;
    },
    drain(cb) {
      while (count > 0) {
        cb(ring[head]);
        head = (head + 1) % 32;
        count--;
      }
    },
  };
}
