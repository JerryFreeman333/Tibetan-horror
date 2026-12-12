import * as THREE from 'three'; import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'; import { AABBCollider, LevelContext } from '../data/types';
import { GlobalShaderUniforms, createCelMaterial, pigments } from '../shaders/celMaterial'; import { createTyndallBeamMaterial } from '../shaders/talismanShaders'; import { loadArtTexture } from '../textures/assetLibrary';
export type Point = [number, number, number];
export function place<Parent, Args extends unknown[]>(builder: (parent: Parent,...args: Args) => unknown, parent: Parent,...rows: Args[]) { for (const row of rows) builder(parent,...row); }
type Profile = [number, number][]; type Finish = keyof typeof pigments;
export const stone = '#AE9679', ochre = '#A89176', timber = '#77503B', walnut = '#472E26';
export const red = '#A43327', blue = '#25425A', gold = '#D6A553', ivory = '#E2D3B6';
export const tau = 2 * Math.PI;
const { sin, cos, abs, PI, min, max } = Math;
export function randomAt(seed: number) { const v = sin(seed * 158.314 + 15.713) * 46839.714; return v - Math.floor(v); }
function noise(x: number, y: number, z: number) {
  const lx = Math.floor(x), ly = Math.floor(y), lz = Math.floor(z); const w = (v: number) => v * v * (3 - 2 * v); const ax = w(x - lx), ay = w(y - ly), az = w(z - lz), lerp = THREE.MathUtils.lerp;
  const row = (i: number) => lerp(randomAt(i), randomAt(i + 1), ax); const face = (i: number) => lerp(row(i), row(i + 157), ay); const o = lx + 157 * ly + 7559 * lz; return lerp(face(o), face(o + 7559), az) * 2 - 1; }
export function fbm(x: number, y: number, z: number, seed = 0) {
  let total = 0, gain = .57; for (let oct = 0; oct < 4; oct++) { total += gain * noise(x + seed * 13, y - seed, z); x = x * 2.07 + 3.3; y = y * 2.03 - 6.2; z = z * 2.11 + 2.4; gain *= .5; } return total; }
export function sculpt(geometry: THREE.BufferGeometry, deform: (x: number, y: number, z: number) => Point) {
  const pos = geometry.getAttribute('position'); for (let i = 0; i < pos.count; i++) pos.setXYZ(i,...deform(pos.getX(i), pos.getY(i), pos.getZ(i))); geometry.computeVertexNormals(); return geometry; }
export function surface(columns: number, rows: number, sample: (u: number, v: number) => Point, omit?: (u: number, v: number) => boolean) {
  const verts: number[] = [], uvs: number[] = [], idx: number[] = [];
  for (let r = 0; r <= rows; r++) for (let c = 0; c <= columns; c++) {
    verts.push(...sample(c / columns, r / rows)); uvs.push(c / columns, r / rows); if (c === columns || r === rows || omit?.((c + .5) / columns, (r + .5) / rows)) continue; const s = r * (columns + 1) + c, n = s + columns + 1;
    idx.push(s, s + 1, n, n, s + 1, n + 1); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(verts,3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs,2)); geo.setIndex(idx); geo.computeVertexNormals();
  return geo; }
