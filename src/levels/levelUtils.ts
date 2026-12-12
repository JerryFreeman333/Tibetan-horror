import * as THREE from 'three'; import { AABBCollider, EnvironmentState, Interactable, LevelContext } from '../data/types'; import { PALETTE } from '../data/palette';
import { GlobalShaderUniforms, lightRig, setShrineLights } from '../shaders/celMaterial'; import { createIllustratedSpriteMaterial, createLiveFlameMaterial, createSkyDomeMaterial } from '../shaders/talismanShaders';
import { loadArtTexture } from '../textures/assetLibrary'; import { Point, Scenery, blue, collider, fitCollider, gold, ivory, ochre, paintedRail, plasterWall, portalFrame,
  randomAt, red, rockFace, stone, surface, tau, walnut, freezeStatic, ritualSealSocket, } from './sceneArchitecture'; const { PI, sin, cos } = Math; const lampEyeScratch = new THREE.Vector3();
export function interact(ctx: LevelContext, id: string, mesh: THREE.Object3D, label: string, range: number,
  actions: Pick<Interactable, 'onInteract'|'getPrompt'|'getWorldPos'> & {enabled?:boolean}) {
  ctx.addInteractable({id,mesh,label,range,enabled:true,...actions}); }
export function configureAct(ctx: LevelContext, globals: GlobalShaderUniforms, env: EnvironmentState, spawn: number,
  sun: [center:Point, extent:number, direction:Point, color:string, intensity:number, target?:Point], atmosphere: [ambient:string, fog:string, density:number, daylight:number, background:string, ceiling?:number, strength?:number],
  lights: Parameters<typeof setShrineLights>[1] = []) {
  const root = new Scenery(), [center,extent,direction,color,intensity,target] = sun; const [ambient,fog,density,daylight,background,ceiling=6.5,strength=0] = atmosphere;
  ctx.scene.add(root); ctx.scene.background = new THREE.Color(background); lightRig(root,globals,center,extent,target && direction,target); globals.uKeyLightDir.value.set(...direction).sub(globals.uShaftEnd.value).normalize();
  globals.uKeyLightColor.value.set(color); globals.uKeyLightIntensity.value = intensity;
  globals.uAmbientColor.value.set(ambient); globals.uShadowTint.value.set(env === 'DryCave' || env === 'SummitPalace' ? PALETTE.smokedCharcoal : PALETTE.oxidizedIndigo);
  globals.uFogColor.value.set(fog); globals.uFogDensity.value = density; globals.uDaylightMode.value = daylight; globals.uCeilingShadowY.value = ceiling; globals.uCeilingShadowStrength.value = strength;
  setShrineLights(globals,lights); ctx.setEnvironmentAudio(env); ctx.setPlayerPosition(0,0,spawn,0); return root; }
const sharedMatCache = new WeakMap<THREE.Object3D, Map<string, THREE.ShaderMaterial>>();
function sharedMat(owner: THREE.Object3D, key: string, make: () => THREE.ShaderMaterial) {
  let root = owner; while (root.parent instanceof Scenery) root = root.parent; let map = sharedMatCache.get(root); if (!map) { map = new Map(); sharedMatCache.set(root, map); } let mat = map.get(key);
  if (!mat) { mat = make(); map.set(key, mat); } return mat; }
