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

export function collectSolids(context: LevelContext, solids: AABBCollider[]): LevelContext {
  solids.length = 0;
  return {
    ...context,
    addCollider(box) {
      solids.push(box);
      context.addCollider(box);
    },
  };
}

export function movingBody(ctx: LevelContext, actor: THREE.Object3D, radius: number, height: number, id: string) {
  actor.name = id;
  const box = collider(ctx, actor.position.x, height / 2, actor.position.z, 2 * radius, height, 2 * radius, id);
  box.enabled = actor.visible;
  return (position: THREE.Vector3) => {
    const player = ctx.getPlayerPosition();
    if (player.y < height && Math.abs(position.x - player.x) < radius + 0.36 &&
        Math.abs(position.z - player.z) < radius + 0.36) {
      position.x = actor.position.x;
      position.z = actor.position.z;
    }
    actor.position.x = position.x;
    actor.position.z = position.z;
    box.enabled = actor.visible;
    box.minX = position.x - radius;
    box.maxX = position.x + radius;
    box.minZ = position.z - radius;
    box.maxZ = position.z + radius;
  };
}

export function createPursuit(solids: AABBCollider[], radius: number,
  minX: number, maxX: number, minZ: number, maxZ: number) {
  const spacing = 0.2;
  const columns = Math.floor((maxX - minX) / spacing) + 1;
  const rows = Math.floor((maxZ - minZ) / spacing) + 1;
  const cells = Array.from({ length: columns * rows }, (_, index) =>
    new THREE.Vector3(minX + (index % columns) * spacing, 0, minZ + Math.floor(index / columns) * spacing));
  const parents = new Int32Array(cells.length);
  const queue = new Int32Array(cells.length);
  const goal = new THREE.Vector3();
  const waypoint = new THREE.Vector3();
  const lastTarget = new THREE.Vector3(Infinity, 0, 0);
  const ray = new THREE.Ray();
  const hit = new THREE.Vector3();
  const bounds = new THREE.Box3();

  function clear(from: THREE.Vector3, to: THREE.Vector3, padding = radius, height = 2.05) {
    ray.origin.set(from.x, 0, from.z);
    ray.direction.subVectors(to, ray.origin);
    const distance = ray.direction.lengthSq();
    ray.direction.normalize();
    for (const box of solids) {
      if (box.enabled === false || box.maxY < 0.14 || box.minY > height) continue;
      bounds.min.set(box.minX - padding, -1, box.minZ - padding);
      bounds.max.set(box.maxX + padding, 1, box.maxZ + padding);
      if (bounds.containsPoint(ray.origin) || bounds.containsPoint(to) ||
          (ray.intersectBox(bounds, hit) && hit.distanceToSquared(ray.origin) <= distance)) return false;
    }
    return true;
  }

  function detour(from: THREE.Vector3) {
    parents.fill(-1);
    let count = 0, best = -1, closest = Infinity;
    for (const [index, cell] of cells.entries()) {
      if (Math.abs(cell.x - from.x) > spacing || Math.abs(cell.z - from.z) > spacing || !clear(from, cell)) continue;
      parents[index] = index;
      queue[count++] = index;
    }
    for (let head = 0; head < count; head++) {
      const index = queue[head], cell = cells[index];
      const distance = cell.distanceToSquared(goal);
      if (distance < closest) {
        closest = distance;
        best = index;
        if (distance < spacing ** 2) break;
      }
      for (const next of [index - 1, index + 1, index - columns, index + columns]) {
        if (parents[next] !== -1 || Math.abs(cells[next].x - cell.x) > spacing * 1.01) continue;
        if (!clear(cell, cells[next])) continue;
        parents[next] = index;
        queue[count++] = next;
      }
    }
    if (best < 0) return waypoint.set(from.x, 0, from.z);
    while (parents[best] !== best && !clear(from, cells[best])) best = parents[best];
    return waypoint.copy(cells[best]);
  }

  function advance(from: THREE.Vector3, target: THREE.Vector3, travel: number) {
    goal.set(THREE.MathUtils.clamp(target.x, minX, maxX), 0, THREE.MathUtils.clamp(target.z, minZ, maxZ));
    if (clear(from, goal)) {
      waypoint.copy(goal);
    } else if (lastTarget.distanceToSquared(goal) > 0.16 || Math.hypot(from.x - waypoint.x, from.z - waypoint.z) < 0.02 ||
               !clear(from, waypoint)) {
      detour(from);
      lastTarget.copy(goal);
    }
    const distance = Math.hypot(waypoint.x - from.x, waypoint.z - from.z);
    const fraction = Math.min(1, travel / Math.max(0.001, distance));
    from.x += (waypoint.x - from.x) * fraction;
    from.z += (waypoint.z - from.z) * fraction;
  }

  const left = new THREE.Vector3(), right = new THREE.Vector3();
  function face(actor: THREE.Object3D, target: THREE.Vector3, width: number, height: number, sway = 0.01) {
    const { x, z } = actor.position;
    const facing = Math.atan2(target.x - x, target.z - z);
    for (let sample = 0; sample <= 36; sample++) {
      const offset = (sample % 2 ? 1 : -1) * Math.ceil(sample / 2) * PI / 36;
      const yaw = facing + offset;
      const side = cos(yaw) * width / 2, depth = sin(yaw) * width / 2;
      left.set(x - side, 0, z + depth);
      right.set(x + side, 0, z - depth);
      if (clear(left, right, sway, height)) {
        actor.rotation.y = yaw;
        return;
      }
    }
  }
  return { advance, face };
}