const levelPools = new WeakMap<THREE.Object3D, THREE.ShaderMaterial>();
const maps = [['rock','uRock','wall_ochre'],['plaster','uRock','wall_ochre'],['sand','uSand','zada_cliff'],['paving','uPaving','floor_flagstone'],['paint','uPaint','timber_painted']] as const;
export function freezeStatic(mesh: THREE.Object3D) { mesh.matrixAutoUpdate = false; mesh.updateMatrix(); }
const rockVerts = new THREE.DodecahedronGeometry().getAttribute('position'), rockPoints: THREE.Vector3[] = [];
for (let index = 0; index < rockVerts.count; index++) { const point = new THREE.Vector3().fromBufferAttribute(rockVerts,index); if (!rockPoints.some(other => other.equals(point))) rockPoints.push(point); }
const facets = new THREE.IcosahedronGeometry().getAttribute('position');
const rockIndices = Array.from({length:facets.count}, (_, index) => { const direction = new THREE.Vector3().fromBufferAttribute(facets,index); return rockPoints.findIndex(point => direction.dot(point) > .97); });
class Piece extends THREE.Object3D { constructor(readonly geometry: THREE.BufferGeometry, readonly tint: string, readonly finish: Finish) { super(); } }
const tmpMat = new THREE.Matrix4(); const tmpCol = new THREE.Color();
export class Scenery extends THREE.Group {
  at(x: number, y: number, z: number, yaw = 0) { const f = new Scenery(); f.position.set(x, y, z); f.rotation.y = yaw; this.add(f); return f; }
  part(geometry: THREE.BufferGeometry, tint: string, finish: Finish = 'plain', x = 0, y = 0, z = 0) { const p = new Piece(geometry, tint, finish); p.position.set(x, y, z); this.add(p); return p; }
  slab(x: number, y: number, z: number, w: number, h: number, d: number, tint: string, finish: Finish = 'wood', _bevel = 0) { return this.part(new THREE.BoxGeometry(w, h, d), tint, finish, x, y, z); }
  slabs(...rows: Parameters<Scenery['slab']>[]) { for (const row of rows) this.slab(...row); }
  rock(x: number, y: number, z: number, w: number, h: number, d: number, seed: number, tint = stone, _detail = 0) {
    const geo = new THREE.BufferGeometry(), vertices = new THREE.BufferAttribute(new Float32Array(rockPoints.length*3),3);
    for (let index = 0; index < rockPoints.length; index++) { const {x:sx,y:sy,z:sz} = rockPoints[index]; const k = 1 + fbm(sx * 1.6, sy * 2.5, sz, seed) * .28; vertices.setXYZ(index, sx * k + sy * .12, sy * k, sz * k); }
    geo.setAttribute('position', vertices); geo.setIndex(rockIndices); const r = this.part(geo, tint, 'rock', x, y, z); r.scale.set(w, h, d); r.rotation.y = randomAt(seed) * PI; return r; }
  orb(x: number, y: number, z: number, w: number, h: number, d: number, tint: string, finish: Finish = 'plain', segs = 6, rows = 3) {
    const p = this.part(new THREE.SphereGeometry(1, min(segs,8), rows), tint, finish, x, y, z); p.scale.set(w, h, d); return p; }
  turned(x: number, y: number, z: number, profile: Profile, tint = gold, finish: Finish = 'metal', count = 10) {
    return this.part(new THREE.LatheGeometry(profile.map((p) => new THREE.Vector2(...p)), min(count,12)), tint, finish, x, y, z); }
  ring(x: number, y: number, z: number, radius: number, wire: number, tint = gold, finish: Finish = 'metal', sides = 12) {
    if (finish === 'gilt' || wire < .016 && sides !== 10 || radius > .4 && wire < .05) return this.part(new THREE.RingGeometry(radius - wire, radius + wire, min(sides,20)), tint, finish, x, y, z);
    const rim = new THREE.TorusGeometry(radius,wire,4,min(sides,16)); if (sides === 10) { const indices = rim.index!.array, quarter = indices.length/4; rim.setIndex([...indices.slice(0,quarter),...indices.slice(-quarter)]); }
    return this.part(rim,tint,finish,x,y,z); }
  rod(from: Point, to: Point, r0: number, tint: string, finish: Finish = 'wood', r1 = r0, sides = 6) {
    const dir = new THREE.Vector3(...to).sub(new THREE.Vector3(...from));
    const p = this.part(new THREE.CylinderGeometry(r1, r0, dir.length(), min(sides,8),1, finish === 'cloth' || finish === 'gilt' || finish === 'rock' && sides === 4), tint, finish); p.position.set(...from).addScaledVector(dir,.5);
    p.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0), dir.normalize()); return p; }
  cord(points: Point[], radius = .019, tint = '#8D241C', finish: Finish = 'cloth', steps = points.length * 2) {
    const horizontal = points.every(point => point[1] === points[0][1]), frontal = points.every(point => point[2] === points[0][2]);
    if (horizontal || frontal) {
      const axis = horizontal ? 2 : 1;
      return this.part(surface(points.length - 1,1, (amount, edge) => { const index = Math.round(amount * (points.length - 1)), before = points[max(0,index-1)], after = points[min(points.length-1,index+1)];
        const angle = Math.atan2(after[axis]-before[axis], after[0]-before[0]), offset = radius * (edge ? 1 : -1);
        const vertex: Point = [...points[index]]; vertex[0] -= sin(angle)*offset; vertex[axis] += cos(angle)*offset; return vertex;
      }), tint, finish); }
    const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p))); const fine = points.length > 5 && steps === points.length * 2;
    return this.part(new THREE.TubeGeometry(curve, max(6, Math.ceil(steps * (fine ? .5 : .75))), radius, fine ? 3 : 4), tint, finish); }
  bake(globals: GlobalShaderUniforms, castsSun = true, wind = 0) {
    this.updateWorldMatrix(true, true); const inv = this.matrixWorld.clone().invert(); const batches = new Map<string, THREE.BufferGeometry[]>(), finishes = new Set<Finish>(); let top: THREE.Object3D = this;
    while (top.parent instanceof Scenery) top = top.parent; if (this.parent instanceof THREE.Scene || wind) freezeStatic(this); let mat = levelPools.get(top);
    if (!mat) { mat = createCelMaterial(globals, { baked:true, doubleSided:true }); levelPools.set(top, mat); } const pieces: Piece[] = [], frames: Scenery[] = [];
    this.traverse((ch) => { if (ch instanceof Scenery && ch !== this) frames.push(ch); if (!(ch instanceof Piece)) return; pieces.push(ch); const { geometry, finish, tint } = ch; let geo = geometry;
      if (!geo.hasAttribute('uv')) { geo = geo.toNonIndexed(); geo.computeVertexNormals(); geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(geo.getAttribute('position').count*2),2)); }
      if (geo instanceof THREE.BoxGeometry) {
        const { width, height, depth } = geo.parameters; const thin = min(width,height,depth), wide = max(width,height,depth);
        if (thin < .095 && thin * 7 < wide && finish !== 'rock') { const face = thin === depth ? 4 : thin === width ? 0 : 2; geo.setIndex(Array.from(geo.index!.array.slice(face*6,face*6+12))); } }
      geo.applyMatrix4(tmpMat.multiplyMatrices(inv, ch.matrixWorld)); const count = geo.getAttribute('position').count; if (!geo.index) geo.setIndex(Array.from({ length: count }, (_, i) => i));
      if (!geo.hasAttribute('color')) { const colors = new Float32Array(count * 3); tmpCol.set(tint); for (let i = 0; i < count; i++) tmpCol.toArray(colors, i * 3); geo.setAttribute('color', new THREE.BufferAttribute(colors,3)); }
      finishes.add(finish); geo.setAttribute('pigment', new THREE.BufferAttribute(new Float32Array(count).fill(wind ? -wind : pigments[finish]),1)); const batch = finish === 'paving' ? finish : 'scenery', list = batches.get(batch);
      if (list) list.push(geo); else batches.set(batch, [geo]); });
    for (const p of pieces) p.removeFromParent(); for (const f of frames.reverse()) if (!f.children.length) f.removeFromParent();
    for (const [finish, uniform, key] of maps) if (finishes.has(finish)) mat.uniforms[uniform].value = loadArtTexture(key);
    for (const [finish, parts] of batches) {
      const merged = mergeGeometries(parts); for (const p of parts) p.dispose(); const mesh = new THREE.Mesh(merged, mat); mesh.name = finish; mesh.userData.castsSun = castsSun; mesh.userData.wind = wind;
      if (castsSun) freezeStatic(mesh); this.add(mesh); }
    return this; }
}
export function releaseLevel(root: THREE.Group) {
  levelPools.delete(root); root.removeFromParent(); const mats = new Set<THREE.Material>(), geos = new Set<THREE.BufferGeometry>();
  root.traverse((ch) => {
    if (ch instanceof THREE.Mesh || ch instanceof THREE.Points || ch instanceof THREE.Line) { geos.add(ch.geometry); if (ch instanceof THREE.InstancedMesh) ch.dispose(); for (const m of [ch.material].flat()) mats.add(m); } });
  for (const g of geos) g.dispose(); for (const m of mats) m.dispose(); }
export function collider(ctx: LevelContext, x: number, y: number, z: number, w: number, h: number, d: number, id?: string) {
  const box: AABBCollider = { minX: x - w / 2, maxX: x + w / 2, minY: y - h / 2, maxY: y + h / 2, minZ: z - d / 2, maxZ: z + d / 2, enabled: true, id }; ctx.addCollider(box); return box; }
export function fitCollider(ctx: LevelContext, obj: THREE.Object3D, id?: string): AABBCollider {
  obj.updateWorldMatrix(true, false); const b = new THREE.Box3().setFromObject(obj, true);
  return collider(ctx, (b.min.x + b.max.x) / 2, (b.min.y + b.max.y) / 2, (b.min.z + b.max.z) / 2, b.max.x - b.min.x, b.max.y - b.min.y, b.max.z - b.min.z, id); }
export function liftGate(gate: THREE.Group, box: AABBCollider, bottom: number) {
  const h = box.maxY - box.minY; gate.position.y = bottom + h / 2; box.minY = bottom; box.maxY = bottom + h; box.isLowDoorHeader = bottom >= 1 && bottom < 1.74; box.enabled = bottom < 2.2; }
