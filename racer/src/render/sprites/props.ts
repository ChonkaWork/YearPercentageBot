// Roadside props. Every painter works in metres, y up, origin at the base centre of the prop.
import { shade } from '../colors';
import type { Theme } from '../themes';
import { type Ctx2D, ell, glow, hash2, line, ngon, poly, rect } from './draw';

export interface PropDef {
  id: string;
  w: number;
  h: number;
  /** variant 1 is the "off" phase of a blinking prop. */
  paint: (c: Ctx2D, th: Theme, variant: number) => void;
  blink?: boolean;
}

function tier(c: Ctx2D, y: number, hw: number, h: number, a: string, b: string): void {
  poly(c, a, [-hw, y, hw, y, 0, y + h]);
  poly(c, b, [0, y + h, hw, y, 0.1, y]);
}

function post(c: Ctx2D, body: string, band: string, top: string): void {
  rect(c, body, -0.22, 0, 0.44, 1.3);
  rect(c, band, -0.22, 0.8, 0.44, 0.28);
  rect(c, top, -0.22, 1.1, 0.44, 0.2);
  ell(c, 'rgba(0,0,0,0.25)', 0, 0.02, 0.45, 0.1);
}

function archShape(c: Ctx2D, th: Theme, base: string, lit: string, dark: string): void {
  void th;
  c.fillStyle = base;
  c.beginPath();
  c.moveTo(-12, 0);
  c.lineTo(-11, 5);
  c.lineTo(-9, 10);
  c.lineTo(-5, 13.6);
  c.lineTo(0, 14.8);
  c.lineTo(5, 13.2);
  c.lineTo(9.4, 9.6);
  c.lineTo(11.2, 4.6);
  c.lineTo(12, 0);
  c.lineTo(7.6, 0);
  c.lineTo(7.4, 4.5);
  c.lineTo(5.6, 8.6);
  c.lineTo(2.6, 10.6);
  c.lineTo(-2.4, 10.8);
  c.lineTo(-5.6, 8.8);
  c.lineTo(-7.4, 4.2);
  c.lineTo(-7.6, 0);
  c.closePath();
  c.fill();
  poly(c, lit, [-12, 0, -11, 5, -9, 10, -7.6, 11.6, -7.4, 4.2, -7.6, 0]);
  poly(c, lit, [-9, 10, -5, 13.6, 0, 14.8, -1, 11.6, -5.6, 8.8, -7.4, 4.2]);
  poly(c, dark, [12, 0, 11.2, 4.6, 9.4, 9.6, 7.4, 4.5, 7.6, 0]);
  poly(c, dark, [5, 13.2, 9.4, 9.6, 5.6, 8.6, 2.6, 10.6]);
}

