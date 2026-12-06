// The scene graph of the clock (docs/PLAN.md 5.2, 5.3): built once per side, then driven by the ClockModel. No renderer in here, so a unit test can
// build it and count triangles. Every change of the model that has an animation runs through `drive`, which tweens one number of `v` and re-poses.
import {
  AdditiveBlending, AmbientLight, BackSide, DirectionalLight, DoubleSide, Group, HemisphereLight, Mesh, MeshBasicMaterial, MeshStandardMaterial,
  PointLight, RepeatWrapping, Scene, Texture, type BufferGeometry, type Material, type Object3D,
} from 'three';
import type { ClockModel } from './api';
import * as geo from './geometry';
import { DOOR, DRAWER, FLAP, ROSETTE_PRESS, TILT_RISE, handAngles, shortest } from './layout';
import type { PickCtx } from './pick';
import * as tex from './textures';
import { rememberHands } from './memory';
import { easeInOut, easeOutBack, easeOutCubic, type Ease, type Tweens } from './tween';

export interface Fx { tweens: Tweens; invalidate(): void; dur(ms: number): number }

export interface Poses {
  drawer: number; door: number; flap: number; tilt: number; item: number; key: number; pend: number; hour: number; minute: number; press: number[];
}
type Driven = 'drawer' | 'door' | 'flap' | 'tilt' | 'item' | 'key';

/** Stand shift while the clock lies down: the table slides under it. */
const STAND_SHIFT = -2.4;

export class ClockWorld {
  readonly scene = new Scene();
  readonly clock = new Group();
  readonly hasTextures: boolean;
  readonly v: Poses = { drawer: 0, door: 0, flap: 0, tilt: 0, item: 0, key: 0, pend: 0, hour: 0, minute: 0, press: [0, 0, 0, 0] };
  model: ClockModel | null = null;

  private owned: { dispose(): void }[] = [];
  private dataTex: Texture[] = [];
  private dataKey = '';
  private drawnWithFont = false;
  private cancels = new Map<string, () => void>();
  private past: boolean;
  private mats!: Record<string, MeshStandardMaterial>;
  private obj!: {
    drawer: Group; hole: Mesh; door: Group; flapPivot: Group; letter: Mesh; pendulum: Group; handsHour: Mesh; handsMin: Mesh; rosettes: Group[];
    item: Group; key: Group; under: Mesh | null; stand: Group; shadow: Mesh; beak: Mesh; plate: Mesh; maker: Mesh;
  };
  private itemShown: string | null = null;
  private bandCache = new Map<string, Texture>();

  constructor(readonly side: ClockModel['side'], private fx: Fx | null, textures = tex.canDraw()) {
    this.past = side === 'past';
    this.hasTextures = textures;
    this.build();
  }

  private own<T extends { dispose(): void }>(o: T): T { this.owned.push(o); return o; }
  private T<K extends Texture | null>(t: K): K { if (t) this.owned.push(t); return t; }

  // ---------- construction

