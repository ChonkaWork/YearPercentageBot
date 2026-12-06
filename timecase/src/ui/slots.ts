// The plug-in points of the three parallel streams (docs/PLAN.md 14). Each stream swaps ONE line here, or simply replaces the stub file in place
// (the stubs already have the final name, export and props, so usually nothing in this file changes).
//
//   WS-A  GameScreen, Notebook, Final, Result, Brief, Title, Lobby: src/ui/screens/**, src/ui/game/** (they import from here)
//   WS-B  ClockTab    -> src/ui/clock/ClockTab.tsx       (renders the 'hands' and 'drawer' sheets itself)
//   WS-C  SceneTab    -> src/ui/scene/SceneTab.tsx       (renders the 'spot' and 'index' sheets itself)
//         PapersTab   -> src/ui/scene/PapersTab.tsx
//         NodeLayer   -> src/ui/doc/NodeLayer.tsx        (mounted once in App, over everything)
export { ClockTab } from './clock/ClockTab';
export { SceneTab } from './scene/SceneTab';
export { PapersTab } from './scene/PapersTab';
export { NodeLayer } from './doc/NodeLayer';