export function buildCarvedTibetanColumn(parent: Scenery, ctx: LevelContext | null, east: number, base: number,
  south: number, height: number, radius = 0.42) {
  const column = parent.at(east, base, south);
  const unit = radius / 0.42;
  column.scale.setScalar(unit);
  const top = height / unit;
  if (ctx) {
    const span = Math.max(radius * 2.55, 1.08 * unit);
    const center = parent.localToWorld(new THREE.Vector3(east, base + height / 2, south));
    collider(ctx, center.x, center.y, center.z, span, height, span, 'carved_column');
  }
  column.slab(0, 0.086, 0, 1.075, 0.18, 1.075, ochre, 'rock', 0.041);
  column.slab(0, 0.237, 0, 0.966, 0.155, 0.966, stone, 'rock', 0.034);
  column.turned(0, 0.297, 0, [[0.47, 0], [0.46, 0.082], [0.404, 0.13], [0.456, 0.21]], '#997350', 'rock', 8);
  const post = column.at(0, 0, 0);
  if (height > 5) post.scale.set(0.81, 1, 0.81);
  post.slab(0, (top - 0.42) / 2, 0, 0.715, top - 1.25, 0.715, '#872D24', 'wood', 0.034);
  for (let face = 0; face < 4; face++) {
    const panel = post.at(0, 0, 0, face * PI / 2);
    const shaft = panel.slab(0, (top - 0.416) / 2, 0.355, 0.571, top - 1.4, 0.024, '#FFE3C7', 'paint');
    const uv = shaft.geometry.getAttribute('uv');
    for (let index = 0; index < uv.count; index++) uv.setX(index, 0.155 + uv.getX(index) * 0.205);
    for (const sign of [-1, 1]) panel.slab(sign * 0.313, top / 2 - 0.2, 0.36, 0.052, top - 1.32, 0.041, '#60251F');
    for (let petal = -2; petal <= 2; petal++) {
      const length = 0.27 - Math.abs(petal) * 0.043;
      panel.orb(petal * 0.13, top - 1.21, 0.374, 0.081, length, 0.032, gold, 'gilt').rotation.z = -petal * 0.24;
      panel.orb(petal * 0.13, top - 1.21, 0.4, 0.045, length * 0.68, 0.013, red).rotation.z = -petal * 0.24;
    }
  }
  for (const [rise, span, thickness, tone] of [
    [0.49, 0.788, 0.095, blue], [0.565, 0.76, 0.038, gold], [top - 1.02, 0.79, 0.09, gold],
    [top - 0.9, 0.87, 0.17, blue], [top - 0.743, 0.956, 0.14, red],
    [top - 0.592, 1.16, 0.17, walnut], [top - 0.39, 1.57, 0.24, red],
  ] as const) column.slab(0, rise, 0, span, thickness, Math.min(span, 1.08), tone);
  paintedRail(column, 0, top - 0.162, 0, 1.97, 0.258, 1.14);
  return column;
}