export function rubble(parent: Scenery, x: number, y: number, z: number, count: number, seed: number, size = 1, ctx?: LevelContext) {
  const pile = parent.at(x, y, z, seed * 1.7);
  for (let i = 0; i < count; i++) {
    const a = i * 2.4, dist = Math.sqrt(i / count) * size; const rad = (.42 - (i / count) * .34) * (.55 + randomAt(seed + i) * .65) * size; const tint = [stone, '#876D58', '#C7AF90', ochre][i % 4];
    if (i % 4 === 1) pile.slab(cos(a) * dist, rad * .3, sin(a) * dist, rad * 2, rad, rad * 1.3, tint, 'rock').rotation.set(.18, a,-.25);
    else pile.rock(cos(a) * dist, rad * .22, sin(a) * dist, rad, rad * .72, rad * 1.15, seed + i, tint); }
  if (ctx) { pile.updateWorldMatrix(true, false); const base = pile.matrixWorld.elements[13]; for (const p of pile.children) if (new THREE.Box3().setFromObject(p, true).max.y > base + .18) fitCollider(ctx, p, 'rubble'); } }
interface GroundOptions { opening?: { center: number; radius: number; edge?: (angle: number) => number }; snow?: (east: number, south: number) => number; contacts?: [number, number, number, number][]; }
export function paving(parent: Scenery, east: number, south: number, width: number, depth: number, tint = ochre, { opening, snow, contacts }: GroundOptions = {}) {
  const floor = parent.at(east,0, south); const h = (s: number, a: number) => -.012 + .034 * fbm(s,0, a); let ground: THREE.BufferGeometry;
  if (opening) {
    const north = -depth / 2 - opening.center, end = depth / 2 - opening.center;
    ground = surface(44,14, (u, out) => { const a = u * tau, edge = min(width / 2 / max(.0001, abs(cos(a))), (sin(a) > 0 ? end : -north) / max(.0001, abs(sin(a))));
      const dist = THREE.MathUtils.lerp(opening.edge?.(a) ?? opening.radius, edge, out); const sx = cos(a) * dist, sz = sin(a) * dist + opening.center; return [sx, h(sx, sz) + (snow?.(sx, sz) ?? 0), sz]; });
  } else { const res = contacts ? 1.1 : .65; ground = surface(max(4, Math.ceil(width * res)), max(4, Math.ceil(depth * res)), (u, v) => { const sx = (u - .5) * width, sz = (.5 - v) * depth; return [sx, h(sx, sz), sz]; }); }
  if (contacts) {
    const pos = ground.getAttribute('position'), col = new THREE.Color(tint); const colors = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) {
      const sx = pos.getX(i) + east, sz = pos.getZ(i) + south; let sh = 1;
      for (const [cx, cz, sw, sl] of contacts) { const dx = max(abs(sx - cx) - sw * .5,0), dz = max(abs(sz - cz) - sl * .5,0); sh = min(sh,1 - .76 * Math.exp(-8 * (dx * dx + dz * dz))); }
      colors[i * 3] = col.r * sh; colors[i * 3 + 1] = col.g * sh; colors[i * 3 + 2] = col.b * sh; }
    ground.setAttribute('color', new THREE.BufferAttribute(colors,3)); }
  floor.part(ground, tint, snow ? 'snow' : 'paving'); }
export function buildCanyon(parent: Scenery, east: number, south: number, length: number, base: number, height: number, facing: number, seed: number, relief: number, tint = '#C7AC87') {
  const cliff = parent.at(east, base, south), count = max(12, Math.ceil(length * .54));
  const ridges = Array.from({ length: count + 1 }, (_, i) => { const a = (i / count - .5) * length; return fbm(a * .14, seed,4) + .3 * fbm(a * .45, seed,3); });
  const mesh = surface(count,10, (u, up) => { const a = (u - .5) * length, ridge = ridges[Math.round(u * count)], rise = up * height * (.84 + .36 * ridge); const bend = a + .36 * sin(rise * .54 + a * .7) + up * ridge;
    const seam = rise * .57 + ridge * .55 + .13 * sin(a * 1.6);
    const face = ridge * .55 + abs(fbm(bend * .69, rise * .046, seed)) * 1.12 + (.24 * Math.tanh(sin(seam * PI) * 6) + .12 * sin(seam * tau)) * .48 + .23 * fbm(a * 1.4, rise * 1.3, seed);
    return [facing * relief * (face - Math.floor(up * 5) * .06 - up * .38), rise, a]; });
  cliff.part(mesh, tint, 'sand'); const rim = mesh.getAttribute('position');
  cliff.part(surface(count,2, (u, up) => { const idx = rim.count - count - 1 + Math.round(count * u); return [rim.getX(idx) - facing * up * relief * 2, rim.getY(idx) - up * up * 2, rim.getZ(idx)];
  }), tint, 'sand'); }
export function mesa(parent: Scenery, east: number, base: number, south: number, radius: number, height: number, seed: number) {
  const batter = .32 + randomAt(seed * 13.7) * .53, lean = (randomAt(seed - 6) - .5) * 1.12;
  parent.part(surface(8,4, (u, up) => { const a = tau * u, sx = cos(a), sz = sin(a); const taper = up === 1 ? 0 : 1 - batter * up - .12 * Math.floor(up * 4) / 4; const rift = fbm(sx * 3.5, up, sz * 3.5, seed);
    const w = radius * taper * (1 + rift * .42 + .065 * sin(30 * up + rift)); return [sx * w + up * radius * lean, height * up * (1 + (up === 1 ? 0 : rift * .086)), sz * w];
  }), '#D4B993', 'sand', east, base, south); }