export function collectSolids(context: LevelContext, solids: AABBCollider[]): LevelContext { solids.length = 0; return { ...context, addCollider(box) { solids.push(box); context.addCollider(box); } }; }
export function movingBody(ctx: LevelContext, actor: THREE.Object3D, radius: number, height: number, id: string) {
  actor.name = id; const box = collider(ctx, actor.position.x, height / 2, actor.position.z,2 * radius, height,2 * radius, id); box.enabled = actor.visible;
  return (pos: THREE.Vector3) => { const p = ctx.getPlayerPosition(); if (p.y < height && Math.abs(pos.x - p.x) < radius + .36 && Math.abs(pos.z - p.z) < radius + .36) { pos.x = actor.position.x; pos.z = actor.position.z; }
    actor.position.x = pos.x; actor.position.z = pos.z; box.enabled = actor.visible; box.minX = pos.x - radius; box.maxX = pos.x + radius; box.minZ = pos.z - radius; box.maxZ = pos.z + radius; };
}
export function createPursuit(solids: AABBCollider[], radius: number, minX: number, maxX: number, minZ: number, maxZ: number) {
  const sp = .2, cols = Math.floor((maxX - minX) / sp) + 1, rows = Math.floor((maxZ - minZ) / sp) + 1;
  const cells = Array.from({ length: cols * rows }, (_, i) => new THREE.Vector3(minX + (i % cols) * sp,0, minZ + Math.floor(i / cols) * sp)); const parents = new Int32Array(cells.length), queue = new Int32Array(cells.length);
  const goal = new THREE.Vector3(), wp = new THREE.Vector3(), lastT = new THREE.Vector3(Infinity,0,0); const ray = new THREE.Ray(), hit = new THREE.Vector3(), bounds = new THREE.Box3(), L = new THREE.Vector3(), R = new THREE.Vector3();
  function clear(from: THREE.Vector3, to: THREE.Vector3, pad = radius, height = 2.05) {
    ray.origin.set(from.x,0, from.z); ray.direction.subVectors(to, ray.origin); const d2 = ray.direction.lengthSq(); ray.direction.normalize();
    for (const box of solids) {
      if (box.enabled === false || box.maxY < .14 || box.minY > height) continue; bounds.min.set(box.minX - pad,-1, box.minZ - pad); bounds.max.set(box.maxX + pad,1, box.maxZ + pad);
      if (bounds.containsPoint(ray.origin) || bounds.containsPoint(to) || (ray.intersectBox(bounds, hit) && hit.distanceToSquared(ray.origin) <= d2)) return false; }
    return true; }
  function detour(from: THREE.Vector3) {
    parents.fill(-1); let cnt = 0, best = -1, closest = Infinity;
    for (let i = 0; i < cells.length; i++) { const c = cells[i]; if (Math.abs(c.x - from.x) > sp || Math.abs(c.z - from.z) > sp || !clear(from, c)) continue; parents[i] = i; queue[cnt++] = i; }
    for (let h = 0; h < cnt; h++) {
      const i = queue[h], c = cells[i], d = c.distanceToSquared(goal); if (d < closest) { closest = d; best = i; if (d < sp * sp) break; }
      for (const n of [i - 1, i + 1, i - cols, i + cols]) { if (n < 0 || n >= cells.length || parents[n] !== -1 || Math.abs(cells[n].x - c.x) > sp * 1.01 || !clear(c, cells[n])) continue; parents[n] = i; queue[cnt++] = n; } }
    if (best < 0) return wp.set(from.x,0, from.z); while (parents[best] !== best && !clear(from, cells[best])) best = parents[best]; return wp.copy(cells[best]); }
  return {
    advance(from: THREE.Vector3, target: THREE.Vector3, travel: number) {
      goal.set(THREE.MathUtils.clamp(target.x, minX, maxX),0, THREE.MathUtils.clamp(target.z, minZ, maxZ)); if (clear(from, goal)) wp.copy(goal);
      else if (lastT.distanceToSquared(goal) > .16 || Math.hypot(from.x - wp.x, from.z - wp.z) < .02 || !clear(from, wp)) { detour(from); lastT.copy(goal); }
      const f = Math.min(1, travel / Math.max(.001, Math.hypot(wp.x - from.x, wp.z - from.z))); from.x += (wp.x - from.x) * f; from.z += (wp.z - from.z) * f; },
    face(actor: THREE.Object3D, target: THREE.Vector3, w: number, h: number, sway = .01) {
      const { x, z } = actor.position, facing = Math.atan2(target.x - x, target.z - z);
      for (let s = 0; s <= 36; s++) {
        const yaw = facing + (s % 2 ? 1 : -1) * Math.ceil(s / 2) * PI / 36, dx = cos(yaw) * w / 2, dz = sin(yaw) * w / 2; if (clear(L.set(x - dx,0, z + dz), R.set(x + dx,0, z - dz), sway, h)) { actor.rotation.y = yaw; return; } }
    },
  };
}
export function buildCarvedTibetanColumn(parent: Scenery, ctx: LevelContext | null, x: number, base: number, z: number, height: number, radius = .42) {
  const col = parent.at(x, base, z), unit = radius / .42, top = height / unit; col.scale.setScalar(unit);
  if (ctx) { const span = Math.max(radius * 2.55,1.08 * unit), c = parent.localToWorld(new THREE.Vector3(x, base + height / 2, z)); collider(ctx, c.x, c.y, c.z, span, height, span, 'carved_column'); }
  col.slabs([0,.086,0,1.075,.18,1.075, ochre, 'rock'], [0,.237,0,.966,.155,.966, stone, 'rock']);
  col.turned(0,.297,0, [[.47,0], [.46,.082], [.404,.13], [.456,.21]], '#997350', 'rock',8); const post = col.at(0,0,0); if (height > 5) post.scale.set(.81,1,.81); post.slab(0, (top - .42) / 2,0,.715, top - 1.25,.715, '#872D24');
  for (let f = 0; f < 4; f++) {
    const p = post.at(0,0,0, f * PI / 2), sh = p.slab(0, (top - .416) / 2,.355,.571, top - 1.4,.024, '#FFE3C7', 'paint');
    const uv = sh.geometry.getAttribute('uv'); for (let i = 0; i < uv.count; i++) uv.setX(i,.155 + uv.getX(i) * .205); for (const s of [-1,1]) p.slab(s * .313, top / 2 - .2,.36,.052, top - 1.32,.041, '#60251F');
    for (let pt = -2; pt <= 2; pt++) { const petal = p.part(new THREE.CircleGeometry(1,6), gold, 'gilt', pt * .13, top - 1.21,.38); petal.scale.set(.081,.27 - Math.abs(pt) * .043,1); petal.rotation.z = -pt * .24; } }
  for (const [ry, sp, th, tone] of [[.49,.788,.095, blue], [.565,.76,.038, gold], [top - 1.02,.79,.09, gold], [top - .9,.87,.17, blue], [top - .743,.956,.14, red], [top - .592,1.16,.17, walnut], [top - .39,1.57,.24, red]] as const) {
    col.slab(0, ry,0, sp, th, Math.min(sp,1.08), tone); }
  paintedRail(col,0, top - .162,0,1.97,.258,1.14); return col; }
