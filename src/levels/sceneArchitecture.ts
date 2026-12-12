import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { AABBCollider, LevelContext } from '../data/types';
import { CelMaterialOptions, GlobalShaderUniforms, createCelMaterial } from '../shaders/celMaterial';
import { createTyndallBeamMaterial } from '../shaders/talismanShaders';
import { loadArtTexture } from '../textures/assetLibrary';

export type Point = [number, number, number];
type Profile = [number, number][];
type Finish = 'plain' | 'rock' | 'sand' | 'snow' | 'plaster' | 'paving' | 'paint' | 'wood' | 'metal' | 'cloth' | 'gilt';
export const stone = '#AE9679', ochre = '#A89176', timber = '#77503B', walnut = '#472E26';
export const red = '#A43327', blue = '#25425A', gold = '#D6A553', ivory = '#E2D3B6';
export const tau = 2 * Math.PI;
const { sin, cos, abs, PI, min, max } = Math;

export function randomAt(seed: number) { const v = sin(seed * 158.314 + 15.713) * 46839.714; return v - Math.floor(v); }

function noise(x: number, y: number, z: number) {
  const lx = Math.floor(x), ly = Math.floor(y), lz = Math.floor(z);
  const w = (v: number) => v * v * (3 - 2 * v);
  const ax = w(x - lx), ay = w(y - ly), az = w(z - lz), lerp = THREE.MathUtils.lerp;
  const row = (i: number) => lerp(randomAt(i), randomAt(i + 1), ax);
  const face = (i: number) => lerp(row(i), row(i + 157), ay);
  const o = lx + 157 * ly + 7559 * lz;
  return lerp(face(o), face(o + 7559), az) * 2 - 1;
}

export function fbm(x: number, y: number, z: number, seed = 0) {
  let total = 0, gain = 0.57;
  for (let oct = 0; oct < 4; oct++) {
    total += gain * noise(x + seed * 13, y - seed, z);
    x = x * 2.07 + 3.3; y = y * 2.03 - 6.2; z = z * 2.11 + 2.4; gain *= 0.5;
  }
  return total;
}

export function sculpt(geometry: THREE.BufferGeometry, deform: (x: number, y: number, z: number) => Point) {
  const pos = geometry.getAttribute('position');
  for (let i = 0; i < pos.count; i++) pos.setXYZ(i, ...deform(pos.getX(i), pos.getY(i), pos.getZ(i)));
  geometry.computeVertexNormals();
  return geometry;
}