export function caveShell(parent: Scenery, start: number, end: number, width: number, height: number, seed: number, sidePassage = false, grotto = false, ctx?: LevelContext, leftRecess = 0) {
  const half = width / 2, depth = start - end;
  parent.part(surface(20, max(8, Math.ceil(depth * 1.1)), (u, v) => { const a = u * PI, south = start - v * depth, arc = sin(a), side = -cos(a);
    const haunch = Math.sign(side) * Math.pow(abs(side),.54), rise = Math.pow(arc,.78) * (height + .75) - .75; const wave = fbm(haunch * 2, rise * .53, south * .43, seed);
    const outward = wave * .84 + Math.tanh(5 * sin(rise * 4.6 + south * .38 + wave)) * .15 + .24 * sin(south * 1.5 + seed); const radial = half + .45 + outward + (seed === 2 && rise < 3.6 ? .55 : 0);
    const horiz = rise < 2.1 ? Math.sign(side) * max(half - .18, abs(haunch) * radial) : haunch * radial; return [horiz, rise + arc * (wave * .97 + .3 * sin(south * .86)), south + .14 * wave];
  }, (u, v) => { const s = start - v * depth; return sidePassage && u > .79 && s > .45 && s < 5.4; }), grotto ? '#776E60' : '#99826C', 'rock');
  for (let i = 0; i < depth * 2; i++) {
    const sign = i % 2 ? 1 : -1, s = start - randomAt(i + seed * 11) * depth; if (sidePassage && sign === 1 && s > -.6 && s < 6.4) continue; const sz = randomAt(i + 8) * .65 + .62, over = i % 3 !== 0;
    const boulder = parent.rock(sign * (half * (over ? .77 : 1) + .46), over ? height * .77 + .7 * randomAt(i) : .24, s, sz, over ? .8 : sz * .86, sz * 1.4, i, grotto ? '#665E55' : '#947C63');
    if (sign < 0 && !over) boulder.position.x -= leftRecess; if (!over && ctx) fitCollider(ctx, boulder, 'cave_rock');
    if (grotto && over) {
      const sx = sign * (2 + randomAt(i) * 4.5);
      for (let sp = 0; sp < 3; sp++) {
        const reach = .7 + randomAt(i * 4 + sp) * 2.2, ox = sx + (sp - 1) * .38; parent.rod([ox, height - reach - .45, s], [ox + .18, height + .52, s + .1],.018, '#88816F', 'rock',.3 + .13 * randomAt(i),4); }
    }
  }
}
export function rockFace(parent: Scenery, east: number, south: number, width: number, height: number, yaw = 0, seed = 1) {
  const wall = parent.at(east,0, south, yaw);
  wall.part(surface(max(6, Math.ceil(width * 1.2)), max(4, Math.ceil(height * 1.2)), (u, v) => { const s = width * (u - .5), r = v * (height + .8) - .4, l = fbm(s * .9, r,0, seed);
    return [s, r,.42 * l + .11 * sin(3 * r + s + l) - .24];
  }), '#99836B', 'rock'); for (let i = 0; i < width; i += 1.4) wall.rock(i - width / 2 + .7, height * .83,.04,1.1,.6 + randomAt(seed + i),.86, i, '#776451'); return wall; }
export function paintedRail(parent: Scenery, x: number, y: number, z: number, w: number, h: number, d: number) {
  const rail = parent.slab(x, y, z, w, h, d, '#FFF3DE', 'paint'); const uv = rail.geometry.getAttribute('uv'); for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) * w) / (h * 5.7),.814 + uv.getY(i) * .18); return rail; }
function cloudBracket(parent: Scenery, east: number, up: number, dir: number, size: number, depth: number) {
  const s = new THREE.Shape(); s.moveTo(0,0); s.lineTo(1.02,0); s.bezierCurveTo(1.02,-.17,.96,-.26,.77,-.22); s.bezierCurveTo(.69,-.43,.61,-.45,.44,-.39); s.bezierCurveTo(.34,-.67,.14,-.61,0,-.64); s.closePath();
  const f = parent.at(east, up,0, dir < 0 ? PI : 0); f.part(new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false, curveSegments: 2 }), red, 'wood',0,0, -depth / 2).scale.set(size, size,1);
  for (const sign of [-1,1]) {
    const sc: Point[] = [];
    for (let l = 0; l < 3; l++) for (let i = 0; i <= 5; i++) {
      const a = i * tau/5, dist = (.164 - l * .035) * (i + 1) / 6; sc.push([size * (.19 + l * .31 + dist * cos(a)), size * (-.33 + .105 * l + dist * sin(a)), sign * (depth / 2 + .021)]); }
    f.cord(sc, size * .016, gold, 'gilt',14); }
}
export function tieBeam(parent: Scenery, from: Point, to: Point, size = 1) {
  const len = Math.hypot(to[0] - from[0], to[2] - from[2]); const b = parent.at((from[0] + to[0]) / 2, from[1], (from[2] + to[2]) / 2, Math.atan2(from[2] - to[2], to[0] - from[0]));
  b.slab(0,0,0, len + .62 * size, size * .48, size * .45, walnut); paintedRail(b,0,.045 * size,0, len + .58 * size, size * .31, size * .48); b.slab(0,-.19 * size,0, len + .46 * size, size * .1, size * .5, red);
  for (const s of [-1,1]) { cloudBracket(b, s * (len / 2 - .13 * size),-.25 * size, -s, min(size * 1.12, len * .42),.27 * size); b.slab(s * len / 2,-.28 * size,0, size * .98, size * .14, size * .56, red); } }
export function portalFrame(parent: Scenery, width: number, height: number, low = false) {
  const sc = low ? .54 : 1;
  for (const s of [-1,1]) {
    const rows = Math.ceil(height / .43); for (let r = 0; r < rows; r++) parent.slab(s * (width / 2 + .39 * sc), height * (r + .5) / rows,.04,.51 * sc, height / rows - .009,.78 + .1 * randomAt(r), r % 3 ? stone : '#C1AE91', 'rock');
    parent.slabs([s * (width / 2 + .11 * sc), height / 2,.07,.22 * sc, height,.86, walnut], [s * (width / 2 + .12 * sc), height / 2,.508,.215 * sc, height,.055, '#F9D8B9', 'paint']); }
  parent.slab(0,.033,.13, width + .4,.068,1.24, stone, 'rock'); if (!low) parent.slab(0,.015,.8, width + .62,.048,.42, ochre, 'rock'); parent.slab(0, height + .17 * sc,.05, width + 1.25 * sc,.34 * sc,.98, red);
  paintedRail(parent,0, height + .36 * sc,.075, width + 1.55 * sc,.27 * sc,1.02); parent.slab(0, height + .55 * sc,.08, width + 1.78 * sc,.12 * sc,1.15, walnut);
  for (const face of [-1,1]) { const br = parent.at(0,0, face * .39); for (const s of [-1,1]) cloudBracket(br, s * (width * .5 + .1 * sc), height + (low ? .09 : 0), -s, sc * .79,.21); } }
export function portal(parent: Scenery, ctx: LevelContext, globals: GlobalShaderUniforms, x: number, base: number, z: number, width: number, height: number, yaw = 0, grille = false) {
  const frame = parent.at(x, base, z, yaw); portalFrame(frame, width, height);
  for (const s of [-1,1]) { const j = frame.localToWorld(new THREE.Vector3(s * (width / 2 + .324), height / 2,.07)); collider(ctx, j.x, j.y, j.z,.648, height,.94, 'door_jamb'); }
  const gate = frame.at(0, height / 2,-.18), count = Math.ceil(width / .32) * 2;
  for (let i = 0; i < count; i++) {
    const side = ((i + .5) / count - .5) * width; if (grille) { if (i % 2 === 0) gate.rod([side, -height / 2,0], [side, height / 2,0],.06, '#433738', 'metal'); }
    else gate.slab(side,0,0, width / count - .004, height,.25, ['#714330', '#603629', '#824631'][i % 3], 'wood'); }
  for (const lv of [-.36,.08,.37]) {
    gate.slab(0, height * lv,.13, width,.143,.075, '#483B35', 'metal'); for (let i = 1; i < count; i += 2) gate.orb((i / count - .5) * width, height * lv,.17,.036,.036,.023, '#B48F63', 'metal',5, grille ? 5 : 3); }
  if (!grille) for (const s of [-1,1]) { gate.orb(s * .235,.05,.15,.098,.098,.055, gold, 'metal'); gate.ring(s * .235,-.06,.22,.12,.023); } return gate.bake(globals, false); }
