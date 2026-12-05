// The scene graph of the mountain (docs/PLAN.md 5.2, 5.3): built once, then updated from the model. No renderer in here,
// so a unit test can build it and count triangles. Animations write into `poses` and `actors`; `syncWitches()` pushes them to the meshes.
import {
  BackSide, BufferGeometry, DirectionalLight, DoubleSide, FogExp2, Group, HemisphereLight, InstancedMesh, Material,
  Mesh, MeshBasicMaterial, MeshLambertMaterial, Object3D, PointLight, Scene, Texture, PCFSoftShadowMap, type Light,
} from 'three';
import type { Cell, Seat } from '../shared/types.ts';
import type { Ghost, Mark, MarkKind } from './api.ts';
import * as geo from './geometry.ts';
import * as tex from './textures.ts';
import { MARK_COLOR, SEAT_COLOR, TOP, cellX, cellZ, floorsOf, surfaceY } from './layout.ts';
import type { Tweens } from './tween.ts';

export interface Pose { x: number; y: number; z: number; yaw: number; sy: number; lean: number; spin: number; vis: boolean; by: number }
export interface Fx { tweens: Tweens; invalidate(): void; dur(ms: number): number }

// Light intensities are the plan's numbers times pi: three.js r155+ lights are physical, the plan's values were written for the legacy scale.
const FLOOR_COLOR = ['#5a6080', '#8f96b8', '#d0d5f0'];
const GHOST_COLOR = '#f3d27a';

const dummy = new Object3D();

export interface Actor { mesh: Object3D; remove(): void }

export class World {
  readonly scene = new Scene();
  readonly levels: number[] = new Array(25).fill(0);
  readonly poses: Pose[] = [0, 1, 2, 3].map(() => ({ x: 0, y: 0, z: 0, yaw: 0, sy: 1, lean: 0, spin: 0, vis: false, by: 0 }));
  readonly witchMesh: Mesh[] = [];
  readonly moon: DirectionalLight;
  readonly fireLight: PointLight;
  shadows = true;
  readonly hasTextures: boolean;

  private owned: { dispose(): void }[] = [];
  private floors: InstancedMesh[] = [];
  private pumpkin: InstancedMesh;
  private stems: InstancedMesh;
  private blobs: InstancedMesh;
  private digitGroup = new Group();
  private digits: InstancedMesh[] = [];
  private markGroup = new Group();
  private markMesh: Record<'ring' | 'build' | 'charm' | 'witch' | 'last', InstancedMesh>;
  private markMats: MeshBasicMaterial[] = [];
  private selRing: Mesh;
  private selMat: MeshBasicMaterial;
  readonly ghostGroup = new Group();
  private ghostMat: MeshLambertMaterial;
  private razeMat: MeshLambertMaterial;
  private witchGhostMats: MeshLambertMaterial[] = [];
  private webMesh: Mesh[] = [];
  private webMat: MeshBasicMaterial[] = [];
  private floorGeo: BufferGeometry[] = [];
  private pumpkinGeo: BufferGeometry;
  private stemGeo: BufferGeometry;
  private floorMat: MeshLambertMaterial[] = [];
  private pumpkinMat: MeshLambertMaterial;
  private stemMat: MeshLambertMaterial;
  private witchGeo: BufferGeometry[] = [];
  private witchMat: MeshLambertMaterial;
  viewer: Seat;