  private build(): void {
    const past = this.past, side = this.side, tx = this.hasTextures;
    const s = this.scene;
    const own = <T extends { dispose(): void }>(o: T): T => this.own(o);
    const wood = tx ? this.T(tex.woodTexture(side)) : null;
    const brass = tx ? this.T(tex.brassTexture(side)) : null;
    const rust = tx ? this.T(tex.rustTexture()) : null;

    const std = (o: ConstructorParameters<typeof MeshStandardMaterial>[0]): MeshStandardMaterial => own(new MeshStandardMaterial(o));
    const m = (this.mats = {
      wood: std({ map: wood, bumpMap: wood, bumpScale: past ? 0.9 : 0.6, roughness: past ? 0.42 : 0.82, metalness: 0.02, envMapIntensity: past ? 0.9 : 0.5 }),
      brass: std({ map: brass, color: past ? 0xffffff : 0xe8efe0, metalness: past ? 1 : 0.8, roughness: past ? 0.26 : 0.55, envMapIntensity: past ? 1.35 : 0.9 }),
      cap: std({ metalness: past ? 0.95 : 0.7, roughness: past ? 0.3 : 0.6, envMapIntensity: past ? 1.3 : 0.8 }),
      dial: std({ color: past ? 0xffffff : 0xdcd6c2, roughness: past ? 0.32 : 0.62, metalness: 0, envMapIntensity: past ? 0.6 : 0.25 }),
      glass: own(new MeshStandardMaterial({ color: past ? 0x000000 : 0x1c1a12, roughness: 0.04, metalness: 0, envMapIntensity: past ? 1.3 : 0.9, blending: AdditiveBlending, transparent: true, depthWrite: false })),
      handHour: std(past ? { color: 0x1a2542, metalness: 0.9, roughness: 0.32, envMapIntensity: 1.2 } : { map: rust, color: 0xb87850, metalness: 0.25, roughness: 0.95 }),
      handMin: std(past ? { color: 0x1a2542, metalness: 0.9, roughness: 0.32, envMapIntensity: 1.2 } : { map: rust, color: 0xb87850, metalness: 0.25, roughness: 0.95 }),
      handCap: std({ map: brass, metalness: past ? 1 : 0.7, roughness: past ? 0.25 : 0.6 }),
      lining: std({ color: past ? 0x2f6a43 : 0x35503e, roughness: 1, metalness: 0, side: BackSide }),
      inner: std({ color: past ? 0x3a2410 : 0x24201b, roughness: 0.95, metalness: 0, side: BackSide, envMapIntensity: 0.2 }),
      movement: std({ color: past ? 0x6b5a34 : 0x4b4636, metalness: 0.85, roughness: 0.5, envMapIntensity: 0.7 }),
      gears: std({ map: brass, metalness: 1, roughness: 0.4, envMapIntensity: 0.9 }),
      steel: std(past ? { color: 0xb4bcc4, metalness: 1, roughness: 0.28, envMapIntensity: 1.3 } : { map: rust, color: 0xb0a090, metalness: 0.7, roughness: 0.65, envMapIntensity: 0.8 }),
      raven: std({ color: past ? 0xf7f1e5 : 0xcbcbc4, roughness: past ? 0.28 : 0.75, metalness: 0, envMapIntensity: past ? 1.2 : 0.4 }),
      beak: std({ color: 0xe0b867, roughness: 0.5 }),
      eye: std({ color: 0x0a0806, roughness: 0.2 }),
      glassBottle: std({ color: 0x4a2408, roughness: 0.1, metalness: 0, envMapIntensity: 2 }),
      cork: std({ color: 0x9a7040, roughness: 0.9 }),
      keyBrass: std({ map: brass, metalness: 1, roughness: 0.3, envMapIntensity: 1.2 }),
      bone: std({ color: 0xe9e0c8, roughness: 0.6 }),
    });
    m.cap.map = null;

    // --- lights
    if (past) {
      s.add(new AmbientLight(0xffd7a3, 0.5));
      const lamp = new PointLight(0xffb067, 150, 0, 2);
      lamp.position.set(-4.4, 2.2, 5);
      s.add(lamp);
      const rim = new DirectionalLight(0x7a6aa8, 0.5);
      rim.position.set(5, 4, -3);
      s.add(rim);
    } else {
      s.add(new HemisphereLight(0xe3eeff, 0x5a5f66, 1.25));
      const d = new DirectionalLight(0xffffff, 2.2);
      d.position.set(3, 6, 5);
      s.add(d);
    }
    s.environmentIntensity = past ? 0.5 : 0.55;
    s.add(this.clock);
    const c = this.clock;

    // --- static body, one wood mesh
    const addMesh = (parent: Object3D, g: BufferGeometry, mat: Material): Mesh => { const me = new Mesh(own(g), mat); parent.add(me); return me; };
    addMesh(c, geo.bodyGeometry(), m.wood);
    addMesh(c, geo.trimGeometry(), m.brass);
    const maker = addMesh(c, geo.makerPlate(), std({ roughness: 0.4, metalness: 0.9 }));
    addMesh(c, geo.dialGeometry(), m.dial);
    addMesh(c, geo.glassGeometry(), m.glass).renderOrder = 5;

    // --- hands
    const hh = new Group(), hm = new Group(), pivotY = 3.55;
    hh.position.set(0, pivotY, 0.69); hm.position.set(0, pivotY, 0.71);
    const handHour = addMesh(hh, geo.hands.hour(), m.handHour);
    const handMin = addMesh(hm, geo.hands.minute(), m.handMin);
    c.add(hh, hm);
    const capMesh = addMesh(c, geo.handCap(), m.handCap);
    capMesh.position.set(0, pivotY, 0.715);

    // --- rosettes
    const rosettes: Group[] = [];
    for (let i = 0; i < 4; i++) {
      const g = new Group();
      g.position.set(...geo.rosettePos(i));
      addMesh(g, geo.rosetteBody(), m.brass);
      const cap = addMesh(g, geo.rosetteCap(i), m.cap);
      cap.name = 'cap';
      c.add(g);
      rosettes.push(g);
    }

    // --- drawer
    const drawer = new Group();
    addMesh(drawer, geo.drawerWoodGeometry(), m.wood);
    addMesh(drawer, geo.drawerLining(), m.lining);
    const item = new Group(), key = new Group();
    const bg = geo.bottleGeometry();
    addMesh(item, bg.glass, m.glassBottle); const band = addMesh(item, bg.band, std({ roughness: 0.55 })); band.name = 'band';
    addMesh(item, bg.cork, m.cork);
    item.position.set(-0.25, 0.502, 0.32); item.rotation.y = 0.18;
    const kg = geo.keyGeometry();
    addMesh(key, kg.brass, m.keyBrass); addMesh(key, kg.tag, m.bone);
    key.position.set(0.38, 0.4, 0.12); key.rotation.y = 0.6;
    drawer.add(item, key);
    c.add(drawer);
    const hole = addMesh(c, geo.drawerHole(), own(new MeshBasicMaterial({ color: 0x0a0705 })));

    // --- the back: door, inside, pendulum, flap, letter
    addMesh(c, geo.innerGeometry(), m.inner);
    addMesh(c, geo.movementGeometry(), m.movement);
    addMesh(c, geo.gearsGeometry(), m.gears);
    const pendulum = new Group();
    pendulum.position.set(0, 3.55, -0.2);
    addMesh(pendulum, geo.pendulumGeometry(), m.brass);
    c.add(pendulum);
    const flapPivot = new Group();
    flapPivot.position.set(0, FLAP.y - 0.03, FLAP.hingeZ);
    addMesh(flapPivot, geo.flapGeometry(), m.steel);
    c.add(flapPivot);
    const letterMat = std({ map: tx ? this.T(tex.letterTexture()) : null, color: tx ? 0xffffff : 0xefe2bf, roughness: 0.9 });
    const letter = addMesh(c, geo.letterGeometry(), letterMat);

    const door = new Group();
    door.position.set(DOOR.hingeX, DOOR.y, DOOR.z);
    addMesh(door, geo.doorGeometry(), m.wood);
    addMesh(door, geo.doorBrassGeometry(), m.brass);
    addMesh(door, geo.escutcheon(), std({ map: tx ? this.T(tex.escutcheonTexture(side)) : null, roughness: 0.4, metalness: 0.9, side: DoubleSide }));
    const plate = addMesh(door, geo.doorPlate(), std({ roughness: 0.4, metalness: 0.9 }));
    c.add(door);

    // --- the raven
    addMesh(c, geo.ravenGeometry(), m.raven);
    const beak = addMesh(c, geo.ravenBeak(), m.beak);
    addMesh(c, geo.ravenEyes(), m.eye);
    beak.visible = past;                            // 2026: no beak

    // --- the underside (2026 only)
    let under: Mesh | null = null;
    if (!past) { under = addMesh(c, geo.underGeometry(), std({ roughness: 0.8, metalness: 0 })); under.visible = false; }

    // --- the stand and the contact shadow
    const stand = new Group();
    const fade = tx ? this.T(tex.blobTexture(true)) : null;
    const plane = (w: number, d: number, y: number, mat: Material, order: number): Mesh => {
      const me = addMesh(stand, geo.box(w, 0.001, d, 0, y, 0), mat);
      me.renderOrder = order;
      return me;
    };
    if (past) {
      const mar = tx ? this.T(tex.marbleTexture()) : null;
      if (mar) { mar.repeat.set(3, 2); mar.wrapS = mar.wrapT = RepeatWrapping; }
      plane(10, 6.4, -0.002, std({ map: mar, color: tx ? 0xffffff : 0x1b1714, roughness: 0.22, metalness: 0.1, alphaMap: fade, transparent: true, depthWrite: false, envMapIntensity: 1.4 }), 0);
    } else {
      const lino = tx ? this.T(tex.linoTexture()) : null;
      if (lino) { lino.repeat.set(4, 3); lino.wrapS = lino.wrapT = RepeatWrapping; }
      plane(10, 6.4, -0.002, std({ map: lino, color: tx ? 0xffffff : 0xb8bec4, roughness: 0.55, alphaMap: fade, transparent: true, depthWrite: false }), 0);
      const felt = tx ? this.T(tex.feltTexture()) : null;
      if (felt) { felt.repeat.set(5, 3); felt.wrapS = felt.wrapT = RepeatWrapping; }
      plane(5.2, 3.4, 0.0005, std({ map: felt, color: tx ? 0xffffff : 0x7b8189, roughness: 1, alphaMap: fade, transparent: true, depthWrite: false }), 1);
    }
    const shadow = addMesh(stand, geo.box(4.8, 0.001, 3.3, 0, 0.002, 0), own(new MeshBasicMaterial({ color: 0x000000, alphaMap: tx ? this.T(tex.blobTexture()) : null, transparent: true, opacity: past ? 0.7 : 0.45, depthWrite: false })));
    shadow.renderOrder = 2;
    s.add(stand);

    this.obj = { drawer, hole, door, flapPivot, letter, pendulum, handsHour: handHour, handsMin: handMin, rosettes, item, key, under, stand, shadow, beak, plate, maker };
    this.pose();
  }