export function buildCofferedCeiling(parent: Scenery, east: number, up: number, south: number,
  width: number, depth: number, bays: number, vault = 0) {
  const ceiling = parent.at(east, up, south);
  const rows = Math.max(2, Math.round(bays * depth / width));
  const span = width / bays, length = depth / rows;
  for (let col = 0; col < bays; col++) {
    const side = (col + 0.5) * span - width / 2;
    const tier = vault * Math.floor(3 * Math.min(1, (1 - Math.abs(side) * 2 / width))) / 2;
    const joist = ceiling.at(side, tier, 0);
    joist.slab(-span / 2, -0.05, 0, 0.16, 0.44 + vault, depth, '#402D26');
    for (let row = 0; row < rows; row++) {
      const along = (row + 0.5) * length - depth / 2;
      joist.slab(0, 0.105, along, span + 0.01, 0.15, length + 0.01, '#58382A');
      joist.slab(0, -0.088, along - length / 2, span, 0.25, 0.18, walnut);
      for (const sign of [-1, 1]) {
        joist.slab(sign * span * 0.39, -0.02, along, 0.065, 0.116, length, '#896044');
        joist.slab(0, -0.018, along + sign * length * 0.39, span * 0.78, 0.11, 0.064, '#896044');
      }
      if (col > 0 && col < bays - 1 && row % 2 === 0) {
        joist.slab(0, 0.005, along, span * 0.52, 0.06, length * 0.52, '#C3A27D', 'paint').rotation.y = PI / 4;
      }
    }
  }
}

export function buildTibetanLowDoor(parent: Scenery, ctx: LevelContext, globals: GlobalShaderUniforms,
  east: number, base: number, south: number, axis: 'X' | 'Z', width: number, height: number) {
  const alongX = axis === 'X', frame = parent.at(east, base, south, alongX ? 0 : PI / 2);
  const sideWidth = (width - 1.32) / 2;
  for (const sign of [-1, 1]) {
    const offset = sign * (sideWidth / 2 + 0.66);
    collider(ctx, east + (alongX ? offset : 0), base + height / 2, south + (alongX ? 0 : offset),
      alongX ? sideWidth : 0.91, height, alongX ? 0.91 : sideWidth);
    const jamb = frame.localToWorld(new THREE.Vector3(sign * 0.84, height / 2, 0.07));
    collider(ctx, jamb.x, jamb.y, jamb.z, alongX ? 0.36 : 0.95, height, alongX ? 0.95 : 0.36);
    for (const face of [-1, 1]) {
      const yaw = face < 0 ? PI : 0;
      if (alongX) {
        const wall = rockFace(frame, offset, face * 0.15, sideWidth, height + 1.9, yaw, sign + face * 7);
        if (sign < 0) wall.scale.z = 0.34;
      } else plasterWall(frame, offset, face * 0.25, yaw, sideWidth, height, '#C4A47D');
    }
  }
  const header: AABBCollider = collider(ctx, east + (alongX ? 0 : 0.08), base + (1.15 + height) / 2, south + (alongX ? 0.08 : 0),
    alongX ? 2.3 : 1.29, height - 1.15, alongX ? 1.29 : 2.3);
  header.isLowDoorHeader = true;
  frame.slab(0, (height + 1.15) / 2, 0, 1.44, height - 1.15, 0.45, ochre, 'rock', 0.035);
  if (alongX) {
    rockFace(frame, 0, -0.08, 2.74, 4.7, 0, 7).position.y = 2.72;
    for (let index = -2; index <= 2; index++) {
      frame.rock(index * 0.88, index < 0 ? 4.44 : 3.8, 0, 1.16, index < 0 ? 1.83 : 2.07, 0.68, 8 + index, ochre, 1);
    }
    frame.slab(-1.65, 1.48, 0.17, 1.51, 1.5, 0.15, stone, 'rock', 0.073);
  }
  portalFrame(frame, 1.32, 1.15, true);
  const socketMesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.106), createCelMaterial(globals, {
    color: gold, emissiveColor: gold, emissiveIntensity: 0.46, preserveColorInThangka: 1, specularBlob: 0.9,
  }));
  socketMesh.position.set(0, 1.29, 0.565);
  frame.add(socketMesh);
  return { socketMesh };
}

