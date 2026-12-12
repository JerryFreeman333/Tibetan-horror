import * as THREE from 'three';
import { AABBCollider, LevelContext } from '../data/types';
import { GlobalShaderUniforms, createCelMaterial } from '../shaders/celMaterial';
import { createIllustratedSpriteMaterial, createLiveFlameMaterial, createSkyDomeMaterial } from '../shaders/talismanShaders';
import { loadArtTexture } from '../textures/assetLibrary';
import {
  Point, Scenery, blue, collider, fitCollider, gold, ivory, ochre, paintedRail, plasterWall, portalFrame,
  randomAt, red, rockFace, stone, surface, tau, walnut,
} from './sceneArchitecture';

const { PI, sin, cos } = Math;
const lampEyeScratch = new THREE.Vector3();
const sharedMatCache = new WeakMap<THREE.Object3D, Map<string, THREE.ShaderMaterial>>();
function sharedMat(owner: THREE.Object3D, key: string, make: () => THREE.ShaderMaterial) {
  let root = owner;
  while (root.parent instanceof Scenery) root = root.parent;
  let map = sharedMatCache.get(root);
  if (!map) { map = new Map(); sharedMatCache.set(root, map); }
  let mat = map.get(key);
  if (!mat) { mat = make(); map.set(key, mat); }
  return mat;
}

export function collectSolids(context: LevelContext, solids: AABBCollider[]): LevelContext {
  solids.length = 0;
  return { ...context, addCollider(box) { solids.push(box); context.addCollider(box); } };
}

export function movingBody(ctx: LevelContext, actor: THREE.Object3D, radius: number, height: number, id: string) {
  actor.name = id;
  const box = collider(ctx, actor.position.x, height / 2, actor.position.z, 2 * radius, height, 2 * radius, id);
  box.enabled = actor.visible;
  return (pos: THREE.Vector3) => {
    const p = ctx.getPlayerPosition();
    if (p.y < height && Math.abs(pos.x - p.x) < radius + 0.36 && Math.abs(pos.z - p.z) < radius + 0.36) { pos.x = actor.position.x; pos.z = actor.position.z; }
    actor.position.x = pos.x; actor.position.z = pos.z; box.enabled = actor.visible;
    box.minX = pos.x - radius; box.maxX = pos.x + radius; box.minZ = pos.z - radius; box.maxZ = pos.z + radius;
  };
}