export function surface(columns: number, rows: number, sample: (u: number, v: number) => Point, omit?: (u: number, v: number) => boolean) {
  const verts: number[] = [], uvs: number[] = [], idx: number[] = [];
  for (let r = 0; r <= rows; r++) for (let c = 0; c <= columns; c++) {
    verts.push(...sample(c / columns, r / rows));
    uvs.push(c / columns, r / rows);
    if (c === columns || r === rows || omit?.((c + 0.5) / columns, (r + 0.5) / rows)) continue;
    const s = r * (columns + 1) + c, n = s + columns + 1;
    idx.push(s, s + 1, n, n, s + 1, n + 1);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

function pigment(finish: Finish): CelMaterialOptions {
  switch (finish) {
    case 'rock': return { map: loadArtTexture('wall_ochre'), weathering: 1 };
    case 'sand': return { map: loadArtTexture('zada_cliff'), weathering: 2 };
    case 'snow': return { weathering: 6, brushScale: 2.2 };
    case 'plaster': return { map: loadArtTexture('wall_ochre'), weathering: 3 };
    case 'paving': return { map: loadArtTexture('floor_flagstone'), weathering: 4 };
    case 'paint': return { map: loadArtTexture('timber_painted'), preserveColorInThangka: 0.68 };
    case 'wood': return { weathering: 5 };
    case 'metal': return { specularBlob: 0.85, preserveColorInThangka: 0.7 };
    case 'gilt': return { specularBlob: 0.6, preserveColorInThangka: 1, emissiveColor: gold, emissiveIntensity: 0.08 };
    case 'cloth': return { preserveColorInThangka: 0.58, brushScale: 14 };
    default: return {};
  }
}

// Per-level pooled materials: cuts shader compiles & WebGL state switches by ~10x!
const levelPools = new WeakMap<THREE.Object3D, Map<Finish, THREE.ShaderMaterial>>();
const DOUBLE_SIDED_FINISH = new Set<Finish>(['rock', 'sand', 'snow', 'plaster', 'paving', 'cloth', 'paint']);

class Piece extends THREE.Object3D {
  constructor(readonly geometry: THREE.BufferGeometry, readonly tint: string, readonly finish: Finish) { super(); }
}

const tmpMat = new THREE.Matrix4();
const tmpCol = new THREE.Color();

export class Scenery extends THREE.Group {
  at(x: number, y: number, z: number, yaw = 0) {
    const f = new Scenery(); f.position.set(x, y, z); f.rotation.y = yaw; this.add(f); return f;
  }
  part(geometry: THREE.BufferGeometry, tint: string, finish: Finish = 'plain', x = 0, y = 0, z = 0) {
    const p = new Piece(geometry, tint, finish); p.position.set(x, y, z); this.add(p); return p;
  }
  slab(x: number, y: number, z: number, w: number, h: number, d: number, tint: string, finish: Finish = 'wood', _bevel = 0) {
    return this.part(new THREE.BoxGeometry(w, h, d), tint, finish, x, y, z);
  }
  rock(x: number, y: number, z: number, w: number, h: number, d: number, seed: number, tint = stone, _detail = 0) {
    const geo = sculpt(new THREE.DodecahedronGeometry(1, 0), (sx, sy, sz) => {
      const k = 1 + fbm(sx * 1.6, sy * 2.5, sz, seed) * 0.28;
      return [sx * k + sy * 0.12, sy * k, sz * k];
    });
    const r = this.part(geo, tint, 'rock', x, y, z);
    r.scale.set(w, h, d); r.rotation.y = randomAt(seed) * PI;
    return r;
  }
  orb(x: number, y: number, z: number, w: number, h: number, d: number, tint: string, finish: Finish = 'plain', segs = 6) {
    const p = this.part(new THREE.SphereGeometry(1, min(segs, 8), 5), tint, finish, x, y, z);
    p.scale.set(w, h, d); return p;
  }
  turned(x: number, y: number, z: number, profile: Profile, tint = gold, finish: Finish = 'metal', count = 10) {
    return this.part(new THREE.LatheGeometry(profile.map((p) => new THREE.Vector2(...p)), min(count, 12)), tint, finish, x, y, z);
  }
  ring(x: number, y: number, z: number, radius: number, wire: number, tint = gold, finish: Finish = 'metal', sides = 12) {
    return this.part(new THREE.TorusGeometry(radius, wire, 4, min(sides, 16)), tint, finish, x, y, z);
  }
  rod(from: Point, to: Point, r0: number, tint: string, finish: Finish = 'wood', r1 = r0, sides = 6) {
    const dir = new THREE.Vector3(...to).sub(new THREE.Vector3(...from));
    const p = this.part(new THREE.CylinderGeometry(r1, r0, dir.length(), min(sides, 8)), tint, finish);
    p.position.set(...from).addScaledVector(dir, 0.5);
    p.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    return p;
  }
  cord(points: Point[], radius = 0.019, tint = '#8D241C', finish: Finish = 'cloth', steps = points.length * 2) {
    const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
    return this.part(new THREE.TubeGeometry(curve, max(6, Math.ceil(steps * 0.75)), radius, 4), tint, finish);
  }

  bake(globals: GlobalShaderUniforms, castsSun = true, isolated = false) {
    this.updateWorldMatrix(true, true);
    const inv = this.matrixWorld.clone().invert();
    const batches = new Map<Finish, THREE.BufferGeometry[]>();
    const pieces: Piece[] = [], frames: Scenery[] = [];
    this.traverse((ch) => {
      if (ch instanceof Scenery && ch !== this) frames.push(ch);
      if (!(ch instanceof Piece)) return;
      pieces.push(ch);
      const { geometry: geo, finish, tint } = ch;
      geo.applyMatrix4(tmpMat.multiplyMatrices(inv, ch.matrixWorld));
      const count = geo.getAttribute('position').count;
      if (!geo.index) geo.setIndex(Array.from({ length: count }, (_, i) => i));
      if (!geo.hasAttribute('color')) {
        const colors = new Float32Array(count * 3); tmpCol.set(tint);
        for (let i = 0; i < count; i++) tmpCol.toArray(colors, i * 3);
        geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
      }
      const list = batches.get(finish);
      if (list) list.push(geo); else batches.set(finish, [geo]);
    });
    for (const p of pieces) p.removeFromParent();
    for (const f of frames.reverse()) if (!f.children.length) f.removeFromParent();

    let top: THREE.Object3D = this;
    while (top.parent instanceof Scenery) top = top.parent;
    let pool = !isolated ? levelPools.get(top) : undefined;
    if (!isolated && !pool) { pool = new Map(); levelPools.set(top, pool); }

    for (const [finish, parts] of batches) {
      let mat = pool?.get(finish);
      if (!mat) {
        mat = createCelMaterial(globals, { ...pigment(finish), doubleSided: DOUBLE_SIDED_FINISH.has(finish), vertexColors: true });
        pool?.set(finish, mat);
      }
      const merged = mergeGeometries(parts);
      for (const p of parts) p.dispose();
      const mesh = new THREE.Mesh(merged, mat);
      mesh.name = finish;
      mesh.userData.castsSun = castsSun;
      this.add(mesh);
    }
    return this;
  }
}

export function releaseLevel(root: THREE.Group) {
  levelPools.delete(root);
  root.removeFromParent();
  const mats = new Set<THREE.Material>(), geos = new Set<THREE.BufferGeometry>();
  root.traverse((ch) => {
    if (ch instanceof THREE.Mesh || ch instanceof THREE.Points || ch instanceof THREE.Line) {
      geos.add(ch.geometry);
      if (ch instanceof THREE.InstancedMesh) ch.dispose();
      for (const m of [ch.material].flat()) mats.add(m);
    }
  });
  for (const g of geos) g.dispose();
  for (const m of mats) m.dispose();
}

export function collider(ctx: LevelContext, x: number, y: number, z: number, w: number, h: number, d: number, id?: string) {
  const box: AABBCollider = { minX: x - w / 2, maxX: x + w / 2, minY: y - h / 2, maxY: y + h / 2, minZ: z - d / 2, maxZ: z + d / 2, enabled: true, id };
  ctx.addCollider(box);
  return box;
}

export function fitCollider(ctx: LevelContext, obj: THREE.Object3D, id?: string): AABBCollider {
  obj.updateWorldMatrix(true, false);
  const b = new THREE.Box3().setFromObject(obj, true);
  return collider(ctx, (b.min.x + b.max.x) / 2, (b.min.y + b.max.y) / 2, (b.min.z + b.max.z) / 2, b.max.x - b.min.x, b.max.y - b.min.y, b.max.z - b.min.z, id);
}

export function liftGate(gate: THREE.Group, box: AABBCollider, bottom: number) {
  const h = box.maxY - box.minY;
  gate.position.y = bottom + h / 2;
  box.minY = bottom; box.maxY = bottom + h;
  box.isLowDoorHeader = bottom >= 1 && bottom < 1.74;
  box.enabled = bottom < 2.2;
}

export function rubble(parent: Scenery, x: number, y: number, z: number, count: number, seed: number, size = 1, ctx?: LevelContext) {
  const pile = parent.at(x, y, z, seed * 1.7);
  for (let i = 0; i < count; i++) {
    const a = i * 2.4, dist = Math.sqrt(i / count) * size;
    const rad = (0.42 - (i / count) * 0.34) * (0.55 + randomAt(seed + i) * 0.65) * size;
    const tint = [stone, '#876D58', '#C7AF90', ochre][i % 4];
    if (i % 4 === 1) pile.slab(cos(a) * dist, rad * 0.3, sin(a) * dist, rad * 2, rad, rad * 1.3, tint, 'rock').rotation.set(0.18, a, -0.25);
    else pile.rock(cos(a) * dist, rad * 0.22, sin(a) * dist, rad, rad * 0.72, rad * 1.15, seed + i, tint);
  }
  if (ctx) {
    pile.updateWorldMatrix(true, false);
    const base = pile.matrixWorld.elements[13];
    for (const p of pile.children) if (new THREE.Box3().setFromObject(p, true).max.y > base + 0.18) fitCollider(ctx, p, 'rubble');
  }
}

interface GroundOptions {
  opening?: { center: number; radius: number; edge?: (angle: number) => number };
  snow?: (east: number, south: number) => number;
  contacts?: [number, number, number, number][];
}

export function paving(parent: Scenery, east: number, south: number, width: number, depth: number, tint = ochre, { opening, snow, contacts }: GroundOptions = {}) {
  const floor = parent.at(east, 0, south);
  const h = (s: number, a: number) => -0.012 + 0.034 * fbm(s, 0, a);
  let ground: THREE.BufferGeometry;
  if (opening) {
    const north = -depth / 2 - opening.center, end = depth / 2 - opening.center;
    ground = surface(44, 14, (u, out) => {
      const a = u * tau, edge = min(width / 2 / max(0.0001, abs(cos(a))), (sin(a) > 0 ? end : -north) / max(0.0001, abs(sin(a))));
      const dist = THREE.MathUtils.lerp(opening.edge?.(a) ?? opening.radius, edge, out);
      const sx = cos(a) * dist, sz = sin(a) * dist + opening.center;
      return [sx, h(sx, sz) + (snow?.(sx, sz) ?? 0), sz];
    });
  } else {
    const res = contacts ? 1.5 : 0.75;
    ground = surface(max(4, Math.ceil(width * res)), max(4, Math.ceil(depth * res)), (u, v) => {
      const sx = (u - 0.5) * width, sz = (0.5 - v) * depth;
      return [sx, h(sx, sz), sz];
    });
  }
  if (contacts) {
    const pos = ground.getAttribute('position'), col = new THREE.Color(tint);
    const colors = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) {
      const sx = pos.getX(i) + east, sz = pos.getZ(i) + south;
      let sh = 1;
      for (const [cx, cz, sw, sl] of contacts) {
        const dx = max(abs(sx - cx) - sw * 0.5, 0), dz = max(abs(sz - cz) - sl * 0.5, 0);
        sh = min(sh, 1 - 0.76 * Math.exp(-8 * (dx * dx + dz * dz)));
      }
      colors[i * 3] = col.r * sh; colors[i * 3 + 1] = col.g * sh; colors[i * 3 + 2] = col.b * sh;
    }
    ground.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  }
  floor.part(ground, tint, snow ? 'snow' : 'paving');
}

export function buildCanyon(parent: Scenery, east: number, south: number, length: number, base: number, height: number, facing: number, seed: number, relief: number, tint = '#C7AC87') {
  const cliff = parent.at(east, base, south), count = max(12, Math.ceil(length * 0.75));
  const ridges = Array.from({ length: count + 1 }, (_, i) => {
    const a = (i / count - 0.5) * length;
    return fbm(a * 0.14, seed, 4) + 0.3 * fbm(a * 0.45, seed, 3);
  });
  const mesh = surface(count, 14, (u, up) => {
    const a = (u - 0.5) * length, ridge = ridges[Math.round(u * count)], rise = up * height * (0.84 + 0.36 * ridge);
    const bend = a + 0.36 * sin(rise * 0.54 + a * 0.7) + up * ridge;
    const seam = rise * 0.57 + ridge * 0.55 + 0.13 * sin(a * 1.6);
    const face = ridge * 0.55 + abs(fbm(bend * 0.69, rise * 0.046, seed)) * 1.12 + (0.24 * Math.tanh(sin(seam * PI) * 6) + 0.12 * sin(seam * tau)) * 0.48 + 0.23 * fbm(a * 1.4, rise * 1.3, seed);
    return [facing * relief * (face - Math.floor(up * 5) * 0.06 - up * 0.38), rise, a];
  });
  cliff.part(mesh, tint, 'sand');
  const rim = mesh.getAttribute('position');
  cliff.part(surface(count, 2, (u, up) => {
    const idx = rim.count - count - 1 + Math.round(count * u);
    return [rim.getX(idx) - facing * up * relief * 2, rim.getY(idx) - up * up * 2, rim.getZ(idx)];
  }), tint, 'sand');
}

export function mesa(parent: Scenery, east: number, base: number, south: number, radius: number, height: number, seed: number) {
  const batter = 0.32 + randomAt(seed * 13.7) * 0.53, lean = (randomAt(seed - 6) - 0.5) * 1.12;
  parent.part(surface(10, 6, (u, up) => {
    const a = tau * u, sx = cos(a), sz = sin(a);
    const taper = up === 1 ? 0 : 1 - batter * up - 0.12 * Math.floor(up * 4) / 4;
    const rift = fbm(sx * 3.5, up, sz * 3.5, seed);
    const w = radius * taper * (1 + rift * 0.42 + 0.065 * sin(30 * up + rift));
    return [sx * w + up * radius * lean, height * up * (1 + (up === 1 ? 0 : rift * 0.086)), sz * w];
  }), '#D4B993', 'sand', east, base, south);
}

export function caveShell(parent: Scenery, start: number, end: number, width: number, height: number, seed: number, sidePassage = false, grotto = false, ctx?: LevelContext, leftRecess = 0) {
  const half = width / 2, depth = start - end;
  parent.part(surface(24, max(8, Math.ceil(depth * 1.4)), (u, v) => {
    const a = u * PI, south = start - v * depth, arc = sin(a), side = -cos(a);
    const haunch = Math.sign(side) * Math.pow(abs(side), 0.54), rise = Math.pow(arc, 0.78) * (height + 0.75) - 0.75;
    const wave = fbm(haunch * 2, rise * 0.53, south * 0.43, seed);
    const outward = wave * 0.84 + Math.tanh(5 * sin(rise * 4.6 + south * 0.38 + wave)) * 0.15 + 0.24 * sin(south * 1.5 + seed);
    const radial = half + 0.45 + outward + (seed === 2 && rise < 3.6 ? 0.55 : 0);
    const horiz = rise < 2.1 ? Math.sign(side) * max(half - 0.18, abs(haunch) * radial) : haunch * radial;
    return [horiz, rise + arc * (wave * 0.97 + 0.3 * sin(south * 0.86)), south + 0.14 * wave];
  }, (u, v) => { const s = start - v * depth; return sidePassage && u > 0.79 && s > 0.45 && s < 5.4; }), grotto ? '#776E60' : '#99826C', 'rock');
  for (let i = 0; i < depth * 2; i++) {
    const sign = i % 2 ? 1 : -1, s = start - randomAt(i + seed * 11) * depth;
    if (sidePassage && sign === 1 && s > -0.6 && s < 6.4) continue;
    const sz = randomAt(i + 8) * 0.65 + 0.62, over = i % 3 !== 0;
    const boulder = parent.rock(sign * (half * (over ? 0.77 : 1) + 0.46), over ? height * 0.77 + 0.7 * randomAt(i) : 0.24, s, sz, over ? 0.8 : sz * 0.86, sz * 1.4, i, grotto ? '#665E55' : '#947C63');
    if (sign < 0 && !over) boulder.position.x -= leftRecess;
    if (!over && ctx) fitCollider(ctx, boulder, 'cave_rock');
    if (grotto && over) {
      const sx = sign * (2 + randomAt(i) * 4.5);
      for (let sp = 0; sp < 3; sp++) {
        const reach = 0.7 + randomAt(i * 4 + sp) * 2.2, ox = sx + (sp - 1) * 0.38;
        parent.rod([ox, height - reach - 0.45, s], [ox + 0.18, height + 0.52, s + 0.1], 0.018, '#88816F', 'rock', 0.3 + 0.13 * randomAt(i));
      }
    }
  }
}

export function rockFace(parent: Scenery, east: number, south: number, width: number, height: number, yaw = 0, seed = 1) {
  const wall = parent.at(east, 0, south, yaw);
  wall.part(surface(max(6, Math.ceil(width * 1.2)), max(4, Math.ceil(height * 1.2)), (u, v) => {
    const s = width * (u - 0.5), r = v * (height + 0.8) - 0.4, l = fbm(s * 0.9, r, 0, seed);
    return [s, r, 0.42 * l + 0.11 * sin(3 * r + s + l) - 0.24];
  }), '#99836B', 'rock');
  for (let i = 0; i < width; i += 1.4) wall.rock(i - width / 2 + 0.7, height * 0.83, 0.04, 1.1, 0.6 + randomAt(seed + i), 0.86, i, '#776451');
  return wall;
}

export function paintedRail(parent: Scenery, x: number, y: number, z: number, w: number, h: number, d: number) {
  const rail = parent.slab(x, y, z, w, h, d, '#FFF3DE', 'paint');
  const uv = rail.geometry.getAttribute('uv');
  for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) * w) / (h * 5.7), 0.814 + uv.getY(i) * 0.18);
  return rail;
}

