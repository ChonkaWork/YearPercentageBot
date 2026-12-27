// Stand-in of step 0: a box with the name. The art stream replaces this file.
export type IconName = 'str' | 'coin' | 'mess' | 'card' | 'bulb' | 'bulbOff' | 'asleep' | 'dome' | 'star' | 'starOff' | 'lock' | 'arrow' | 'log' | 'help';
export function Icon({ name, size }: { name: IconName; size: number }) {
  return <span style={{ width: size, height: size, border: '1px solid', borderRadius: 4, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden', fontSize: 9, flex: 'none' }}>{name}</span>;
}