export function buildCofferedCeiling(parent: Scenery, x: number, y: number, z: number, width: number, depth: number, bays: number, vault = 0) {
  const ceil = parent.at(x, y, z), rows = Math.max(2, Math.round(bays * depth / width)), sp = width / bays, len = depth / rows;
  for (let col = 0; col < bays; col++) {
    const sx = (col + .5) * sp - width / 2, tier = vault * Math.floor(3 * Math.min(1,1 - Math.abs(sx) * 2 / width)) / 2; const j = ceil.at(sx, tier,0); j.slabs([-sp / 2,-.05,0,.16,.44 + vault, depth, '#402D26'],
      [0,.105,0, sp + .01,.15, depth, '#58382A']);
    for (let row = 0; row < rows; row++) {
      const sz = (row + .5) * len - depth / 2; j.slab(0,-.088, sz - len / 2, sp,.25,.18, walnut); if (col > 0 && col < bays - 1 && row % 2 === 0) j.slab(0,.005, sz, sp * .52,.06, len * .52, '#C3A27D', 'paint').rotation.y = PI / 4; }
  }
}
export function buildTibetanLowDoor(parent: Scenery, ctx: LevelContext, globals: GlobalShaderUniforms, x: number, base: number, z: number, axis: 'X' | 'Z', width: number, height: number) {
  const alongX = axis === 'X', frame = parent.at(x, base, z, alongX ? 0 : PI / 2), sideW = (width - 1.32) / 2;
  for (const s of [-1,1]) {
    const off = s * (sideW / 2 + .66); collider(ctx, x + (alongX ? off : 0), base + height / 2, z + (alongX ? 0 : off), alongX ? sideW : .91, height, alongX ? .91 : sideW);
    const jb = frame.localToWorld(new THREE.Vector3(s * .84, height / 2,.07)); collider(ctx, jb.x, jb.y, jb.z, alongX ? .36 : .95, height, alongX ? .95 : .36);
    for (const face of [-1,1]) {
      const yaw = face < 0 ? PI : 0; if (alongX) { const w = rockFace(frame, off, face * .15, sideW, height + 1.9, yaw, s + face * 7); if (s < 0) w.scale.z = .34; }
      else plasterWall(frame, off, face * .25, yaw, sideW, height, '#C4A47D'); }
  }
  const header = collider(ctx, x + (alongX ? 0 : .08), base + (1.15 + height) / 2, z + (alongX ? .08 : 0), alongX ? 2.3 : 1.29, height - 1.15, alongX ? 1.29 : 2.3); header.isLowDoorHeader = true;
  frame.slab(0, (height + 1.15) / 2,0,1.44, height - 1.15,.45, ochre, 'rock');
  if (alongX) {
    rockFace(frame,0,-.08,2.74,4.7,0,7).position.y = 2.72; for (let i = -2; i <= 2; i++) frame.rock(i * .88, i < 0 ? 4.44 : 3.8,0,1.16, i < 0 ? 1.83 : 2.07,.68,8 + i, ochre); frame.slab(-1.65,1.48,.17,1.51,1.5,.15, stone, 'rock'); }
  portalFrame(frame,1.32,1.15, true); return { socketMesh: ritualSealSocket(frame, globals,0,1.29,.565,.124) }; }