function cloudBracket(parent: Scenery, east: number, up: number, dir: number, size: number, depth: number) {
  const s = new THREE.Shape();
  s.moveTo(0, 0); s.lineTo(1.02, 0);
  s.bezierCurveTo(1.02, -0.17, 0.96, -0.26, 0.77, -0.22);
  s.bezierCurveTo(0.69, -0.43, 0.61, -0.45, 0.44, -0.39);
  s.bezierCurveTo(0.34, -0.67, 0.14, -0.61, 0, -0.64); s.closePath();
  const f = parent.at(east, up, 0, dir < 0 ? PI : 0);
  f.part(new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false, curveSegments: 3 }), red, 'wood', 0, 0, -depth / 2).scale.set(size, size, 1);
  for (const sign of [-1, 1]) {
    const sc: Point[] = [];
    for (let l = 0; l < 3; l++) for (let i = 0; i <= 6; i++) {
      const a = i * 1.05, dist = (0.164 - l * 0.035) * (i + 1) / 7;
      sc.push([size * (0.19 + l * 0.31 + dist * cos(a)), size * (-0.33 + 0.105 * l + dist * sin(a)), sign * (depth / 2 + 0.021)]);
    }
    f.cord(sc, size * 0.016, gold, 'gilt', 14);
  }
}