  // ---------- environment

  setEnvironment(env: Texture | null): void { this.scene.environment = env; }

  // ---------- data driven textures

  private rebuildData(m: ClockModel): void {
    const key = JSON.stringify([m.signs, m.rosettes, m.inscriptions]);
    const font = tex.fontsLoaded();
    if (key === this.dataKey && font === this.drawnWithFont) return;
    this.dataKey = key; this.drawnWithFont = font;
    if (!this.hasTextures) return;
    for (const t of this.dataTex) t.dispose();
    this.dataTex = [];
    const mk = <T extends Texture>(t: T): T => { this.dataTex.push(t); return t; };
    const side = this.side;
    const set = (mesh: Mesh | null | undefined, map: Texture | null): void => {
      if (!mesh) return;
      const mat = mesh.material as MeshStandardMaterial;
      mat.map = map; mat.color.set(0xffffff); mat.needsUpdate = true;
    };
    this.mats.dial.map = mk(tex.dialTexture(side, m.signs)); this.mats.dial.needsUpdate = true;
    this.mats.cap.map = mk(tex.rosetteTexture(side, m.rosettes)); this.mats.cap.bumpMap = this.mats.cap.map; this.mats.cap.bumpScale = 1.6; this.mats.cap.needsUpdate = true;
    set(this.obj.maker, mk(tex.makerTexture(m.inscriptions.maker, side)));
    set(this.obj.plate, m.inscriptions.plate.length ? mk(tex.plateTexture(m.inscriptions.plate, side)) : null);
    this.obj.plate.visible = m.inscriptions.plate.length > 0;
    if (this.obj.under) set(this.obj.under, mk(tex.underTexture(m.inscriptions.under, side)));
    this.fx?.invalidate();
  }