export function buildSkyDome(parent: THREE.Object3D, globals: GlobalShaderUniforms,
  key: 'sky_twilight' | 'sky_noon' | 'sky_apocalypse', spinSpeed = 0) {
  const material = createSkyDomeMaterial(globals, loadArtTexture(key));
  material.uniforms.uSpinSpeed.value = spinSpeed;
  material.uniforms.uApocalypse.value = key === 'sky_apocalypse' ? 1 : 0;
  const dome = new THREE.Mesh(new THREE.SphereGeometry(145, 64, 36), material);
  dome.userData.skipNormalPass = true;
  dome.renderOrder = -10;
  parent.add(dome);
  return dome;
}

function linePoint(start: Point, end: Point, fraction: number, bow: number): Point {
  return [start[0] + fraction * (end[0] - start[0]), start[1] + fraction * (end[1] - start[1]) - bow * sin(PI * fraction),
    start[2] + fraction * (end[2] - start[2])];
}

export function buildPrayerFlagString(parent: Scenery, globals: GlobalShaderUniforms, start: Point, end: Point, count = 10, strength = 1) {
  const distance = Math.hypot(end[0] - start[0], end[2] - start[2]);
  const width = Math.min(0.565, 0.88 * distance / count), bow = Math.min(0.72, distance * 0.068);
  const line = (fraction: number) => linePoint(start, end, fraction, bow);
  parent.cord(Array.from({ length: count + 1 }, (_, index) => line(index / count)), 0.016, '#604537');
  const flags = new Scenery();
  parent.add(flags);
  const palette = ['#355881', '#DCCDB3', '#B03E30', '#476E4B', '#CCA347'];
  for (let index = 0; index < count; index++) {
    const position = (index + 0.5) / count;
    const length = width * (1.08 + randomAt(index) * 0.48);
    const face = flags.at(...line(position), Math.atan2(start[2] - end[2], end[0] - start[0]));
    face.rotation.z = Math.atan((end[1] - start[1] - bow * PI * cos(PI * position)) / distance);
    face.part(surface(10, 5, (across, up) => {
      const fray = up === 0 ? (randomAt(index * 23 + across * 19) ** 4) * 0.32 : 0;
      return [(across - 0.5) * width + (1 - up) * 0.045, length * (up - 1 + fray),
        0.024 * sin(across * 13) + (1 - up) * 0.09 * sin(index * 1.9 + up * 5)];
    }), palette[index % 5], 'cloth');
  }
  flags.bake(globals);
  const flagMesh = flags.children[0] as THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  flagMesh.material.uniforms.uWindStrength.value = strength;
  flagMesh.userData.wind = strength;
}

export function buildSilkTempleBanner(parent: Scenery, east: number, top: number, south: number, length = 2.1) {
  const banner = parent.at(east, top, south);
  banner.rod([0, 0, 0], [0, -0.29, 0], 0.028, walnut);
  for (let panel = 0; panel < 12; panel++) {
    banner.part(surface(5, 10, (across, up) => {
      const angle = (panel + across) * tau / 12;
      const radius = 0.305 + sin(across * tau) * 0.025 + (1 - up) * 0.044;
      return [cos(angle) * radius, -0.24 - (1 - up) * (length + 0.16 * sin(across * PI)), sin(angle) * radius];
    }), [red, gold, blue, '#3B695F', ivory][panel % 5], 'cloth');
  }
  for (const rise of [-0.24, -0.54, -0.64, -length + 0.1]) {
    banner.ring(0, rise, 0, rise < -1 ? 0.348 : 0.322, 0.031, gold, 'gilt', 24).rotation.x = PI / 2;
  }
}

export function bell(parent: Scenery, east: number, up: number, south: number) {
  parent.turned(east, up, south, [[0.086, -0.19], [0.1, -0.19], [0.065, -0.139], [0.053, -0.054], [0.016, -0.03], [0.01, 0]], gold, 'metal', 10);
  parent.orb(east, up - 0.187, south, 0.022, 0.033, 0.022, '#B88845', 'metal');
}

export function buildRedBellCord(parent: Scenery, start: Point, end: Point, count: number) {
  const path = Array.from({ length: count + 2 }, (_, index) => linePoint(start, end, index / (count + 1), 0.35));
  parent.cord(path, 0.021, red);
  for (const anchor of path.slice(1, -1)) bell(parent, ...anchor);
}