export function createPursuit(solids: AABBCollider[], radius: number, minX: number, maxX: number, minZ: number, maxZ: number) {
  const sp = 0.2, cols = Math.floor((maxX - minX) / sp) + 1, rows = Math.floor((maxZ - minZ) / sp) + 1;
  const cells = Array.from({ length: cols * rows }, (_, i) => new THREE.Vector3(minX + (i % cols) * sp, 0, minZ + Math.floor(i / cols) * sp));
  const parents = new Int32Array(cells.length), queue = new Int32Array(cells.length);
  const goal = new THREE.Vector3(), wp = new THREE.Vector3(), lastT = new THREE.Vector3(Infinity, 0, 0);
  const ray = new THREE.Ray(), hit = new THREE.Vector3(), bounds = new THREE.Box3(), L = new THREE.Vector3(), R = new THREE.Vector3();

  function clear(from: THREE.Vector3, to: THREE.Vector3, pad = radius, height = 2.05) {
    ray.origin.set(from.x, 0, from.z); ray.direction.subVectors(to, ray.origin);
    const d2 = ray.direction.lengthSq(); ray.direction.normalize();
    for (const box of solids) {
      if (box.enabled === false || box.maxY < 0.14 || box.minY > height) continue;
      bounds.min.set(box.minX - pad, -1, box.minZ - pad); bounds.max.set(box.maxX + pad, 1, box.maxZ + pad);
      if (bounds.containsPoint(ray.origin) || bounds.containsPoint(to) || (ray.intersectBox(bounds, hit) && hit.distanceToSquared(ray.origin) <= d2)) return false;
    }
    return true;
  }

  function detour(from: THREE.Vector3) {
    parents.fill(-1);
    let cnt = 0, best = -1, closest = Infinity;
    for (let i = 0; i < cells.length; i++) {
      const c = cells[i];
      if (Math.abs(c.x - from.x) > sp || Math.abs(c.z - from.z) > sp || !clear(from, c)) continue;
      parents[i] = i; queue[cnt++] = i;
    }
    for (let h = 0; h < cnt; h++) {
      const i = queue[h], c = cells[i], d = c.distanceToSquared(goal);
      if (d < closest) { closest = d; best = i; if (d < sp * sp) break; }
      for (const n of [i - 1, i + 1, i - cols, i + cols]) {
        if (n < 0 || n >= cells.length || parents[n] !== -1 || Math.abs(cells[n].x - c.x) > sp * 1.01 || !clear(c, cells[n])) continue;
        parents[n] = i; queue[cnt++] = n;
      }
    }
    if (best < 0) return wp.set(from.x, 0, from.z);
    while (parents[best] !== best && !clear(from, cells[best])) best = parents[best];
    return wp.copy(cells[best]);
  }

  return {
    advance(from: THREE.Vector3, target: THREE.Vector3, travel: number) {
      goal.set(THREE.MathUtils.clamp(target.x, minX, maxX), 0, THREE.MathUtils.clamp(target.z, minZ, maxZ));
      if (clear(from, goal)) wp.copy(goal);
      else if (lastT.distanceToSquared(goal) > 0.16 || Math.hypot(from.x - wp.x, from.z - wp.z) < 0.02 || !clear(from, wp)) { detour(from); lastT.copy(goal); }
      const f = Math.min(1, travel / Math.max(0.001, Math.hypot(wp.x - from.x, wp.z - from.z)));
      from.x += (wp.x - from.x) * f; from.z += (wp.z - from.z) * f;
    },
    face(actor: THREE.Object3D, target: THREE.Vector3, w: number, h: number, sway = 0.01) {
      const { x, z } = actor.position, facing = Math.atan2(target.x - x, target.z - z);
      for (let s = 0; s <= 36; s++) {
        const yaw = facing + (s % 2 ? 1 : -1) * Math.ceil(s / 2) * PI / 36, dx = cos(yaw) * w / 2, dz = sin(yaw) * w / 2;
        if (clear(L.set(x - dx, 0, z + dz), R.set(x + dx, 0, z - dz), sway, h)) { actor.rotation.y = yaw; return; }
      }
    },
  };
}

export function buildCarvedTibetanColumn(parent: Scenery, ctx: LevelContext | null, x: number, base: number, z: number, height: number, radius = 0.42) {
  const col = parent.at(x, base, z), unit = radius / 0.42, top = height / unit;
  col.scale.setScalar(unit);
  if (ctx) {
    const span = Math.max(radius * 2.55, 1.08 * unit), c = parent.localToWorld(new THREE.Vector3(x, base + height / 2, z));
    collider(ctx, c.x, c.y, c.z, span, height, span, 'carved_column');
  }
  col.slab(0, 0.086, 0, 1.075, 0.18, 1.075, ochre, 'rock'); col.slab(0, 0.237, 0, 0.966, 0.155, 0.966, stone, 'rock');
  col.turned(0, 0.297, 0, [[0.47, 0], [0.46, 0.082], [0.404, 0.13], [0.456, 0.21]], '#997350', 'rock', 8);
  const post = col.at(0, 0, 0); if (height > 5) post.scale.set(0.81, 1, 0.81);
  post.slab(0, (top - 0.42) / 2, 0, 0.715, top - 1.25, 0.715, '#872D24');
  for (let f = 0; f < 4; f++) {
    const p = post.at(0, 0, 0, f * PI / 2), sh = p.slab(0, (top - 0.416) / 2, 0.355, 0.571, top - 1.4, 0.024, '#FFE3C7', 'paint');
    const uv = sh.geometry.getAttribute('uv'); for (let i = 0; i < uv.count; i++) uv.setX(i, 0.155 + uv.getX(i) * 0.205);
    for (const s of [-1, 1]) p.slab(s * 0.313, top / 2 - 0.2, 0.36, 0.052, top - 1.32, 0.041, '#60251F');
    for (let pt = -2; pt <= 2; pt++) p.orb(pt * 0.13, top - 1.21, 0.374, 0.081, 0.27 - Math.abs(pt) * 0.043, 0.032, gold, 'gilt', 5).rotation.z = -pt * 0.24;
  }
  for (const [ry, sp, th, tone] of [[0.49, 0.788, 0.095, blue], [0.565, 0.76, 0.038, gold], [top - 1.02, 0.79, 0.09, gold], [top - 0.9, 0.87, 0.17, blue], [top - 0.743, 0.956, 0.14, red], [top - 0.592, 1.16, 0.17, walnut], [top - 0.39, 1.57, 0.24, red]] as const) {
    col.slab(0, ry, 0, sp, th, Math.min(sp, 1.08), tone);
  }
  paintedRail(col, 0, top - 0.162, 0, 1.97, 0.258, 1.14);
  return col;
}

