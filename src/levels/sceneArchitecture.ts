import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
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

export function randomAt(seed: number) {
  const value = sin(seed * 158.314 + 15.713) * 46839.714;
  return value - Math.floor(value);
}

function noise(horizontal: number, vertical: number, depth: number) {
  const left = Math.floor(horizontal), bottom = Math.floor(vertical), back = Math.floor(depth);
  const weight = (value: number) => value * value * (3 - 2 * value);
  const across = weight(horizontal - left), up = weight(vertical - bottom), along = weight(depth - back);
  const interpolate = THREE.MathUtils.lerp;
  const row = (index: number) => interpolate(randomAt(index), randomAt(index + 1), across);
  const face = (index: number) => interpolate(row(index), row(index + 157), up);
  const origin = left + 157 * bottom + 7559 * back;
  return interpolate(face(origin), face(origin + 7559), along) * 2 - 1;
}

export function fbm(horizontal: number, vertical: number, depth: number, seed = 0) {
  let total = 0, gain = 0.57;
  for (let octave = 0; octave < 4; octave++) {
    total += gain * noise(horizontal + seed * 13, vertical - seed, depth);
    horizontal = horizontal * 2.07 + 3.3;
    vertical = vertical * 2.03 - 6.2;
    depth = depth * 2.11 + 2.4;
    gain *= 0.5;
  }
  return total;
}

export function sculpt(geometry: THREE.BufferGeometry, deform: (east: number, up: number, south: number) => Point) {
  const position = geometry.getAttribute('position');
  for (let index = 0; index < position.count; index++) {
    position.setXYZ(index, ...deform(position.getX(index), position.getY(index), position.getZ(index)));
  }
  geometry.computeVertexNormals();
  return geometry;
}