export function buildTsaTsaCluster(parent: Scenery, globals: GlobalShaderUniforms) {
  const clay = new Scenery();
  clay.turned(0, 0, 0, [[0.113, 0], [0.12, 0.035], [0.094, 0.062], [0.104, 0.09],
    [0.07, 0.116], [0.064, 0.17], [0.076, 0.22], [0, 0.262]], '#C9AF91', 'plain', 8);
  clay.orb(0, 0.268, 0, 0.048, 0.064, 0.049, ivory);
  clay.orb(0, 0.333, 0, 0.021, 0.023, 0.021, ochre);
  clay.orb(0, 0.116, 0.052, 0.104, 0.033, 0.047, '#B89977');
  const model = clay.bake(globals).children[0] as THREE.Mesh;
  const votives = new THREE.InstancedMesh(model.geometry, model.material, 2 * 6 * 3 * 5);
  const marker = new THREE.Object3D();
  let instance = 0;
  for (const sign of [-1, 1]) {
    for (let bay = 0; bay < 6; bay++) {
      const south = -4.78 - bay * 2;
      const niche = parent.at(sign * 4.95, 0, south, -sign * PI / 2);
      for (let row = 0; row < 3; row++) {
        const sill = 0.51 + row * 0.86 + sin(bay * 7) * 0.074;
        const alcove = niche.at(0, sill, 0);
        const curve = (across: number) => 0.36 + 0.4 * Math.sqrt(Math.max(0, 1 - (2 * across - 1) ** 2));
        alcove.part(surface(16, 4, (across, up) => [(across - 0.5) * 1.8, curve(across) * up, -0.52 + 0.05 * sin(across * 16)]), '#42332B', 'rock');
        alcove.part(surface(16, 4, (across, up) => [(across - 0.5) * 1.84, curve(across) + 0.062 * up, up * 0.75 - 0.56]), '#88715A', 'rock');
        alcove.part(surface(16, 2, (across, up) => [(across - 0.5) * 1.84, THREE.MathUtils.lerp(curve(across) + 0.053, 0.87, up), 0.19 + 0.02 * sin(across * 11)]), stone, 'rock');
        alcove.slab(0, -0.073, -0.19, 1.96, 0.163, 0.94, ochre, 'rock', 0.048);
        alcove.rock(0.969, 0.34, -0.06, 0.197, 0.66, 0.21, row + bay, ochre, 1);
        for (let figure = -2; figure <= 2; figure++) {
          marker.position.set(sign * (4.98 + randomAt(instance) * 0.11), sill + 0.01, south + figure * 0.292);
          marker.rotation.y = -sign * PI / 2 + sin(instance) * 0.1;
          marker.scale.setScalar(0.84 + 0.36 * randomAt(instance + 8));
          marker.updateMatrix();
          votives.setMatrixAt(instance++, marker.matrix);
        }
      }
      niche.rock(0, 0.15, -0.29, 1.02, 0.38, 0.92, bay, ochre);
    }
  }
  parent.add(votives);
}

function mantle(parent: Scenery, height: number, width: number, tint: string, lean = 0) {
  parent.part(surface(32, 10, (around, up) => {
    const angle = around * tau;
    const folds = 0.018 * sin(9 * angle + up * 2) + 0.012 * cos(6 * angle - up * 2);
    const radius = width * (1 - 0.48 * up + 0.26 * up ** 6) + folds;
    return [radius * cos(angle), height * up + folds * (1 - up) * 2.2, radius * sin(angle) * 0.79 + lean * up * up];
  }), tint, 'cloth');
}