export function tieBeam(parent: Scenery, from: Point, to: Point, size = 1) {
  const len = Math.hypot(to[0] - from[0], to[2] - from[2]);
  const b = parent.at((from[0] + to[0]) / 2, from[1], (from[2] + to[2]) / 2, Math.atan2(from[2] - to[2], to[0] - from[0]));
  b.slab(0, 0, 0, len + 0.62 * size, size * 0.48, size * 0.45, walnut);
  paintedRail(b, 0, 0.045 * size, 0, len + 0.58 * size, size * 0.31, size * 0.48);
  b.slab(0, -0.19 * size, 0, len + 0.46 * size, size * 0.1, size * 0.5, red);
  for (const s of [-1, 1]) {
    cloudBracket(b, s * (len / 2 - 0.13 * size), -0.25 * size, -s, min(size * 1.12, len * 0.42), 0.27 * size);
    b.slab(s * len / 2, -0.28 * size, 0, size * 0.98, size * 0.14, size * 0.56, red);
  }
}

export function portalFrame(parent: Scenery, width: number, height: number, low = false) {
  const sc = low ? 0.54 : 1;
  for (const s of [-1, 1]) {
    const rows = Math.ceil(height / 0.43);
    for (let r = 0; r < rows; r++) parent.slab(s * (width / 2 + 0.39 * sc), height * (r + 0.5) / rows, 0.04, 0.51 * sc, height / rows - 0.009, 0.78 + 0.1 * randomAt(r), r % 3 ? stone : '#C1AE91', 'rock');
    parent.slab(s * (width / 2 + 0.11 * sc), height / 2, 0.07, 0.22 * sc, height, 0.86, walnut);
    parent.slab(s * (width / 2 + 0.12 * sc), height / 2, 0.508, 0.215 * sc, height, 0.055, '#F9D8B9', 'paint');
  }
  parent.slab(0, 0.033, 0.13, width + 0.4, 0.068, 1.24, stone, 'rock');
  if (!low) parent.slab(0, 0.015, 0.8, width + 0.62, 0.048, 0.42, ochre, 'rock');
  parent.slab(0, height + 0.17 * sc, 0.05, width + 1.25 * sc, 0.34 * sc, 0.98, red);
  paintedRail(parent, 0, height + 0.36 * sc, 0.075, width + 1.55 * sc, 0.27 * sc, 1.02);
  parent.slab(0, height + 0.55 * sc, 0.08, width + 1.78 * sc, 0.12 * sc, 1.15, walnut);
  for (const face of [-1, 1]) {
    const br = parent.at(0, 0, face * 0.39);
    for (const s of [-1, 1]) cloudBracket(br, s * (width * 0.5 + 0.1 * sc), height + (low ? 0.09 : 0), -s, sc * 0.79, 0.21);
  }
}

export function portal(parent: Scenery, ctx: LevelContext, globals: GlobalShaderUniforms, x: number, base: number, z: number, width: number, height: number, yaw = 0, grille = false) {
  const frame = parent.at(x, base, z, yaw);
  portalFrame(frame, width, height);
  for (const s of [-1, 1]) {
    const j = frame.localToWorld(new THREE.Vector3(s * (width / 2 + 0.324), height / 2, 0.07));
    collider(ctx, j.x, j.y, j.z, 0.648, height, 0.94, 'door_jamb');
  }
  const gate = frame.at(0, height / 2, -0.18), count = Math.ceil(width / 0.32) * 2;
  for (let i = 0; i < count; i++) {
    const side = ((i + 0.5) / count - 0.5) * width;
    if (grille) { if (i % 2 === 0) gate.rod([side, -height / 2, 0], [side, height / 2, 0], 0.06, '#433738', 'metal'); }
    else gate.slab(side, 0, 0, width / count - 0.004, height, 0.25, ['#714330', '#603629', '#824631'][i % 3], 'wood');
  }
  for (const lv of [-0.36, 0.08, 0.37]) {
    gate.slab(0, height * lv, 0.13, width, 0.143, 0.075, '#483B35', 'metal');
    for (let i = 1; i < count; i += 2) gate.orb((i / count - 0.5) * width, height * lv, 0.17, 0.036, 0.036, 0.023, '#B48F63', 'metal', 5);
  }
  if (!grille) for (const s of [-1, 1]) { gate.orb(s * 0.235, 0.05, 0.15, 0.098, 0.098, 0.055, gold, 'metal'); gate.ring(s * 0.235, -0.06, 0.22, 0.12, 0.023); }
  return gate.bake(globals, false);
}

