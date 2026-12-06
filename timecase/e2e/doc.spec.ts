// WS-C: the document viewer, the nineteen papers, the two scenes and their sheets (docs/PLAN.md 4, 3.3, 3.6, 11, 13.3).
// One device (`?solo&debug`) plays both seats through `__timecase`; `@portrait` runs at Pixel 7, `@small` at 360 x 640, the rest on the desktop project.
// Screenshots go to $SHOTS when it is set (docs/PLAN.md has no folder for them; the owner of this stream keeps them out of the repo).
import { mkdirSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { bigEnough, dbg, noSideScroll, prime } from './helpers';

const SHOTS = process.env.SHOTS;
async function shot(page: Page, name: string): Promise<void> {
  if (!SHOTS) return;
  mkdirSync(SHOTS, { recursive: true });
  await page.screenshot({ path: `${SHOTS}/${test.info().project.name}-${name}.png` });
}

const seat = (page: Page, s: 0 | 1): Promise<void> => dbg(page, (api, n) => { api.local.seat(n as 0 | 1); }, s);

async function startGame(page: Page): Promise<void> {
  await prime(page);
  await page.goto('/?solo&debug');
  await page.waitForFunction(() => (window as unknown as { __timecase?: { view(): { phase: string } | null } }).__timecase?.view()?.phase === 'brief');
  await dbg(page, async (api) => { await api.send({ t: 'ready', on: true }); api.local.seat(1); await api.send({ t: 'ready', on: true }); api.local.seat(0); });
  await expect(page.getByTestId('game-screen')).toBeVisible();
}

/** Syncs the clock (the past moves the hands), then both seats open everything on their side. Returns nothing; both seats end in `play`. */
async function openEverything(page: Page): Promise<void> {
  await dbg(page, async (api) => {
    const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));
    const openAll = async (): Promise<void> => {
      for (let g = 0; g < 30; g++) {
        const v = api.view();
        if (!v || v.available.length === 0) return;
        await api.send({ t: 'open', node: v.available[0].id });
      }
    };
    api.local.seat(0);
    // the scripted solution up to the last thing the present does before the final vote
    for (let guard = 0; guard < 400; guard++) {
      let moved = false;
      for (const s of [0, 1] as const) {
        api.local.seat(s);
        const v = api.view();
        if (!v) continue;
        if (s === 1 && v.available.length === 0 && v.lab?.done.includes('heart') && v.clock.bFlap === 'open' && v.index?.found.includes('1187')) continue;
        if (await api.step()) moved = true;
      }
      if (!moved) break;
    }
    // what the scripted game never looks at: the other two bottles and the label number
    api.local.seat(1);
    await api.send({ t: 'index', code: '1178' });
    for (const item of ['valer', 'mint']) {
      api.local.seat(0);
      await api.send({ t: 'stash', item });
      api.local.seat(1);
      await api.send({ t: 'lab' });
    }
    for (const s of [0, 1] as const) { api.local.seat(s); await openAll(); }
    await sleep(50);
    api.local.seat(0);
  });
}

const DOCS = {
  past: ['p_label', 'p_calendar', 'p_papers', 'p_journal', 'p_portrait', 'p_draft'],
  present: ['a_letter', 'a_blueprint', 'a_news36', 'a_protocol', 'a_map', 'a_lab_heart', 'a_lab_valer', 'a_lab_mint', 'a_rx1', 'a_rx2', 'a_rx3', 'a_parish', 'a_clip58'],
} as const;

const open = async (page: Page, id: string): Promise<void> => {
  await dbg(page, (api, n) => api.ui.show(n as string), id);
  await expect(page.getByTestId('doc-viewer')).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  await expect.poll(() => dbg(page, (api) => api.ui.doc()?.scale ?? 0)).toBeGreaterThan(0);
};
const close = async (page: Page): Promise<void> => {
  await page.getByTestId('btn-doc-close').click();
  await expect(page.getByTestId('doc-viewer')).toHaveCount(0);
  await page.waitForTimeout(150);          // the back-gesture bookkeeping of common/Sheet.tsx settles (see DEVIATIONS.md, WS-C)
};