export function surface(
  columns: number, rows: number, sample: (across: number, up: number) => Point,
  omit?: (across: number, up: number) => boolean
) {
  const vertices = [], coordinates = [], indices = [];
  for (let row = 0; row <= rows; row++) {
    for (let col = 0; col <= columns; col++) {
      vertices.push(...sample(col / columns, row / rows));
      coordinates.push(col / columns, row / rows);
      if (col === columns || row === rows || omit?.((col + 0.5) / columns, (row + 0.5) / rows)) continue;
      const start = row * (columns + 1) + col, next = start + columns + 1;
      indices.push(start, start + 1, next, next, start + 1, next + 1);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(coordinates, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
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

class Piece extends THREE.Object3D {
  constructor(readonly geometry: THREE.BufferGeometry, readonly tint: string, readonly finish: Finish) {
    super();
  }
}

export class Scenery extends THREE.Group {
  at(east: number, up: number, south: number, yaw = 0) {
    const frame = new Scenery();
    frame.position.set(east, up, south);
    frame.rotation.y = yaw;
    this.add(frame);
    return frame;
  }

  part(geometry: THREE.BufferGeometry, tint: string, finish: Finish = 'plain', east = 0, up = 0, south = 0) {
    const piece = new Piece(geometry, tint, finish);
    piece.position.set(east, up, south);
    this.add(piece);
    return piece;
  }

  slab(east: number, up: number, south: number, width: number, height: number, depth: number,
    tint: string, finish: Finish = 'wood', bevel = 0) {
    const shape = bevel ? new RoundedBoxGeometry(width, height, depth, 1, bevel) : new THREE.BoxGeometry(width, height, depth);
    return this.part(shape, tint, finish, east, up, south);
  }

  rock(east: number, up: number, south: number, width: number, height: number, depth: number,
    seed: number, tint = stone, detail = 0) {
    const geometry = sculpt(new THREE.DodecahedronGeometry(1, detail), (side, rise, along) => {
      const scale = 1 + fbm(side * 1.6, rise * 2.5, along, seed) * 0.28;
      return [side * scale + rise * 0.12, rise * scale, along * scale];
    });
    const rock = this.part(geometry, tint, 'rock', east, up, south);
    rock.scale.set(width, height, depth);
    rock.rotation.y = randomAt(seed) * PI;
    return rock;
  }

  orb(east: number, up: number, south: number, width: number, height: number, depth: number,
    tint: string, finish: Finish = 'plain', segments = 8) {
    const piece = this.part(new THREE.SphereGeometry(1, segments, 6), tint, finish, east, up, south);
    piece.scale.set(width, height, depth);
    return piece;
  }

  turned(east: number, up: number, south: number, profile: Profile, tint = gold, finish: Finish = 'metal', count = 16) {
    const lathe = new THREE.LatheGeometry(profile.map(pair => new THREE.Vector2(...pair)), count);
    return this.part(lathe, tint, finish, east, up, south);
  }

  ring(east: number, up: number, south: number, radius: number, wire: number, tint = gold, finish: Finish = 'metal', sides = 16) {
    return this.part(new THREE.TorusGeometry(radius, wire, 5, sides), tint, finish, east, up, south);
  }

  rod(from: Point, to: Point, radius: number, tint: string, finish: Finish = 'wood', end = radius, sides = 7) {
    const direction = new THREE.Vector3(...to).sub(new THREE.Vector3(...from));
    const rod = this.part(new THREE.CylinderGeometry(end, radius, direction.length(), sides), tint, finish);
    rod.position.set(...from).addScaledVector(direction, 0.5);
    rod.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize());
    return rod;
  }

  cord(points: Point[], radius = 0.019, tint = '#8D241C', finish: Finish = 'cloth', steps = points.length * 3) {
    const curve = new THREE.CatmullRomCurve3(points.map(point => new THREE.Vector3(...point)));
    return this.part(new THREE.TubeGeometry(curve, steps, radius, 5), tint, finish);
  }

  bake(globals: GlobalShaderUniforms, castsSun = true) {
    this.updateWorldMatrix(true, true);
    const inverse = this.matrixWorld.clone().invert();
    const batches = new Map<Finish, THREE.BufferGeometry[]>();
    const pieces: Piece[] = [];
    const frames: Scenery[] = [];
    this.traverse(child => {
      if (child instanceof Scenery && child !== this) frames.push(child);
      if (!(child instanceof Piece)) return;
      pieces.push(child);
      const { geometry, finish, tint } = child;
      geometry.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inverse, child.matrixWorld));
      const count = geometry.getAttribute('position').count;
      if (!geometry.index) geometry.setIndex(Array.from({ length: count }, (_, index) => index));
      if (!geometry.hasAttribute('color')) {
        const colors = new Float32Array(count * 3), color = new THREE.Color(tint);
        for (let index = 0; index < count; index++) color.toArray(colors, index * 3);
        geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
      }
      if (!batches.has(finish)) batches.set(finish, []);
      batches.get(finish)!.push(geometry);
    });
    for (const piece of pieces) piece.removeFromParent();
    for (const frame of frames.reverse()) if (!frame.children.length) frame.removeFromParent();
    for (const [finish, parts] of batches) {
      const material = createCelMaterial(globals, { ...pigment(finish), doubleSided: true, vertexColors: true });
      const mesh = new THREE.Mesh(mergeGeometries(parts), material);
      mesh.name = finish;
      mesh.userData.castsSun = castsSun;
      this.add(mesh);
    }
    return this;
  }
}

export function releaseLevel(root: THREE.Group) {
  root.removeFromParent();
  const materials = new Set<THREE.Material>();
  const geometries = new Set<THREE.BufferGeometry>();
  root.traverse(child => {
    if (child instanceof THREE.Mesh || child instanceof THREE.Points || child instanceof THREE.Line) {
      geometries.add(child.geometry);
      if (child instanceof THREE.InstancedMesh) child.dispose();
      for (const material of [child.material].flat()) materials.add(material);
    }
  });
  for (const geometry of geometries) geometry.dispose();
  for (const material of materials) material.dispose();
}

export function collider(ctx: LevelContext, east: number, up: number, south: number,
  width: number, height: number, depth: number, id?: string) {
  const box = {
    minX: east - width / 2, maxX: east + width / 2, minY: up - height / 2, maxY: up + height / 2,
    minZ: south - depth / 2, maxZ: south + depth / 2, enabled: true, id,
  };
  ctx.addCollider(box);
  return box;
}

export function fitCollider(ctx: LevelContext, object: THREE.Object3D, id?: string): AABBCollider {
  object.updateWorldMatrix(true, false);
  const bounds = new THREE.Box3().setFromObject(object, true);
  const center = bounds.getCenter(new THREE.Vector3());
  const size = bounds.getSize(new THREE.Vector3());
  return collider(ctx, center.x, center.y, center.z, size.x, size.y, size.z, id);
}

export function liftGate(gate: THREE.Group, box: AABBCollider, bottom: number) {
  const height = box.maxY - box.minY;
  gate.position.y = bottom + height / 2;
  box.minY = bottom;
  box.maxY = bottom + height;
  box.isLowDoorHeader = bottom >= 1 && bottom < 1.74;
  box.enabled = bottom < 2.2;
}

export function rubble(parent: Scenery, east: number, up: number, south: number, count: number, seed: number, size = 1, ctx?: LevelContext) {
  const pile = parent.at(east, up, south, seed * 1.7);
  for (let index = 0; index < count; index++) {
    const angle = index * 2.4, dist = Math.sqrt(index / count) * size;
    const radius = (0.42 - index / count * 0.34) * (0.55 + randomAt(seed + index) * 0.65) * size;
    const tint = [stone, '#876D58', '#C7AF90', ochre][index % 4];
    if (index % 4 === 1) {
      pile.slab(cos(angle) * dist, radius * 0.3, sin(angle) * dist, radius * 2, radius, radius * 1.3, tint, 'rock', radius * 0.14)
        .rotation.set(0.18, angle, -0.25);
    } else {
      pile.rock(cos(angle) * dist, radius * 0.22, sin(angle) * dist, radius, radius * 0.72, radius * 1.15, seed + index, tint);
    }
  }
  if (ctx) {
    pile.updateWorldMatrix(true, false);
    const base = pile.matrixWorld.elements[13];
    for (const piece of pile.children) {
      if (new THREE.Box3().setFromObject(piece, true).max.y > base + 0.18) fitCollider(ctx, piece, 'rubble');
    }
  }
}

interface GroundOptions {
  opening?: { center: number; radius: number; edge?: (angle: number) => number };
  snow?: (east: number, south: number) => number;
  contacts?: [number, number, number, number][];
}

export function paving(parent: Scenery, east: number, south: number, width: number, depth: number,
  tint = ochre, { opening, snow, contacts }: GroundOptions = {}) {
  const floor = parent.at(east, 0, south);
  const height = (side: number, along: number) => -0.012 + 0.034 * fbm(side, 0, along);
  let ground: THREE.BufferGeometry;
  if (opening) {
    const north = -depth / 2 - opening.center, end = depth / 2 - opening.center;
    ground = surface(128, 40, (across, out) => {
      const angle = across * tau;
      const edge = min(width / 2 / max(0.0001, abs(cos(angle))), (sin(angle) > 0 ? end : -north) / max(0.0001, abs(sin(angle))));
      const dist = THREE.MathUtils.lerp(opening.edge?.(angle) ?? opening.radius, edge, out);
      const side = cos(angle) * dist, along = sin(angle) * dist + opening.center;
      const drift = snow?.(side, along) ?? 0;
      return [side, height(side, along) + drift, along];
    });
  } else {
    const resolution = contacts ? 4 : 2;
    ground = surface(Math.ceil(width * resolution), Math.ceil(depth * resolution), (across, up) => {
      const side = (across - 0.5) * width, along = (0.5 - up) * depth;
      return [side, height(side, along), along];
    });
  }
  if (contacts) {
    const position = ground.getAttribute('position'), color = new THREE.Color(tint);
    const colors = new THREE.BufferAttribute(new Float32Array(position.count * 3), 3);
    for (let index = 0; index < position.count; index++) {
      const side = position.getX(index) + east, along = position.getZ(index) + south;
      let shading = 1;
      for (const [center, offset, span, length] of contacts) {
        const across = max(abs(side - center) - span * 0.5, 0), out = max(abs(along - offset) - length * 0.5, 0);
        shading = min(shading, 1 - 0.76 * Math.exp(-8 * (across * across + out * out)));
      }
      colors.setXYZ(index, color.r * shading, color.g * shading, color.b * shading);
    }
    ground.setAttribute('color', colors);
  }
  floor.part(ground, tint, snow ? 'snow' : 'paving');
}

export function buildCanyon(parent: Scenery, east: number, south: number, length: number, base: number,
  height: number, facing: number, seed: number, relief: number, tint = '#C7AC87') {
  const cliff = parent.at(east, base, south);
  const count = Math.ceil(length * 3);
  const ridges = Array.from({ length: count + 1 }, (_, index) => {
    const along = (index / count - 0.5) * length;
    return fbm(along * 0.14, seed, 4) + 0.3 * fbm(along * 0.45, seed, 3);
  });
  const mesh = surface(count, 46, (across, up) => {
    const along = (across - 0.5) * length;
    const ridge = ridges[Math.round(across * count)];
    const summit = height * (0.84 + 0.36 * ridge);
    const rise = up * summit;
    const bend = along + 0.36 * sin(rise * 0.54 + along * 0.7) + up * ridge;
    const gully = abs(fbm(bend * 0.69, rise * 0.046, seed));
    const seam = rise * 0.57 + ridge * 0.55 + 0.13 * sin(along * 1.6);
    const ledge = 0.24 * Math.tanh(sin(seam * PI) * 6) + 0.12 * sin(seam * tau);
    const step = Math.floor(up * 5) * 0.06 + up * 0.38;
    const face = ridge * 0.55 + gully * 1.12 + ledge * 0.48 + 0.23 * fbm(along * 1.4, rise * 1.3, seed);
    return [facing * relief * (face - step), rise, along];
  });
  cliff.part(mesh, tint, 'sand');
  const rim = mesh.getAttribute('position');
  cliff.part(surface(count, 3, (across, up) => {
    const index = rim.count - count - 1 + Math.round(count * across);
    return [rim.getX(index) - facing * up * relief * 2, rim.getY(index) - up * up * 2, rim.getZ(index)];
  }), tint, 'sand');
}

export function mesa(parent: Scenery, east: number, base: number, south: number, radius: number, height: number, seed: number) {
  const batter = 0.32 + randomAt(seed * 13.7) * 0.53, lean = (randomAt(seed - 6) - 0.5) * 1.12;
  const distant = Math.abs(east) > 22 || Math.abs(south) > 30;
  parent.part(surface(distant ? 18 : 28, distant ? 12 : 18, (across, up) => {
    const angle = tau * across, side = cos(angle), along = sin(angle);
    const taper = up === 1 ? 0 : 1 - batter * up - 0.12 * Math.floor(up * 4) / 4;
    const rift = fbm(side * 3.5, up, along * 3.5, seed);
    const width = radius * taper * (1 + rift * 0.42 + 0.065 * sin(30 * up + rift));
    return [side * width + up * radius * lean, height * up * (1 + (up === 1 ? 0 : rift * 0.086)), along * width];
  }), '#D4B993', 'sand', east, base, south);
}

export function caveShell(parent: Scenery, start: number, end: number, width: number, height: number,
  seed: number, sidePassage = false, grotto = false, ctx?: LevelContext, leftRecess = 0) {
  const half = width / 2, depth = start - end;
  const shell = surface(66, Math.ceil(depth * 5), (across, along) => {
    const angle = across * PI;
    const south = start - along * depth, arc = sin(angle), side = -cos(angle);
    const haunch = Math.sign(side) * Math.pow(abs(side), 0.54);
    const rise = Math.pow(arc, 0.78) * (height + 0.75) - 0.75;
    const wave = fbm(haunch * 2, rise * 0.53, south * 0.43, seed);
    const strata = Math.tanh(5 * sin(rise * 4.6 + south * 0.38 + wave));
    const outward = wave * 0.84 + strata * 0.15 + 0.24 * sin(south * 1.5 + seed);
    const niche = seed === 2 && rise < 3.6 ? 0.55 : 0;
    const radial = half + 0.45 + outward + niche;
    const wall = max(half - 0.18, abs(haunch) * radial);
    const horizontal = rise < 2.1 ? Math.sign(side) * wall : haunch * radial;
    return [horizontal, rise + arc * (wave * 0.97 + 0.3 * sin(south * 0.86)), south + 0.14 * wave];
  }, (across, along) => {
    const south = start - along * depth;
    return sidePassage && across > 0.79 && south > 0.45 && south < 5.4;
  });
  parent.part(shell, grotto ? '#776E60' : '#99826C', 'rock');
  for (let index = 0; index < depth * 2; index++) {
    const sign = index % 2 ? 1 : -1, south = start - randomAt(index + seed * 11) * depth;
    if (sidePassage && sign === 1 && south > -0.6 && south < 6.4) continue;
    const size = randomAt(index + 8) * 0.65 + 0.62;
    const overhead = index % 3 !== 0;
    const level = overhead ? height * 0.77 + 0.7 * randomAt(index) : 0.24;
    const boulder = parent.rock(sign * (half * (overhead ? 0.77 : 1) + 0.46), level, south,
      size, overhead ? 0.8 : size * 0.86, size * 1.4, index, grotto ? '#665E55' : '#947C63', 1);
    if (sign < 0 && !overhead) boulder.position.x -= leftRecess;
    if (!overhead && ctx) fitCollider(ctx, boulder, 'cave_rock');
    if (grotto && overhead) {
      const side = sign * (2 + randomAt(index) * 4.5);
      for (let spike = 0; spike < 4; spike++) {
        const reach = 0.7 + randomAt(index * 4 + spike) * 2.2;
        const offset = side + (spike - 1.5) * 0.32;
        parent.rod([offset, height - reach - 0.45, south], [offset + 0.18, height + 0.52, south + 0.1],
          0.018, '#88816F', 'rock', 0.3 + 0.13 * randomAt(index));
      }
    }
  }
}

export function rockFace(parent: Scenery, east: number, south: number, width: number, height: number, yaw = 0, seed = 1) {
  const wall = parent.at(east, 0, south, yaw);
  wall.part(surface(Math.ceil(width * 4), Math.ceil(height * 4), (across, up) => {
    const side = width * (across - 0.5), rise = up * (height + 0.8) - 0.4;
    const lump = fbm(side * 0.9, rise, 0, seed);
    return [side, rise, 0.42 * lump + 0.11 * sin(3 * rise + side + lump) - 0.24];
  }), '#99836B', 'rock');
  for (let index = 0; index < width; index++) {
    wall.rock(index - width / 2 + 0.5, height * 0.83, 0.04, 1.1, 0.6 + randomAt(seed + index), 0.86, index, '#776451', 1);
  }
  return wall;
}

export function paintedRail(parent: Scenery, east: number, up: number, south: number, width: number, height: number, depth: number) {
  const rail = parent.slab(east, up, south, width, height, depth, '#FFF3DE', 'paint');
  const uv = rail.geometry.getAttribute('uv');
  for (let index = 0; index < uv.count; index++) uv.setXY(index, uv.getX(index) * width / (height * 5.7), 0.814 + uv.getY(index) * 0.18);
  return rail;
}

function cloudBracket(parent: Scenery, east: number, up: number, direction: number, size: number, depth: number) {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.lineTo(1.02, 0);
  shape.bezierCurveTo(1.02, -0.17, 0.96, -0.26, 0.77, -0.22);
  shape.bezierCurveTo(0.69, -0.43, 0.61, -0.45, 0.44, -0.39);
  shape.bezierCurveTo(0.34, -0.67, 0.14, -0.61, 0, -0.64);
  shape.closePath();
  const frame = parent.at(east, up, 0, direction < 0 ? PI : 0);
  const carved = new THREE.ExtrudeGeometry(shape, {
    depth, bevelThickness: 0.018, bevelSize: 0.018, bevelSegments: 1, curveSegments: 4,
  });
  frame.part(carved, red, 'wood', 0, 0, -depth / 2).scale.set(size, size, 1);
  for (const sign of [-1, 1]) {
    const scroll: Point[] = [];
    for (let lobe = 0; lobe < 3; lobe++) {
      const radius = 0.164 - lobe * 0.035;
      for (let index = 0; index <= 10; index++) {
        const angle = index * 0.63;
        const distance = radius * (index + 2) / 13;
        scroll.push([size * (0.19 + lobe * 0.31 + distance * cos(angle)), size * (-0.33 + 0.105 * lobe + distance * sin(angle)), sign * (depth / 2 + 0.021)]);
      }
    }
    frame.cord(scroll, size * 0.016, gold, 'gilt', 37);
  }
}

export function tieBeam(parent: Scenery, from: Point, to: Point, size = 1) {
  const length = Math.hypot(to[0] - from[0], to[2] - from[2]);
  const beam = parent.at((from[0] + to[0]) / 2, from[1], (from[2] + to[2]) / 2,
    Math.atan2(from[2] - to[2], to[0] - from[0]));
  beam.slab(0, 0, 0, length + 0.62 * size, size * 0.48, size * 0.45, walnut);
  paintedRail(beam, 0, 0.045 * size, 0, length + 0.58 * size, size * 0.31, size * 0.48);
  beam.slab(0, -0.19 * size, 0, length + 0.46 * size, size * 0.1, size * 0.5, red);
  for (const sign of [-1, 1]) {
    cloudBracket(beam, sign * (length / 2 - 0.13 * size), -0.25 * size, -sign, min(size * 1.12, length * 0.42), 0.27 * size);
    beam.slab(sign * length / 2, -0.28 * size, 0, size * 0.98, size * 0.14, size * 0.56, red);
  }
}

export function portalFrame(parent: Scenery, width: number, height: number, low = false) {
  const scale = low ? 0.54 : 1;
  for (const sign of [-1, 1]) {
    const courses = Math.ceil(height / 0.43);
    for (let row = 0; row < courses; row++) {
      parent.slab(sign * (width / 2 + 0.39 * scale), height * (row + 0.5) / courses, 0.04,
        0.51 * scale, height / courses - 0.009, 0.78 + 0.1 * randomAt(row), row % 3 ? stone : '#C1AE91', 'rock', 0.035);
    }
    parent.slab(sign * (width / 2 + 0.11 * scale), height / 2, 0.07, 0.22 * scale, height, 0.86, walnut);
    parent.slab(sign * (width / 2 + 0.12 * scale), height / 2, 0.508, 0.215 * scale, height, 0.055, '#F9D8B9', 'paint');
  }
  parent.slab(0, 0.033, 0.13, width + 0.4, 0.068, 1.24, stone, 'rock', 0.024);
  if (!low) parent.slab(0, 0.015, 0.8, width + 0.62, 0.048, 0.42, ochre, 'rock', 0.022);
  parent.slab(0, height + 0.17 * scale, 0.05, width + 1.25 * scale, 0.34 * scale, 0.98, red);
  paintedRail(parent, 0, height + 0.36 * scale, 0.075, width + 1.55 * scale, 0.27 * scale, 1.02);
  parent.slab(0, height + 0.55 * scale, 0.08, width + 1.78 * scale, 0.12 * scale, 1.15, walnut);
  for (const face of [-1, 1]) {
    const brackets = parent.at(0, 0, face * 0.39);
    for (const sign of [-1, 1]) {
      cloudBracket(brackets, sign * (width * 0.5 + 0.1 * scale), height + (low ? 0.09 : 0), -sign, scale * 0.79, 0.21);
    }
  }
}

export function portal(parent: Scenery, ctx: LevelContext, globals: GlobalShaderUniforms, east: number, base: number,
  south: number, width: number, height: number, yaw = 0, grille = false) {
  const frame = parent.at(east, base, south, yaw);
  portalFrame(frame, width, height);
  for (const sign of [-1, 1]) {
    const center = frame.localToWorld(new THREE.Vector3(sign * (width / 2 + 0.324), height / 2, 0.07));
    collider(ctx, center.x, center.y, center.z, 0.648, height, 0.94, 'door_jamb');
  }
  const gate = frame.at(0, height / 2, -0.18);
  const count = Math.ceil(width / 0.32) * 2;
  for (let index = 0; index < count; index++) {
    const side = ((index + 0.5) / count - 0.5) * width;
    if (grille) {
      if (index % 2 === 0) gate.rod([side, -height / 2, 0], [side, height / 2, 0], 0.06, '#433738', 'metal');
    } else {
      gate.slab(side, 0, 0, width / count - 0.004, height, 0.25, ['#714330', '#603629', '#824631'][index % 3], 'wood', 0.012);
    }
  }
  for (const level of [-0.36, 0.08, 0.37]) {
    gate.slab(0, height * level, 0.13, width, 0.143, 0.075, '#483B35', 'metal', 0.013);
    for (let index = 1; index < count; index += 2) {
      gate.orb((index / count - 0.5) * width, height * level, 0.17, 0.036, 0.036, 0.023, '#B48F63', 'metal', 6);
    }
  }
  if (!grille) for (const sign of [-1, 1]) {
    gate.orb(sign * 0.235, 0.05, 0.15, 0.098, 0.098, 0.055, gold, 'metal');
    gate.ring(sign * 0.235, -0.06, 0.22, 0.12, 0.023);
  }
  return gate.bake(globals, false);
}

export function clerestory(parent: Scenery, width: number, height: number, lit = false) {
  const taper = (rise: number) => width * (1 - 0.13 * rise);
  const back = new THREE.Mesh(surface(1, 1, (across, rise) =>
    [(across - 0.5) * taper(rise), (rise - 0.5) * height, -0.73]),
  new THREE.MeshBasicMaterial({ color: lit ? '#FFF4CF' : '#191519', side: THREE.DoubleSide }));
  parent.add(back);
  for (const sign of [-1, 1]) {
    parent.slab(sign * width * 0.48, 0, -0.32, width * 0.144, height + 0.16, 0.89, '#33221F')
      .rotation.z = sign * Math.atan(0.065 * width / height);
    parent.slab(0, sign * height * 0.5, -0.31, width * 1.15, 0.12, 0.96, walnut);
  }
  const bars = lit ? 7 : 2;
  for (let index = 1; index <= bars; index++) {
    parent.slab((index / (bars + 1) - 0.5) * width * 0.91, 0, -0.19, 0.058, height, 0.092, timber);
  }
  parent.slab(0, height * 0.5 + 0.11, 0.03, width + 0.37, 0.19, 0.46, red);
  paintedRail(parent, 0, height * 0.5 + 0.235, 0.04, width + 0.56, 0.128, 0.56);
  if (!lit) parent.slab(0, height * 0.13, -0.06, width, 0.069, 0.12, '#873426');
}

export function plasterWall(parent: Scenery, east: number, south: number, yaw: number, width: number,
  height: number, tint = stone, base = 0, batter = 0) {
  const wall = parent.at(east, base, south, yaw);
  const geometry = surface(Math.ceil(width * 2), Math.ceil(height * 2), (across, up) => {
    const side = (across - 0.5) * width, rise = up * height;
    const chip = 0.073 * fbm(side * 1.7, rise * 1.2, east + south);
    return [side, rise, chip - batter * rise];
  });
  wall.part(geometry, tint, 'plaster');
  if (base === 0) {
    const count = Math.ceil(width / 1.18);
    for (let index = 0; index < count; index++) {
      wall.slab(((index + 0.5) / count - 0.5) * width, 0.17, 0, width / count - 0.009, 0.38 + randomAt(index) * 0.075,
        0.38, index % 2 ? '#8A755F' : ochre, 'rock', 0.027);
    }
    wall.slab(0, 0.46, -batter * 0.46, width, 0.115, 0.31, '#854637', 'plaster');
  }
  return wall;
}

export function fortress(parent: Scenery, east: number, base: number, south: number, yaw: number,
  width: number, height: number, seed: number, ruined = true, tint = ivory, depth = 3.8, ctx?: LevelContext) {
  const wing = parent.at(east, base, south, yaw);
  const batter = 0.095, ridge = height * batter;
  const gap = ruined ? min(width * 0.35, 3.25) : 0;
  const sign = seed % 2 ? 1 : -1;
  const intact = width - gap;
  const main = wing.at(-sign * gap / 2, 0, 0);
  const sill = height * 0.58, opening = min(1.92, height * 0.255);
  const count = max(1, Math.floor(intact / 3.25));
  const bay = intact / count, aperture = min(1.16, bay * 0.42);
  const face = (left: number, bottom: number, span: number, rise: number) => {
    main.part(surface(max(2, Math.ceil(span * 2)), max(2, Math.ceil(rise * 2)), (across, up) => {
      const side = left + span * across, elevation = bottom + rise * up;
      const wear = fbm(side * 1.5, elevation * 1.2, seed) * 0.078;
      return [side, elevation, wear - elevation * batter];
    }), tint, 'plaster');
  };
  face(-intact / 2, -0.15, intact, sill + 0.15);
  face(-intact / 2, sill + opening, intact, height - sill - opening);
  for (let index = 0; index < count; index++) {
    const center = (index + 0.5) * bay - intact / 2;
    face(center - bay / 2, sill, (bay - aperture) / 2, opening);
    face(center + aperture / 2, sill, (bay - aperture) / 2, opening);
    const frame = main.at(center, sill + opening / 2, -batter * (sill + opening / 2) + 0.06);
    frame.rotation.x = -Math.atan(batter);
    clerestory(frame, aperture, opening);
  }
  main.slab(0, height - 0.2, -ridge, intact + 0.19, 0.48, 0.53, '#4C2421', 'wood');
  main.slab(0, height - 0.34, -ridge, intact + 0.23, 0.109, 0.574, '#8B392C', 'wood');
  main.slab(0, height + 0.1, -ridge, intact + 0.32, 0.14, 0.62, '#EADDBD', 'rock', 0.036);
  main.slab(0, height - 0.5, -ridge, intact + 0.19, 0.1, 0.47, walnut);
  for (let offset = 0.2; offset < intact; offset += 0.48) {
    main.slab(offset - intact / 2, height - 0.64, -ridge - 0.53, 0.17, 0.2, 1.85 + 0.48 * randomAt(offset + seed), timber);
  }
  main.slab(0, height / 2, -depth, intact, height, 0.34, ochre, 'plaster');
  for (const edge of [-1, 1]) {
    const side = main.at(edge * intact / 2, 0, 0);
    side.part(surface(7, 13, (along, up) => [0, height * up, -depth * along - (1 - along) * up * ridge]), tint, 'plaster');
    side.slab(0, height - 0.17, -(depth + ridge) / 2, 0.26, 0.45, depth - ridge, '#732620');
    side.slab(0, height + 0.09, -(depth + ridge) / 2, 0.33, 0.14, depth - ridge + 0.2, ivory, 'rock');
  }
  if (!ruined) return wing;
  const start = width / 2 - gap;
  wing.part(surface(22, 13, (across, up) => {
    const roughness = fbm(across * 9, up * 5, seed);
    const length = across * (0.94 + roughness * 0.069 - up * 0.143);
    const rise = up * height * (0.844 - 0.694 * across + roughness * 0.189);
    return [sign * (start - 0.032 + gap * length), rise - 0.053, 0.137 - rise * batter + roughness * 0.083];
  }), tint, 'plaster');
  const courses = Math.ceil(height / 0.32);
  for (let row = 0; row < courses; row++) {
    const fraction = row / courses;
    const span = gap * min(1, 1.34 - fraction * 1.3 + 0.21 * (randomAt(row + seed) - 0.5));
    const rise = (row + 0.5) * height / courses;
    const parts = max(1, Math.ceil(span / (row % 2 ? 0.57 : 0.72)));
    for (let piece = 0; piece < parts; piece++) {
      const length = span / parts;
      const cracked = piece === parts - 1 || fraction > 0.48;
      wing.slab(sign * (start + (piece + 0.5) * length), rise, -rise * batter - 0.22,
        length, height / courses, 0.53 + 0.08 * randomAt(piece + row), cracked ? '#AE805A' : '#C1A182',
        'rock', 0.033).rotation.z = (randomAt(row + piece * 3) - 0.5) * (cracked ? 0.28 : 0.08);
      if (cracked && piece === parts - 1 && row % 3 === 1) {
        wing.rock(sign * (start + span - 0.078), rise, -rise * batter - 0.13, 0.23, 0.193, 0.222, row + seed, '#A57B5C');
      }
    }
  }
  for (let index = 0; index < 4; index++) {
    const rise = height * (0.84 - 0.06 * index);
    const beam = wing.slab(sign * (start + gap * 0.24), rise, -rise * batter - 0.37 * index,
      gap * (0.95 + randomAt(index) * 0.42), 0.17, 0.22, timber);
    beam.rotation.set(0.1, index * 0.18, sign * (0.18 - index * 0.19));
    sculpt(beam.geometry, (side, up, along) => [side + randomAt(up * 14 + along * 6) * 0.35, up, along]);
  }
  rubble(wing, sign * (width / 2 - 0.6), 0, 0.32, 11, seed, 1.17, ctx);
  return wing;
}

export function bridge(parent: Scenery, ctx: LevelContext, start: number, end: number, level: number,
  width: number, sag: number, seed: number, registerElevation = ctx.addElevationZone) {
  const length = start - end, count = Math.ceil(length / 0.39);
  const floor = (along: number) => level - sin(PI * along) * sag;
  registerElevation({
    minX: -width / 2, maxX: width / 2, minZ: end, maxZ: start,
    getFloorY: (_east, south) => floor((start - south) / length),
  });
  const point = (along: number, side: number, lift = 0): Point => [
    side * (width / 2 - 0.16 - 0.074 * sin(along * 13)) + 0.156 * sin(along * 8 + seed),
    floor(along) + lift, start - length * along,
  ];
  for (let index = 0; index < count; index++) {
    const along = (index + 0.5) / count, jitter = randomAt(index + seed);
    const center = point(along, 0);
    const plank = parent.slab(center[0] + (jitter - 0.5) * 0.37, center[1] - 0.056, center[2],
      width + 0.49 * jitter, 0.116, length / count * (0.74 + 0.19 * randomAt(index)),
      ['#96765B', '#71513D', '#B09A77', '#86614C'][index % 4], 'wood', 0.014);
    plank.rotation.set((randomAt(index) - 0.5) * 0.17, (jitter - 0.5) * 0.34 / width, sin(index * 3.4) * 0.015);
    for (const sign of [-1, 1]) {
      parent.orb(...point(along, sign * 0.81, 0.008), 0.025, 0.013, 0.025, '#49362C', 'metal', 5);
    }
    if (index % 7 === 2 && index < count - 2) {
      const side = index % 2 ? -1 : 1;
      const patch = parent.slab(...point(along, side * 0.67, 0.048), width * 0.53, 0.081, 0.184, '#70503B', 'wood', 0.012);
      patch.rotation.set(0.04, side * (0.31 + jitter * 0.25), 0.029);
      sculpt(patch.geometry, (east, up, south) => [east + 0.081 * sin(south * 131 + up * 13), up, south]);
    }
  }
  const spans = Math.ceil(length / 3);
  for (const sign of [-1, 1]) {
    parent.cord(Array.from({ length: 13 }, (_, index) => point(index / 12, sign * 0.8, -0.15)), 0.079, walnut, 'wood');
    for (let index = 0; index <= spans; index++) {
      const along = index / spans, pitch = sign * (1.02 + 0.045 * sin(index + seed));
      const top = point(along, pitch, 0.99);
      const post = parent.rod(point(along, sign, -0.45), point(along, pitch, 1.19), 0.094, timber, 'wood', 0.077);
      const postBox = fitCollider(ctx, post, 'bridge_post');
      postBox.minX -= 0.04;
      postBox.maxX += 0.04;
      postBox.minZ -= 0.04;
      postBox.maxZ += 0.04;
      for (const lift of [0.91, 0.964, 1.018]) parent.ring(...point(along, pitch, lift), 0.091, 0.023, '#AC916B', 'cloth', 9).rotation.x = PI / 2;
      if (index === spans) continue;
      const next = (index + 1) / spans;
      const center = point((along + next) / 2, sign);
      const nextTop = point(next, sign * (1.02 + 0.045 * sin(index + 1 + seed)));
      const left = min(top[0], center[0], nextTop[0]), right = max(top[0], center[0], nextTop[0]);
      collider(ctx, (left + right) / 2, center[1] + 0.48, center[2], right - left + 0.14,
        1.3, length / spans + 0.08, 'bridge_rail');
      parent.cord([top, point((along + next) / 2, sign, 0.64), point(next, sign * (1.02 + 0.045 * sin(index + 1 + seed)), 0.99)], 0.034, '#B49B78');
      parent.cord([point(along, sign), point((along + next) / 2, sign, -0.07), point(next, sign)], 0.045, '#887258');
      if ((index + sign) % 3 !== 0) {
        const mid = (along + next) / 2;
        parent.cord([point(mid, sign, 0.64), point(mid + 0.008, sign, 0.18), point(mid, sign, -0.092)], 0.019, '#907453');
      }
    }
  }
}

export function vessel(parent: Scenery, east: number, up: number, south: number, size = 1, brass = false) {
  const jar = parent.at(east, up, south);
  jar.scale.setScalar(size);
  jar.turned(0, 0, 0, [[0, 0], [0.18, 0], [0.18, 0.05], [0.26, 0.13], [0.32, 0.29], [0.29, 0.42],
    [0.15, 0.55], [0.11, 0.68], [0.18, 0.71], [0.19, 0.75], [0.145, 0.75], [0.09, 0.69], [0.09, 0.48], [0, 0.41]],
  brass ? '#BC8742' : '#915739', brass ? 'metal' : 'plain');
  for (const [radius, rise] of [[0.177, 0.051], [0.307, 0.26], [0.306, 0.33], [0.13, 0.61], [0.186, 0.736]]) {
    jar.ring(0, rise, 0, radius, 0.016, brass ? gold : '#AD8060', brass ? 'metal' : 'plain').rotation.x = PI / 2;
  }
  return jar;
}

export function bowl(parent: Scenery, east: number, up: number, south: number, size = 1, skull = false) {
  const cup = parent.at(east, up, south);
  cup.scale.setScalar(size);
  const basin = cup.turned(0, 0, 0, [[0, 0], [0.082, 0], [0.085, 0.024], [0.064, 0.035], [0.126, 0.076],
    [0.18, 0.16], [0.194, 0.19], [0.171, 0.19], [0.148, 0.128], [0.08, 0.066], [0, 0.047]],
  skull ? '#CEB28C' : '#B58348', skull ? 'plain' : 'metal', 20);
  if (skull) {
    sculpt(basin.geometry, (side, rise, along) => [side * 1.15, rise * (1 + 0.086 * sin(side * 47 + along * 19)), along]);
    for (const sign of [-1, 1]) {
      cup.cord([[0.07 * sign, 0.18, 0.18], [0.055 * sign, 0.152, 0.17], [0.075 * sign, 0.14, 0.148],
        [0.06 * sign, 0.105, 0.14]], 0.006, '#412621', 'plain');
    }
    cup.orb(0, 0.142, 0, 0.158, 0.023, 0.149, '#684A39');
  } else {
    cup.ring(0, 0.184, 0, 0.189, 0.011).rotation.x = PI / 2;
  }
  return cup;
}

export function scroll(parent: Scenery, east: number, up: number, south: number, yaw: number) {
  const paper = parent.at(east, up + 0.052, south, yaw);
  paper.rod([-0.28, 0, 0], [0.28, 0, 0], 0.053, '#D4BD94', 'cloth', 0.056, 12);
  for (const sign of [-1, 1]) {
    paper.ring(sign * 0.126, 0, 0, 0.055, 0.01, red, 'cloth').rotation.y = PI / 2;
    paper.rod([sign * 0.28, 0, 0], [sign * 0.315, 0, 0], 0.026, walnut);
  }
}

export function fieldRecorder(parent: Scenery, globals: GlobalShaderUniforms, east: number, up: number, south: number) {
  const recorder = parent.at(east, up, south, -0.18);
  recorder.slab(0, 0, 0, 0.176, 0.081, 0.28, '#444349', 'metal', 0.019);
  recorder.slab(0, 0.042, -0.042, 0.132, 0.01, 0.084, '#81918B', 'metal');
  for (let slot = -2; slot <= 2; slot++) {
    recorder.slab(0.024 * slot, 0.043, -0.106, 0.011, 0.006, 0.032, '#1E2025', 'metal');
  }
  for (const sign of [-1, 1]) {
    recorder.slab(0.051 * sign, 0.042, 0.091, 0.034, 0.016, 0.036, '#C3BAA5', 'metal', 0.005);
  }
  const light = new THREE.Mesh(new THREE.CylinderGeometry(0.027, 0.028, 0.012, 10), createCelMaterial(globals, {
    color: '#A63B29', emissiveColor: '#FF4221', emissiveIntensity: 1.42, preserveColorInThangka: 1,
  }));
  light.position.set(0, 0.047, 0.064);
  recorder.add(light);
  return recorder.bake(globals, false);
}

export function fieldNote(parent: Scenery, globals: GlobalShaderUniforms, east: number, up: number, south: number) {
  const note = parent.at(east, up, south, 0.15);
  note.slab(0, -0.006, 0, 0.325, 0.026, 0.257, '#AD7851', 'cloth', 0.01);
  note.part(surface(12, 9, (across, along) => {
    const curl = Math.max(0, across - along - 0.63);
    return [(across - 0.5) * 0.322, 0.016 + 0.33 * curl * curl, (along - 0.5) * 0.251];
  }), ivory, 'cloth');
  for (let row = 0; row < 7; row++) {
    const width = 0.133 + randomAt(row) * 0.109;
    note.slab(width / 2 - 0.128, 0.017, row * 0.026 - 0.094, width, 0.002, 0.007,
      row === 0 ? red : '#5E4B3A', 'cloth');
  }
  note.rod([0.103, 0.017, 0.081], [0.103, 0.02, 0.081], 0.023, red, 'cloth');
  return note.bake(globals, false);
}

export function cabinet(parent: Scenery, east: number, up: number, south: number, yaw: number, width = 1.84, depth = 0.76, height = 0.82) {
  const chest = parent.at(east, up, south, yaw);
  chest.slab(0, height / 2, 0, width - 0.16, height * 0.84, depth - 0.12, walnut, 'wood', 0.035);
  for (const sign of [-1, 1]) {
    for (const facing of [-1, 1]) {
      chest.slab(sign * (width / 2 - 0.108), height / 2, facing * (depth / 2 - 0.09), 0.132, height, 0.14, timber, 'wood', 0.015);
      chest.slab(sign * (width / 2 - 0.108), 0.055, facing * (depth / 2 - 0.09), 0.16, 0.11, 0.16, walnut);
    }
    const panel = chest.at(0, height / 2, sign * (depth / 2 - 0.055), sign < 0 ? PI : 0);
    const count = Math.ceil(width / 0.86);
    for (let index = 0; index < count; index++) {
      const span = (width - 0.34) / count;
      const side = (index + 0.5 - count / 2) * span;
      panel.slab(side, -0.04, 0, span - 0.048, height * 0.56, 0.054, '#964832', 'wood', 0.018);
      panel.slab(side, -0.04, 0.027, span - 0.125, height * 0.41, 0.012, '#EEC1A1', 'paint');
      panel.ring(side, 0.01, 0.051, 0.043, 0.009, gold, 'metal', 10);
    }
    paintedRail(panel, 0, height * 0.306, 0, width - 0.077, 0.128, 0.126);
  }
  chest.slab(0, 0.119, 0, width - 0.075, 0.08, depth - 0.04, timber);
  chest.slab(0, height - 0.074, 0, width, 0.13, depth, walnut, 'wood', 0.024);
  chest.slab(0, height - 0.028, 0, width + 0.06, 0.056, depth + 0.05, '#96654A', 'wood', 0.012);
  return chest;
}

export function offeringChest(parent: Scenery, ctx: LevelContext, east: number, south: number, yaw: number) {
  const chest = cabinet(parent, east, 0, south, yaw);
  bowl(chest, -0.26, 0.82, 0);
  vessel(chest, -0.7, 0.82, -0.06, 0.54);
  scroll(chest, 0.42, 0.82, 0.06, 0.12);
  fitCollider(ctx, chest, 'offering_chest');
  fitCollider(ctx, vessel(chest, 1.26, 0, 0.06, 0.88), 'offering_jar');
}

export function buildGugeAltarEnsemble(parent: Scenery, ctx: LevelContext) {
  const altar = cabinet(parent, 0, 0, 0, 0, 2.76, 1.58, 0.956);
  collider(ctx, 0, 0.6, 0.04, 2.86, 1.2, 1.74, 'guge_altar');
  for (const [center, width, tint] of [[-0.92, 0.32, '#B68141'], [0.04, 1.12, '#DFC698'], [0.97, 0.22, red]] as const) {
    const runner = (across: number, up: number, offset: number): Point => {
      const side = (across - 0.5) * width;
      const distance = (1 - up) * 2.26;
      const fold = 0.025 * sin(34 * side + up * 1.8) + 0.012 * sin(21 * side - up * 4.3);
      const fall = max(0, distance - 1.56);
      return [center + side - 0.13 * fall + up * 0.036, 0.978 + offset + fold * 0.39 - fall * (0.78 + 0.18 * sin(7 * side + center) + fold),
        -0.73 + min(1.56, distance) + (fall > 0 ? fold + offset + fall * 0.05 : 0)];
    };
    altar.part(surface(32, 16, (across, up) => runner(across, up, 0)), tint, 'cloth');
    for (const side of [0.04, 0.93]) {
      altar.part(surface(2, 16, (across, up) => runner(side + across * 0.033, up, 0.005)), center > 0.9 ? gold : red, 'cloth');
    }
    for (let index = 1; index <= width * 16; index++) {
      const hem = runner(index / (width * 16 + 1), 0, 0);
      altar.rod(hem, [hem[0] - 0.01, hem[1] - 0.076, hem[2]], 0.012, gold, 'cloth', 0.019);
    }
  }
  bowl(altar, -1.06, 0.976, 0.12, 1.17, true);
  bowl(altar, 0.53, 0.985, -0.38, 1.04);
  bowl(altar, 1.063, 0.97, -0.08, 0.79);
  scroll(altar, -0.64, 0.98, -0.42, 0.25);
  scroll(altar, 0.68, 0.99, 0.46, -0.16);
  altar.orb(-0.22, 0.99, -0.39, 0.15, 0.053, 0.124, '#847166');
  for (let index = 0; index < 3; index++) {
    altar.rod([-0.22, 1, -0.39], [-0.26 + index * 0.05, 1.4 + index * 0.04, -0.38], 0.006, walnut);
  }
  for (let index = 0; index < 72; index++) {
    altar.orb(randomAt(index) * 0.99 - 0.57, 1.001, randomAt(index + 43) * 0.56, 0.01, 0.007, 0.021, '#E5C891', 'plain', 5).rotation.y = index;
  }
}

export function drum(parent: Scenery, east: number, up: number, south: number, radius: number, yaw: number, double = false) {
  const mount = parent.at(east, up, south, yaw);
  mount.scale.setScalar(radius);
  const shell = mount.at(0, 0, 0);
  shell.rotation.z = PI / 2;
  shell.turned(0, 0, 0, [[0, -0.78], [1, -0.78], [double ? 0.48 : 1.06, 0], [1, 0.78], [0, 0.78]], red, 'wood', 18);
  for (const sign of [-1, 1]) {
    shell.rod([0, 0.77 * sign, 0], [0, 0.8 * sign, 0], 0.96, ivory, 'cloth', 0.96, 20);
    shell.ring(0, 0.766 * sign, 0, 0.99, 0.071, gold).rotation.x = PI / 2;
    shell.ring(0, 0.61 * sign, 0, double ? 0.92 : 1.026, 0.066, '#38766B', 'cloth').rotation.x = PI / 2;
    for (let index = 0; index < 10; index++) {
      const angle = index * tau / 10;
      const waist = double ? 0.5 : 1.065;
      shell.rod([cos(angle), 0.72 * sign, sin(angle)], [waist * cos(angle + 0.24), 0, waist * sin(angle + 0.24)], 0.024, '#E1BD81', 'cloth');
    }
  }
  if (double) shell.cord([[0.48, 0, 0], [1, 0.12, 0.32], [1.1, -0.6, 1.1], [1.1, -1.8, 0.77]], 0.05);
  return mount;
}

export function buildDetailedDryWell(parent: Scenery, ctx: LevelContext) {
  const well = parent.at(0, 0, -9.8);
  collider(ctx, 0, 0.575, -9.8, 3.16, 1.15, 3.16, 'dry_well');
  for (let course = 0; course < 3; course++) {
    for (let block = 0; block < 12; block++) {
      const seed = course * 12 + block, angle = (block + (course % 2) * 0.5) * tau / 12;
      const piece = new RoundedBoxGeometry(0.51, 0.25, course === 2 ? 0.56 : 0.46, 1, 0.038);
      sculpt(piece, (side, rise, depth) => {
        const distance = 1.26 + depth + 0.044 * noise(side * 7, rise * 9, seed);
        return [sin(side) * distance, rise + 0.017 * noise(side * 8, depth * 9, seed), cos(side) * distance];
      });
      well.part(piece, ['#B19E84', '#B7A58C', '#95816B', '#C3B196'][seed % 4], 'rock', 0, course * 0.254 + 0.122, 0).rotation.y = angle;
    }
  }
  well.turned(0, 0, 0, [[1.19, 0.69], [1.19, -0.3], [0.91, -3.2], [0, -3.2]], '#392E29', 'rock', 28);
  well.part(new THREE.CircleGeometry(1.04, 28), '#100F13', 'plain', 0, -1.4, 0).rotation.x = -PI / 2;
  rubble(well, 1.66, 0, 0.36, 8, 3, 0.65, ctx);
  rubble(well, -1.46, 0, -0.96, 6, 12, 0.63, ctx);
}

export function phurba(parent: Scenery, east: number, base: number, south: number, height: number, inverted = false) {
  const idol = parent.at(east, base + (inverted ? height : 0), south);
  idol.scale.setScalar(height / 2.6);
  idol.rotation.z = inverted ? PI : 0;
  const bronze = '#60817A';
  for (let face = 0; face < 3; face++) {
    const panel = idol.at(0, 0, 0, face * tau / 3);
    panel.part(surface(4, 5, (across, up) => [(across - 0.5) * 0.28 * up, up * 1.29, (0.22 - abs(across - 0.5) * 0.31) * up]), bronze, 'metal');
    panel.rod([0, 0.05, 0.012], [0, 1.26, 0.225], 0.008, '#D0AB70', 'metal', 0.021);
    panel.orb(0, 1.964, 0.11, 0.156, 0.186, 0.105, bronze, 'metal');
    for (const sign of [-1, 1]) {
      panel.orb(sign * 0.063, 1.977, 0.21, 0.034, 0.021, 0.013, gold, 'gilt');
      panel.rod([0, 1.99, 0.21], [sign * 0.119, 2.047, 0.18], 0.021, '#453929', 'metal');
    }
    panel.cord([[0, 2.09, 0.12], [0, 2.29, 0.236], [0, 2.41, 0.16], [0, 2.49, 0]], 0.03, gold, 'metal');
  }
  idol.turned(0, 0, 0, [[0.19, 1.19], [0.23, 1.28], [0.15, 1.35], [0.12, 1.42], [0.15, 1.5],
    [0.1, 1.69], [0.19, 1.78], [0.166, 2.11], [0.22, 2.14], [0.053, 2.23], [0.051, 2.49], [0, 2.6]], '#997845', 'metal', 10);
  for (const rise of [1.34, 1.38, 1.42, 1.46]) idol.ring(0, rise, 0, 0.153, 0.025, red, 'cloth').rotation.x = PI / 2;
  idol.cord([[0.12, 1.4, 0], [0.26, 1.32, 0.05], [0.32, 0.88, 0.06], [0.36, 0.69, 0.1]], 0.024);
  return idol;
}

export function cobweb(parent: THREE.Object3D, origin: Point, width: number, height: number, yaw = 0) {
  const vertices: number[] = [];
  function point(spoke: number, radius: number): Point {
    const angle = spoke * PI / 16;
    return [width * cos(angle) * radius, -height * sin(angle) * radius, sin(angle * 2) * radius * 0.18];
  }
  for (let spoke = 0; spoke <= 8; spoke++) {
    vertices.push(0, 0, 0, ...point(spoke, 1));
    if (spoke === 8) continue;
    for (let ring = 1; ring < 7; ring++) {
      const radius = ring * 0.133;
      if (randomAt(spoke * 8 + ring) < 0.18) continue;
      vertices.push(...point(spoke, radius), ...point(spoke + 0.5, radius * 0.9),
        ...point(spoke + 0.5, radius * 0.9), ...point(spoke + 1, radius));
    }
  }
  const geometry = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  const web = new THREE.LineSegments(geometry, new THREE.LineBasicMaterial({ color: '#CDC2AA', transparent: true, opacity: 0.21, depthWrite: false }));
  web.position.set(...origin);
  web.rotation.y = yaw;
  web.userData.skipNormalPass = true;
  parent.add(web);
}

export function driftingParticles(geometry: THREE.BufferGeometry, tint: string, size: number, opacity: number) {
  const particles = new THREE.Points(geometry, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { tint: { value: new THREE.Color(tint) }, size: { value: size }, opacity: { value: opacity } },
    vertexShader: `
      uniform float size;
      varying float weight;
      void main() {
        vec4 eye = modelViewMatrix * vec4(position, 1.);
        gl_Position = projectionMatrix * eye;
        gl_PointSize = clamp(size / max(0.1, -eye.z), 1.2, 11.);
        weight = smoothstep(0.24, 1.3, -eye.z) * (1. - smoothstep(12., 24., -eye.z));
      }`,
    fragmentShader: `
      uniform vec3 tint;
      uniform float opacity;
      varying float weight;
      void main() {
        float coverage = 1. - smoothstep(0.06, 0.5, length(gl_PointCoord - 0.5));
        gl_FragColor = vec4(tint, coverage * weight * opacity);
      }`,
  }));
  particles.userData.skipNormalPass = true;
  return particles;
}