export function buildCofferedCeiling(parent: Scenery, x: number, y: number, z: number, width: number, depth: number, bays: number, vault = 0) {
  const ceil = parent.at(x, y, z), rows = Math.max(2, Math.round(bays * depth / width)), sp = width / bays, len = depth / rows;
  for (let col = 0; col < bays; col++) {
    const sx = (col + 0.5) * sp - width / 2, tier = vault * Math.floor(3 * Math.min(1, 1 - Math.abs(sx) * 2 / width)) / 2;
    const j = ceil.at(sx, tier, 0);
    j.slab(-sp / 2, -0.05, 0, 0.16, 0.44 + vault, depth, '#402D26');
    j.slab(0, 0.105, 0, sp + 0.01, 0.15, depth, '#58382A');
    for (let row = 0; row < rows; row++) {
      const sz = (row + 0.5) * len - depth / 2;
      j.slab(0, -0.088, sz - len / 2, sp, 0.25, 0.18, walnut);
      if (col > 0 && col < bays - 1 && row % 2 === 0) j.slab(0, 0.005, sz, sp * 0.52, 0.06, len * 0.52, '#C3A27D', 'paint').rotation.y = PI / 4;
    }
  }
}

export function buildTibetanLowDoor(parent: Scenery, ctx: LevelContext, globals: GlobalShaderUniforms, x: number, base: number, z: number, axis: 'X' | 'Z', width: number, height: number) {
  const alongX = axis === 'X', frame = parent.at(x, base, z, alongX ? 0 : PI / 2), sideW = (width - 1.32) / 2;
  for (const s of [-1, 1]) {
    const off = s * (sideW / 2 + 0.66);
    collider(ctx, x + (alongX ? off : 0), base + height / 2, z + (alongX ? 0 : off), alongX ? sideW : 0.91, height, alongX ? 0.91 : sideW);
    const jb = frame.localToWorld(new THREE.Vector3(s * 0.84, height / 2, 0.07));
    collider(ctx, jb.x, jb.y, jb.z, alongX ? 0.36 : 0.95, height, alongX ? 0.95 : 0.36);
    for (const face of [-1, 1]) {
      const yaw = face < 0 ? PI : 0;
      if (alongX) { const w = rockFace(frame, off, face * 0.15, sideW, height + 1.9, yaw, s + face * 7); if (s < 0) w.scale.z = 0.34; }
      else plasterWall(frame, off, face * 0.25, yaw, sideW, height, '#C4A47D');
    }
  }
  const header = collider(ctx, x + (alongX ? 0 : 0.08), base + (1.15 + height) / 2, z + (alongX ? 0.08 : 0), alongX ? 2.3 : 1.29, height - 1.15, alongX ? 1.29 : 2.3);
  header.isLowDoorHeader = true;
  frame.slab(0, (height + 1.15) / 2, 0, 1.44, height - 1.15, 0.45, ochre, 'rock');
  if (alongX) {
    rockFace(frame, 0, -0.08, 2.74, 4.7, 0, 7).position.y = 2.72;
    for (let i = -2; i <= 2; i++) frame.rock(i * 0.88, i < 0 ? 4.44 : 3.8, 0, 1.16, i < 0 ? 1.83 : 2.07, 0.68, 8 + i, ochre);
    frame.slab(-1.65, 1.48, 0.17, 1.51, 1.5, 0.15, stone, 'rock');
  }
  portalFrame(frame, 1.32, 1.15, true);
  const socketMesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.106), createCelMaterial(globals, { color: gold, emissiveColor: gold, emissiveIntensity: 0.46, preserveColorInThangka: 1, specularBlob: 0.9 }));
  socketMesh.position.set(0, 1.29, 0.565); frame.add(socketMesh);
  return { socketMesh };
}