export function buildSkyDome(parent: THREE.Object3D, globals: GlobalShaderUniforms, key: 'sky_twilight' | 'sky_noon' | 'sky_apocalypse', spinSpeed = 0) {
  const mat = createSkyDomeMaterial(globals, loadArtTexture(key)); mat.uniforms.uSpinSpeed.value = spinSpeed; mat.uniforms.uApocalypse.value = key === 'sky_apocalypse' ? 1 : 0;
  const dome = new THREE.Mesh(new THREE.SphereGeometry(145,20,10), mat); dome.userData.skipNormalPass = true; dome.renderOrder = -10; parent.add(dome); return dome; }
const linePt = (a: Point, b: Point, t: number, bow: number): Point => [a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1]) - bow * sin(PI * t), a[2] + t * (b[2] - a[2])];
export function buildPrayerFlagString(parent: Scenery, globals: GlobalShaderUniforms, start: Point, end: Point, count = 10, strength = 1) {
  const dist = Math.hypot(end[0] - start[0], end[2] - start[2]), w = Math.min(.565,.88 * dist / count), bow = Math.min(.72, dist * .068);
  parent.cord(Array.from({ length: count + 1 }, (_, i) => linePt(start, end, i / count, bow)),.016, '#604537'); const flags = new Scenery(); parent.add(flags); const pal = ['#355881', '#DCCDB3', '#B03E30', '#476E4B', '#CCA347'];
  for (let i = 0; i < count; i++) {
    const p = (i + .5) / count, len = w * (1.08 + randomAt(i) * .48); const f = flags.at(...linePt(start, end, p, bow), Math.atan2(start[2] - end[2], end[0] - start[0]));
    f.rotation.z = Math.atan((end[1] - start[1] - bow * PI * cos(PI * p)) / dist);
    f.part(surface(3,2, (u, up) => [(u - .5) * w + (1 - up) * .045, len * (up - 1 + (up === 0 ? (randomAt(i * 23 + u * 19) ** 4) * .32 : 0)),.024 * sin(u * 13) + (1 - up) * .09 * sin(i * 1.9 + up * 5)]), pal[i % 5], 'cloth'); }
  flags.bake(globals, true, strength); }