export function shaft(parent: THREE.Object3D, globals: GlobalShaderUniforms, from: Point, to: Point, radius: number, spread: number, tint: string) {
  const start = new THREE.Vector3(...from), end = new THREE.Vector3(...to);
  const direction = start.clone().sub(end);
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(radius, spread, direction.length(), 32, 1, true), createTyndallBeamMaterial(globals, tint));
  beam.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize());
  beam.position.lerpVectors(start, end, 0.5);
  beam.userData.skipNormalPass = true;
  parent.add(beam);
  const positions = [];
  for (let index = 0; index < 184; index++) {
    const along = randomAt(index + 1);
    const distance = Math.sqrt(randomAt(index * 7)) * THREE.MathUtils.lerp(spread, radius, along);
    const point = new THREE.Vector3(distance * cos(index * 2.4), (along - 0.5) * start.distanceTo(end), distance * sin(index * 2.4));
    positions.push(...point.applyQuaternion(beam.quaternion).add(beam.position).toArray());
  }
  const motes = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(positions, 3)),
    new THREE.ShaderMaterial({
      uniforms: { time: globals.uSteppedTime12, tint: { value: new THREE.Color(tint) } },
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: `
        uniform float time;
        varying float opacity;
        void main(){
          float phase = dot(position, vec3(31.8, 17.1, 2.6));
          vec3 drift = vec3(sin(time * 0.49 + phase), cos(time * 0.62 + phase), sin(phase - time * 0.26));
          vec4 eye = modelViewMatrix * vec4(position + drift * 0.24, 1.);
          gl_Position = projectionMatrix * eye;
          gl_PointSize = clamp((11. + 4. * sin(phase)) / -eye.z, 1.3, 4.);
          opacity = (0.38 + 0.32 * cos(time + phase)) * smoothstep(0.15, 1., -eye.z);
        }`,
      fragmentShader: `
        uniform vec3 tint;
        varying float opacity;
        void main(){
          float coverage = 1. - smoothstep(0.05, 0.5, length(gl_PointCoord - 0.5));
          gl_FragColor = vec4(tint, coverage * opacity);
        }`,
    }));
  motes.userData.skipNormalPass = true;
  parent.add(motes);
}