export function clerestory(parent: Scenery, width: number, height: number, lit = false) {
  const taper = (r: number) => width * (1 - .13 * r); const pane = surface(1,1, (u, r) => [(u - .5) * taper(r), (r - .5) * height,-.73]);
  if (lit) parent.add(new THREE.Mesh(pane, new THREE.MeshBasicMaterial({ color: '#FFF4CF', side: THREE.DoubleSide }))); else parent.part(pane, '#141015', 'plain');
  for (const s of [-1,1]) { parent.slab(s * width * .48,0,-.32, width * .144, height + .16,.89, '#33221F').rotation.z = s * Math.atan(.065 * width / height); parent.slab(0, s * height * .5,-.31, width * 1.15,.12,.96, walnut); }
  const bars = lit ? 7 : 2; for (let i = 1; i <= bars; i++) parent.slab((i / (bars + 1) - .5) * width * .91,0,-.19,.058, height,.092, timber); parent.slab(0, height * .5 + .11,.03, width + .37,.19,.46, red);
  paintedRail(parent,0, height * .5 + .235,.04, width + .56,.128,.56); if (!lit) parent.slab(0, height * .13,-.06, width,.069,.12, '#873426'); }
export function plasterWall(parent: Scenery, east: number, south: number, yaw: number, width: number, height: number, tint = stone, base = 0, batter = 0) {
  const wall = parent.at(east, base, south, yaw);
  wall.part(surface(max(2, Math.ceil(width * .75)), max(2, Math.ceil(height * .75)), (u, v) => { const s = (u - .5) * width, r = v * height; return [s, r,.073 * fbm(s * 1.7, r * 1.2, east + south) - batter * r];
  }), tint, 'plaster');
  if (base === 0) {
    const count = Math.ceil(width / 1.18); for (let i = 0; i < count; i++) wall.slab(((i + .5) / count - .5) * width,.17,0, width / count - .009,.38 + randomAt(i) * .075,.38, i % 2 ? '#8A755F' : ochre, 'rock');
    wall.slab(0,.46, -batter * .46, width,.115,.31, '#854637', 'plaster'); }
  return wall; }
export function fortress(parent: Scenery, east: number, base: number, south: number, yaw: number, width: number, height: number, seed: number, ruined = true, tint = ivory, depth = 3.8, ctx?: LevelContext) {
  const wing = parent.at(east, base, south, yaw), batter = .095, ridge = height * batter; const gap = ruined ? min(width * .35,3.25) : 0, sign = seed % 2 ? 1 : -1, intact = width - gap;
  const main = wing.at(-sign * gap / 2,0,0), sill = height * .58, opening = min(1.92, height * .255); const count = max(1, Math.floor(intact / 3.25)), bay = intact / count, ap = min(1.16, bay * .42);
  const face = (l: number, b: number, sp: number, ri: number) => main.part(surface(max(1, Math.ceil(sp * .6)), max(1, Math.ceil(ri * .6)), (u, v) => { const s = l + sp * u, el = b + ri * v;
    return [s, el, fbm(s * 1.5, el * 1.2, seed) * .078 - el * batter];
  }), tint, 'plaster'); face(-intact / 2,-.15, intact, sill + .15); face(-intact / 2, sill + opening, intact, height - sill - opening);
  for (let i = 0; i < count; i++) {
    const c = (i + .5) * bay - intact / 2; face(c - bay / 2, sill, (bay - ap) / 2, opening); face(c + ap / 2, sill, (bay - ap) / 2, opening); const fr = main.at(c, sill + opening / 2, -batter * (sill + opening / 2) + .06);
    fr.rotation.x = -Math.atan(batter); clerestory(fr, ap, opening); }
  main.slabs([0, height - .2, -ridge, intact + .19,.48,.53, '#4C2421'], [0, height - .34, -ridge, intact + .23,.109,.574, '#8B392C'], [0, height + .1, -ridge, intact + .32,.14,.62, '#EADDBD', 'rock'],
    [0, height - .5, -ridge, intact + .19,.1,.47, walnut]);
  for (let ox = .2; ox < intact; ox += .65) main.slab(ox - intact / 2, height - .64, -ridge - .53,.17,.2,1.85 + .48 * randomAt(ox + seed), timber); main.slab(0, height / 2, -depth, intact, height,.34, ochre, 'plaster');
  for (const e of [-1,1]) {
    const sd = main.at(e * intact / 2,0,0); sd.part(surface(1,1, (a, up) => [0, height * up, -depth * a - (1 - a) * up * ridge]), tint, 'plaster'); sd.slabs([0, height - .17, -(depth + ridge) / 2,.26,.45, depth - ridge, '#732620'],
      [0, height + .09, -(depth + ridge) / 2,.33,.14, depth - ridge + .2, ivory, 'rock']); }
  if (!ruined) return wing; const start = width / 2 - gap;
  wing.part(surface(8,5, (u, v) => { const r = fbm(u * 9, v * 5, seed), len = u * (.94 + r * .069 - v * .143), rise = v * height * (.844 - .694 * u + r * .189);
    return [sign * (start - .032 + gap * len), rise - .053,.137 - rise * batter + r * .083];
  }), tint, 'plaster'); const courses = Math.ceil(height / .36);
  for (let row = 0; row < courses; row++) {
    const f = row / courses, sp = gap * min(1,1.34 - f * 1.3 + .21 * (randomAt(row + seed) - .5)); const rise = (row + .5) * height / courses, parts = max(1, Math.ceil(sp / (row % 2 ? .62 : .78)));
    for (let pc = 0; pc < parts; pc++) {
      const len = sp / parts, cr = pc === parts - 1 || f > .48;
      wing.slab(sign * (start + (pc + .5) * len), rise, -rise * batter - .22, len, height / courses,.53 + .08 * randomAt(pc + row), cr ? '#AE805A' : '#C1A182', 'rock').rotation.z = (randomAt(row + pc * 3) - .5) * (cr ? .28 : .08);
      if (cr && pc === parts - 1 && row % 3 === 1) wing.rock(sign * (start + sp - .078), rise, -rise * batter - .13,.23,.193,.222, row + seed, '#A57B5C'); }
  }
  for (let i = 0; i < 4; i++) {
    const rise = height * (.84 - .06 * i); const b = wing.slab(sign * (start + gap * .24), rise, -rise * batter - .37 * i, gap * (.95 + randomAt(i) * .42),.17,.22, timber); b.rotation.set(.1, i * .18, sign * (.18 - i * .19)); }
  rubble(wing, sign * (width / 2 - .6),0,.32,9, seed,1.17, ctx); return wing; }