const DEFS: PropDef[] = [
  // ---------------------------------------------------------------- Saltglass
  {
    id: 'sg_palm', w: 8, h: 10,
    paint(c) {
      poly(c, '#7a5238', [-0.34, 0, 0.34, 0, 0.26, 3, 0.55, 6, 0.9, 8.3, 0.4, 8.5, 0.05, 6, -0.14, 3]);
      poly(c, '#9a6b47', [0.05, 0, 0.34, 0, 0.26, 3, 0.55, 6, 0.9, 8.3, 0.7, 8.4, 0.35, 6, 0.12, 3]);
      for (let k = 0; k < 4; k++) rect(c, '#5d3d29', 0.12 + k * 0.1, 1.2 + k * 1.7, 0.3, 0.07);
      c.save();
      c.translate(0.65, 8.3);
      const ang = [0.25, 0.75, 1.3, 1.85, 2.45, 3.0, -0.35, 3.5];
      for (let i = 0; i < ang.length; i++) {
        c.save();
        c.rotate(ang[i]);
        const L = 3.6 + (i % 3) * 0.3;
        poly(c, i % 2 ? '#1c8a68' : '#26a77e', [0, 0.1, L * 0.45, 0.85, L, -0.9, L * 0.55, 0, 0, -0.1]);
        poly(c, '#12694f', [0, -0.05, L * 0.55, 0, L, -0.9, L * 0.4, -0.35]);
        c.restore();
      }
      ell(c, '#5a3a22', -0.15, -0.35, 0.28, 0.28);
      ell(c, '#6b4529', 0.3, -0.4, 0.26, 0.26);
      c.restore();
    },
  },
  {
    id: 'sg_hut', w: 6, h: 4.2,
    paint(c, th) {
      rect(c, '#f4f1ea', -2, 0, 4, 2.4);
      for (let i = 0; i < 8; i += 2) rect(c, th.accent, -2 + i * 0.5, 0, 0.5, 2.4);
      rect(c, 'rgba(10,20,40,0.18)', 1, 0, 1, 2.4);
      poly(c, '#ff6f61', [-2.7, 2.4, 0, 4.1, 2.7, 2.4]);
      poly(c, '#d9524a', [0, 4.1, 2.7, 2.4, 0.2, 2.4]);
      rect(c, '#3a3350', -0.45, 0, 0.9, 1.5);
      rect(c, '#ffe9a8', 1.0, 1.1, 0.7, 0.7);
      ell(c, 'rgba(0,0,0,0.2)', 0, 0.02, 2.8, 0.2);
    },
  },
  {
    id: 'sg_umbrella', w: 4, h: 3,
    paint(c) {
      rect(c, '#d9d2c0', -0.05, 0, 0.1, 2.5);
      poly(c, '#ff6f61', [-1.7, 2.25, -0.6, 2.85, 0, 2.95, 0, 2.25]);
      poly(c, '#fff1e0', [0, 2.25, 0, 2.95, 0.6, 2.85, 1.7, 2.25]);
      poly(c, '#2ec4b6', [-0.6, 2.85, 0, 2.95, 0.6, 2.85, 0.5, 2.25, -0.5, 2.25]);
      ell(c, '#f2d9a0', 1.2, 0.12, 0.8, 0.14);
    },
  },
  {
    id: 'sg_dune', w: 16, h: 3.8,
    paint(c) {
      poly(c, '#efdfae', [-8, 0, -6, 1.1, -3, 2.6, 0.5, 3.5, 3.5, 2.5, 6, 1, 8, 0]);
      poly(c, '#d6c188', [0.5, 3.5, 3.5, 2.5, 6, 1, 8, 0, 1.5, 0]);
      for (let i = 0; i < 3; i++) poly(c, '#6a9a52', [-3 + i * 0.22, 2.6, -3.4 + i * 0.5, 3.6, -2.7 + i * 0.22, 2.6]);
    },
  },
  {
    id: 'sg_buoy', w: 2.4, h: 2.8,
    paint(c) {
      ell(c, 'rgba(255,255,255,0.25)', 0, 0.08, 1.1, 0.2);
      poly(c, '#e8453c', [-0.55, 0.15, 0.55, 0.15, 0.4, 1.0, -0.4, 1.0]);
      poly(c, '#fff6ea', [-0.4, 1.0, 0.4, 1.0, 0.3, 1.5, -0.3, 1.5]);
      poly(c, '#e8453c', [-0.3, 1.5, 0.3, 1.5, 0, 2.1]);
      rect(c, '#3a3350', -0.05, 2.0, 0.1, 0.4);
      glow(c, '#fff3a0', 0, 2.5, 0.5, 0.35, 4, 0.7);
    },
  },
  {
    id: 'sg_mast', w: 6, h: 13,
    paint(c) {
      poly(c, '#27324f', [-2.4, 0.9, 2.4, 0.9, 1.6, 0.1, -1.7, 0.1]);
      poly(c, '#ff6f61', [-2.4, 0.9, 2.4, 0.9, 2.3, 1.1, -2.3, 1.1]);
      rect(c, '#e8e1d0', -0.06, 1, 0.12, 11.6);
      poly(c, '#fff4dc', [0.2, 2, 0.2, 11, 2.7, 2]);
      poly(c, '#e9dcc0', [0.2, 11, 2.7, 2, 0.8, 2]);
      poly(c, '#ffd2b0', [-0.2, 1.8, -0.2, 8.6, -2.3, 1.8]);
      poly(c, '#2ec4b6', [-0.2, 3, -0.2, 3.9, -1.5, 3.3]);
      poly(c, '#ff6f61', [0, 12.6, 1.2, 12.3, 0, 12]);
    },
  },
  { id: 'sg_post', w: 1.2, h: 1.4, paint(c, th) { post(c, '#f4f1ea', th.accent, '#fff3a0'); } },
  {
    id: 'sg_lighthouse', w: 7, h: 24,
    paint(c) {
      poly(c, '#7d7b86', [-3, 0, -1.8, 0.9, 1.8, 0.9, 3, 0, 3.5, 0]);
      poly(c, '#f4f1ea', [-2, 0.8, 2, 0.8, 1.2, 16, -1.2, 16]);
      for (let i = 0; i < 4; i++) {
        const y0 = 2 + i * 3.6;
        const y1 = y0 + 1.8;
        const w0 = 2 - (y0 / 16) * 0.8;
        const w1 = 2 - (y1 / 16) * 0.8;
        poly(c, '#e8453c', [-w0, y0, w0, y0, w1, y1, -w1, y1]);
      }
      poly(c, 'rgba(20,20,60,0.22)', [0.4, 0.8, 2, 0.8, 1.2, 16, 0.4, 16]);
      rect(c, '#2a2d3a', -1.9, 16, 3.8, 0.45);
      rect(c, '#ffe9a8', -0.95, 16.45, 1.9, 2.4);
      glow(c, '#fff0b0', 0, 17.6, 3, 2.4, 5, 0.6);
      rect(c, '#2a2d3a', -0.95, 16.45, 0.12, 2.4);
      rect(c, '#2a2d3a', 0.83, 16.45, 0.12, 2.4);
      poly(c, '#e8453c', [-1.3, 18.85, 0, 21, 1.3, 18.85]);
      rect(c, '#2a2d3a', -0.04, 21, 0.08, 1.3);
    },
  },

  // ---------------------------------------------------------------- Pinewake
  {
    id: 'pw_pine_a', w: 5.2, h: 15,
    paint(c) {
      rect(c, '#4a3328', -0.25, 0, 0.5, 2);
      for (let i = 0; i < 6; i++) {
        const y = 1.6 + i * 2.1;
        const hw = 2.5 - i * 0.38;
        tier(c, y, hw, 3.4 - i * 0.12, i % 2 ? '#35603f' : '#2d5636', '#244a30');
      }
    },
  },
  {
    id: 'pw_pine_b', w: 8, h: 11,
    paint(c) {
      rect(c, '#4a3328', -0.3, 0, 0.6, 3);
      ngon(c, '#2f5c3e', 0, 4.4, 3.4, 2.4, 7, 0.3);
      ngon(c, '#3d7048', -0.9, 6.4, 2.6, 2.0, 7, 0.1);
      ngon(c, '#4d8450', 0.5, 8.2, 2.1, 1.7, 6, 0.2);
      poly(c, '#244a30', [0, 2.0, 3.2, 3.8, 2.4, 5.6, 0.2, 4.4]);
    },
  },
  {
    id: 'pw_logs', w: 4.6, h: 2.2,
    paint(c) {
      rect(c, '#6e4a30', -2, 0, 4, 1.7);
      for (let r = 0; r < 3; r++) for (let k = 0; k < 4 - r; k++) {
        const x = -1.5 + k * 0.95 + r * 0.48;
        ell(c, '#d9b27a', x, 0.45 + r * 0.7, 0.45, 0.4);
        ell(c, '#a67c4a', x, 0.45 + r * 0.7, 0.24, 0.21);
      }
    },
  },
  {
    id: 'pw_cabin', w: 7, h: 5.6,
    paint(c, th) {
      rect(c, '#8a5a38', -2.6, 0, 5.2, 2.7);
      for (let i = 0; i < 5; i++) rect(c, '#6e4528', -2.6, 0.45 + i * 0.5, 5.2, 0.07);
      poly(c, '#4a3a30', [-3.2, 2.6, 0, 5, 3.2, 2.6]);
      poly(c, '#3b2f2a', [0, 5, 3.2, 2.6, 0.3, 2.6]);
      poly(c, '#566b44', [-3.2, 2.6, -2.0, 3.55, -1.4, 2.6]);
      rect(c, '#5a4638', 1.3, 3.4, 0.6, 1.6);
      rect(c, '#4a2f20', -0.4, 0, 0.9, 1.6);
      rect(c, th.accent, -2.0, 1.2, 0.9, 0.8);
      glow(c, th.accent, -1.55, 1.6, 1.1, 0.9, 4, 0.5);
    },
  },
  {
    id: 'pw_fern', w: 5.6, h: 2.8,
    paint(c) {
      poly(c, '#7b8580', [-2, 0, -1.6, 1.0, -0.4, 1.4, 0.4, 0.8, 0.8, 0]);
      poly(c, '#97a19b', [-1.6, 1.0, -0.4, 1.4, -0.8, 0.5]);
      poly(c, '#5f6862', [0.4, 0.8, 0.8, 0, -0.2, 0]);
      for (let i = 0; i < 7; i++) {
        c.save();
        c.translate(0.9, 0.05);
        c.rotate(-0.3 + i * 0.5);
        poly(c, i % 2 ? '#5f9a55' : '#4d8748', [0, 0, 0.25, 1.2, 0, 2.4, -0.25, 1.2]);
        c.restore();
      }
    },
  },
  {
    id: 'pw_stump', w: 3, h: 2.2,
    paint(c) {
      poly(c, '#5c4130', [-0.8, 0, -0.55, 1.0, 0.6, 1.0, 0.9, 0, 0.4, 0.2, -0.4, 0.2]);
      ell(c, '#c9a26e', 0, 1.0, 0.58, 0.18);
      ell(c, '#a67c4a', 0, 1.0, 0.3, 0.09);
      rect(c, '#efe6cf', 1.1, 0, 0.14, 0.5);
      ell(c, '#e0553d', 1.17, 0.55, 0.36, 0.24);
      ell(c, '#fff3e0', 1.05, 0.62, 0.06, 0.05);
    },
  },
  { id: 'pw_post', w: 1.2, h: 1.4, paint(c, th) { post(c, '#8a5a38', th.accent, '#6e4528'); } },
  {
    id: 'pw_tower', w: 8, h: 22,
    paint(c, th) {
      for (const s of [-1, 1]) {
        poly(c, '#5a4638', [s * 2.7, 0, s * 2.35, 0, s * 1.15, 14, s * 1.45, 14]);
      }
      for (let i = 0; i < 3; i++) {
        const y = 1 + i * 4.2;
        const hw = 2.5 - (y / 14) * 1.3;
        const hw2 = 2.5 - ((y + 4.2) / 14) * 1.3;
        line(c, '#6e5a48', 0.14, -hw, y, hw2, y + 4.2);
        line(c, '#6e5a48', 0.14, hw, y, -hw2, y + 4.2);
        rect(c, '#6e5a48', -hw, y, hw * 2, 0.12);
      }
      rect(c, '#8a5a38', -2.2, 14, 4.4, 2.6);
      rect(c, th.accent, -1.7, 15, 3.4, 0.9);
      glow(c, th.accent, 0, 15.4, 2.6, 1.2, 4, 0.4);
      poly(c, '#3b2f2a', [-2.8, 16.6, 0, 18.4, 2.8, 16.6]);
      rect(c, '#6e5a48', -2.5, 14, 5, 0.2);
      rect(c, '#2a2d3a', -0.04, 18.4, 0.08, 2.6);
      ell(c, '#ff4a4a', 0, 21, 0.16, 0.16);
    },
  },

  // ---------------------------------------------------------------- Ochre
  {
    id: 'oc_mesa', w: 18, h: 10,
    paint(c) {
      poly(c, '#b8662f', [-9, 0, -7.4, 3, -6.6, 8.6, 6.4, 8.6, 7.2, 3, 9, 0]);
      poly(c, '#d98a4c', [-7.4, 3, -6.6, 8.6, -6.6, 6.4, -7.1, 4.2]);
      const bands = ['#e09a5c', '#c9773c', '#a85a2c', '#d98a4c'];
      for (let i = 0; i < 4; i++) {
        const y0 = 1.2 + i * 1.7;
        const y1 = y0 + 0.9;
        const k0 = 7.4 - y0 * 0.12;
        const k1 = 7.4 - y1 * 0.12;
        poly(c, bands[i], [-k0, y0, k0, y0, k1, y1, -k1, y1]);
      }
      poly(c, '#8f4a22', [3.6, 8.6, 6.4, 8.6, 7.2, 3, 9, 0, 4.4, 0]);
      poly(c, '#e8a56a', [-6.6, 8.6, 6.4, 8.6, 6.1, 9.3, -6.2, 9.3]);
      poly(c, '#a65e2e', [-9, 0, -8, 1.8, -5.4, 1.1, -3, 0]);
      poly(c, '#a65e2e', [9, 0, 8, 1.6, 6, 1.1, 3.4, 0]);
    },
  },
  {
    id: 'oc_cactus_a', w: 4.4, h: 7,
    paint(c) {
      rect(c, '#4a8a5a', -0.55, 0, 1.1, 6.1);
      ell(c, '#4a8a5a', 0, 6.1, 0.55, 0.45);
      rect(c, '#3a7048', 0.12, 0, 0.43, 6.1);
      rect(c, '#6aa874', -0.3, 0.2, 0.1, 5.7);
      rect(c, '#4a8a5a', -1.75, 2.5, 1.3, 0.8);
      rect(c, '#4a8a5a', -1.75, 2.5, 0.75, 2.4);
      ell(c, '#4a8a5a', -1.375, 4.9, 0.375, 0.36);
      rect(c, '#4a8a5a', 0.45, 3.4, 1.3, 0.8);
      rect(c, '#4a8a5a', 1.0, 3.4, 0.75, 2.2);
      ell(c, '#4a8a5a', 1.375, 5.6, 0.375, 0.36);
      rect(c, '#3a7048', 1.4, 3.4, 0.35, 2.2);
      ell(c, '#ff7a9a', 0, 6.55, 0.28, 0.2);
    },
  },
  {
    id: 'oc_cactus_b', w: 4.2, h: 3.6,
    paint(c) {
      const px = [0, -0.5, 0.9, -1.1];
      const py = [1.2, 2.4, 2.3, 2.2];
      for (let i = 0; i < 4; i++) ell(c, i % 2 ? '#6aa874' : '#5a9a5a', px[i], py[i], 0.88, 1.1);
      for (let i = 0; i < 9; i++) ell(c, '#efe6b8', -0.8 + (i % 3) * 0.8, 1.0 + Math.floor(i / 3) * 0.8, 0.05, 0.05);
      ell(c, '#e4572e', -0.5, 3.45, 0.2, 0.2);
      ell(c, '#e4572e', 0.9, 3.35, 0.2, 0.2);
    },
  },
  {
    id: 'oc_pump', w: 6, h: 12,
    paint(c) {
      for (const s of [-1, 1]) poly(c, '#6b6a72', [s * 1.4, 0, s * 1.2, 0, s * 0.18, 8.4, s * 0.3, 8.4]);
      for (let i = 0; i < 3; i++) {
        const y = 0.8 + i * 2.4;
        line(c, '#8a8892', 0.1, -1.2 + y * 0.12, y, 1.2 - (y + 2.4) * 0.12, y + 2.4);
        line(c, '#8a8892', 0.1, 1.2 - y * 0.12, y, -1.2 + (y + 2.4) * 0.12, y + 2.4);
      }
      c.save();
      c.translate(0, 9.3);
      for (let i = 0; i < 12; i++) {
        c.save();
        c.rotate((i / 12) * Math.PI * 2);
        poly(c, i % 2 ? '#efe6d4' : '#cfc4ae', [0.3, -0.18, 2.35, -0.55, 2.35, 0.55, 0.3, 0.18]);
        c.restore();
      }
      ell(c, '#4a4650', 0, 0, 0.3, 0.3);
      c.restore();
      poly(c, '#6b6a72', [0, 9.1, 0, 9.5, -2.9, 9.8, -2.9, 9.0]);
      poly(c, '#e4572e', [-3.9, 8.5, -2.7, 9.0, -2.7, 10.3, -3.9, 10.0]);
    },
  },
  {
    id: 'oc_boulders', w: 6.4, h: 3,
    paint(c) {
      poly(c, '#a8602f', [-3, 0, -2.6, 1.5, -1.2, 2.2, 0.2, 1.8, 0.4, 0]);
      poly(c, '#c47a3c', [-2.6, 1.5, -1.2, 2.2, -1.4, 1.2]);
      poly(c, '#8f4f28', [0.2, 1.8, 0.4, 0, -1.0, 0]);
      poly(c, '#bd7238', [0, 0, 0.4, 1.6, 1.5, 2.0, 2.6, 1.0, 3.0, 0]);
      poly(c, '#8f4f28', [1.5, 2.0, 2.6, 1.0, 3.0, 0, 1.8, 0]);
      poly(c, '#a8602f', [-1.2, 0, -0.6, 0.9, 0.5, 0.95, 0.6, 0]);
    },
  },
  {
    id: 'oc_deadtree', w: 5, h: 6,
    paint(c) {
      poly(c, '#6b4a35', [-0.3, 0, 0.3, 0, 0.18, 3.0, -0.12, 3.0]);
      poly(c, '#6b4a35', [0.1, 2.2, 0.25, 2.5, 1.8, 4.4, 1.6, 4.6]);
      poly(c, '#6b4a35', [-0.1, 3.0, 0.12, 3.0, -1.5, 5.4, -1.8, 5.2]);
      poly(c, '#6b4a35', [0, 3.6, 0.2, 3.7, 0.4, 5.8, 0.2, 5.8]);
      poly(c, '#8a6448', [0.04, 0, 0.3, 0, 0.18, 3.0, 0.1, 3.0]);
      poly(c, '#6b4a35', [1.2, 3.7, 1.35, 3.8, 2.1, 3.5, 2.0, 3.35]);
    },
  },
  {
    id: 'oc_arch', w: 26, h: 16,
    paint(c, th) { archShape(c, th, '#b8662f', '#e09a5c', '#8f4a22'); },
  },
  { id: 'oc_post', w: 1.2, h: 1.4, paint(c, th) { post(c, '#f3e6cf', th.accent, '#f3e6cf'); } },

  // ---------------------------------------------------------------- Neonhaven
  {
    id: 'nh_tower_a', w: 15, h: 40,
    paint(c, th) {
      rect(c, '#1b2040', -6, 0, 12, 34);
      rect(c, '#141832', 2.4, 0, 3.6, 34);
      for (let j = 0; j < 14; j++) for (let i = 0; i < 6; i++) {
        const r = hash2(i * 3 + 1, j * 5 + 2);
        const x = -5.2 + i * 1.65;
        const y = 1.2 + j * 2.3;
        if (r < 0.42) continue;
        rect(c, r > 0.86 ? '#6fe8ff' : r > 0.7 ? '#ff9ad0' : '#ffd98a', x, y, 1.0, 1.1);
      }
      rect(c, th.accent, -6, 34, 12, 0.35);
      rect(c, '#2a2f55', -4, 34.35, 8, 1.2);
      rect(c, '#2a2f55', -0.1, 35.5, 0.2, 3.6);
      ell(c, '#ff4a4a', 0, 39.2, 0.2, 0.2);
      glow(c, th.accent, 0, 34.2, 7, 1.2, 3, 0.3);
    },
  },
  {
    id: 'nh_tower_b', w: 11, h: 30,
    paint(c) {
      rect(c, '#232a52', -4.6, 0, 9.2, 18);
      rect(c, '#1b2042', -3.2, 18, 6.4, 8);
      rect(c, '#171b38', 1.6, 0, 3, 18);
      rect(c, '#33e0ff', -3.2, 18, 0.22, 8);
      rect(c, '#33e0ff', 3.0, 18, 0.22, 8);
      for (let j = 0; j < 11; j++) for (let i = 0; i < 5; i++) {
        const r = hash2(i * 7 + 3, j * 11 + 4);
        if (r < 0.4) continue;
        const wide = j > 7;
        if (wide && (i < 1 || i > 3)) continue;
        rect(c, r > 0.8 ? '#6fe8ff' : '#ffd98a', -4.0 + i * 1.7, 1.0 + j * 2.3, 1.0, 1.1);
      }
      poly(c, '#2a2f55', [-3.2, 26, 3.2, 26, 0.3, 28.6, -0.3, 28.6]);
      rect(c, '#2a2f55', -0.06, 28.6, 0.12, 1.4);
      ell(c, '#ff4a4a', 0, 29.8, 0.18, 0.18);
    },
  },
  {
    id: 'nh_shop', w: 12, h: 7.6,
    paint(c, th) {
      rect(c, '#232a52', -5, 0, 10, 4.6);
      rect(c, '#171b38', 3, 0, 2, 4.6);
      for (let i = 0; i < 10; i++) rect(c, i % 2 ? '#33e0ff' : th.accent, -5 + i, 3.6, 1, 0.9);
      rect(c, '#ffd98a', -4.2, 0.4, 3.4, 2.4);
      rect(c, '#6fe8ff', 0.2, 0.4, 2.8, 2.4);
      glow(c, '#ffd98a', -2.5, 1.6, 3.2, 1.6, 4, 0.35);
      rect(c, '#1b2040', -4.6, 4.6, 9.2, 1.3);
      rect(c, th.accent, -3.8, 4.95, 3, 0.6);
      rect(c, '#33e0ff', 0.4, 4.95, 2, 0.6);
      glow(c, th.accent, -2.3, 5.2, 3, 1.1, 3, 0.4);
    },
  },
  {
    id: 'nh_sign', w: 7, h: 7.6, blink: true,
    paint(c, th, v) {
      const on = v === 0;
      rect(c, '#2a2f55', -0.12, 0, 0.24, 4.4);
      rect(c, '#171b38', -2.6, 3.6, 5.2, 3.8);
      const col = on ? th.accent : '#5b2a52';
      const col2 = on ? '#33e0ff' : '#1d4a58';
      c.strokeStyle = col;
      c.lineWidth = 0.28;
      c.beginPath();
      c.ellipse(-0.9, 5.5, 1.0, 1.0, 0, 0, Math.PI * 2);
      c.stroke();
      poly(c, col2, [0.5, 4.2, 1.2, 4.2, 2.2, 5.5, 1.2, 6.8, 0.5, 6.8, 1.5, 5.5]);
      poly(c, col, [-2.2, 4.0, 2.2, 4.0, 2.2, 4.15, -2.2, 4.15]);
      if (on) glow(c, th.accent, 0, 5.5, 3.8, 3.2, 5, 0.35);
    },
  },
  {
    id: 'nh_lamp', w: 4.6, h: 10,
    paint(c) {
      rect(c, '#2a2f55', -0.1, 0, 0.2, 8.6);
      poly(c, '#2a2f55', [-0.1, 8.5, 0.1, 8.7, 1.9, 9.1, 1.9, 8.85]);
      poly(c, 'rgba(255,240,184,0.1)', [1.2, 8.75, 2.6, 8.75, 3.6, 0, -0.4, 0]);
      ell(c, '#fff0b8', 1.9, 8.75, 0.5, 0.15);
      glow(c, '#ffe9a0', 1.9, 8.7, 1.6, 1.3, 5, 0.6);
    },
  },
  {
    id: 'nh_barrier', w: 5.6, h: 1.4,
    paint(c, th) {
      poly(c, '#4a4f6a', [-2.6, 0, -2.2, 0.9, 2.2, 0.9, 2.6, 0]);
      poly(c, '#383c58', [0, 0, 0, 0.9, 2.2, 0.9, 2.6, 0]);
      rect(c, th.accent, -2.3, 0.5, 4.6, 0.14);
      for (let i = 0; i < 3; i++) rect(c, '#33e0ff', -1.8 + i * 1.5, 0.15, 0.4, 0.2);
    },
  },
  {
    id: 'nh_spire', w: 14, h: 58,
    paint(c, th) {
      poly(c, '#161a38', [-2.4, 0, 2.4, 0, 0.7, 40, 0.14, 52, -0.14, 52, -0.7, 40]);
      poly(c, '#1f2450', [-2.4, 0, -0.2, 0, -0.1, 52, -0.14, 52, -0.7, 40]);
      for (let i = 0; i < 3; i++) {
        const y = 18 + i * 12;
        const col = i % 2 ? '#33e0ff' : th.accent;
        c.strokeStyle = col;
        c.lineWidth = 0.35;
        c.beginPath();
        c.ellipse(0, y, 5.5 - i * 1.4, 1.1, 0, 0, Math.PI * 2);
        c.stroke();
        glow(c, col, 0, y, 6 - i * 1.4, 1.6, 3, 0.25);
      }
      rect(c, '#33e0ff', -0.1, 4, 0.2, 40);
      ell(c, '#ff3b3b', 0, 52.4, 0.34, 0.34);
      glow(c, '#ff3b3b', 0, 52.4, 2, 2, 4, 0.7);
    },
  },
  {
    id: 'nh_post', w: 1.2, h: 1.4,
    paint(c, th) {
      rect(c, '#2a2f55', -0.2, 0, 0.4, 1.1);
      rect(c, '#33e0ff', -0.2, 1.0, 0.4, 0.3);
      rect(c, th.accent, -0.2, 0.6, 0.4, 0.1);
      glow(c, '#33e0ff', 0, 1.2, 0.7, 0.5, 3, 0.7);
    },
  },

  // ---------------------------------------------------------------- Frostfell
  {
    id: 'ff_pine', w: 5.4, h: 12,
    paint(c) {
      rect(c, '#3b2f32', -0.25, 0, 0.5, 1.6);
      for (let i = 0; i < 5; i++) {
        const y = 1.2 + i * 2.1;
        const hw = 2.6 - i * 0.46;
        const h = 3.2 - i * 0.14;
        tier(c, y, hw, h, i % 2 ? '#2b4e63' : '#25445a', '#1d3a4e');
        poly(c, '#f4f9ff', [-hw * 0.62, y + h * 0.38, hw * 0.62, y + h * 0.38, 0, y + h]);
        poly(c, '#c5d8ec', [0, y + h, hw * 0.62, y + h * 0.38, 0.1, y + h * 0.38]);
      }
    },
  },
  {
    id: 'ff_spire', w: 8, h: 14,
    paint(c) {
      const sp: number[][] = [[-1.9, 1.6, 8.6, 0.3], [0.2, 2.1, 13, 0.4], [2.2, 1.4, 6.4, 0.3]];
      for (const [x, hw, h, off] of sp) {
        poly(c, '#7ae7ff', [x - hw, 0, x - hw * 0.6, h * 0.62, x + off, h, x + hw * 0.6, h * 0.62, x + hw, 0]);
        poly(c, '#bff3ff', [x - hw, 0, x - hw * 0.6, h * 0.62, x + off, h, x - 0.1, h * 0.3]);
        poly(c, '#4fb5d9', [x + off, h, x + hw * 0.6, h * 0.62, x + hw, 0, x + 0.3, 0, x + 0.2, h * 0.4]);
      }
      poly(c, '#f4f9ff', [-4, 0, -2.5, 0.9, 0, 0.6, 2.6, 1.0, 4, 0]);
    },
  },
  {
    id: 'ff_cabin', w: 7, h: 6.4,
    paint(c) {
      rect(c, '#5a4a52', -2.4, 0, 4.8, 2.5);
      rect(c, '#463a42', 0.8, 0, 1.6, 2.5);
      poly(c, '#f4f9ff', [-3.1, 2.4, 0, 4.9, 3.1, 2.4, 2.7, 2.2, -2.7, 2.2]);
      poly(c, '#c5d8ec', [0, 4.9, 3.1, 2.4, 2.7, 2.2, 0.1, 3.9]);
      rect(c, '#5a4a52', 1.1, 3.4, 0.6, 1.6);
      rect(c, '#f4f9ff', 1.0, 4.9, 0.8, 0.2);
      rect(c, '#ffd98a', -1.8, 0.9, 1.0, 0.9);
      rect(c, '#ffd98a', 0.1, 0.9, 0.6, 0.9);
      glow(c, '#ffd98a', -1.3, 1.4, 1.6, 1.1, 4, 0.4);
      rect(c, '#3b2f32', -0.5, 0, 0.5, 0.0);
      ell(c, 'rgba(244,249,255,0.55)', 1.5, 5.6, 0.5, 0.4);
      ell(c, 'rgba(244,249,255,0.4)', 1.9, 6.2, 0.45, 0.36);
    },
  },
  {
    id: 'ff_drift', w: 10, h: 2.6,
    paint(c) {
      poly(c, '#f4f9ff', [-5, 0, -3.5, 0.9, -1, 1.6, 1.6, 1.4, 3.6, 0.8, 5, 0]);
      poly(c, '#c5d8ec', [1.6, 1.4, 3.6, 0.8, 5, 0, 0.5, 0]);
      rect(c, '#2b3550', -3.8, 0, 0.1, 2.3);
      rect(c, '#ff9a3c', -3.8, 1.8, 0.1, 0.4);
    },
  },
  {
    id: 'ff_rock', w: 5, h: 3,
    paint(c) {
      poly(c, '#6f7f98', [-2.2, 0, -1.8, 1.6, -0.3, 2.3, 1.4, 1.7, 2.3, 0]);
      poly(c, '#566680', [-0.3, 2.3, 1.4, 1.7, 2.3, 0, 0, 0]);
      poly(c, '#f4f9ff', [-1.8, 1.6, -0.3, 2.3, 1.4, 1.7, 0.9, 1.4, -0.2, 1.7, -1.1, 1.3]);
    },
  },
  {
    id: 'ff_pole', w: 1.0, h: 3.6,
    paint(c) {
      rect(c, '#2b3550', -0.12, 0, 0.24, 3.4);
      rect(c, '#ff9a3c', -0.12, 2.5, 0.24, 0.7);
      rect(c, '#7ae7ff', -0.12, 1.5, 0.24, 0.16);
      glow(c, '#ffb870', 0, 3.2, 0.5, 0.4, 3, 0.6);
    },
  },
  {
    id: 'ff_arch', w: 26, h: 18,
    paint(c, th) { archShape(c, th, '#9fd8f0', '#e1f8ff', '#5fa8cc'); },
  },

  // ---------------------------------------------------------------- Afterglow
  {
    id: 'ag_basalt', w: 10, h: 11,
    paint(c) {
      const cols: number[][] = [[-3.6, 6.2], [-2.0, 9.4], [-0.2, 7.2], [1.5, 10.4], [3.2, 5.4]];
      for (let i = 0; i < cols.length; i++) {
        const [x, h] = cols[i];
        const hw = 0.95;
        poly(c, '#3b3342', [x - hw, 0, x - hw, h, x, h + 0.4, x + hw, h, x + hw, 0]);
        poly(c, '#2a2330', [x + 0.1, 0, x + 0.1, h + 0.35, x + hw, h, x + hw, 0]);
        poly(c, '#5a4f68', [x - hw, h, x, h + 0.4, x + hw, h, x, h - 0.45]);
        rect(c, 'rgba(255,107,61,0.55)', x - hw, 0, hw * 2, 0.5);
      }
      glow(c, '#ff6b3d', 0, 0.2, 5, 0.9, 4, 0.5);
    },
  },
  {
    id: 'ag_vent', w: 7, h: 4,
    paint(c) {
      glow(c, '#ff6b3d', 0, 1.0, 3.4, 2, 5, 0.5);
      poly(c, '#2a2028', [-3, 0, -2.2, 1.6, -0.8, 2.4, 0.8, 2.0, 2.2, 1.5, 3, 0]);
      poly(c, '#1d1620', [0.8, 2.0, 2.2, 1.5, 3, 0, 0.2, 0]);
      poly(c, '#ff7a2e', [-1.2, 0.2, -0.8, 1.2, -0.3, 2.1, 0, 1.2, 0.1, 0.2]);
      poly(c, '#ffd23f', [-0.9, 0.5, -0.5, 1.1, -0.2, 1.7, -0.3, 0.6]);
      poly(c, '#ff7a2e', [0.9, 0.2, 1.1, 0.9, 1.5, 0.2]);
      for (let i = 0; i < 6; i++) ell(c, '#ffb040', -1.5 + i * 0.7, 2.7 + (i % 3) * 0.4, 0.07, 0.07);
    },
  },
  {
    id: 'ag_mast', w: 6, h: 21,
    paint(c) {
      poly(c, '#2c2630', [-0.5, 0, 0.5, 0, 0.08, 19, -0.08, 19]);
      for (let i = 0; i < 6; i++) {
        const y = 1.2 + i * 3;
        const hw = 0.5 - (y / 19) * 0.42;
        rect(c, '#3b3342', -hw - 0.25, y, hw * 2 + 0.5, 0.14);
      }
      line(c, '#5a4f68', 0.06, -2.6, 0, -0.04, 12);
      line(c, '#5a4f68', 0.06, 2.6, 0, 0.04, 12);
      rect(c, '#3b3342', -1.2, 15, 2.4, 0.12);
      ell(c, '#ff3b3b', 0, 19.3, 0.2, 0.2);
      glow(c, '#ff3b3b', 0, 19.3, 1.5, 1.5, 4, 0.7);
    },
  },
  {
    id: 'ag_pylon', w: 4, h: 12,
    paint(c, th) {
      poly(c, '#2c2630', [-0.5, 0, 0.5, 0, 0.22, 10, -0.22, 10]);
      poly(c, '#3b3342', [-0.5, 0, -0.05, 0, -0.05, 10, -0.22, 10]);
      for (let i = 0; i < 3; i++) {
        const y = 3 + i * 2.6;
        c.strokeStyle = th.accent;
        c.lineWidth = 0.18;
        c.beginPath();
        c.ellipse(0, y, 1.2 - i * 0.2, 0.34, 0, 0, Math.PI * 2);
        c.stroke();
        glow(c, th.accent, 0, y, 1.5, 0.6, 3, 0.35);
      }
      ell(c, '#fff4c0', 0, 10.5, 0.4, 0.4);
      glow(c, th.accent, 0, 10.5, 2, 2, 5, 0.7);
    },
  },
  {
    id: 'ag_shard', w: 6, h: 5.6,
    paint(c) {
      poly(c, '#1f1a28', [-2.4, 0, -1.9, 3.2, -1.2, 5.2, -0.6, 2.4, -0.1, 0]);
      poly(c, '#3b3350', [-1.2, 5.2, -0.6, 2.4, -0.1, 0, -1.9, 3.2]);
      poly(c, '#2a2338', [-0.4, 0, 0.3, 4.0, 1.1, 2.0, 1.6, 0]);
      poly(c, '#4a4060', [0.3, 4.0, 1.1, 2.0, 0.6, 1.4]);
      poly(c, '#1f1a28', [1.3, 0, 1.8, 2.8, 2.6, 0]);
      poly(c, '#8a6aa8', [-1.5, 3.4, -1.2, 5.0, -1.0, 3.0]);
      rect(c, 'rgba(255,107,61,0.5)', -2.4, 0, 5, 0.3);
    },
  },
  {
    id: 'ag_ring', w: 26, h: 26,
    paint(c, th) {
      for (const s of [-1, 1]) {
        poly(c, '#2c2630', [s * 9.6, 0, s * 7.2, 0, s * 7.5, 11, s * 9.3, 11]);
        poly(c, '#3b3342', [s * 9.6, 0, s * 8.4, 0, s * 8.5, 11, s * 9.3, 11]);
        rect(c, th.accent, s * 8.1 - 0.14, 1, 0.28, 9);
      }
      c.strokeStyle = th.accent;
      c.lineWidth = 1.3;
      c.beginPath();
      c.ellipse(0, 15.5, 8.4, 8.4, 0, 0, Math.PI * 2);
      c.stroke();
      c.globalAlpha = 0.25;
      c.lineWidth = 3.4;
      c.beginPath();
      c.ellipse(0, 15.5, 8.4, 8.4, 0, 0, Math.PI * 2);
      c.stroke();
      c.globalAlpha = 1;
      c.strokeStyle = '#fff4c0';
      c.lineWidth = 0.35;
      c.beginPath();
      c.ellipse(0, 15.5, 8.4, 8.4, 0, 0, Math.PI * 2);
      c.stroke();
      glow(c, th.accent, 0, 15.5, 10, 10, 4, 0.12);
    },
  },
  {
    id: 'ag_post', w: 1.2, h: 1.4,
    paint(c, th) {
      rect(c, '#2c2630', -0.2, 0, 0.4, 1.1);
      rect(c, th.accent, -0.2, 0.95, 0.4, 0.3);
      glow(c, th.accent, 0, 1.15, 0.7, 0.5, 3, 0.7);
    },
  },
];