export function buildKneelingMummy(parent: Scenery, ctx: LevelContext, east: number, south: number, yaw: number, seed: number) {
  const body = parent.at(east, 0, south, yaw);
  const hide = '#967254', bone = '#BEA483', rags = ['#80523B', '#654436', '#865D45'][seed % 3];
  const slump = 0.055 * sin(seed * 1.8);
  mantle(body, 0.39, 0.375, rags);
  body.orb(0, 0.48, 0.19, 0.221, 0.32, 0.133, '#6D513E').rotation.x = 0.69;
  for (let rib = 0; rib < 5; rib++) {
    const rise = rib * 0.048;
    body.cord([[-0.2, 0.46 + rise, 0.28 + rise], [-0.14, 0.494 + rise, 0.101 + rise],
      [0, 0.529 + rise, 0.084 + rise], [0.16, 0.49 + rise, 0.12 + rise], [0.2, 0.46 + rise, 0.31 + rise]], 0.017, hide, 'plain');
  }
  body.rod([0, 0.644, 0.32], [0, 0.722 + slump, 0.542], 0.086, hide, 'plain');
  const head = body.at(0, 0.732 + slump, 0.596, 0.16 * sin(seed));
  head.rotation.x = 0.67 + 0.12 * cos(seed);
  head.orb(0, 0.033, 0, 0.132, 0.151, 0.153, bone, 'plain', 12);
  head.orb(0, -0.093, 0.054, 0.101, 0.071, 0.085, hide);
  head.orb(0, -0.047, 0.145, 0.024, 0.035, 0.021, '#493126');
  for (const sign of [-1, 1]) {
    head.orb(sign * 0.055, 0, 0.132, 0.04, 0.035, 0.017, '#38281F');
    head.orb(sign * 0.068, -0.041, 0.114, 0.051, 0.019, 0.027, bone);
    body.orb(sign * 0.186, 0.13, -0.144, 0.126, 0.1, 0.348, '#50372D');
    body.orb(sign * 0.191, 0.192, 0.108, 0.162, 0.14, 0.346, rags).rotation.x = 0.27;
    const arm = body.at(sign * 0.229, 0.642 + slump, 0.351);
    arm.orb(0, 0, 0, 0.109, 0.129, 0.143, rags);
    const elbow: Point = [sign * 0.079, -0.295, 0.147], wrist: Point = [sign * 0.107, -0.599 - slump, 0.452];
    arm.rod([0, 0, 0], elbow, 0.069, hide, 'plain', 0.045);
    arm.rod(elbow, wrist, 0.049, bone, 'plain', 0.028);
    arm.orb(...elbow, 0.057, 0.06, 0.058, hide);
    arm.orb(wrist[0], wrist[1] - 0.002, 0.499, 0.055, 0.031, 0.096, hide);
    for (let digit = 0; digit < 4; digit++) {
      const side = wrist[0] + (digit - 1.5) * 0.024;
      arm.rod([side, wrist[1], 0.55], [side + sign * 0.009, wrist[1] - 0.013, 0.627 + 0.02 * sin(digit)], 0.011, bone, 'plain', 0.007, 5);
    }
  }
  body.part(surface(14, 8, (across, up) => {
    const fold = sin(across * 23 + up * 1.6);
    return [(across - 0.61) * (0.73 - up * 0.24), 0.18 + 0.56 * up + 0.038 * fold + across * 0.049,
      -0.18 + 0.59 * up * up + (across - 0.55) ** 2 * 0.39 + fold * 0.027];
  }), rags, 'cloth');
  return { body, box: fitCollider(ctx, body, 'kneeling_mummy') };
}

export function buildStandingRolangs(globals: GlobalShaderUniforms): {
  group: THREE.Group;
  leftLeg: THREE.Object3D;
  rightLeg: THREE.Object3D;
  armsGroup: THREE.Object3D;
} {
  const g = new THREE.Group();
  const spriteMat = createIllustratedSpriteMaterial(globals, loadArtTexture('sprite_rolangs'), {
    wobble: 0.18,
    warmBoost: 0.5,
    goldRim: 0.85,
  });
  const card = new THREE.Mesh(new THREE.PlaneGeometry(1.55, 2.05), spriteMat);
  card.position.y = 1.02;
  g.add(card);

  // Dummy animation pivots for clean API compatibility
  const dummy = new THREE.Object3D();
  g.add(dummy);
  return { group: g, leftLeg: dummy, rightLeg: dummy, armsGroup: card };
}
export function buildGuHuaianNPC(globals: GlobalShaderUniforms, wearingMask = false): {
  group: THREE.Group;
  maskMesh: THREE.Mesh;
} {
  const g = new THREE.Group();
  const spriteMat = createIllustratedSpriteMaterial(globals, loadArtTexture('sprite_gu_front'), {
    warmBoost: 0.45,
    goldRim: 0.75,
  });
  const card = new THREE.Mesh(new THREE.PlaneGeometry(1.42, 1.95), spriteMat);
  card.position.y = 0.97;
  g.add(card);

  // Separate wrathful mask that slams onto his face during Act 5 climax!
  const maskMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(0.36, 0.40),
    createIllustratedSpriteMaterial(globals, loadArtTexture('mask_red'), {
      warmBoost: 0.4,
      goldRim: 0.9,
    })
  );
  if (wearingMask) {
    maskMesh.position.set(0, 1.64, 0.08);
    maskMesh.visible = true;
  } else {
    maskMesh.position.set(0, 1.64, 0.08);
    maskMesh.visible = false;
  }
  g.add(maskMesh);

  return { group: g, maskMesh };
}