export function bridge(parent: Scenery, ctx: LevelContext, start: number, end: number, level: number, width: number, sag: number, seed: number, registerElevation = ctx.addElevationZone) {
  const length = start - end, count = Math.ceil(length / .42), floor = (a: number) => level - sin(PI * a) * sag;
  registerElevation({ minX: -width / 2, maxX: width / 2, minZ: end, maxZ: start, getFloorY: (_e, s) => floor((start - s) / length) });
  const pt = (a: number, side: number, lift = 0): Point => [side * (width / 2 - .16 - .074 * sin(a * 13)) + .156 * sin(a * 8 + seed), floor(a) + lift, start - length * a];
  for (let i = 0; i < count; i++) {
    const a = (i + .5) / count, j = randomAt(i + seed), c = pt(a,0);
    parent.slab(c[0] + (j - .5) * .37, c[1] - .056, c[2], width + .49 * j,.116, (length / count) * (.76 + .18 * randomAt(i)), ['#96765B', '#71513D', '#B09A77', '#86614C'][i % 4], 'wood')
      .rotation.set((randomAt(i) - .5) * .15, (j - .5) * .34 / width, sin(i * 3.4) * .015);
    if (i % 7 === 2 && i < count - 2) { const s = i % 2 ? -1 : 1; parent.slab(...pt(a, s * .67,.048), width * .53,.081,.184, '#70503B', 'wood').rotation.set(.04, s * (.31 + j * .25),.029); } }
  const spans = Math.ceil(length / 3);
  for (const s of [-1,1]) {
    parent.cord(Array.from({ length: 9 }, (_, i) => pt(i / 8, s * .8,-.15)),.079, walnut, 'wood');
    for (let i = 0; i <= spans; i++) {
      const a = i / spans, pitch = s * (1.02 + .045 * sin(i + seed)), top = pt(a, pitch,.99); const pb = fitCollider(ctx, parent.rod(pt(a, s,-.45), pt(a, pitch,1.19),.094, timber, 'wood',.077), 'bridge_post');
      pb.minX -= .04; pb.maxX += .04; pb.minZ -= .04; pb.maxZ += .04; parent.ring(...pt(a, pitch,.96),.091,.026, '#AC916B', 'cloth',8).rotation.x = PI / 2; if (i === spans) continue;
      const next = (i + 1) / spans, ctr = pt((a + next) / 2, s), nTop = pt(next, s * (1.02 + .045 * sin(i + 1 + seed))); const l = min(top[0], ctr[0], nTop[0]), r = max(top[0], ctr[0], nTop[0]);
      collider(ctx, (l + r) / 2, ctr[1] + .48, ctr[2], r - l + .14,1.3, length / spans + .08, 'bridge_rail'); parent.cord([top, pt((a + next) / 2, s,.64), pt(next, s * (1.02 + .045 * sin(i + 1 + seed)),.99)],.034, '#B49B78');
      parent.cord([pt(a, s), pt((a + next) / 2, s,-.07), pt(next, s)],.045, '#887258'); }
  }
}
export function vessel(parent: Scenery, x: number, y: number, z: number, size = 1, brass = false) {
  const j = parent.at(x, y, z); j.scale.setScalar(size);
  j.turned(0,0,0, [[0,0], [.18,0], [.26,.13], [.32,.29], [.29,.42], [.15,.55], [.11,.68], [.19,.75], [.1,.69], [0,.41]], brass ? '#BC8742' : '#915739', brass ? 'metal' : 'plain',10);
  for (const [r, ry] of [[.307,.29], [.186,.736]]) j.ring(0, ry,0, r,.016, brass ? gold : '#AD8060', brass ? 'metal' : 'plain',10).rotation.x = PI / 2; return j; }
export function bowl(parent: Scenery, x: number, y: number, z: number, size = 1, skull = false) {
  const c = parent.at(x, y, z); c.scale.setScalar(size); c.turned(0,0,0, [[0,0], [.085,.02], [.126,.076], [.194,.19], [.15,.13], [0,.047]], skull ? '#CEB28C' : '#B58348', skull ? 'plain' : 'metal',10);
  if (skull) { c.turned(0,0,0,[[.17,.156],[.204,.182],[.196,.199],[.174,.19]],'#DEC69E','plain'); c.part(new THREE.CircleGeometry(.175,10),'#3A191C','metal',0,.168,0).rotation.x = -PI/2; }
  else c.ring(0,.184,0,.189,.011, gold, 'metal',10).rotation.x = PI / 2; return c; }
export function scroll(parent: Scenery, x: number, y: number, z: number, yaw: number) {
  const p = parent.at(x, y + .052, z, yaw); p.rod([-.28,0,0], [.28,0,0],.055, '#D4BD94', 'cloth',.056,8);
  for (const s of [-1,1]) { p.ring(s * .126,0,0,.055,.01, red, 'cloth',8).rotation.y = PI / 2; p.rod([s * .28,0,0], [s * .315,0,0],.026, walnut); } }
export function fieldRecorder(parent: Scenery, globals: GlobalShaderUniforms, x: number, y: number, z: number) {
  const r = parent.at(x, y, z,-.18); const casing = new THREE.Shape([[-.07,-.14],[.07,-.14],[.088,-.12],[.088,.12],[.07,.14],[-.07,.14],[-.088,.12],[-.088,-.12]].map(pair=>new THREE.Vector2(...pair)));
  r.part(new THREE.ExtrudeGeometry(casing,{depth:.079,bevelEnabled:false}),'#36383b','metal',0,-.041,0).rotation.x = -PI/2;
  for (const side of [-1,1]) {
    r.rod([side*.018,0,-.12],[side*.072,.013,-.21],.025,'#B5B1A6','metal',.028,8); for (const step of [0,1,2]) r.rod([side*(.05+.007*step),.008,-.172-.011*step],[side*(.052+.007*step),.009,-.176-.011*step],.029,'#454749','metal'); }
  r.slabs([0,.04,-.044,.144,.009,.102, '#18191a', 'metal'], [0,.045,-.044,.121,.002,.076, '#D79D48', 'amber']);
  for (const side of [-1,1]) r.slab(-.007,.047,-.044+.014*side,.082+.009*side,.002,.007,'#604228','plain'); for (const column of [-1,0,1]) r.rod([column*.046,.038,.053],[column*.046,.05,.053],.017,column ? '#787877' : ivory,'metal');
  r.part(new THREE.CircleGeometry(.008,8),'#AF2420','rec',.054,.039,.103).rotation.x = -PI/2; return r.bake(globals, false); }