export function buildSkyDome(parent: THREE.Object3D, globals: GlobalShaderUniforms, key: 'sky_twilight' | 'sky_noon' | 'sky_apocalypse', spinSpeed = 0) {
  const mat = createSkyDomeMaterial(globals, loadArtTexture(key));
  mat.uniforms.uSpinSpeed.value = spinSpeed; mat.uniforms.uApocalypse.value = key === 'sky_apocalypse' ? 1 : 0;
  const dome = new THREE.Mesh(new THREE.SphereGeometry(145, 28, 16), mat);
  dome.userData.skipNormalPass = true; dome.renderOrder = -10; parent.add(dome);
  return dome;
}

const linePt = (a: Point, b: Point, t: number, bow: number): Point => [a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1]) - bow * sin(PI * t), a[2] + t * (b[2] - a[2])];

export function buildPrayerFlagString(parent: Scenery, globals: GlobalShaderUniforms, start: Point, end: Point, count = 10, strength = 1) {
  const dist = Math.hypot(end[0] - start[0], end[2] - start[2]), w = Math.min(0.565, 0.88 * dist / count), bow = Math.min(0.72, dist * 0.068);
  parent.cord(Array.from({ length: count + 1 }, (_, i) => linePt(start, end, i / count, bow)), 0.016, '#604537');
  const flags = new Scenery(); parent.add(flags);
  const pal = ['#355881', '#DCCDB3', '#B03E30', '#476E4B', '#CCA347'];
  for (let i = 0; i < count; i++) {
    const p = (i + 0.5) / count, len = w * (1.08 + randomAt(i) * 0.48);
    const f = flags.at(...linePt(start, end, p, bow), Math.atan2(start[2] - end[2], end[0] - start[0]));
    f.rotation.z = Math.atan((end[1] - start[1] - bow * PI * cos(PI * p)) / dist);
    f.part(surface(4, 2, (u, up) => [(u - 0.5) * w + (1 - up) * 0.045, len * (up - 1 + (up === 0 ? (randomAt(i * 23 + u * 19) ** 4) * 0.32 : 0)), 0.024 * sin(u * 13) + (1 - up) * 0.09 * sin(i * 1.9 + up * 5)]), pal[i % 5], 'cloth');
  }
  flags.bake(globals, true, true);
  const mesh = flags.children[0] as THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  mesh.material.uniforms.uWindStrength.value = strength; mesh.userData.wind = strength;
}

export function buildSilkTempleBanner(parent: Scenery, x: number, top: number, z: number, length = 2.1) {
  const b = parent.at(x, top, z); b.rod([0, 0, 0], [0, -0.29, 0], 0.028, walnut);
  for (let p = 0; p < 8; p++) b.part(surface(2, 4, (u, up) => {
    const a = (p + u) * tau / 8, r = 0.305 + sin(u * tau) * 0.025 + (1 - up) * 0.044;
    return [cos(a) * r, -0.24 - (1 - up) * (length + 0.16 * sin(u * PI)), sin(a) * r];
  }), [red, gold, blue, '#3B695F', ivory][p % 5], 'cloth');
  for (const ry of [-0.24, -0.64, -length + 0.1]) b.ring(0, ry, 0, ry < -1 ? 0.348 : 0.322, 0.031, gold, 'gilt', 12).rotation.x = PI / 2;
}

export function bell(parent: Scenery, x: number, y: number, z: number) {
  parent.turned(x, y, z, [[0.095, -0.19], [0.055, -0.054], [0.012, 0]], gold, 'metal', 7);
}