  // ---------- animation

  /** Tweens `v[name]` to `to`; a duration of 0 (or no fx) sets it at once. */
  private drive(name: Driven, to: number, ms: number, ease: Ease = easeInOut): void {
    this.cancels.get(name)?.();
    const from = this.v[name];
    if (from === to) return;
    const set = (k: number): void => { this.v[name] = from + (to - from) * k; this.pose(); this.fx?.invalidate(); };
    if (!this.fx || ms <= 0) { set(1); return; }
    this.cancels.set(name, this.fx.tweens.add(this.fx.dur(ms), ease, set, () => this.cancels.delete(name)));
  }

  private swing(): void {
    this.cancels.get('pend')?.();
    if (!this.fx) return;
    const ms = this.fx.dur(1500);
    if (ms <= 0) { this.v.pend = 0; this.pose(); return; }
    this.cancels.set('pend', this.fx.tweens.add(ms, (t) => t, (k) => { this.v.pend = 0.2 * Math.exp(-3.4 * k) * Math.sin(k * 20); this.pose(); this.fx?.invalidate(); }, () => { this.v.pend = 0; this.pose(); }));
  }

  /** Plays a press of rosette `i` (120 ms: in and back). */
  press(i: number): void {
    if (!this.fx || i < 0 || i > 3) return;
    const ms = this.fx.dur(120);
    this.cancels.get(`press${i}`)?.();
    if (ms <= 0) return;
    this.cancels.set(`press${i}`, this.fx.tweens.add(ms, (t) => t, (k) => { this.v.press[i] = k < 0.5 ? k * 2 : (1 - k) * 2; this.pose(); this.fx?.invalidate(); }, () => { this.v.press[i] = 0; this.pose(); }));
  }