export const PROPS: Readonly<Record<string, PropDef>> = (() => {
  const m: Record<string, PropDef> = {};
  for (const d of DEFS) m[d.id] = d;
  return m;
})();

export function propDef(id: string): PropDef {
  return PROPS[id] ?? PROPS.sg_post;
}

// ------------------------------------------------------------------ shared effects & pickups

export function paintOrb(c: Ctx2D, th: Theme): void {
  const col = th.orb;
  glow(c, col, 0, 0.9, 0.95, 0.95, 6, 0.55);
  ngon(c, shade(col, -0.35), 0, 0.9, 0.5, 0.5, 8, Math.PI / 8);
  ngon(c, col, 0, 0.9, 0.42, 0.42, 8, Math.PI / 8);
  poly(c, shade(col, 0.5), [-0.12, 1.02, 0.0, 1.3, 0.3, 1.0, 0.1, 0.9]);
  poly(c, shade(col, -0.2), [0.0, 0.9, 0.38, 0.8, 0.2, 0.55, -0.1, 0.6]);
  ell(c, '#ffffff', -0.14, 1.08, 0.09, 0.09);
}

export function paintPrism(c: Ctx2D): void {
  glow(c, '#c79bff', 0, 1.5, 1.2, 1.6, 6, 0.55);
  poly(c, '#ffffff', [0, 2.8, -0.85, 1.55, 0, 1.55]);
  poly(c, '#9fe8ff', [0, 2.8, 0.85, 1.55, 0, 1.55]);
  poly(c, '#ff8de0', [-0.85, 1.55, 0, 1.55, 0, 0.1]);
  poly(c, '#7a5cff', [0.85, 1.55, 0, 1.55, 0, 0.1]);
  poly(c, 'rgba(255,255,255,0.7)', [-0.5, 1.9, -0.2, 2.3, -0.1, 1.7]);
}