export function buildRedBellCord(parent: Scenery, start: Point, end: Point, count: number) {
  const path = Array.from({ length: count + 2 }, (_, i) => linePt(start, end, i / (count + 1), 0.35));
  parent.cord(path, 0.021, red);
  for (const a of path.slice(1, -1)) bell(parent, ...a);
}

export function buildTsaTsaCluster(parent: Scenery, globals: GlobalShaderUniforms) {
  const clay = new Scenery();
  clay.turned(0, 0, 0, [[0.115, 0], [0.1, 0.09], [0.065, 0.17], [0, 0.265]], '#C9AF91', 'plain', 7);
  clay.orb(0, 0.268, 0, 0.048, 0.064, 0.049, ivory, 'plain', 5);
  const model = clay.bake(globals).children[0] as THREE.Mesh;
  const votives = new THREE.InstancedMesh(model.geometry, model.material, 2 * 6 * 3 * 5);
  const m = new THREE.Object3D(); let idx = 0;
  for (const s of [-1, 1]) for (let bay = 0; bay < 6; bay++) {
    const south = -4.78 - bay * 2, niche = parent.at(s * 4.95, 0, south, -s * PI / 2);
    for (let row = 0; row < 3; row++) {
      const sill = 0.51 + row * 0.86 + sin(bay * 7) * 0.074, alc = niche.at(0, sill, 0);
      const crv = (u: number) => 0.36 + 0.4 * Math.sqrt(Math.max(0, 1 - (2 * u - 1) ** 2));
      alc.part(surface(8, 2, (u, v) => [(u - 0.5) * 1.8, crv(u) * v, -0.52]), '#42332B', 'rock');
      alc.part(surface(8, 2, (u, v) => [(u - 0.5) * 1.84, crv(u) + 0.062 * v, v * 0.75 - 0.56]), '#88715A', 'rock');
      alc.part(surface(8, 1, (u, v) => [(u - 0.5) * 1.84, THREE.MathUtils.lerp(crv(u) + 0.053, 0.87, v), 0.19]), stone, 'rock');
      alc.slab(0, -0.073, -0.19, 1.96, 0.163, 0.94, ochre, 'rock');
      for (let f = -2; f <= 2; f++) {
        m.position.set(s * (4.98 + randomAt(idx) * 0.11), sill + 0.01, south + f * 0.292);
        m.rotation.y = -s * PI / 2 + sin(idx) * 0.1; m.scale.setScalar(0.84 + 0.36 * randomAt(idx + 8));
        m.updateMatrix(); votives.setMatrixAt(idx++, m.matrix);
      }
    }
    niche.rock(0, 0.15, -0.29, 1.02, 0.38, 0.92, bay, ochre);
  }
  parent.add(votives);
}

function mantle(parent: Scenery, height: number, width: number, tint: string, lean = 0) {
  parent.part(surface(12, 5, (u, v) => {
    const a = u * tau, r = width * (1 - 0.48 * v + 0.26 * v ** 6) + 0.018 * sin(9 * a + v * 2);
    return [r * cos(a), height * v, r * sin(a) * 0.79 + lean * v * v];
  }), tint, 'cloth');
}

export function buildKneelingMummy(parent: Scenery, ctx: LevelContext, east: number, south: number, yaw: number, seed: number) {
  const body = parent.at(east, 0, south, yaw), hide = '#967254', bone = '#BEA483', rags = ['#80523B', '#654436', '#865D45'][seed % 3];
  const slump = 0.055 * sin(seed * 1.8);
  mantle(body, 0.39, 0.375, rags);
  body.orb(0, 0.48, 0.19, 0.221, 0.32, 0.133, '#6D513E').rotation.x = 0.69;
  body.rod([0, 0.644, 0.32], [0, 0.722 + slump, 0.542], 0.086, hide, 'plain');
  const head = body.at(0, 0.732 + slump, 0.596, 0.16 * sin(seed)); head.rotation.x = 0.67 + 0.12 * cos(seed);
  head.orb(0, 0.033, 0, 0.132, 0.151, 0.153, bone); head.orb(0, -0.093, 0.054, 0.101, 0.071, 0.085, hide);
  for (const s of [-1, 1]) {
    body.orb(s * 0.19, 0.19, 0.1, 0.16, 0.14, 0.35, rags).rotation.x = 0.27;
    const arm = body.at(s * 0.229, 0.642 + slump, 0.351);
    arm.rod([0, 0, 0], [s * 0.079, -0.295, 0.147], 0.069, hide, 'plain', 0.045);
    arm.rod([s * 0.079, -0.295, 0.147], [s * 0.107, -0.599 - slump, 0.452], 0.049, bone, 'plain', 0.028);
  }
  body.part(surface(6, 4, (u, v) => [(u - 0.61) * (0.73 - v * 0.24), 0.18 + 0.56 * v + u * 0.049, -0.18 + 0.59 * v * v + (u - 0.55) ** 2 * 0.39]), rags, 'cloth');
  return { body, box: fitCollider(ctx, body, 'kneeling_mummy') };
}