export function buildSilkTempleBanner(parent: Scenery, x: number, top: number, z: number, length = 2.1) {
  const b = parent.at(x, top, z); b.rod([0,0,0], [0,-.29,0],.028, walnut);
  for (let p = 0; p < 8; p++) b.part(surface(2,2, (u, up) => { const a = (p + u) * tau / 8, r = .305 + sin(u * tau) * .025 + (1 - up) * .044; return [cos(a) * r,-.24 - (1 - up) * (length + .16 * sin(u * PI)), sin(a) * r];
  }), [red, gold, blue, '#3B695F', ivory][p % 5], 'cloth'); for (const ry of [-.24,-.64, -length + .1]) b.ring(0, ry,0, ry < -1 ? .348 : .322,.031, gold, 'gilt',12).rotation.x = PI / 2; }
export function bell(parent: Scenery, x: number, y: number, z: number) { parent.turned(x, y, z, [[.095,-.19], [.055,-.054], [.012,0]], gold, 'metal',7); }
export function buildRedBellCord(parent: Scenery, start: Point, end: Point, count: number) {
  const path = Array.from({ length: count + 2 }, (_, i) => linePt(start, end, i / (count + 1),.35)); parent.cord(path,.021, red); for (const a of path.slice(1,-1)) bell(parent,...a); }
export function buildTsaTsaCluster(parent: Scenery, globals: GlobalShaderUniforms) {
  const clay = parent.at(0,0,0); clay.turned(0,0,0, [[.115,0], [.065,.17], [0,.265]], '#C9AF91', 'plain',5); clay.part(new THREE.OctahedronGeometry(), ivory, 'plain',0,.268,0).scale.set(.048,.064,.049);
  const model = clay.bake(globals).children[0] as THREE.Mesh; clay.removeFromParent(); const votives = new THREE.InstancedMesh(model.geometry, model.material,2 * 6 * 3 * 5); const m = new THREE.Object3D(); let idx = 0;
  for (const s of [-1,1]) for (let bay = 0; bay < 6; bay++) {
    const south = -4.78 - bay * 2, niche = parent.at(s * 4.95,0, south, -s * PI / 2);
    for (let row = 0; row < 3; row++) {
      const sill = .51 + row * .86 + sin(bay * 7) * .074, alc = niche.at(0, sill,0); const crv = (u: number) => .36 + .4 * Math.sqrt(Math.max(0,1 - (2 * u - 1) ** 2));
      alc.part(surface(8,1, (u, v) => [(u - .5) * 1.8, crv(u) * v,-.52]), '#42332B', 'rock'); alc.part(surface(8,1, (u, v) => [(u - .5) * 1.84, crv(u) + .062 * v, v * .75 - .56]), '#88715A', 'rock');
      alc.part(surface(8,1, (u, v) => [(u - .5) * 1.84, THREE.MathUtils.lerp(crv(u) + .053,.87, v),.19]), stone, 'rock'); alc.slab(0,-.073,-.19,1.96,.163,.94, ochre, 'rock');
      for (let f = -2; f <= 2; f++) {
        m.position.set(s * (4.98 + randomAt(idx) * .11), sill + .01, south + f * .292); m.rotation.y = -s * PI / 2 + sin(idx) * .1; m.scale.setScalar(.84 + .36 * randomAt(idx + 8));
        m.updateMatrix(); votives.setMatrixAt(idx++, m.matrix); }
    }
    niche.rock(0,.15,-.29,1.02,.38,.92, bay, ochre); }
  freezeStatic(votives); parent.add(votives); }
function mantle(parent: Scenery, height: number, width: number, tint: string, lean = 0) {
  parent.part(surface(12,3, (u, v) => { const a = u * tau, r = width * (1 - .48 * v + .26 * v ** 6) + .018 * sin(9 * a + v * 2); return [r * cos(a), height * v, r * sin(a) * .79 + lean * v * v];
  }), tint, 'cloth'); }
