# V3 request: import night.css in the shell

`src/styles/night.css` (V3) holds the night tokens and every class of Board2, Glyph2, dice, specials, vehicles and the gallery.
`imports.test.ts` forbids component files from importing styles, so the file must be imported where v1's CSS is: add
`import './styles/night.css';` after `import './styles/board.css';` in `src/main.tsx` (V2 owns that edit). Without it nothing of the night look renders.