export function paintShadow(c: Ctx2D): void {
  ell(c, 'rgba(8,6,20,0.16)', 0, 0.3, 1.0, 0.3);
  ell(c, 'rgba(8,6,20,0.22)', 0, 0.3, 0.82, 0.24);
  ell(c, 'rgba(8,6,20,0.3)', 0, 0.3, 0.6, 0.17);
}

export function paintFlame(c: Ctx2D, th: Theme, variant: number): void {
  // nozzle at y = 1.9, tip toward y = 0.3
  const L = variant === 0 ? 1.0 : 0.82;
  glow(c, th.accent, 0, 1.4, 0.6, 0.8, 4, 0.7);
  poly(c, '#ff7a2e', [-0.3, 1.9, 0.3, 1.9, 0, 1.9 - 1.6 * L]);
  poly(c, '#ffd23f', [-0.18, 1.9, 0.18, 1.9, 0, 1.9 - 1.1 * L]);
  poly(c, '#ffffff', [-0.08, 1.9, 0.08, 1.9, 0, 1.9 - 0.6 * L]);
}

export function paintGantry(c: Ctx2D, th: Theme): void {
  for (const s of [-1, 1]) {
    rect(c, '#2a2d3a', s * 8.9 - 0.4, 0, 0.8, 7.2);
    rect(c, '#3b3f55', s * 8.9 - 0.4, 0, 0.3, 7.2);
    rect(c, th.accent, s * 8.9 - 0.4, 1.2, 0.8, 0.25);
    rect(c, th.accent, s * 8.9 - 0.4, 2.0, 0.8, 0.25);
  }
  rect(c, '#2a2d3a', -9.4, 5.2, 18.8, 2.1);
  rect(c, '#14131f', -9.0, 5.35, 18.0, 1.8);
  for (let i = 0; i < 20; i++) {
    rect(c, i % 2 ? '#f4f1ea' : '#14131f', -9 + i * 0.9, 6.25, 0.9, 0.9);
    rect(c, i % 2 ? '#14131f' : '#f4f1ea', -9 + i * 0.9, 5.35, 0.9, 0.9);
  }
  rect(c, th.accent, -9.4, 7.3, 18.8, 0.3);
  for (let i = 0; i < 5; i++) {
    ell(c, '#fff4c0', -6 + i * 3, 7.6, 0.18, 0.18);
    glow(c, th.accent, -6 + i * 3, 7.6, 0.9, 0.6, 3, 0.5);
  }
}

export function paintUnderglow(c: Ctx2D, th: Theme): void {
  glow(c, th.accent, 0, 0.3, 1.4, 0.38, 6, 0.6);
}

export function paintCone(c: Ctx2D): void {
  // headlight pool on the road ahead of a car, drawn in a 6 x 8 metre box (y up = ahead)
  const g = c.createLinearGradient(0, 0, 0, 8);
  g.addColorStop(0, 'rgba(255,244,200,0.22)');
  g.addColorStop(0.6, 'rgba(255,244,200,0.08)');
  g.addColorStop(1, 'rgba(255,244,200,0)');
  c.fillStyle = g;
  c.beginPath();
  c.moveTo(-0.7, 0);
  c.lineTo(0.7, 0);
  c.lineTo(3, 8);
  c.lineTo(-3, 8);
  c.closePath();
  c.fill();
}
