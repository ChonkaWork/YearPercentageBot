# Deviations from PLAN.md (WS1)

- **Seven scribe start nodes, not six.** `case.json` has 7 scribe `start` nodes (`b_weigh` is one of them) next to 4 scout ones; PLAN 1/2 say 6. Case data is final, the engine test asserts 7.
- **`localSession` resumes.** `create(name)` and `join(code, name)` both start a game, or resume the one saved in `det.solo` (same `caseId`, `v: 1`); `leave()` clears it. Code is `null`, names are `[name, name]`, `link: 'local'`, status `game` straight away (no lobby).
- **`lastWrong.n`** counts wrong guesses per session instance (starts at 1), never resets on a later accepted intent.
- **`pin` with `on: true` on an already pinned node** is accepted, moves the pin to the end (new seq); no error.
- **Auto nodes** get the `seq` of the second `ready` intent, so they sort first among opened cards.
- **`view.hintNext`** is computed in every phase (not only `play`); the UI should show the button only in `play`.
- **In `done`** the redaction test skips the "no partner node text" rule because `result.missed` deliberately lists every unopened node of both roles (title and pin only, never text).
- No change to `types.ts` or `session.ts` (session.ts is exactly PLAN 9.1).

# Deviations from PLAN.md (WS2)

- **`TimerLike` and `StorageLike` live in `src/session/socket.ts` and `onlineSession.ts`**, not in `shared/session.ts` (WS1 owns it and it is exactly PLAN 9.1).
- **`wrong` frame added to `S2C`** (PLAN 6 lists it); the client turns it into `Snapshot.lastWrong` (`n` counts per session, from 1). `lastError` is cleared by the next intent sent and by the next `state` frame.
- **Room list = every room where `join` would succeed**, including rooms whose seats are all away (so a phone that lost its storage finds the room after a hub restart). The name shown is the connected seated player, else the first seated one.
- **`leave` frees the seat** (token forgotten), so `rejoin` after `leave` is `bad_token`; the game object is kept and a later joiner inherits that seat. `create` or `join` from a socket that is already in a room leaves it first.
- **`join` of the room the socket already sits in** answers `room_full`.
- **Restore** skips a room when the saved game fails a shape check (`v`, `caseId`, phase, distinct roles, `viewFor` does not throw), in addition to stale `caseId` / `v`; the file is deleted. A saved room needs at least one seat.
- **Abandon sweep kept from express**: a room with no game, or a `done` game, is deleted 10 minutes after both seats are away; a running game lives 24 h.
- **Strict parsing is stricter than express**: unknown keys in any frame or intent give `bad_frame`; names up to 256 chars are accepted on the wire and cut to 16 by the hub.
- **Default guest name** when a name is empty is `Гість` (not in `uk.ts`; hub-side only).
- **`rev`** restarts from 0 when a room is restored from disk; clients must not compare it across hub restarts.
- Online client validates a `state` frame only loosely (`game.v === 1`, phase, seat, arrays): it does not import the case.

# Deviations from PLAN.md (WS3, UI)

- **Header hint button** has the testid `header-hint` (it opens the Notebook tab); `btn-hint` is the "take a hint" button in the Notebook, which asks for confirmation first (`btn-confirm-yes` / `btn-confirm-no`). Two elements with one testid would break strict locators.
- **Case order of nodes**: the view carries no case order, so available nodes are listed in unlock order inside a place.
- **Minutes**: `view` has no `minutesPerMark`; `src/game/format.ts` hardcodes 15 (= `case.json`). The try button of a lock shows the node cost, the wrong-guess line shows 15 min (`wrongCost` is not in the view).
- **`seen`** is sent when a fresh row has been at least 60 % visible for 1.5 s (IntersectionObserver), not 1.5 s after any render.
- **Final phase** has three panes at the top (answers, my cards, notebook) instead of a tab bar; the hint button is hidden outside `play`.
- **Result buttons** (again, to title) are at the end of the scroll, not sticky, to keep the screen readable at 360x640.
- **Solo strip** is shown on every game screen (brief, game, final, result), above the footer, not only above the tab bar; `?solo` starts straight into the game, skipping the Title.
- **Toasts**: only the latest one is kept on screen; errors from `lastError` are shown as toasts too.
- **Extra testids**: `btn-close`, `btn-leave`, `btn-back`, `btn-again`, `btn-to-title`, `btn-solo`, `btn-create`, `btn-join`, `name-input`, `code-input`, `room-<code>`, `keypad-erase`, `suspect-<id>`, `pin-<id>`, `unpin-<id>`, `question-<q>`, `final-pane-<id>`, `lock-wrong`, `code-display`, `stars`, `result-score`, `result-title`, `ans-<q>`, `connecting-screen`.