export function buildOperaTroupeMummy(globals: GlobalShaderUniforms, mask: 'skull' | 'wenba' | 'red', seated: boolean) {
  const group = new Scenery();
  const height = seated ? 0.84 : 1.44;
  const robe = mask === 'wenba' ? '#725036' : '#54352E';
  const lean = seated ? 0.173 : 0.059;
  mantle(group, height, 0.324, robe, lean);
  group.orb(0, height - 0.047, lean, 0.28, 0.116, 0.189, robe, 'cloth');
  const sash = group.at(0, height * 0.56, lean * 0.34);
  sash.rotation.z = 0.085;
  sash.turned(0, 0, 0, [[0.255, -0.069], [0.253, -0.037], [0.237, 0.004], [0.255, 0.036]],
    '#794639', 'cloth', 14).scale.z = 0.85;
  group.part(surface(10, 7, (across, up) => {
    const ripple = sin(14 * across + up * 3);
    return [0.34 * (across - 0.38) - up * 0.054, height * 0.56 * up + 0.043 * ripple * (1 - up),
      -0.27 + up * (0.094 + lean * 0.26) + ripple * 0.027];
  }), '#875039', 'cloth');
  for (const sign of [-1, 1]) {
    const elbow: Point = [sign * 0.288, height - 0.36, 0.153];
    const hand: Point = [sign * 0.152, height - 0.49, seated ? 0.43 : 0.321];
    group.rod([sign * 0.166, height - 0.041, lean], elbow, 0.111, robe, 'cloth', 0.078);
    group.rod(elbow, hand, 0.088, '#795744', 'cloth', 0.054);
    group.orb(...elbow, 0.094, 0.084, 0.091, robe, 'cloth');
    group.cord([[sign * 0.127, height, lean - 0.14], [sign * 0.17, height + 0.029, lean + 0.092],
      [sign * 0.073, height - 0.14, lean + 0.195], [-sign * 0.119, height * 0.58, 0.194 + lean * 0.42]],
      0.026, '#B48F5A', 'cloth', 8);
    group.orb(...hand, 0.052, 0.034, 0.079, '#947052');
    for (let finger = -1; finger <= 2; finger++) {
      const side = hand[0] + (finger - 0.5) * 0.021;
      group.rod([side, hand[1], hand[2] + 0.037], [side - sign * 0.032, hand[1] - 0.042, hand[2] + 0.112],
        0.01, '#B59672', 'plain', 0.007, 5);
    }
    if (seated) {
      group.orb(sign * 0.16, 0.201, 0.269, 0.132, 0.141, 0.302, robe);
      group.rod([sign * 0.16, 0.23, 0.494], [sign * 0.17, -0.249, 0.52], 0.111, walnut, 'cloth', 0.072);
      group.orb(sign * 0.17, -0.234, 0.564, 0.081, 0.05, 0.14, '#45332A');
    }
  }
  const headPivot = group.at(0, height + 0.145, seated ? 0.19 : 0.06);
  headPivot.orb(0, 0, 0, 0.151, 0.186, 0.16, '#775747');
  const art = createIllustratedSpriteMaterial(globals, loadArtTexture(mask === 'skull' ? 'mask_skull' : mask === 'red' ? 'mask_red' : 'mask_wenba'),
    { warmBoost: 0.4, goldRim: 0.85 });
  const face = new THREE.Mesh(new THREE.PlaneGeometry(0.51, 0.57), art);
  face.position.z = 0.155;
  headPivot.add(face);
  if (!seated) {
    headPivot.bake(globals, false);
    group.bake(globals, false);
  }
  return { group, headPivot };
}