export function buildStandingRolangs(globals: GlobalShaderUniforms) {
  const g = new THREE.Group();
  const card = new THREE.Mesh(new THREE.PlaneGeometry(1.55, 2.05), createIllustratedSpriteMaterial(globals, loadArtTexture('sprite_rolangs'), { wobble: 0.18, warmBoost: 0.5, goldRim: 0.85 }));
  card.position.y = 1.02; g.add(card);
  const dummy = new THREE.Object3D(); g.add(dummy);
  return { group: g, leftLeg: dummy, rightLeg: dummy, armsGroup: card };
}

export function buildGuHuaianNPC(globals: GlobalShaderUniforms, wearingMask = false) {
  const g = new THREE.Group();
  const card = new THREE.Mesh(new THREE.PlaneGeometry(1.42, 1.95), createIllustratedSpriteMaterial(globals, loadArtTexture('sprite_gu_front'), { warmBoost: 0.45, goldRim: 0.75 }));
  card.position.y = 0.97; g.add(card);
  const maskMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.36, 0.4), createIllustratedSpriteMaterial(globals, loadArtTexture('mask_red'), { warmBoost: 0.4, goldRim: 0.9 }));
  maskMesh.position.set(0, 1.64, 0.08); maskMesh.visible = wearingMask; g.add(maskMesh);
  return { group: g, maskMesh };
}

export function buildOperaTroupeMummy(globals: GlobalShaderUniforms, mask: 'skull' | 'wenba' | 'red', seated: boolean, owner?: THREE.Object3D) {
  const group = new Scenery(), height = seated ? 0.84 : 1.44, robe = mask === 'wenba' ? '#725036' : '#54352E', lean = seated ? 0.173 : 0.059;
  mantle(group, height, 0.324, robe, lean);
  group.orb(0, height - 0.047, lean, 0.28, 0.116, 0.189, robe, 'cloth');
  group.turned(0, height * 0.56, lean * 0.34, [[0.255, -0.069], [0.237, 0], [0.255, 0.036]], '#794639', 'cloth', 10).scale.z = 0.85;
  for (const s of [-1, 1]) {
    const el: Point = [s * 0.288, height - 0.36, 0.153], hd: Point = [s * 0.152, height - 0.49, seated ? 0.43 : 0.321];
    group.rod([s * 0.166, height - 0.041, lean], el, 0.111, robe, 'cloth', 0.078);
    group.rod(el, hd, 0.088, '#795744', 'cloth', 0.054);
    if (seated) {
      group.orb(s * 0.16, 0.2, 0.27, 0.132, 0.141, 0.302, robe);
      group.rod([s * 0.16, 0.23, 0.494], [s * 0.17, -0.249, 0.52], 0.111, walnut, 'cloth', 0.072);
    }
  }
  const headPivot = group.at(0, height + 0.145, seated ? 0.19 : 0.06);
  headPivot.orb(0, 0, 0, 0.151, 0.186, 0.16, '#775747');
  const key = mask === 'skull' ? 'mask_skull' : mask === 'red' ? 'mask_red' : 'mask_wenba';
  const face = new THREE.Mesh(new THREE.PlaneGeometry(0.51, 0.57), sharedMat(owner ?? group, key, () => createIllustratedSpriteMaterial(globals, loadArtTexture(key), { warmBoost: 0.4, goldRim: 0.85 })));
  face.position.z = 0.155; headPivot.add(face);
  if (!seated) {
    if (owner) owner.add(group);
    headPivot.bake(globals, false); group.bake(globals, false);
  }
  return { group, headPivot };
}