export function buildKneelingMummy(parent: Scenery, ctx: LevelContext, east: number, south: number, yaw: number, seed: number) {
  const body = parent.at(east,0, south, yaw), hide = '#967254', bone = '#BEA483', rags = ['#80523B', '#654436', '#865D45'][seed % 3]; const slump = .055 * sin(seed * 1.8); mantle(body,.39,.375, rags);
  body.orb(0,.48,.19,.221,.32,.133, '#6D513E').rotation.x = .69; body.rod([0,.644,.32], [0,.722 + slump,.542],.086, hide, 'plain'); const head = body.at(0,.732 + slump,.596,.16 * sin(seed)); head.rotation.x = .67 + .12 * cos(seed);
  head.orb(0,.033,0,.132,.151,.153, bone,'plain',6,5); head.orb(0,-.093,.054,.101,.071,.085, hide);
  for (const s of [-1,1]) {
    body.orb(s * .19,.19,.1,.16,.14,.35, rags).rotation.x = .27; const arm = body.at(s * .229,.642 + slump,.351); arm.rod([0,0,0], [s * .079,-.295,.147],.069, hide, 'plain',.045);
    arm.rod([s * .079,-.295,.147], [s * .107,-.599 - slump,.452],.049, bone, 'plain',.028); }
  body.part(surface(6,4, (u, v) => [(u - .61) * (.73 - v * .24),.18 + .56 * v + u * .049,-.18 + .59 * v * v + (u - .55) ** 2 * .39]), rags, 'cloth'); return { body, box: fitCollider(ctx, body, 'kneeling_mummy') }; }
export function buildStandingRolangs(globals: GlobalShaderUniforms) {
  const g = new THREE.Group(); const card = new THREE.Mesh(new THREE.PlaneGeometry(1.55,2.05), createIllustratedSpriteMaterial(globals, loadArtTexture('sprite_rolangs'), { wobble: .18, warmBoost: .5, goldRim: .85 }));
  card.position.y = 1.02; g.add(card); const dummy = new THREE.Object3D(); g.add(dummy); return { group: g, leftLeg: dummy, rightLeg: dummy, armsGroup: card }; }
export function buildGuHuaianNPC(globals: GlobalShaderUniforms, wearingMask = false) {
  const g = new THREE.Group(); const card = new THREE.Mesh(new THREE.PlaneGeometry(1.42,1.95), createIllustratedSpriteMaterial(globals, loadArtTexture('sprite_gu_front'), { warmBoost: .45, goldRim: .75 }));
  card.position.y = .97; g.add(card); const maskMesh = new THREE.Mesh(new THREE.PlaneGeometry(.36,.4), createIllustratedSpriteMaterial(globals, loadArtTexture('mask_red'), { warmBoost: .4, goldRim: .9 }));
  maskMesh.position.set(0,1.64,.08); maskMesh.visible = wearingMask; g.add(maskMesh); return { group: g, maskMesh }; }
export function buildOperaTroupeMummy(globals: GlobalShaderUniforms, mask: 'skull' | 'wenba' | 'red', seated: boolean, owner?: THREE.Object3D) {
  const group = new Scenery(), height = seated ? .84 : 1.44, robe = mask === 'wenba' ? '#725036' : '#54352E', lean = seated ? .173 : .059; mantle(group, height,.324, robe, lean);
  group.orb(0, height - .047, lean,.28,.116,.189, robe, 'cloth'); group.turned(0, height * .56, lean * .34, [[.255,-.069], [.237,0], [.255,.036]], '#794639', 'cloth',10).scale.z = .85;
  for (const s of [-1,1]) {
    const el: Point = [s * .288, height - .36,.153], hd: Point = [s * .152, height - .49, seated ? .43 : .321]; group.rod([s * .166, height - .041, lean], el,.111, robe, 'cloth',.078); group.rod(el, hd,.088, '#795744', 'cloth',.054);
    if (seated) { group.orb(s * .16,.2,.27,.132,.141,.302, robe); group.rod([s * .16,.23,.494], [s * .17,-.249,.52],.111, walnut, 'cloth',.072); } }
  const headPivot = group.at(0, height + .145, seated ? .19 : .06); headPivot.orb(0,0,0,.151,.186,.16, '#775747'); const key = mask === 'skull' ? 'mask_skull' : mask === 'red' ? 'mask_red' : 'mask_wenba';
  const face = new THREE.Mesh(new THREE.PlaneGeometry(.51,.57), sharedMat(owner ?? group, key, () => createIllustratedSpriteMaterial(globals, loadArtTexture(key), { warmBoost: .4, goldRim: .85 })));
  face.material.name = key; face.position.z = .155; headPivot.add(face); if (!seated) { if (owner) owner.add(group); headPivot.bake(globals, false); group.bake(globals, false); } return { group, headPivot, face }; }