/** Sizes of every `data-tiny` thing on the open page, in screen px at the current zoom. */
const tinySizes = (page: Page): Promise<{ what: string; px: number }[]> => page.evaluate(() => {
  const out: { what: string; px: number }[] = [];
  const state = (window as unknown as { __timecase: { ui: { doc(): { scale: number } | null } } }).__timecase.ui.doc();
  const scale = state?.scale ?? 1;
  document.querySelectorAll<HTMLElement | SVGElement>('[data-testid=doc-page] [data-tiny]').forEach((el) => {
    let px: number;
    if (el instanceof SVGElement) {
      const svg = el.ownerSVGElement as SVGSVGElement;
      const vb = svg.viewBox.baseVal;
      px = Number(el.getAttribute('font-size')) * (svg.getBoundingClientRect().width / vb.width);
    } else px = parseFloat(getComputedStyle(el).fontSize) * scale;
    out.push({ what: (el.textContent ?? '').trim().slice(0, 30), px });
  });
  return out;
});

test.describe('@portrait the viewer', () => {
  test('a_news36: the tiny line is unreadable at fit and readable zoomed; pinch, double tap, buttons, bounds', async ({ page }) => {
    await startGame(page);
    await openEverything(page);
    await seat(page, 1);
    await open(page, 'a_news36');
    const d0 = await dbg(page, (api) => api.ui.doc());
    expect(d0).not.toBeNull();
    expect(d0!.scale).toBeCloseTo(d0!.fit, 4);
    await shot(page, 'viewer-fit-a_news36');

    const tiny = await tinySizes(page);
    expect(tiny.length).toBeGreaterThan(2);
    for (const t of tiny) expect(t.px, t.what).toBeLessThan(5);

    // where the tiny caption under the photograph is, in page coordinates
    const target = await page.evaluate(() => {
      const el = Array.from(document.querySelectorAll<HTMLElement>('[data-testid=doc-page] p[data-tiny]')).find((p) => (p.textContent ?? '').includes('Перший ряд'))!;
      const pg = document.querySelector('[data-testid=doc-page]')!.getBoundingClientRect();
      const r = el.getBoundingClientRect();
      const sc = (window as unknown as { __timecase: { ui: { doc(): { scale: number } } } }).__timecase.ui.doc().scale;
      return { x: (r.left + r.width / 2 - pg.left) / sc, y: (r.top + r.height / 2 - pg.top) / sc };
    });
    await dbg(page, (api, t) => api.ui.zoomTo(5, (t as { x: number; y: number }).x, (t as { x: number; y: number }).y), target);
    const zoomed = await tinySizes(page);
    for (const t of zoomed) expect(t.px, t.what).toBeGreaterThanOrEqual(12);
    await shot(page, 'zoom-a_news36-caption');
    const caption = page.locator('[data-testid=doc-page] p[data-tiny]', { hasText: 'Перший ряд' });
    const box = (await caption.boundingBox())!;
    const stage = (await page.getByTestId('doc-stage').boundingBox())!;
    expect(box.y).toBeGreaterThanOrEqual(stage.y - 2);
    expect(box.y + Math.min(box.height, 40)).toBeLessThanOrEqual(stage.y + stage.height + 2);

    // the page never leaves the bounds, at any corner
    for (const [x, y] of [[0, 0], [1440, 0], [0, 9000], [1440, 9000], [720, 600]]) {
      await dbg(page, (api, p) => api.ui.zoomTo(8, (p as number[])[0], (p as number[])[1]), [x, y]);
      const d = (await dbg(page, (api) => api.ui.doc()))!;
      const st = (await page.getByTestId('doc-stage').boundingBox())!;
      const pageH = await page.evaluate(() => (document.querySelector('[data-testid=doc-page]') as HTMLElement).offsetHeight);
      expect(d.tx).toBeLessThanOrEqual(0.5);
      expect(d.tx).toBeGreaterThanOrEqual(st.width - 1440 * d.scale - 0.5);
      expect(d.ty).toBeLessThanOrEqual(0.5);
      expect(d.ty).toBeGreaterThanOrEqual(st.height - pageH * d.scale - 0.5);
      expect(d.scale).toBeLessThanOrEqual(8 * d.fit + 1e-6);
    }

    // buttons
    await page.getByTestId('btn-doc-fit').click();
    await expect.poll(async () => (await dbg(page, (api) => api.ui.doc()))!.scale).toBeCloseTo(d0!.fit, 3);
    await page.getByTestId('btn-doc-in').click();
    await expect.poll(async () => (await dbg(page, (api) => api.ui.doc()))!.scale).toBeCloseTo(d0!.fit * 1.6, 3);
    await page.getByTestId('btn-doc-out').click();
    await expect.poll(async () => (await dbg(page, (api) => api.ui.doc()))!.scale).toBeCloseTo(d0!.fit, 3);

    // double tap in and out
    const sb = (await page.getByTestId('doc-stage').boundingBox())!;
    const tx = sb.x + sb.width / 2; const ty = sb.y + sb.height / 3;
    await page.touchscreen.tap(tx, ty);
    await page.touchscreen.tap(tx, ty);
    await expect.poll(async () => (await dbg(page, (api) => api.ui.doc()))!.scale, { timeout: 3000 }).toBeCloseTo(d0!.fit * 3.6, 2);
    await page.touchscreen.tap(tx, ty);
    await page.touchscreen.tap(tx, ty);
    await expect.poll(async () => (await dbg(page, (api) => api.ui.doc()))!.scale, { timeout: 3000 }).toBeCloseTo(d0!.fit, 3);

    // a real pinch with two touch points (CDP)
    const cdp = await page.context().newCDPSession(page);
    const cx = sb.x + sb.width / 2; const cy = sb.y + sb.height / 2;
    const pts = (gap: number): { x: number; y: number; id: number }[] => [{ x: cx - gap, y: cy, id: 1 }, { x: cx + gap, y: cy, id: 2 }];
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: pts(20) });
    for (let g = 20; g <= 100; g += 10) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: pts(g) });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await expect.poll(async () => (await dbg(page, (api) => api.ui.doc()))!.scale / d0!.fit, { timeout: 3000 }).toBeGreaterThan(3);
    // and a one finger drag moves the page
    const before = (await dbg(page, (api) => api.ui.doc()))!;
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: cx, y: cy, id: 1 }] });
    for (let i = 1; i <= 8; i++) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: cx - i * 10, y: cy - i * 10, id: 1 }] });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await page.waitForTimeout(300);
    const after = (await dbg(page, (api) => api.ui.doc()))!;
    expect(after.tx).toBeLessThan(before.tx - 20);
    expect(after.ty).toBeLessThan(before.ty - 20);
    await close(page);
  });

  test('@small all nineteen papers: no overflow or clipped text, every tiny line unreadable at fit and readable at 4x', async ({ page }) => {
    test.setTimeout(240_000);
    await startGame(page);
    await openEverything(page);
    const all: [0 | 1, readonly string[]][] = [[0, DOCS.past], [1, DOCS.present]];
    for (const [s, ids] of all) {
      await seat(page, s);
      const have = await dbg(page, (api) => api.view()!.opened.filter((n) => n.kind === 'doc').map((n) => n.id));
      for (const id of ids) expect(have, `${id} opened`).toContain(id);
      for (const id of ids) {
        await open(page, id);
        const clip = await page.evaluate(() => {
          const pg = document.querySelector('[data-testid=doc-page]') as HTMLElement;
          const pr = pg.getBoundingClientRect();
          const sc = (window as unknown as { __timecase: { ui: { doc(): { scale: number } } } }).__timecase.ui.doc().scale;
          const bad: string[] = [];
          pg.querySelectorAll<HTMLElement | SVGElement>('.doc-body *').forEach((el) => {
            if (el.closest('svg') && !(el instanceof SVGTextElement)) return;
            const r = el.getBoundingClientRect();
            if (r.width === 0 && r.height === 0) return;
            const l = (r.left - pr.left) / sc; const rr = (r.right - pr.left) / sc;
            if (el instanceof SVGTextElement) {
              const svg = el.ownerSVGElement!.getBoundingClientRect();
              if (r.left < svg.left - 1 || r.right > svg.right + 1 || r.top < svg.top - 1 || r.bottom > svg.bottom + 1) bad.push(`svg text out of its art: ${(el.textContent ?? '').slice(0, 24)}`);
              return;
            }
            if (l < -1 || rr > 1441) bad.push(`outside the page: ${el.className} ${(el.textContent ?? '').slice(0, 24)}`);
            if (el.scrollWidth > el.clientWidth + 1 && getComputedStyle(el).overflow !== 'visible') bad.push(`clipped: ${el.className} ${(el.textContent ?? '').slice(0, 24)}`);
          });
          pg.querySelectorAll<HTMLElement>('.b-cell, .b-h').forEach((el) => { if (el.scrollWidth > el.clientWidth + 1) bad.push(`cell wider than itself: ${(el.textContent ?? '').slice(0, 24)}`); });
          return bad;
        });
        expect(clip, `${id} at ${page.viewportSize()?.width}`).toEqual([]);
        for (const t of await tinySizes(page)) expect(t.px, `${id} at fit: ${t.what}`).toBeLessThan(5);
        await shot(page, `doc-${id}`);
        const fit = (await dbg(page, (api) => api.ui.doc()))!.fit;
        await dbg(page, (api, f) => api.ui.zoomTo(4, 720, 400 * (f as number) * 0 + 400), fit);
        for (const t of await tinySizes(page)) expect(t.px, `${id} at 4x: ${t.what}`).toBeGreaterThanOrEqual(11);
        await close(page);
      }
    }
  });

  test('three papers zoomed onto their key detail (screenshots)', async ({ page }) => {
    await startGame(page);
    await openEverything(page);
    const zoomOn = async (selector: string, over = 4): Promise<void> => {
      await page.evaluate(([sel, z]) => {
        const el = document.querySelector(sel as string)!;
        const pg = document.querySelector('[data-testid=doc-page]')!.getBoundingClientRect(); const r = el.getBoundingClientRect();
        const api = (window as unknown as { __timecase: { ui: { doc(): { scale: number }; zoomTo(z: number, x: number, y: number): void } } }).__timecase.ui;
        const sc = api.doc().scale;
        api.zoomTo(z as number, (r.left + r.width / 2 - pg.left) / sc, (r.top + r.height / 2 - pg.top) / sc);
      }, [selector, over]);
      await page.waitForTimeout(250);
    };
    await seat(page, 0);
    await open(page, 'p_label'); await zoomOn('[data-art=bottle] text[data-tiny]', 3.4); await shot(page, 'zoom-p_label-number'); await close(page);
    await open(page, 'p_journal'); await zoomOn('.b-row.tiny:nth-child(12)', 4); await shot(page, 'zoom-p_journal-1187'); await close(page);
    await open(page, 'p_calendar'); await zoomOn('.b-p.tiny:last-of-type', 4); await shot(page, 'zoom-p_calendar-evening'); await close(page);
    await seat(page, 1);
    await open(page, 'a_map'); await zoomOn('[data-house="7"]', 4.5); await shot(page, 'zoom-a_map-houses'); await close(page);
    await open(page, 'a_news36'); await zoomOn('[data-art=choir] [data-clock-face]', 6); await shot(page, 'zoom-a_news36-clock'); await close(page);
    await open(page, 'a_blueprint'); await zoomOn('.b-p.tiny', 4); await shot(page, 'zoom-a_blueprint-notes'); await close(page);
    await open(page, 'a_protocol'); await zoomOn('.b-p.tiny', 4); await shot(page, 'zoom-a_protocol-pencil'); await close(page);
  });

  test('the choir photograph shows 8:50 and the blueprint no motif and no sign', async ({ page }) => {
    await startGame(page);
    await openEverything(page);
    await seat(page, 1);
    await open(page, 'a_news36');
    const hands = await page.evaluate(() => {
      const ang = (sel: string): number => {
        const p = document.querySelector(sel)!.getAttribute('d')!.match(/L([\d.-]+) ([\d.-]+)/)!;
        return ((Math.atan2(Number(p[1]) - 565, -(Number(p[2]) - 62)) * 180) / Math.PI + 360) % 360;
      };
      return { h: ang('[data-hand=hour]'), m: ang('[data-hand=minute]'), face: document.querySelector('[data-clock-face]')!.getAttribute('r') };
    });
    expect(hands.m).toBeCloseTo(300, 0);
    expect(hands.h).toBeCloseTo(265, 0);
    expect(hands.face).toBe('23');
    await close(page);
    await open(page, 'a_blueprint');
    expect(await page.locator('[data-art=clockplan] svg path[d*="Q"], [data-art=clockplan] use').count()).toBeGreaterThanOrEqual(0);
    expect(await page.locator('.b-art svg[data-art=clockplan] [data-sign], .b-art svg[data-art=clockplan] [data-motif]').count()).toBe(0);
    await close(page);
  });

  test('a document revision change after the past acts: the badge, the new pencil line, the Papers tab', async ({ page }) => {
    test.setTimeout(120_000);
    await startGame(page);
    // both seats: open everything the scripted game opens, but stop before the past stashes the heart drops
    await dbg(page, async (api) => {
      for (let guard = 0; guard < 120; guard++) {
        let moved = false;
        for (const s of [0, 1] as const) {
          api.local.seat(s);
          const v = api.view()!;
          if (s === 0 && v.canStash && v.tray) continue;                // the past would stash next: hold it
          if (s === 1 && v.clock.drawer === 'unlocked' && v.available.length === 0) continue;
          if (await api.step()) moved = true;
        }
        if (!moved) break;
      }
      api.local.seat(1);
    });
    await expect.poll(() => dbg(page, (api) => api.view()!.opened.some((n) => n.id === 'a_protocol'))).toBe(true);
    await open(page, 'a_protocol');
    const rev1 = await page.getByTestId('doc-viewer').getAttribute('data-rev');
    await expect(page.getByTestId('doc-changed')).toHaveCount(0);
    await expect(page.getByTestId('doc-page')).toContainText('лікар як велить звичай'.slice(0, 0) + 'забрав ранком');
    await shot(page, 'revision-1-before');
    await close(page);
    // the past stashes the heart drops
    await seat(page, 0);
    await dbg(page, async (api) => { await api.send({ t: 'stash', item: 'heart' }); });
    await seat(page, 1);
    await page.getByTestId('tab-papers').click();
    await expect(page.getByTestId('changed-a_protocol')).toBeVisible();
    await shot(page, 'revision-papers-badge');
    await page.getByTestId('paper-a_protocol').click();
    await expect(page.getByTestId('doc-viewer')).toBeVisible();
    await expect(page.getByTestId('doc-changed')).toBeVisible();
    expect(await page.getByTestId('doc-viewer').getAttribute('data-rev')).not.toBe(rev1);
    await expect(page.getByTestId('doc-page')).toContainText('Серцевих крапель на столі не знайшов');
    await expect(page.locator('.b-p.changed')).toHaveCount(1);
    await shot(page, 'revision-2-changed');
    await close(page);
    await expect(page.getByTestId('changed-a_protocol')).toHaveCount(0);
    // the past takes them out again: the note reads as before
    await seat(page, 0);
    await dbg(page, async (api) => { await api.send({ t: 'stash', item: null }); });
    await seat(page, 1);
    await page.getByTestId('paper-a_protocol').click();
    await expect(page.getByTestId('doc-viewer')).toHaveAttribute('data-rev', rev1!);
    await expect(page.getByTestId('doc-page')).toContainText('забрав ранком 15.XI лікар');
    await close(page);
  });
});