export function buildManiCairn(parent: Scenery, ctx: LevelContext, east: number, south: number, base = 0) {
  const cairn = parent.at(east, base, south);
  for (let layer = 0; layer < 7; layer++) {
    const width = 1.73 - layer * 0.194;
    const row = cairn.at(0.05 * sin(south + layer), 0.104 + layer * 0.198, 0, layer * 1.76);
    const count = layer < 4 ? 3 : 1;
    for (let index = 0; index < count; index++) {
      row.slab(((index + 0.5) / count - 0.5) * width, 0, 0, width / count - 0.018, 0.208, width * 0.84,
        [ochre, '#837160', '#B4A793', '#9E8773'][(index + layer) % 4], 'rock', 0.078).rotation.x = sin(index + south) * 0.07;
    }
  }
  const face = cairn.at(0, 0.55, 0.71);
  face.rotation.x = -0.43;
  face.slab(0, 0, 0, 0.771, 0.447, 0.142, '#695E53', 'rock', 0.061);
  for (let index = -2; index <= 2; index++) {
    const side = index * 0.124;
    face.cord([[side - 0.061, 0.067, 0.076], [side + 0.026, 0.076, 0.076], [side + 0.04, 0.001, 0.076],
      [side - 0.04, 0, 0.076], [side + 0.03, -0.074, 0.076]], 0.009, '#D3C7AC');
  }
  cairn.orb(0, 1.48, 0, 0.224, 0.121, 0.126, ivory);
  for (const sign of [-1, 1]) {
    cairn.orb(sign * 0.094, 1.45, 0.095, 0.047, 0.032, 0.044, walnut);
    cairn.cord([[sign * 0.154, 1.48, 0], [sign * 0.314, 1.52, 0], [sign * 0.414, 1.635, -0.055]], 0.056, '#6D5540');
    cairn.rod([sign * 0.414, 1.635, -0.055], [sign * 0.48, 1.78, -0.14], 0.057, walnut, 'wood', 0.005);
  }
  fitCollider(ctx, cairn, 'mani_cairn');
  return cairn;
}

export function buildWorldButterLamp(parent: THREE.Object3D, globals: GlobalShaderUniforms,
  east: number, up: number, south: number, scale = 1) {
  const lamp = new Scenery();
  lamp.position.set(east, up, south);
  lamp.scale.setScalar(scale);
  lamp.turned(0, 0, 0, [[0, 0], [0.118, 0], [0.124, 0.019], [0.084, 0.044], [0.054, 0.091],
    [0.042, 0.134], [0.065, 0.151], [0.041, 0.172], [0.037, 0.215], [0.085, 0.222], [0.133, 0.263],
    [0.168, 0.352], [0.193, 0.37], [0.188, 0.389], [0.168, 0.377], [0.132, 0.289], [0, 0.252]], '#C2944D', 'metal', 24);
  for (const [radius, rise] of [[0.114, 0.025], [0.055, 0.095], [0.105, 0.238], [0.19, 0.38]]) {
    lamp.ring(0, rise, 0, radius, 0.009, '#EBC472', 'gilt', 22).rotation.x = PI / 2;
  }
  lamp.orb(0, 0.353, 0, 0.163, 0.012, 0.163, '#F5C35D', 'gilt', 20);
  lamp.rod([0, 0.349, 0], [0, 0.404, 0], 0.009, walnut);
  const flame = new THREE.Mesh(new THREE.PlaneGeometry(0.56, 0.57), createLiveFlameMaterial(globals));
  flame.userData.skipNormalPass = true;
  flame.position.y = 0.535;
  flame.onBeforeRender = (_renderer, _scene, camera) => {
    const eye = lamp.worldToLocal(camera.position.clone());
    flame.rotation.y = Math.atan2(eye.x, eye.z);
    flame.updateMatrixWorld();
  };
  lamp.add(flame);
  parent.add(lamp.bake(globals));
  return lamp;
}

export function pedestalLamp(parent: Scenery, ctx: LevelContext, globals: GlobalShaderUniforms, east: number, base: number, south: number) {
  const plinth = parent.at(east, base, south);
  plinth.slab(0, 0.098, 0, 0.7, 0.207, 0.7, stone, 'rock', 0.046);
  plinth.turned(0, 0.195, 0, [[0.377, 0], [0.22, 0.112], [0.184, 0.49], [0.32, 0.54]], ochre, 'rock', 8);
  plinth.slab(0, 0.781, 0, 0.71, 0.112, 0.71, '#B09C80', 'rock', 0.028);
  buildWorldButterLamp(plinth, globals, 0, 0.84, 0, 1.19);
  collider(ctx, east, base + 0.66, south, 0.76, 1.32, 0.76, 'pedestal_lamp');
}