export function clerestory(parent: Scenery, width: number, height: number, lit = false) {
  const taper = (r: number) => width * (1 - 0.13 * r);
  const pane = surface(1, 1, (u, r) => [(u - 0.5) * taper(r), (r - 0.5) * height, -0.73]);
  if (lit) parent.add(new THREE.Mesh(pane, new THREE.MeshBasicMaterial({ color: '#FFF4CF', side: THREE.DoubleSide })));
  else parent.part(pane, '#141015', 'plain');
  for (const s of [-1, 1]) {
    parent.slab(s * width * 0.48, 0, -0.32, width * 0.144, height + 0.16, 0.89, '#33221F').rotation.z = s * Math.atan(0.065 * width / height);
    parent.slab(0, s * height * 0.5, -0.31, width * 1.15, 0.12, 0.96, walnut);
  }
  const bars = lit ? 7 : 2;
  for (let i = 1; i <= bars; i++) parent.slab((i / (bars + 1) - 0.5) * width * 0.91, 0, -0.19, 0.058, height, 0.092, timber);
  parent.slab(0, height * 0.5 + 0.11, 0.03, width + 0.37, 0.19, 0.46, red);
  paintedRail(parent, 0, height * 0.5 + 0.235, 0.04, width + 0.56, 0.128, 0.56);
  if (!lit) parent.slab(0, height * 0.13, -0.06, width, 0.069, 0.12, '#873426');
}

export function plasterWall(parent: Scenery, east: number, south: number, yaw: number, width: number, height: number, tint = stone, base = 0, batter = 0) {
  const wall = parent.at(east, base, south, yaw);
  wall.part(surface(max(2, Math.ceil(width * 0.75)), max(2, Math.ceil(height * 0.75)), (u, v) => {
    const s = (u - 0.5) * width, r = v * height;
    return [s, r, 0.073 * fbm(s * 1.7, r * 1.2, east + south) - batter * r];
  }), tint, 'plaster');
  if (base === 0) {
    const count = Math.ceil(width / 1.18);
    for (let i = 0; i < count; i++) wall.slab(((i + 0.5) / count - 0.5) * width, 0.17, 0, width / count - 0.009, 0.38 + randomAt(i) * 0.075, 0.38, i % 2 ? '#8A755F' : ochre, 'rock');
    wall.slab(0, 0.46, -batter * 0.46, width, 0.115, 0.31, '#854637', 'plaster');
  }
  return wall;
}

export function fortress(parent: Scenery, east: number, base: number, south: number, yaw: number, width: number, height: number, seed: number, ruined = true, tint = ivory, depth = 3.8, ctx?: LevelContext) {
  const wing = parent.at(east, base, south, yaw), batter = 0.095, ridge = height * batter;
  const gap = ruined ? min(width * 0.35, 3.25) : 0, sign = seed % 2 ? 1 : -1, intact = width - gap;
  const main = wing.at(-sign * gap / 2, 0, 0), sill = height * 0.58, opening = min(1.92, height * 0.255);
  const count = max(1, Math.floor(intact / 3.25)), bay = intact / count, ap = min(1.16, bay * 0.42);
  const face = (l: number, b: number, sp: number, ri: number) => main.part(surface(max(2, Math.ceil(sp * 0.7)), max(2, Math.ceil(ri * 0.7)), (u, v) => {
    const s = l + sp * u, el = b + ri * v;
    return [s, el, fbm(s * 1.5, el * 1.2, seed) * 0.078 - el * batter];
  }), tint, 'plaster');
  face(-intact / 2, -0.15, intact, sill + 0.15); face(-intact / 2, sill + opening, intact, height - sill - opening);
  for (let i = 0; i < count; i++) {
    const c = (i + 0.5) * bay - intact / 2;
    face(c - bay / 2, sill, (bay - ap) / 2, opening); face(c + ap / 2, sill, (bay - ap) / 2, opening);
    const fr = main.at(c, sill + opening / 2, -batter * (sill + opening / 2) + 0.06);
    fr.rotation.x = -Math.atan(batter); clerestory(fr, ap, opening);
  }
  main.slab(0, height - 0.2, -ridge, intact + 0.19, 0.48, 0.53, '#4C2421'); main.slab(0, height - 0.34, -ridge, intact + 0.23, 0.109, 0.574, '#8B392C');
  main.slab(0, height + 0.1, -ridge, intact + 0.32, 0.14, 0.62, '#EADDBD', 'rock'); main.slab(0, height - 0.5, -ridge, intact + 0.19, 0.1, 0.47, walnut);
  for (let ox = 0.2; ox < intact; ox += 0.65) main.slab(ox - intact / 2, height - 0.64, -ridge - 0.53, 0.17, 0.2, 1.85 + 0.48 * randomAt(ox + seed), timber);
  main.slab(0, height / 2, -depth, intact, height, 0.34, ochre, 'plaster');
  for (const e of [-1, 1]) {
    const sd = main.at(e * intact / 2, 0, 0);
    sd.part(surface(3, 5, (a, up) => [0, height * up, -depth * a - (1 - a) * up * ridge]), tint, 'plaster');
    sd.slab(0, height - 0.17, -(depth + ridge) / 2, 0.26, 0.45, depth - ridge, '#732620');
    sd.slab(0, height + 0.09, -(depth + ridge) / 2, 0.33, 0.14, depth - ridge + 0.2, ivory, 'rock');
  }
  if (!ruined) return wing;
  const start = width / 2 - gap;
  wing.part(surface(10, 6, (u, v) => {
    const r = fbm(u * 9, v * 5, seed), len = u * (0.94 + r * 0.069 - v * 0.143), rise = v * height * (0.844 - 0.694 * u + r * 0.189);
    return [sign * (start - 0.032 + gap * len), rise - 0.053, 0.137 - rise * batter + r * 0.083];
  }), tint, 'plaster');
  const courses = Math.ceil(height / 0.36);
  for (let row = 0; row < courses; row++) {
    const f = row / courses, sp = gap * min(1, 1.34 - f * 1.3 + 0.21 * (randomAt(row + seed) - 0.5));
    const rise = (row + 0.5) * height / courses, parts = max(1, Math.ceil(sp / (row % 2 ? 0.62 : 0.78)));
    for (let pc = 0; pc < parts; pc++) {
      const len = sp / parts, cr = pc === parts - 1 || f > 0.48;
      wing.slab(sign * (start + (pc + 0.5) * len), rise, -rise * batter - 0.22, len, height / courses, 0.53 + 0.08 * randomAt(pc + row), cr ? '#AE805A' : '#C1A182', 'rock').rotation.z = (randomAt(row + pc * 3) - 0.5) * (cr ? 0.28 : 0.08);
      if (cr && pc === parts - 1 && row % 3 === 1) wing.rock(sign * (start + sp - 0.078), rise, -rise * batter - 0.13, 0.23, 0.193, 0.222, row + seed, '#A57B5C');
    }
  }
  for (let i = 0; i < 4; i++) {
    const rise = height * (0.84 - 0.06 * i);
    const b = wing.slab(sign * (start + gap * 0.24), rise, -rise * batter - 0.37 * i, gap * (0.95 + randomAt(i) * 0.42), 0.17, 0.22, timber);
    b.rotation.set(0.1, i * 0.18, sign * (0.18 - i * 0.19));
  }
  rubble(wing, sign * (width / 2 - 0.6), 0, 0.32, 9, seed, 1.17, ctx);
  return wing;
}