export function buildManiCairn(parent: Scenery, ctx: LevelContext, east: number, south: number, base = 0) {
  const c = parent.at(east, base, south);
  for (let l = 0; l < 7; l++) {
    const w = 1.73 - l * .194, row = c.at(.05 * sin(south + l),.104 + l * .198,0, l * 1.76), cnt = l < 4 ? 3 : 1;
    for (let i = 0; i < cnt; i++) row.slab(((i + .5) / cnt - .5) * w,0,0, w / cnt - .018,.208, w * .84, [ochre, '#837160', '#B4A793', '#9E8773'][(i + l) % 4], 'rock').rotation.x = sin(i + south) * .07; }
  const face = c.at(0,.55,.71); face.rotation.x = -.43; face.slab(0,0,0,.771,.447,.142, '#695E53', 'rock'); c.orb(0,1.48,0,.224,.121,.126, ivory);
  for (const s of [-1,1]) { c.cord([[s * .154,1.48,0], [s * .314,1.52,0], [s * .414,1.635,-.055]],.056, '#6D5540', 'wood',4); c.rod([s * .414,1.635,-.055], [s * .48,1.78,-.14],.057, walnut, 'wood',.005); }
  fitCollider(ctx, c, 'mani_cairn'); return c; }
export function buildWorldButterLamp(parent: THREE.Object3D, globals: GlobalShaderUniforms, x: number, y: number, z: number, scale = 1) {
  const lamp = new Scenery(); lamp.position.set(x, y, z); lamp.scale.setScalar(scale);
  lamp.turned(0,0,0, [[0,0], [.124,.019], [.054,.091], [.065,.151], [.037,.215], [.133,.263], [.193,.37], [.168,.377], [0,.252]], '#C2944D', 'metal',10);
  for (const [r, ry] of [[.114,.025], [.19,.38]]) lamp.ring(0, ry,0, r,.009, '#EBC472', 'gilt',10).rotation.x = PI / 2; lamp.orb(0,.353,0,.163,.012,.163, '#F5C35D', 'gilt',8); lamp.rod([0,.349,0], [0,.404,0],.009, walnut);
  const flame = new THREE.Mesh(new THREE.PlaneGeometry(.56,.57), sharedMat(parent, 'live_flame', () => createLiveFlameMaterial(globals))); flame.userData.skipNormalPass = true; flame.position.y = .535;
  flame.onBeforeRender = (_r, _s, cam) => { lamp.worldToLocal(lampEyeScratch.copy(cam.position)); flame.rotation.y = Math.atan2(lampEyeScratch.x, lampEyeScratch.z); flame.updateMatrixWorld(); }; lamp.add(flame); parent.add(lamp);
  if (!(parent instanceof Scenery)) lamp.bake(globals); return lamp; }
export function pedestalLamp(parent: Scenery, ctx: LevelContext, globals: GlobalShaderUniforms, x: number, base: number, z: number) {
  const pl = parent.at(x, base, z); pl.slab(0,.098,0,.7,.207,.7, stone, 'rock'); pl.turned(0,.195,0, [[.377,0], [.22,.112], [.184,.49], [.32,.54]], ochre, 'rock',8); pl.slab(0,.781,0,.71,.112,.71, '#B09C80', 'rock');
  buildWorldButterLamp(pl, globals,0,.84,0,1.19); collider(ctx, x, base + .66, z,.76,1.32,.76, 'pedestal_lamp'); }