  private setHands(h: number, mn: number, animate: boolean): void {
    const a = handAngles(h, mn);
    this.cancels.get('hands')?.();
    const h0 = this.v.hour, m0 = this.v.minute;
    const dh = shortest(h0, a.hour), dm = shortest(m0, a.minute);
    const set = (k: number): void => { this.v.hour = h0 + dh * k; this.v.minute = m0 + dm * k; this.pose(); this.fx?.invalidate(); };
    if (!animate || !this.fx || this.fx.dur(600) <= 0) { set(1); return; }
    this.cancels.set('hands', this.fx.tweens.add(this.fx.dur(600), easeInOut, set, () => this.cancels.delete('hands')));
  }

  /** Writes the poses `v` into the scene graph. */
  pose(): void {
    const o = this.obj, v = this.v;
    o.drawer.position.z = DRAWER.travel * v.drawer;
    o.hole.visible = v.drawer > 0.002;
    o.door.rotation.y = DOOR.open * v.door;
    o.flapPivot.rotation.x = FLAP.open * v.flap;
    o.letter.visible = v.flap > 0.02;
    o.pendulum.rotation.z = v.pend;
    o.handsHour.parent!.rotation.z = v.hour;
    o.handsMin.parent!.rotation.z = v.minute;
    o.rosettes.forEach((r, i) => { r.position.z = 0.83 - ROSETTE_PRESS * v.press[i]; });
    this.clock.rotation.x = (-Math.PI / 2) * v.tilt;
    this.clock.position.y = TILT_RISE * v.tilt;
    o.stand.position.z = STAND_SHIFT * v.tilt;
    (o.shadow.material as MeshBasicMaterial).opacity = (this.past ? 0.7 : 0.45) * (1 - v.tilt);
    if (o.under) o.under.visible = v.tilt > 0.001;
    // the bottle and the key fade in and out
    const fade = (g: Group, k: number): void => {
      g.visible = k > 0.01;
      g.traverse((ob) => {
        const me = ob as Mesh;
        if (!me.isMesh) return;
        const mat = me.material as Material;
        mat.transparent = k < 0.999; mat.opacity = k;
      });
    };
    fade(o.item, v.item); fade(o.key, v.key);
  }