export function bridge(parent: Scenery, ctx: LevelContext, start: number, end: number, level: number, width: number, sag: number, seed: number, registerElevation = ctx.addElevationZone) {
  const length = start - end, count = Math.ceil(length / 0.42), floor = (a: number) => level - sin(PI * a) * sag;
  registerElevation({ minX: -width / 2, maxX: width / 2, minZ: end, maxZ: start, getFloorY: (_e, s) => floor((start - s) / length) });
  const pt = (a: number, side: number, lift = 0): Point => [side * (width / 2 - 0.16 - 0.074 * sin(a * 13)) + 0.156 * sin(a * 8 + seed), floor(a) + lift, start - length * a];
  for (let i = 0; i < count; i++) {
    const a = (i + 0.5) / count, j = randomAt(i + seed), c = pt(a, 0);
    parent.slab(c[0] + (j - 0.5) * 0.37, c[1] - 0.056, c[2], width + 0.49 * j, 0.116, (length / count) * (0.76 + 0.18 * randomAt(i)), ['#96765B', '#71513D', '#B09A77', '#86614C'][i % 4], 'wood')
      .rotation.set((randomAt(i) - 0.5) * 0.15, (j - 0.5) * 0.34 / width, sin(i * 3.4) * 0.015);
    if (i % 7 === 2 && i < count - 2) {
      const s = i % 2 ? -1 : 1;
      parent.slab(...pt(a, s * 0.67, 0.048), width * 0.53, 0.081, 0.184, '#70503B', 'wood').rotation.set(0.04, s * (0.31 + j * 0.25), 0.029);
    }
  }
  const spans = Math.ceil(length / 3);
  for (const s of [-1, 1]) {
    parent.cord(Array.from({ length: 9 }, (_, i) => pt(i / 8, s * 0.8, -0.15)), 0.079, walnut, 'wood');
    for (let i = 0; i <= spans; i++) {
      const a = i / spans, pitch = s * (1.02 + 0.045 * sin(i + seed)), top = pt(a, pitch, 0.99);
      const pb = fitCollider(ctx, parent.rod(pt(a, s, -0.45), pt(a, pitch, 1.19), 0.094, timber, 'wood', 0.077), 'bridge_post');
      pb.minX -= 0.04; pb.maxX += 0.04; pb.minZ -= 0.04; pb.maxZ += 0.04;
      parent.ring(...pt(a, pitch, 0.96), 0.091, 0.026, '#AC916B', 'cloth', 8).rotation.x = PI / 2;
      if (i === spans) continue;
      const next = (i + 1) / spans, ctr = pt((a + next) / 2, s), nTop = pt(next, s * (1.02 + 0.045 * sin(i + 1 + seed)));
      const l = min(top[0], ctr[0], nTop[0]), r = max(top[0], ctr[0], nTop[0]);
      collider(ctx, (l + r) / 2, ctr[1] + 0.48, ctr[2], r - l + 0.14, 1.3, length / spans + 0.08, 'bridge_rail');
      parent.cord([top, pt((a + next) / 2, s, 0.64), pt(next, s * (1.02 + 0.045 * sin(i + 1 + seed)), 0.99)], 0.034, '#B49B78');
      parent.cord([pt(a, s), pt((a + next) / 2, s, -0.07), pt(next, s)], 0.045, '#887258');
    }
  }
}

export function vessel(parent: Scenery, x: number, y: number, z: number, size = 1, brass = false) {
  const j = parent.at(x, y, z); j.scale.setScalar(size);
  j.turned(0, 0, 0, [[0, 0], [0.18, 0], [0.26, 0.13], [0.32, 0.29], [0.29, 0.42], [0.15, 0.55], [0.11, 0.68], [0.19, 0.75], [0.1, 0.69], [0, 0.41]], brass ? '#BC8742' : '#915739', brass ? 'metal' : 'plain', 10);
  for (const [r, ry] of [[0.307, 0.29], [0.186, 0.736]]) j.ring(0, ry, 0, r, 0.016, brass ? gold : '#AD8060', brass ? 'metal' : 'plain', 10).rotation.x = PI / 2;
  return j;
}

export function bowl(parent: Scenery, x: number, y: number, z: number, size = 1, skull = false) {
  const c = parent.at(x, y, z); c.scale.setScalar(size);
  c.turned(0, 0, 0, [[0, 0], [0.085, 0.02], [0.126, 0.076], [0.194, 0.19], [0.15, 0.13], [0, 0.047]], skull ? '#CEB28C' : '#B58348', skull ? 'plain' : 'metal', 10);
  if (skull) c.orb(0, 0.142, 0, 0.158, 0.023, 0.149, '#684A39');
  else c.ring(0, 0.184, 0, 0.189, 0.011, gold, 'metal', 10).rotation.x = PI / 2;
  return c;
}

export function scroll(parent: Scenery, x: number, y: number, z: number, yaw: number) {
  const p = parent.at(x, y + 0.052, z, yaw);
  p.rod([-0.28, 0, 0], [0.28, 0, 0], 0.055, '#D4BD94', 'cloth', 0.056, 8);
  for (const s of [-1, 1]) { p.ring(s * 0.126, 0, 0, 0.055, 0.01, red, 'cloth', 8).rotation.y = PI / 2; p.rod([s * 0.28, 0, 0], [s * 0.315, 0, 0], 0.026, walnut); }
}