  constructor(viewer: Seat, private fx: Fx | null, textures = tex.canDraw()) {
    this.viewer = viewer;
    this.hasTextures = textures;
    const own = <T extends { dispose(): void }>(o: T): T => { this.owned.push(o); return o; };
    const T = <K extends Texture | null>(t: K): K => { if (t) this.owned.push(t); return t; };
    const s = this.scene;
    s.fog = new FogExp2(0x141a3a, 0.028);

    // --- sky
    const skyMat = own(new MeshBasicMaterial({ side: BackSide, fog: false, color: textures ? 0xffffff : 0x141a3a, map: textures ? T(tex.skyTexture()) : null }));
    const sky = new Mesh(own(geo.skyGeometry()), skyMat);
    sky.renderOrder = -1;
    s.add(sky);

    // --- lights
    s.add(new HemisphereLight(0x8a96e0, 0x1a1422, 1.0 * Math.PI));
    this.moon = new DirectionalLight(0xdfe6ff, 1.25 * Math.PI);
    this.moon.position.set(-5, 9, 4);
    this.moon.castShadow = true;
    this.moon.shadow.mapSize.set(1024, 1024);
    const sc = this.moon.shadow.camera;
    sc.left = -3.4; sc.right = 3.4; sc.top = 3.4; sc.bottom = -3.4; sc.near = 2; sc.far = 22;
    this.moon.shadow.bias = -0.0015;
    s.add(this.moon, this.moon.target);
    this.fireLight = new PointLight(0xff8a3a, 1.2 * Math.PI, 9, 2);
    this.fireLight.position.set(geo.FIRE_POS.x, 0.5, geo.FIRE_POS.z);
    s.add(this.fireLight);

    // --- terrain, plate, fire, fog
    const terrain = new Mesh(own(geo.terrainGeometry()), own(new MeshLambertMaterial({ vertexColors: true, flatShading: true })));
    terrain.receiveShadow = true;
    s.add(terrain);
    const plate = new Mesh(own(geo.plateGeometry()), own(new MeshLambertMaterial({ color: 0xffffff, map: textures ? T(tex.plateTexture()) : null })));
    plate.receiveShadow = true;
    s.add(plate);
    const flame = new Mesh(own(geo.flameGeometry()), own(new MeshBasicMaterial({ color: 0xff8a3a })));
    s.add(flame);
    const fog = new Mesh(own(geo.fogGeometry()), own(new MeshBasicMaterial({ color: 0xffffff, map: textures ? T(tex.fogTexture()) : null, transparent: true, opacity: 0.13, depthWrite: false, fog: false, side: DoubleSide })));
    fog.renderOrder = 1;
    s.add(fog);

    // --- floors, pumpkins
    for (const l of [1, 2, 3] as const) {
      const g = own(geo.floorGeometry(l));
      const m = own(new MeshLambertMaterial({ color: FLOOR_COLOR[l - 1], map: textures ? T(tex.floorTexture(l)) : null, emissive: 0x151830 }));
      this.floorGeo.push(g); this.floorMat.push(m);
      const im = new InstancedMesh(g, m, 25);
      im.count = 0; im.castShadow = true; im.receiveShadow = true; im.frustumCulled = false;
      this.floors.push(im);
      s.add(im);
    }
    this.pumpkinGeo = own(geo.pumpkinGeometry());
    this.stemGeo = own(geo.stemGeometry());
    let pm: Texture | null = null, pg: Texture | null = null;
    if (textures) { const t = tex.pumpkinTextures(); pm = T(t.map); pg = T(t.glow); }
    this.pumpkinMat = own(new MeshLambertMaterial({ color: textures ? 0xffffff : 0xe07b1a, map: pm, emissive: 0xffb347, emissiveMap: pg, emissiveIntensity: textures ? 0.9 : 0.25 }));
    this.stemMat = own(new MeshLambertMaterial({ color: 0x5c7a3a }));
    this.pumpkin = new InstancedMesh(this.pumpkinGeo, this.pumpkinMat, 25);
    this.stems = new InstancedMesh(this.stemGeo, this.stemMat, 25);
    for (const im of [this.pumpkin, this.stems]) { im.count = 0; im.castShadow = true; im.frustumCulled = false; s.add(im); }

    // --- witches
    this.witchMat = own(new MeshLambertMaterial({ vertexColors: true }));
    this.witchGeo = [own(geo.witchGeometry(SEAT_COLOR[0], '#6b4a12')), own(geo.witchGeometry(SEAT_COLOR[1], '#40287a'))];
    for (let i = 0; i < 4; i++) {
      const m = new Mesh(this.witchGeo[i >> 1], this.witchMat);
      m.rotation.order = 'YXZ'; m.castShadow = true; m.visible = false;
      this.witchMesh.push(m); s.add(m);
    }
    const blobMat = own(new MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.35, depthWrite: false }));
    this.blobs = new InstancedMesh(own(geo.blobGeometry()), blobMat, 4);
    this.blobs.count = 0; this.blobs.frustumCulled = false; this.blobs.renderOrder = 1;
    s.add(this.blobs);

    // --- marks
    const mk = (g: BufferGeometry, color: string, opacity = 1) => {
      const m = own(new MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false }));
      m.userData.base = opacity;
      this.markMats.push(m);
      const im = new InstancedMesh(own(g), m, 25);
      im.count = 0; im.renderOrder = 2; im.frustumCulled = false;
      this.markGroup.add(im);
      return im;
    };
    this.markMesh = {
      ring: mk(geo.ringGeometry(0.22, 0.36), MARK_COLOR.move),
      build: mk(geo.discGeometry(0.30), MARK_COLOR.build),
      charm: mk(geo.charmGeometry(), MARK_COLOR.charm),
      witch: mk(geo.ringGeometry(0.27, 0.33), MARK_COLOR.witch),
      last: mk(geo.ringGeometry(0.30, 0.34), MARK_COLOR.last, 0.35),
    };
    s.add(this.markGroup);
    this.selMat = own(new MeshBasicMaterial({ color: SEAT_COLOR[0], transparent: true, depthWrite: false }));
    this.selRing = new Mesh(own(geo.ringGeometry(0.30, 0.40)), this.selMat);
    this.selRing.renderOrder = 3; this.selRing.visible = false;
    s.add(this.selRing);

    // --- ghosts, webs
    this.ghostMat = own(new MeshLambertMaterial({ color: GHOST_COLOR, transparent: true, opacity: 0.45, depthWrite: false }));
    this.razeMat = own(new MeshLambertMaterial({ color: 0xff6b57, transparent: true, opacity: 0.6, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
    for (let i = 0; i < 2; i++) this.witchGhostMats.push(own(new MeshLambertMaterial({ vertexColors: true, transparent: true, opacity: 0.55, depthWrite: false })));
    s.add(this.ghostGroup);
    const wg = own(geo.webGeometry());
    const wt = textures ? T(tex.webTexture()) : null;
    for (let i = 0; i < 2; i++) {
      const m = own(new MeshBasicMaterial({ color: 0xffffff, map: wt, transparent: true, opacity: 0, depthWrite: false }));
      const mesh = new Mesh(wg, m); mesh.renderOrder = 2; mesh.visible = false;
      this.webMat.push(m); this.webMesh.push(mesh); s.add(mesh);
    }

    // --- level numbers (top view)
    const dg = own(geo.digitGeometry());
    for (let n = 1; n <= 3; n++) {
      const dm = own(new MeshBasicMaterial({ color: 0xffffff, map: textures ? T(tex.digitTexture(n)) : null, transparent: true, depthWrite: false }));
      const im = new InstancedMesh(dg, dm, 25);
      im.count = 0; im.renderOrder = 3; im.frustumCulled = false;
      this.digits.push(im); this.digitGroup.add(im);
    }
    this.digitGroup.rotation.y = viewer === 1 ? Math.PI : 0;
    this.digitGroup.visible = false;
    s.add(this.digitGroup);

    this.setShadows(true);
    this.rebuild();
  }

  // ---------- quality
  setShadows(on: boolean): void {
    this.shadows = on;
    this.moon.castShadow = on;
    this.blobs.visible = !on;
    this.scene.traverse((o) => {
      const m = (o as Mesh).material as Material | Material[] | undefined;
      if (m) (Array.isArray(m) ? m : [m]).forEach((x) => { x.needsUpdate = true; });
    });
  }
  configureRenderer(r: { shadowMap: { enabled: boolean; type: number } }): void { r.shadowMap.enabled = this.shadows; r.shadowMap.type = PCFSoftShadowMap; }

  // ---------- board
  /** Rewrites every instance matrix from `levels`. Called when the displayed board changes. */
  rebuild(): void {
    const cnt = [0, 0, 0];
    let pc = 0;
    const dig = [0, 0, 0];
    for (let c = 0; c < 25; c++) {
      const lv = this.levels[c];
      const f = floorsOf(lv);
      const x = cellX(c), z = cellZ(c);
      for (let l = 1; l <= f; l++) {
        dummy.position.set(x, TOP[l - 1], z); dummy.rotation.set(0, 0, 0); dummy.scale.set(1, 1, 1); dummy.updateMatrix();
        this.floors[l - 1].setMatrixAt(cnt[l - 1]++, dummy.matrix);
      }
      if (lv >= 4) {
        dummy.position.set(x, TOP[3], z); dummy.rotation.set(0, this.viewer === 1 ? Math.PI : 0, 0); dummy.updateMatrix();
        this.pumpkin.setMatrixAt(pc, dummy.matrix); this.stems.setMatrixAt(pc, dummy.matrix); pc++;
      } else if (f >= 1) {
        dummy.position.set(x, TOP[f] + 0.02, z); dummy.rotation.set(0, 0, 0); dummy.updateMatrix();
        this.digits[f - 1].setMatrixAt(dig[f - 1]++, dummy.matrix);
      }
    }
    for (let i = 0; i < 3; i++) { this.floors[i].count = cnt[i]; this.floors[i].instanceMatrix.needsUpdate = true; this.digits[i].count = dig[i]; this.digits[i].instanceMatrix.needsUpdate = true; }
    this.pumpkin.count = this.stems.count = pc;
    this.pumpkin.instanceMatrix.needsUpdate = this.stems.instanceMatrix.needsUpdate = true;
  }
  setLevels(levels: ArrayLike<number>): void {
    for (let c = 0; c < 25; c++) this.levels[c] = levels[c] ?? 0;
    this.rebuild();
  }
  setNumbersVisible(v: boolean): void { this.digitGroup.visible = v; }
  setViewer(v: Seat): void { this.viewer = v; this.digitGroup.rotation.y = v === 1 ? Math.PI : 0; this.rebuild(); }

  // ---------- witches
  /** Puts the four witches on their cells at the surface; the selected one is lifted and the winner hidden. */
  placeWitches(cells: [[Cell, Cell], [Cell, Cell]], selected: { seat: Seat; w: number } | null, hidden: { seat: Seat; w: number } | null): void {
    for (let s = 0; s < 2; s++) for (let w = 0; w < 2; w++) {
      const p = this.poses[s * 2 + w];
      const c = cells[s][w];
      p.vis = c >= 0 && !(hidden && hidden.seat === s && hidden.w === w);
      if (c >= 0) {
        const lift = selected && selected.seat === s && selected.w === w ? 0.08 : 0;
        p.x = cellX(c); p.z = cellZ(c); p.y = surfaceY(this.levels[c]) + lift; p.by = surfaceY(this.levels[c]) + 0.012;
        p.yaw = this.facing(p.x, p.z); p.sy = 1; p.lean = 0; p.spin = 0;
      }
    }
    this.syncWitches();
  }
  facing(x: number, z: number): number {
    return Math.abs(x) + Math.abs(z) < 0.01 ? (this.viewer === 1 ? Math.PI : 0) : Math.atan2(-x, -z);
  }
  syncWitches(): void {
    let nb = 0;
    for (let i = 0; i < 4; i++) {
      const p = this.poses[i], m = this.witchMesh[i];
      m.visible = p.vis;
      m.position.set(p.x, p.y, p.z);
      m.rotation.set(p.lean, p.yaw + p.spin, 0);
      m.scale.set(1, p.sy, 1);
      if (p.vis) { dummy.position.set(p.x, p.by, p.z); dummy.rotation.set(0, 0, 0); dummy.scale.set(1, 1, 1); dummy.updateMatrix(); this.blobs.setMatrixAt(nb++, dummy.matrix); }
    }
    this.blobs.count = nb;
    this.blobs.instanceMatrix.needsUpdate = true;
  }

  // ---------- marks, selection
  setMarks(marks: Mark[], selected: { seat: Seat; w: number } | null, selectedCell: Cell): void {
    const n: Record<string, number> = { ring: 0, build: 0, charm: 0, witch: 0, last: 0 };
    const slot: Record<MarkKind, keyof typeof this.markMesh> = { move: 'ring', place: 'ring', build: 'build', charm: 'charm', witch: 'witch', last: 'last' };
    for (const m of marks) {
      const key = slot[m.kind];
      dummy.position.set(cellX(m.cell), TOP[floorsOf(this.levels[m.cell])] + 0.012, cellZ(m.cell));
      dummy.rotation.set(0, 0, 0); dummy.scale.set(1, 1, 1); dummy.updateMatrix();
      this.markMesh[key].setMatrixAt(n[key]++, dummy.matrix);
    }
    for (const k of Object.keys(this.markMesh) as (keyof typeof this.markMesh)[]) { this.markMesh[k].count = n[k]; this.markMesh[k].instanceMatrix.needsUpdate = true; }
    if (selected && selectedCell >= 0) {
      this.selRing.visible = true;
      this.selMat.color.set(SEAT_COLOR[selected.seat]);
      this.selRing.position.set(cellX(selectedCell), TOP[floorsOf(this.levels[selectedCell])] + 0.016, cellZ(selectedCell));
    } else this.selRing.visible = false;
    this.fadeMarks();
  }
  /** Marks fade in over 150 ms. */
  private fadeMarks(): void {
    const set = (k: number) => { for (const m of this.markMats) m.opacity = (m.userData.base as number) * k; };
    if (!this.fx) { set(1); return; }
    this.fx.tweens.add(this.fx.dur(150), (t) => t, (k) => { set(k); this.fx!.invalidate(); });
  }
  clearMarks(): void {
    for (const k of Object.keys(this.markMesh) as (keyof typeof this.markMesh)[]) this.markMesh[k].count = 0;
    this.selRing.visible = false;
  }

  // ---------- ghosts and webs
  blockMesh(level: number, material: Material): Object3D {
    if (level >= 4) {
      const g = new Group();
      g.add(new Mesh(this.pumpkinGeo, material), new Mesh(this.stemGeo, material));
      return g;
    }
    return new Mesh(this.floorGeo[level - 1], material);
  }
  clearGhosts(): void { while (this.ghostGroup.children.length) this.ghostGroup.remove(this.ghostGroup.children[0]); }
  setGhosts(ghosts: Ghost[]): void {
    this.clearGhosts();
    for (const g of ghosts) {
      const x = cellX(g.cell), z = cellZ(g.cell);
      const lv = this.levels[g.cell];
      let o: Object3D | null = null;
      if (g.kind === 'build') {
        const next = g.level >= 1 && g.level <= 4 ? g.level : Math.min(4, lv + 1);
        o = this.blockMesh(next, this.ghostMat);
        o.position.set(x, next >= 4 ? TOP[3] : TOP[next - 1], z);
      } else if (g.kind === 'raze') {
        const f = floorsOf(lv);
        if (f >= 1 && lv < 4) { o = this.blockMesh(f, this.razeMat); o.position.set(x, TOP[f - 1], z); o.scale.set(1.03, 1.02, 1.03); }
      } else if (g.kind === 'web') {
        const m = new Mesh(this.webMesh[0].geometry, this.webMat[0].clone());
        (m.material as MeshBasicMaterial).opacity = 0.6;
        m.position.set(x, TOP[floorsOf(lv)] + 0.014, z); m.renderOrder = 2;
        o = m;
      } else if (g.kind === 'witch') {
        const m = new Mesh(this.witchGeo[g.seat], this.witchGhostMats[g.seat]);
        m.position.set(x, surfaceY(lv), z); m.rotation.y = this.facing(x, z);
        o = m;
      }
      if (o) { o.userData.ghost = g; this.ghostGroup.add(o); }
    }
  }
  /** The ghost object for a cell and kind, if drawn. */
  findGhost(cell: Cell, kind: Ghost['kind']): Object3D | null {
    for (const o of this.ghostGroup.children) { const g = o.userData.ghost as Ghost; if (g.cell === cell && g.kind === kind) return o; }
    return null;
  }
  ghostOpacityMaterial(): MeshLambertMaterial { return this.ghostMat; }

  /** Cells whose web is drawn, by seat. Fades in and out. */
  setWebs(cells: [Cell, Cell]): void {
    for (let i = 0; i < 2; i++) {
      const m = this.webMesh[i], mm = this.webMat[i];
      const c = cells[i];
      if (c >= 0) {
        m.position.set(cellX(c), TOP[floorsOf(this.levels[c])] + 0.014, cellZ(c));
        const was = m.visible && m.userData.cell === c;
        m.userData.cell = c; m.visible = true;
        if (!was) this.fadeWeb(mm, 0, 1); else mm.opacity = 1;
      } else if (m.visible) {
        const mesh = m;
        this.fadeWeb(mm, mm.opacity, 0, () => { mesh.visible = false; mesh.userData.cell = -1; });
      }
    }
  }
  private fadeWeb(mm: MeshBasicMaterial, a: number, b: number, done?: () => void): void {
    if (!this.fx) { mm.opacity = b; done?.(); return; }
    this.fx.tweens.add(this.fx.dur(220), (t) => t, (k) => { mm.opacity = a + (b - a) * k; this.fx!.invalidate(); }, done);
  }

  // ---------- actors (animated blocks)
  /** A free-standing block (floor 1..3 or pumpkin 4) used while it is animated. Its origin is the base of the block. */
  addActor(level: number, cell: Cell, material?: Material): Actor {
    let mat2: Material | undefined = material;
    let clone: MeshLambertMaterial | null = null;
    if (!mat2 && level >= 4) { clone = this.pumpkinMat.clone(); mat2 = clone; }
    const o = level >= 4
      ? (() => { const g = new Group(); g.add(new Mesh(this.pumpkinGeo, mat2 ?? this.pumpkinMat), new Mesh(this.stemGeo, this.stemMat)); g.rotation.y = this.viewer === 1 ? Math.PI : 0; return g; })()
      : new Mesh(this.floorGeo[level - 1], mat2 ?? this.floorMat[level - 1]);
    o.traverse((m) => { if ((m as Mesh).isMesh) { m.castShadow = true; m.receiveShadow = true; } });
    o.position.set(cellX(cell), level >= 4 ? TOP[3] : TOP[level - 1], cellZ(cell));
    this.scene.add(o);
    return { mesh: o, remove: () => { this.scene.remove(o); clone?.dispose(); } };
  }
  pumpkinEmissive(actor: Actor, k: number): void {
    actor.mesh.traverse((m) => { const mm = (m as Mesh).material as MeshLambertMaterial | undefined; if (mm && mm !== this.stemMat && mm.emissiveMap) mm.emissiveIntensity = (this.hasTextures ? 0.9 : 0.25) * k; });
  }

  // ---------- stats
  triangles(): number {
    let t = 0;
    this.scene.traverse((o) => {
      if (!o.visible) return;
      let p: Object3D | null = o; let vis = true;
      while (p) { if (!p.visible) vis = false; p = p.parent; }
      if (!vis) return;
      const m = o as Mesh;
      if (!m.isMesh || !m.geometry) return;
      const per = geo.triangleCount(m.geometry);
      t += (o as InstancedMesh).isInstancedMesh ? per * (o as InstancedMesh).count : per;
    });
    return t;
  }
  lights(): Light[] { return [this.moon, this.fireLight]; }

  dispose(): void {
    this.scene.traverse((o) => { const im = o as InstancedMesh; if (im.isInstancedMesh) im.dispose(); });
    for (const o of this.owned) o.dispose();
    for (const m of this.webMat) m.dispose();
    this.moon.shadow.map?.dispose();
    this.owned = [];
  }
}