  private bandFor(item: string): Texture | null {
    if (!this.hasTextures) return null;
    let t = this.bandCache.get(item);
    if (!t) { t = this.T(tex.bandTexture(item)); this.bandCache.set(item, t); }
    return t;
  }

  /** Brings the world to the model; changes with an animation animate unless `animate` is false (the first model, a rebuilt world). */
  apply(m: ClockModel, animate = true): void {
    const prev = this.model;
    this.model = m;
    this.rebuildData(m);
    const first = !prev;
    const anim = animate && !first;
    const shown = m.preview ?? m.hands;
    const before = prev ? (prev.preview ?? prev.hands) : null;
    if (first || shown.h !== before!.h || shown.m !== before!.m) {
      // the hands of the other time move by themselves; a preview (the past's stepper) is followed at once
      this.setHands(shown.h, shown.m, anim && m.preview === null && (prev?.preview ?? null) === null);
    }
    rememberHands(this.side, m.hands);
    if (first || m.drawerOpen !== prev!.drawerOpen) this.drive('drawer', m.drawerOpen ? 1 : 0, anim ? 300 : 0);
    if (first || m.backOpen !== prev!.backOpen) {
      this.drive('door', m.backOpen ? 1 : 0, anim ? 450 : 0);
      if (anim && m.backOpen) this.swing();
    }
    if (first || m.bFlap !== prev!.bFlap) this.drive('flap', m.bFlap === 'open' ? 1 : 0, anim ? 500 : 0, m.bFlap === 'open' ? easeOutBack : easeInOut);
    if (first || m.tilted !== prev!.tilted) this.drive('tilt', m.tilted ? 1 : 0, anim ? 500 : 0);
    const item = m.drawerItem;
    if (first || item !== this.itemShown) {
      this.itemShown = item;
      if (item) {
        const band = this.obj.item.getObjectByName('band') as Mesh;
        const mat = band.material as MeshStandardMaterial;
        mat.map = this.bandFor(item); mat.color.set(this.hasTextures ? 0xffffff : 0xe8dcb8); mat.needsUpdate = true;
        this.cancels.get('item')?.(); this.v.item = 0;
        this.drive('item', 1, anim ? 300 : 0, easeOutCubic);
      } else this.drive('item', 0, anim ? 300 : 0);
    }
    if (first || m.keyInDrawer !== prev!.keyInDrawer) this.drive('key', m.keyInDrawer ? 1 : 0, anim ? 300 : 0);
    this.pose();
  }

  /** Redraws the texts after the font arrived late. */
  refreshTexts(): void { if (this.model) this.rebuildData(this.model); }

  pickCtx(): PickCtx {
    const m = this.model;
    return {
      tilt: this.v.tilt, doorAngle: DOOR.open * this.v.door, drawerOff: DRAWER.travel * this.v.drawer,
      backOpen: !!m?.backOpen, tilted: !!m?.tilted, drawerOpen: !!m?.drawerOpen, bFlap: m?.bFlap ?? 'shut',
    };
  }

  /** Visible triangles (the budget check). */
  triangles(): number {
    let n = 0;
    this.scene.traverseVisible((ob) => {
      const me = ob as Mesh;
      if (!me.isMesh) return;
      const g = me.geometry;
      n += (g.index ? g.index.count : g.getAttribute('position').count) / 3;
    });
    return Math.round(n);
  }
  drawCalls(): number {
    let n = 0;
    this.scene.traverseVisible((ob) => { if ((ob as Mesh).isMesh) n++; });
    return n;
  }

  dispose(): void {
    for (const c of this.cancels.values()) c();
    this.cancels.clear();
    for (const t of this.dataTex) t.dispose();
    for (const o of this.owned) o.dispose();
    this.scene.environment = null;
  }
}
