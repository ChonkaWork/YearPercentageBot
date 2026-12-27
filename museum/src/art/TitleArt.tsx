// Stand-in of step 0: a box with the name. The art stream replaces this file.

export function TitleArt({ w }: { w: number }) {
  return <span style={{ width: w, height: Math.round(w * 150 / 344), border: '1px solid', borderRadius: 4, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden', fontSize: 9, flex: 'none' }}>title</span>;
}