export function fieldRecorder(parent: Scenery, globals: GlobalShaderUniforms, x: number, y: number, z: number) {
  const r = parent.at(x, y, z, -0.18);
  r.slab(0, 0, 0, 0.176, 0.081, 0.28, '#444349', 'metal');
  r.slab(0, 0.042, -0.042, 0.132, 0.01, 0.084, '#81918B', 'metal');
  const led = new THREE.Mesh(new THREE.CylinderGeometry(0.027, 0.028, 0.012, 8), createCelMaterial(globals, { color: '#A63B29', emissiveColor: '#FF4221', emissiveIntensity: 1.42, preserveColorInThangka: 1 }));
  led.position.set(0, 0.047, 0.064); r.add(led);
  return r.bake(globals, false);
}

export function fieldNote(parent: Scenery, globals: GlobalShaderUniforms, x: number, y: number, z: number) {
  const n = parent.at(x, y, z, 0.15);
  n.slab(0, -0.006, 0, 0.325, 0.026, 0.257, '#AD7851', 'cloth');
  n.part(surface(4, 3, (u, v) => [(u - 0.5) * 0.322, 0.016 + 0.33 * max(0, u - v - 0.63) ** 2, (v - 0.5) * 0.251]), ivory, 'cloth');
  n.rod([0.103, 0.017, 0.081], [0.103, 0.022, 0.081], 0.023, red, 'cloth');
  return n.bake(globals, false);
}

export function cabinet(parent: Scenery, x: number, y: number, z: number, yaw: number, w = 1.84, d = 0.76, h = 0.82) {
  const c = parent.at(x, y, z, yaw);
  c.slab(0, h / 2, 0, w - 0.16, h * 0.84, d - 0.12, walnut);
  for (const s of [-1, 1]) {
    for (const f of [-1, 1]) c.slab(s * (w / 2 - 0.108), h / 2, f * (d / 2 - 0.09), 0.14, h, 0.14, timber);
    const p = c.at(0, h / 2, s * (d / 2 - 0.055), s < 0 ? PI : 0), n = Math.ceil(w / 0.86);
    for (let i = 0; i < n; i++) {
      const sp = (w - 0.34) / n, sx = (i + 0.5 - n / 2) * sp;
      p.slab(sx, -0.04, 0, sp - 0.048, h * 0.56, 0.054, '#964832');
      p.slab(sx, -0.04, 0.027, sp - 0.125, h * 0.41, 0.012, '#EEC1A1', 'paint');
      p.ring(sx, 0.01, 0.051, 0.043, 0.009, gold, 'metal', 8);
    }
    paintedRail(p, 0, h * 0.306, 0, w - 0.077, 0.128, 0.126);
  }
  c.slab(0, h - 0.074, 0, w, 0.13, d, walnut);
  c.slab(0, h - 0.028, 0, w + 0.06, 0.056, d + 0.05, '#96654A');
  return c;
}

export function offeringChest(parent: Scenery, ctx: LevelContext, x: number, z: number, yaw: number) {
  const c = cabinet(parent, x, 0, z, yaw);
  bowl(c, -0.26, 0.82, 0); vessel(c, -0.7, 0.82, -0.06, 0.54); scroll(c, 0.42, 0.82, 0.06, 0.12);
  fitCollider(ctx, c, 'offering_chest');
  fitCollider(ctx, vessel(c, 1.26, 0, 0.06, 0.88), 'offering_jar');
}

export function buildGugeAltarEnsemble(parent: Scenery, ctx: LevelContext) {
  const altar = cabinet(parent, 0, 0, 0, 0, 2.76, 1.58, 0.956);
  collider(ctx, 0, 0.6, 0.04, 2.86, 1.2, 1.74, 'guge_altar');
  for (const [ctr, w, tint] of [[-0.92, 0.32, '#B68141'], [0.04, 1.12, '#DFC698'], [0.97, 0.22, red]] as const) {
    const run = (u: number, up: number, off: number): Point => {
      const s = (u - 0.5) * w, dist = (1 - up) * 2.26, fall = max(0, dist - 1.56);
      const fold = 0.022 * sin(24 * s + up * 1.8);
      return [ctr + s - 0.13 * fall + up * 0.036, 0.978 + off + fold * 0.35 - fall * (0.78 + 0.16 * sin(7 * s + ctr)), -0.73 + min(1.56, dist) + (fall > 0 ? fold + off + fall * 0.05 : 0)];
    };
    altar.part(surface(10, 8, (u, v) => run(u, v, 0)), tint, 'cloth');
    for (const s of [0.04, 0.93]) altar.part(surface(1, 8, (u, v) => run(s + u * 0.033, v, 0.005)), ctr > 0.9 ? gold : red, 'cloth');
  }
  bowl(altar, -1.06, 0.976, 0.12, 1.17, true); bowl(altar, 0.53, 0.985, -0.38, 1.04); bowl(altar, 1.063, 0.97, -0.08, 0.79);
  scroll(altar, -0.64, 0.98, -0.42, 0.25); scroll(altar, 0.68, 0.99, 0.46, -0.16);
  altar.orb(-0.22, 0.99, -0.39, 0.15, 0.053, 0.124, '#847166');
  for (let i = 0; i < 3; i++) altar.rod([-0.22, 1, -0.39], [-0.26 + i * 0.05, 1.4 + i * 0.04, -0.38], 0.006, walnut);
}

export function drum(parent: Scenery, x: number, y: number, z: number, r: number, yaw: number, dbl = false) {
  const m = parent.at(x, y, z, yaw); m.scale.setScalar(r);
  const sh = m.at(0, 0, 0); sh.rotation.z = PI / 2;
  sh.turned(0, 0, 0, [[0, -0.78], [1, -0.78], [dbl ? 0.48 : 1.06, 0], [1, 0.78], [0, 0.78]], red, 'wood', 12);
  for (const s of [-1, 1]) {
    sh.rod([0, 0.77 * s, 0], [0, 0.8 * s, 0], 0.96, ivory, 'cloth', 0.96, 12);
    sh.ring(0, 0.766 * s, 0, 0.99, 0.071, gold, 'metal', 12).rotation.x = PI / 2;
    sh.ring(0, 0.61 * s, 0, dbl ? 0.92 : 1.026, 0.066, '#38766B', 'cloth', 12).rotation.x = PI / 2;
  }
  if (dbl) sh.cord([[0.48, 0, 0], [1, 0.12, 0.32], [1.1, -0.6, 1.1], [1.1, -1.8, 0.77]], 0.05);
  return m;
}