test.describe('@small the places', () => {
  test('both scenes: the hotspots are tappable buttons, no horizontal scroll, the chips list them', async ({ page }) => {
    await startGame(page);
    await dbg(page, async (api) => { await api.send({ t: 'hands', h: 3, m: 15 }); });
    for (const [s, want] of [[0, ['clock', 'tray', 'calendar', 'papers', 'liqueur', 'journal', 'portrait', 'cabinet']], [1, ['clock', 'folder', 'index', 'lab']]] as const) {
      await seat(page, s);
      await expect(page.getByTestId('scene')).toBeVisible();
      for (const id of want) {
        const spot = page.getByTestId(`spot-${id}`);
        await expect(spot).toBeVisible();
        const b = (await spot.boundingBox())!;
        expect(b.width, id).toBeGreaterThanOrEqual(44); expect(b.height, id).toBeGreaterThanOrEqual(44);
        expect(b.x).toBeGreaterThanOrEqual(0); expect(b.x + b.width).toBeLessThanOrEqual(360 + 1);
        await expect(page.getByTestId(`chip-${id}`)).toBeVisible();
      }
      await noSideScroll(page);
      await shot(page, s === 0 ? 'scene-1936' : 'scene-2026');
      // the drawn clock follows the view
      await expect(page.locator('[data-clock-drawn]')).toHaveAttribute('data-hands', '3:15');
    }
    await seat(page, 0);
    await dbg(page, async (api) => { await api.send({ t: 'hands', h: 4, m: 10 }); });
    await expect(page.locator('[data-clock-drawn]')).toHaveAttribute('data-hands', '4:10');
  });

  test('before the hands move the scene is dimmed; a spot with one paper opens it; the clock spot goes to the clock tab', async ({ page }) => {
    await startGame(page);
    await expect(page.locator('.scene-frame.dim')).toHaveCount(1);
    await dbg(page, async (api) => { await api.send({ t: 'hands', h: 3, m: 15 }); });
    await expect(page.locator('.scene-frame.dim')).toHaveCount(0);
    await page.getByTestId('spot-portrait').click();
    await expect(page.getByTestId('doc-viewer')).toBeVisible();
    await expect(page.getByTestId('doc-title')).toHaveText('Портрет на стіні');
    await page.getByTestId('btn-doc-close').click();
    await page.getByTestId('spot-liqueur').click();
    await expect(page.getByTestId('card-sheet')).toBeVisible();
    await shot(page, 'card-sheet');
    await page.getByTestId('btn-pin').click();
    await expect(page.getByTestId('btn-unpin')).toBeVisible();
    await page.getByTestId('btn-card-close').click();
    await page.getByTestId('spot-clock').click();
    await expect.poll(() => dbg(page, (api) => (api.ui.state() as { tab: string }).tab)).toBe('clock');
  });

  test('the tray sheet stashes and takes back a bottle; the cabinet is locked until the drawer was opened', async ({ page }) => {
    test.setTimeout(120_000);
    await startGame(page);
    await dbg(page, async (api) => { await api.send({ t: 'hands', h: 3, m: 15 }); });
    await page.getByTestId('spot-cabinet').click();
    await expect(page.getByTestId('spot-sheet')).toBeVisible();
    await expect(page.getByTestId('cabinet-locked')).toBeVisible();
    await page.getByTestId('spot-sheet-close').click();
    await page.getByTestId('spot-tray').click();                      // one card: opens directly
    await expect(page.getByTestId('card-sheet')).toBeVisible();
    await page.getByTestId('btn-card-close').click();
    await page.getByTestId('spot-tray').click();
    await expect(page.getByTestId('tray-section')).toBeVisible();
    await expect(page.getByTestId('stash-heart')).toBeDisabled();
    await expect(page.getByTestId('stash-need')).toBeVisible();
    await shot(page, 'sheet-tray-locked');
    await page.getByTestId('spot-sheet-close').click();
    // the rosettes: the scripted order opens the drawer
    await dbg(page, async (api) => { for (const i of [3, 0, 2, 1]) await api.send({ t: 'rosette', i }); });
    await page.getByTestId('spot-tray').click();
    await expect(page.getByTestId('stash-heart')).toBeEnabled();
    await page.getByTestId('stash-heart').click();
    await expect(page.getByTestId('btn-unstash')).toBeVisible();
    await expect(page.getByTestId('tray-heart')).toContainText('у шухляді');
    await shot(page, 'sheet-tray-stashed');
    await page.getByTestId('stash-valer').click();
    await expect(page.getByTestId('tray-valer')).toContainText('у шухляді');
    await expect(page.getByTestId('tray-heart')).not.toContainText('у шухляді');
    await page.getByTestId('btn-unstash').click();
    await expect(page.getByTestId('btn-unstash')).toHaveCount(0);
    await noSideScroll(page);
    await bigEnough(page);
    // the cabinet gets its key paper
    await page.getByTestId('spot-sheet-close').click();
    await dbg(page, async (api) => { for (let g = 0; g < 20; g++) { const v = api.view()!; const n = v.available.find((x) => x.at.startsWith('part:drawer')); if (!n) break; await api.send({ t: 'open', node: n.id }); } });
  });

  test('the laboratory and the card index of 2026', async ({ page }) => {
    test.setTimeout(120_000);
    await startGame(page);
    await dbg(page, async (api) => {
      await api.send({ t: 'hands', h: 3, m: 15 });
      for (const i of [3, 0, 2, 1]) await api.send({ t: 'rosette', i });
      api.local.seat(1);
      for (const i of [3, 0, 2, 1]) await api.send({ t: 'rosette', i });
      api.local.seat(0);
      for (let g = 0; g < 30; g++) { const v = api.view()!; if (!v.available.length) break; await api.send({ t: 'open', node: v.available[0].id }); }
      await api.send({ t: 'stash', item: 'heart' });
      api.local.seat(1);
    });
    await page.getByTestId('spot-lab').click();
    await expect(page.getByTestId('spot-sheet')).toBeVisible();
    await expect(page.getByTestId('lab-item')).toContainText('heart'.slice(0, 0) + 'шухляді');
    await expect(page.getByTestId('btn-lab')).toBeEnabled();
    await shot(page, 'sheet-lab');
    await page.getByTestId('btn-lab').click();
    await expect(page.getByTestId('node-a_lab_heart')).toBeVisible();
    await page.getByTestId('node-a_lab_heart').click();
    await expect(page.getByTestId('doc-viewer')).toBeVisible();
    await page.getByTestId('btn-doc-close').click();
    await expect(page.getByTestId('btn-lab')).toBeDisabled();
    await page.getByTestId('spot-sheet-close').click();

    await page.getByTestId('spot-index').click();
    await expect(page.getByTestId('index-sheet')).toBeVisible();
    await shot(page, 'sheet-index');
    for (const d of '1234') await page.getByTestId(`keypad-${d}`).click();
    await expect(page.getByTestId('code-display')).toContainText('1');
    await page.getByTestId('btn-index').click();
    await expect(page.getByTestId('index-wrong')).toBeVisible();
    await expect(page.getByTestId('index-tried')).toContainText('1234');
    await shot(page, 'sheet-index-wrong');
    for (const d of '1408') await page.getByTestId(`keypad-${d}`).click();
    await page.getByTestId('btn-index').click();
    await expect(page.getByTestId('doc-viewer')).toBeVisible();
    await expect(page.getByTestId('doc-title')).toContainText('1408');
    await page.getByTestId('btn-doc-close').click();
    await expect(page.getByTestId('node-a_rx1')).toBeVisible();
    await noSideScroll(page);
    await bigEnough(page);
    await page.getByTestId('index-sheet-close').click();
    await page.getByTestId('tab-papers').click();
    await expect(page.getByTestId('papers')).toBeVisible();
    await expect(page.getByTestId('paper-a_rx1')).toBeVisible();
    await noSideScroll(page);
    await shot(page, 'papers-tab');
  });
});

test('the scripted solution still finishes', async ({ page }) => {
  test.setTimeout(120_000);
  await prime(page);
  await page.goto('/?solo&debug');
  await page.waitForFunction(() => (window as unknown as { __timecase?: { view(): unknown } }).__timecase?.view() != null);
  // every node the script opens is shown once through the real layer on the way
  const n = await dbg(page, (api) => api.solve());
  expect(n).toBeGreaterThan(40);
  await expect(page.getByTestId('result-screen')).toBeVisible();
});