export function ritualSealSocket(parent: Scenery, globals: GlobalShaderUniforms, x: number, y: number, z: number, scale: number) {
  const socket = parent.at(x,y,z), collar = socket.at(0,0,0); socket.scale.setScalar(scale); collar.rotation.x = PI/2;
  collar.turned(0,0,0,[[.94,-1],[.98,-.86],[.69,-.73],[.78,-.58],[1,-.31],[.96,-.15],[.7,-.06],[.62,-.17],[0,-.17]],'#91643D','metal',12);
  for (let index = 0; index < 8; index++) {
    const petal = collar.at(0,0,0,index*tau/8); petal.part(new THREE.CircleGeometry(.18,4),index%2 ? '#378f85' : gold,'gilt',0,-.086,.83).rotation.x = -PI/2;
    petal.part(new THREE.CircleGeometry(.225,5),'#B98B4B','metal',0,-.45,.91).rotation.x = .46; }
  socket.ring(0,0,-.065,.615,.038,gold,'amber'); socket.part(new THREE.RingGeometry(.34,.51,3,1,PI/2),gold,'gilt',0,0,-.05);
  socket.part(new THREE.CylinderGeometry(.34,.32,.11,3,1,true,PI),'#503527','metal',0,0,-.11).rotation.x = PI/2;
  socket.part(new THREE.CircleGeometry(.35,3,PI/2),'#140F0C','plain',0,0,-.16); return socket.bake(globals); }
export function fieldNote(parent: Scenery, globals: GlobalShaderUniforms, x: number, y: number, z: number) {
  const n = parent.at(x, y, z,.15); n.slab(0,-.006,0,.325,.026,.257, '#AD7851', 'cloth'); n.part(surface(4,3, (u, v) => [(u - .5) * .322,.016 + .33 * max(0, u - v - .63) ** 2, (v - .5) * .251]), ivory, 'cloth');
  n.rod([.103,.017,.081], [.103,.022,.081],.023, red, 'cloth'); return n.bake(globals, false); }
export function cabinet(parent: Scenery, x: number, y: number, z: number, yaw: number, w = 1.84, d = .76, h = .82) {
  const c = parent.at(x, y, z, yaw); c.slab(0, h / 2,0, w - .16, h * .84, d - .12, walnut);
  for (const s of [-1,1]) {
    for (const f of [-1,1]) c.slab(s * (w / 2 - .108), h / 2, f * (d / 2 - .09),.14, h,.14, timber); const p = c.at(0, h / 2, s * (d / 2 - .055), s < 0 ? PI : 0), n = Math.ceil(w / .86);
    for (let i = 0; i < n; i++) {
      const sp = (w - .34) / n, sx = (i + .5 - n / 2) * sp; p.slabs([sx,-.04,0, sp - .048, h * .56,.054, '#964832'], [sx,-.04,.027, sp - .125, h * .41,.012, '#EEC1A1', 'paint']);
      p.ring(sx,.01,.051,.043,.009, gold, 'gilt',8); }
    paintedRail(p,0, h * .306,0, w - .077,.128,.126); }
  c.slabs([0, h - .074,0, w,.13, d, walnut], [0, h - .028,0, w + .06,.056, d + .05, '#96654A']);
  return c; }
export function offeringChest(parent: Scenery, ctx: LevelContext, x: number, z: number, yaw: number) {
  const c = cabinet(parent, x,0, z, yaw); bowl(c,-.26,.82,0); vessel(c,-.7,.82,-.06,.54); scroll(c,.42,.82,.06,.12); fitCollider(ctx, c, 'offering_chest'); fitCollider(ctx, vessel(c,1.26,0,.06,.88), 'offering_jar'); }
export function buildGugeAltarEnsemble(parent: Scenery, ctx: LevelContext) {
  const altar = cabinet(parent,0,0,0,0,2.76,1.58,.956); collider(ctx,0,.6,.04,2.86,1.2,1.74, 'guge_altar');
  for (const [ctr, w, tint] of [[-.92,.32, '#B68141'], [.04,1.12, '#DFC698'], [.97,.22, red]] as const) {
    const run = (u: number, up: number, off: number): Point => { const s = (u - .5) * w, dist = (1 - up) * 2.26, fall = max(0, dist - 1.56); const fold = .022 * sin(24 * s + up * 1.8);
      return [ctr + s - .13 * fall + up * .036,.978 + off + fold * .35 - fall * (.78 + .16 * sin(7 * s + ctr)),-.73 + min(1.56, dist) + (fall > 0 ? fold + off + fall * .05 : 0)]; };
    altar.part(surface(10,8, (u, v) => run(u, v,0)), tint, 'cloth'); for (const s of [.04,.93]) altar.part(surface(1,8, (u, v) => run(s + u * .033, v,.005)), ctr > .9 ? gold : red, 'cloth'); }
  bowl(altar,-1.06,.976,.12,1.17, true); bowl(altar,.53,.985,-.38,1.04); bowl(altar,1.063,.97,-.08,.79); scroll(altar,-.64,.98,-.42,.25); scroll(altar,.68,.99,.46,-.16); altar.orb(-.22,.99,-.39,.15,.053,.124, '#847166');
  for (let i = 0; i < 3; i++) altar.rod([-.22,1,-.39], [-.26 + i * .05,1.4 + i * .04,-.38],.006, walnut); }
export function drum(parent: Scenery, x: number, y: number, z: number, r: number, yaw: number, dbl = false) {
  const m = parent.at(x, y, z, yaw); m.scale.setScalar(r); const sh = m.at(0,0,0); sh.rotation.z = PI / 2; sh.turned(0,0,0, [[0,-.78], [1,-.78], [dbl ? .48 : 1.06,0], [1,.78], [0,.78]], red, 'wood',12);
  for (const s of [-1,1]) {
    sh.rod([0,.77 * s,0], [0,.8 * s,0],.96, ivory, 'cloth',.96,12); sh.ring(0,.766 * s,0,.99,.071, gold, 'metal',12).rotation.x = PI / 2; sh.ring(0,.61 * s,0, dbl ? .92 : 1.026,.066, '#38766B', 'cloth',12).rotation.x = PI / 2; }
  if (dbl) sh.cord([[.48,0,0], [1,.12,.32], [1.1,-.6,1.1], [1.1,-1.8,.77]],.05);
  sh.part(surface(24,1,(along,edge)=>{
    const angle = along*tau + (edge-.5)*.032, radius = dbl ? 1.0 : 1.075; return [cos(angle)*radius, Math.round(along*24)%2 ? .72 : -.72, sin(angle)*radius];
  }), '#D6B488','cloth'); return m; }