export function buildDetailedDryWell(parent: Scenery, ctx: LevelContext) {
  const well = parent.at(0, 0, -9.8);
  collider(ctx, 0, 0.575, -9.8, 3.16, 1.15, 3.16, 'dry_well');
  for (let c = 0; c < 3; c++) for (let b = 0; b < 12; b++) {
    const seed = c * 12 + b, a = (b + (c % 2) * 0.5) * tau / 12;
    const p = sculpt(new THREE.BoxGeometry(0.51, 0.25, c === 2 ? 0.56 : 0.46), (sx, sy, sz) => {
      const dist = 1.26 + sz + 0.044 * noise(sx * 7, sy * 9, seed);
      return [sin(sx) * dist, sy + 0.017 * noise(sx * 8, sz * 9, seed), cos(sx) * dist];
    });
    well.part(p, ['#B19E84', '#B7A58C', '#95816B', '#C3B196'][seed % 4], 'rock', 0, c * 0.254 + 0.122, 0).rotation.y = a;
  }
  well.turned(0, 0, 0, [[1.19, 0.69], [1.19, -0.3], [0.91, -3.2], [0, -3.2]], '#392E29', 'rock', 14);
  well.part(new THREE.CircleGeometry(1.04, 14), '#100F13', 'plain', 0, -1.4, 0).rotation.x = -PI / 2;
  rubble(well, 1.66, 0, 0.36, 7, 3, 0.65, ctx); rubble(well, -1.46, 0, -0.96, 6, 12, 0.63, ctx);
}

export function phurba(parent: Scenery, x: number, base: number, z: number, height: number, inverted = false) {
  const id = parent.at(x, base + (inverted ? height : 0), z);
  id.scale.setScalar(height / 2.6); id.rotation.z = inverted ? PI : 0;
  for (let f = 0; f < 3; f++) {
    const p = id.at(0, 0, 0, f * tau / 3);
    p.part(surface(2, 3, (u, v) => [(u - 0.5) * 0.28 * v, v * 1.29, (0.22 - abs(u - 0.5) * 0.31) * v]), '#60817A', 'metal');
    p.rod([0, 0.05, 0.012], [0, 1.26, 0.225], 0.008, '#D0AB70', 'metal', 0.021);
    p.orb(0, 1.964, 0.11, 0.156, 0.186, 0.105, '#60817A', 'metal');
    p.cord([[0, 2.09, 0.12], [0, 2.29, 0.236], [0, 2.49, 0]], 0.03, gold, 'metal', 6);
  }
  id.turned(0, 0, 0, [[0.19, 1.19], [0.23, 1.28], [0.12, 1.42], [0.1, 1.69], [0.19, 1.78], [0.22, 2.14], [0.05, 2.49], [0, 2.6]], '#997845', 'metal', 8);
  for (const r of [1.35, 1.43]) id.ring(0, r, 0, 0.153, 0.028, red, 'cloth', 8).rotation.x = PI / 2;
  id.cord([[0.12, 1.4, 0], [0.26, 1.32, 0.05], [0.32, 0.88, 0.06], [0.36, 0.69, 0.1]], 0.024, red, 'cloth', 6);
  return id;
}

export function cobweb(parent: THREE.Object3D, origin: Point, width: number, height: number, yaw = 0) {
  const v: number[] = [];
  const pt = (sp: number, r: number): Point => [width * cos(sp * PI / 16) * r, -height * sin(sp * PI / 16) * r, sin(sp * PI / 8) * r * 0.18];
  for (let sp = 0; sp <= 8; sp++) {
    v.push(0, 0, 0, ...pt(sp, 1));
    if (sp < 8) for (let rg = 1; rg < 6; rg++) if (randomAt(sp * 8 + rg) >= 0.18) v.push(...pt(sp, rg * 0.16), ...pt(sp + 1, rg * 0.16));
  }
  const web = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(v, 3)),
    new THREE.LineBasicMaterial({ color: '#CDC2AA', transparent: true, opacity: 0.21, depthWrite: false }));
  web.position.set(...origin); web.rotation.y = yaw; web.userData.skipNormalPass = true;
  parent.add(web);
}

export function driftingParticles(geometry: THREE.BufferGeometry, tint: string, size: number, opacity: number) {
  const pts = new THREE.Points(geometry, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { tint: { value: new THREE.Color(tint) }, size: { value: size }, opacity: { value: opacity } },
    vertexShader: `uniform float size;varying float w;void main(){vec4 e=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*e;gl_PointSize=clamp(size/max(0.1,-e.z),1.2,11.);w=smoothstep(0.24,1.3,-e.z)*(1.-smoothstep(12.,24.,-e.z));}`,
    fragmentShader: `uniform vec3 tint;uniform float opacity;varying float w;void main(){gl_FragColor=vec4(tint,(1.-smoothstep(0.06,0.5,length(gl_PointCoord-0.5)))*w*opacity);}`,
  }));
  pts.userData.skipNormalPass = true;
  return pts;
}

export function shaft(parent: THREE.Object3D, globals: GlobalShaderUniforms, from: Point, to: Point, radius: number, spread: number, tint: string) {
  const s = new THREE.Vector3(...from), e = new THREE.Vector3(...to), dir = s.clone().sub(e), len = dir.length();
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(radius, spread, len, 14, 1, true), createTyndallBeamMaterial(globals, tint));
  beam.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  beam.position.lerpVectors(s, e, 0.5); beam.userData.skipNormalPass = true; parent.add(beam);
  const pos: number[] = [];
  for (let i = 0; i < 72; i++) {
    const a = randomAt(i + 1), d = Math.sqrt(randomAt(i * 7)) * THREE.MathUtils.lerp(spread, radius, a);
    pos.push(...new THREE.Vector3(d * cos(i * 2.4), (a - 0.5) * len, d * sin(i * 2.4)).applyQuaternion(beam.quaternion).add(beam.position).toArray());
  }
  const motes = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)),
    new THREE.ShaderMaterial({
      uniforms: { time: globals.uSteppedTime12, tint: { value: new THREE.Color(tint) } },
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: `uniform float time;varying float op;void main(){float ph=dot(position,vec3(31.8,17.1,2.6));vec4 e=modelViewMatrix*vec4(position+vec3(sin(time*0.49+ph),cos(time*0.62+ph),sin(ph-time*0.26))*0.24,1.);gl_Position=projectionMatrix*e;gl_PointSize=clamp((11.+4.*sin(ph))/-e.z,1.3,4.);op=(0.38+0.32*cos(time+ph))*smoothstep(0.15,1.,-e.z);}`,
      fragmentShader: `uniform vec3 tint;varying float op;void main(){gl_FragColor=vec4(tint,(1.-smoothstep(0.05,0.5,length(gl_PointCoord-0.5)))*op);}`,
    }));
  motes.userData.skipNormalPass = true; parent.add(motes);
}