export function buildManiCairn(parent: Scenery, ctx: LevelContext, east: number, south: number, base = 0) {
  const c = parent.at(east, base, south);
  for (let l = 0; l < 7; l++) {
    const w = 1.73 - l * 0.194, row = c.at(0.05 * sin(south + l), 0.104 + l * 0.198, 0, l * 1.76), cnt = l < 4 ? 3 : 1;
    for (let i = 0; i < cnt; i++) row.slab(((i + 0.5) / cnt - 0.5) * w, 0, 0, w / cnt - 0.018, 0.208, w * 0.84, [ochre, '#837160', '#B4A793', '#9E8773'][(i + l) % 4], 'rock').rotation.x = sin(i + south) * 0.07;
  }
  const face = c.at(0, 0.55, 0.71); face.rotation.x = -0.43; face.slab(0, 0, 0, 0.771, 0.447, 0.142, '#695E53', 'rock');
  c.orb(0, 1.48, 0, 0.224, 0.121, 0.126, ivory);
  for (const s of [-1, 1]) {
    c.cord([[s * 0.154, 1.48, 0], [s * 0.314, 1.52, 0], [s * 0.414, 1.635, -0.055]], 0.056, '#6D5540', 'wood', 4);
    c.rod([s * 0.414, 1.635, -0.055], [s * 0.48, 1.78, -0.14], 0.057, walnut, 'wood', 0.005);
  }
  fitCollider(ctx, c, 'mani_cairn');
  return c;
}

export function buildWorldButterLamp(parent: THREE.Object3D, globals: GlobalShaderUniforms, x: number, y: number, z: number, scale = 1) {
  const lamp = new Scenery(); lamp.position.set(x, y, z); lamp.scale.setScalar(scale);
  lamp.turned(0, 0, 0, [[0, 0], [0.124, 0.019], [0.054, 0.091], [0.065, 0.151], [0.037, 0.215], [0.133, 0.263], [0.193, 0.37], [0.168, 0.377], [0, 0.252]], '#C2944D', 'metal', 10);
  for (const [r, ry] of [[0.114, 0.025], [0.19, 0.38]]) lamp.ring(0, ry, 0, r, 0.009, '#EBC472', 'gilt', 10).rotation.x = PI / 2;
  lamp.orb(0, 0.353, 0, 0.163, 0.012, 0.163, '#F5C35D', 'gilt', 8);
  lamp.rod([0, 0.349, 0], [0, 0.404, 0], 0.009, walnut);
  const flame = new THREE.Mesh(new THREE.PlaneGeometry(0.56, 0.57), sharedMat(parent, 'live_flame', () => createLiveFlameMaterial(globals)));
  flame.userData.skipNormalPass = true; flame.position.y = 0.535;
  flame.onBeforeRender = (_r, _s, cam) => {
    lamp.worldToLocal(lampEyeScratch.copy(cam.position));
    flame.rotation.y = Math.atan2(lampEyeScratch.x, lampEyeScratch.z);
    flame.updateMatrixWorld();
  };
  lamp.add(flame); parent.add(lamp);
  if (!(parent instanceof Scenery)) lamp.bake(globals);
  return lamp;
}

export function pedestalLamp(parent: Scenery, ctx: LevelContext, globals: GlobalShaderUniforms, x: number, base: number, z: number) {
  const pl = parent.at(x, base, z);
  pl.slab(0, 0.098, 0, 0.7, 0.207, 0.7, stone, 'rock');
  pl.turned(0, 0.195, 0, [[0.377, 0], [0.22, 0.112], [0.184, 0.49], [0.32, 0.54]], ochre, 'rock', 8);
  pl.slab(0, 0.781, 0, 0.71, 0.112, 0.71, '#B09C80', 'rock');
  buildWorldButterLamp(pl, globals, 0, 0.84, 0, 1.19);
  collider(ctx, x, base + 0.66, z, 0.76, 1.32, 0.76, 'pedestal_lamp');
}