export function buildDetailedDryWell(parent: Scenery, ctx: LevelContext) {
  const well = parent.at(0,0,-9.8); collider(ctx,0,.575,-9.8,3.16,1.15,3.16, 'dry_well');
  for (let c = 0; c < 3; c++) for (let b = 0; b < 12; b++) {
    const seed = c * 12 + b, a = (b + (c % 2) * .5) * tau / 12;
    const p = sculpt(new THREE.BoxGeometry(.51,.25, c === 2 ? .56 : .46), (sx, sy, sz) => { const dist = 1.26 + sz + .044 * noise(sx * 7, sy * 9, seed); return [sin(sx) * dist, sy + .017 * noise(sx * 8, sz * 9, seed), cos(sx) * dist]; });
    well.part(p, ['#B19E84', '#B7A58C', '#95816B', '#C3B196'][seed % 4], 'rock',0, c * .254 + .122,0).rotation.y = a; }
  well.turned(0,0,0, [[1.19,.69], [1.19,-.3], [.91,-3.2], [0,-3.2]], '#392E29', 'rock',14); well.part(new THREE.CircleGeometry(1.04,14), '#100F13', 'plain',0,-1.4,0).rotation.x = -PI / 2; place(rubble, well, [1.66,0,.36,7,3,.65, ctx],
    [-1.46,0,-.96,6,12,.63, ctx]); }
export function phurba(parent: Scenery, x: number, base: number, z: number, height: number, inverted = false) {
  const id = parent.at(x, base + (inverted ? height : 0), z); id.scale.setScalar(height / 2.6); id.rotation.z = inverted ? PI : 0;
  for (let f = 0; f < 3; f++) {
    const p = id.at(0,0,0, f * tau / 3); p.part(surface(2,1, (u, v) => [(u - .5) * .28 * v, v * 1.29, (.22 - abs(u - .5) * .38) * v]), '#71968C', 'metal'); p.part(new THREE.CircleGeometry(.108,4),gold,'gilt',0,1.31,.17);
    p.part(new THREE.CircleGeometry(.11,3,PI/2),gold,'gilt',0,2.185,.19); for (const side of [-1,1]) p.slab(.054*side,1.992,.202,.085,.024,.018,gold,'gilt').rotation.z = .33*side;
    p.rod([0,.05,.012], [0,1.26,.225],.008, '#D0AB70', 'metal',.021); p.orb(0,1.964,.11,.156,.186,.105, '#60817A', 'metal'); p.cord([[0,2.09,.12], [0,2.29,.236], [0,2.49,0]],.03, gold, 'metal',6); }
  id.turned(0,0,0, [[.19,1.19], [.23,1.28], [.12,1.42], [.1,1.69], [.19,1.78], [.22,2.14], [.05,2.49], [0,2.6]], '#997845', 'metal',8); for (const r of [1.35,1.43]) id.ring(0, r,0,.153,.028, red, 'cloth',8).rotation.x = PI / 2;
  id.cord([[.12,1.4,0], [.26,1.32,.05], [.32,.88,.06], [.36,.69,.1]],.024, red, 'cloth',6); return id; }
export function cobweb(parent: THREE.Object3D, origin: Point, width: number, height: number, yaw = 0) {
  const v: number[] = []; const pt = (sp: number, r: number): Point => [width * cos(sp * PI / 16) * r, -height * sin(sp * PI / 16) * r, sin(sp * PI / 8) * r * .18];
  for (let sp = 0; sp <= 8; sp++) { v.push(0,0,0,...pt(sp,1)); if (sp < 8) for (let rg = 1; rg < 6; rg++) if (randomAt(sp * 8 + rg) >= .18) v.push(...pt(sp, rg * .16),...pt(sp + 1, rg * .16)); }
  const web = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(v,3)), new THREE.LineBasicMaterial({ color: '#CDC2AA', transparent: true, opacity: .21, depthWrite: false }));
  web.position.set(...origin); web.rotation.y = yaw; web.userData.skipNormalPass = true; parent.add(web); }
export function driftingParticles(geometry: THREE.BufferGeometry, tint: string, size: number, opacity: number) {
  const pts = new THREE.Points(geometry, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { tint: { value: new THREE.Color(tint) }, size: { value: size }, opacity: { value: opacity } },
    vertexShader: `uniform float size;varying float w;void main(){vec4 e=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*e;gl_PointSize=clamp(size/max(0.1,-e.z),1.2,11.);w=smoothstep(0.24,1.3,-e.z)*(1.-smoothstep(12.,24.,-e.z));}`,
    fragmentShader: `uniform vec3 tint;uniform float opacity;varying float w;void main(){gl_FragColor=vec4(tint,(1.-smoothstep(0.06,0.5,length(gl_PointCoord-0.5)))*w*opacity);}`, }));
  pts.userData.skipNormalPass = true; return pts; }
export function shaft(parent: THREE.Object3D, globals: GlobalShaderUniforms, from: Point, to: Point, radius: number, spread: number, tint: string) {
  const s = new THREE.Vector3(...from), e = new THREE.Vector3(...to), dir = s.clone().sub(e), len = dir.length();
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(radius, spread, len,14,1, true), createTyndallBeamMaterial(globals, tint)); beam.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0), dir.normalize());
  beam.position.lerpVectors(s, e,.5); beam.userData.skipNormalPass = true; parent.add(beam); const pos: number[] = [];
  for (let i = 0; i < 72; i++) {
    const a = randomAt(i + 1), d = Math.sqrt(randomAt(i * 7)) * THREE.MathUtils.lerp(spread, radius, a);
    pos.push(...new THREE.Vector3(d * cos(i * 2.4), (a - .5) * len, d * sin(i * 2.4)).applyQuaternion(beam.quaternion).add(beam.position).toArray()); }
  const motes = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos,3)),
    new THREE.ShaderMaterial({
      uniforms: { time: globals.uSteppedTime12, tint: { value: new THREE.Color(tint) } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: `uniform float time;varying float op;void main(){float ph=dot(position,vec3(31.8,17.1,2.6));vec4 e=modelViewMatrix*vec4(position+vec3(sin(time*0.49+ph),cos(time*0.62+ph),sin(ph-time*0.26))*0.24,1.);gl_Position=projectionMatrix*e;gl_PointSize=clamp((11.+4.*sin(ph))/-e.z,1.3,4.);op=(0.38+0.32*cos(time+ph))*smoothstep(0.15,1.,-e.z);}`,
      fragmentShader: `uniform vec3 tint;varying float op;void main(){gl_FragColor=vec4(tint,(1.-smoothstep(0.05,0.5,length(gl_PointCoord-0.5)))*op);}`, }));
  motes.userData.skipNormalPass = true; parent.add(motes); }
