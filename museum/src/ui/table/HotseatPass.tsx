// «Передай телефон» (docs/PLAN.md 5.4). WS-A fills this in.

export function HotseatPass({ name, onDone }: { name: string; onDone: () => void }): null {
  void [name, onDone];
  return null;
}
