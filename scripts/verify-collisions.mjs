import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createServer } from 'vite';

const noop = () => {};
const drawing = new Proxy({}, { get: (target, key) => target[key] ?? noop });
const element = { addEventListener: noop, classList: { add: noop, remove: noop }, getContext: () => drawing };
globalThis.document = { ...element, getElementById: () => element, createElement: () => element };
THREE.TextureLoader.prototype.load = () => new THREE.Texture();

const server = await createServer({
  server: { middlewareMode: true, hmr: false, ws: false, watch: null },
  optimizeDeps: { noDiscovery: true },
  appType: 'custom',
});
const names = ['Act0Prologue', 'Act1CaveAndRiver', 'Act2RedTemple', 'Act3OperaStage', 'Act4BrightCliff', 'Act5SummitPalace'];
const limits = [
  [-8.1, 8.1, -12, 12], [-4.6, 10.1, -38.2, 8], [-7.8, 7.8, -15.52, 7.8],
  [-14, 13.2, -15.26, 13.2], [-3.1, 3.1, -29.62, 24.5], [-11, 11, -11.5, 12.42],
];
const grid = 0.04;
const directions = [[0, -1], [0, 1], [-1, 0], [1, 0]];
const describe = point => `(${[point.x, point.y, point.z].map(value => value.toFixed(3)).join(', ')})`;
const keyAt = (column, row) => row * 2048 + column;
const near = (actual, expected, error = 1e-5) => assert.ok(Math.abs(actual - expected) <= error,
  `expected ${expected} ± ${error}, got ${actual}`);

async function world(index) {
  globalThis.window = new EventTarget();
  const { FirstPersonController } = await server.ssrLoadModule('/src/engine/playerController.ts');
  const { createGlobalUniforms } = await server.ssrLoadModule('/src/shaders/celMaterial.ts');
  const module = await server.ssrLoadModule(`/src/levels/${names[index].replace('Act', 'act')}.ts`);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(68, 16 / 9, 0.08, 220);
  const player = new FirstPersonController(camera, element, noop);
  const items = new Map(), active = new Map();
  const inventory = { phurbaOwned: 0, phurbaHeld: 0, tashiSeals: 0, dharaniStrips: 0, khorloSeals: 0 };
  const physiology = { bloodOxygen: 45, avidyaThreat: 0 };
  const events = {};
  const context = {
    scene, camera, inventory, physiology,
    addCollider: box => player.addCollider(box),
    addElevationZone: zone => player.addElevationZone(zone),
    addInteractable(item) { items.set(item.id, item); active.set(item.id, item); },
    removeInteractable: id => active.delete(id),
    setPlayerPosition: (...args) => player.teleport(...args),
    getPlayerPosition: () => player.position,
    getPlayerForward: () => player.getForward(),
    isPlayerCrouching: () => player.crouching,
    isPlayerMoving: () => player.isMoving,
    getPlayerTurnSpeed: () => player.turnSpeed,
    registerDamaruListener: callback => { events.drum = callback; },
    registerDropRelicsListener: callback => { events.drop = callback; },
    registerTalismanActionListener: callback => { events.talisman = callback; },
    startMantraTracing: (_id, success) => success(),
    triggerSungwaOrDie: () => false,
    transitionToAct: id => { events.next = id; },
    triggerEnding: ending => { events.ending = ending; },
    sayLine: noop, saySequence: noop, setObjective: noop, playSound: noop, addScreenShake: noop,
    setEnvironmentAudio: noop, setOperaBeatAudio: noop, showNote: noop, unlockNote: noop,
    unlockMantra: noop, setRightHandItem: noop, setPlayerStiff: noop,
  };
  const act = module[`create${names[index]}`](createGlobalUniforms(), index === 3 ? context.addElevationZone : undefined);
  act.build(context);
  const spawn = player.position.clone();
  const boxes = player.getColliders();
  const tagged = id => boxes.filter(box => box.id === id);
  function use(id) {
    const item = active.get(id);
    assert.ok(item?.enabled, `Inactive ${id}`);
    item.onInteract();
  }
  let elapsed = 0;
  function tick(dt) {
    elapsed += dt;
    act.update(dt, elapsed, Math.floor(elapsed * 12) / 12, Math.floor(elapsed * 10) / 10);
  }
  return { index, act, scene, camera, player, spawn, items, boxes, tagged, inventory, physiology, events, tick, use,
    patrolRoutes: module.patrolRoutes };
}

function press(code, down) {
  window.dispatchEvent(Object.assign(new Event(down ? 'keydown' : 'keyup'), { code }));
}

function walk(player, start, dx, dz, crouched = false, spike = false) {
  player.clearKeys();
  player.teleport(...start, Math.atan2(-dx, -dz));
  if (crouched) press('KeyC', true);
  press('KeyW', true);
  const seconds = Math.hypot(dx, dz) / (crouched ? 2.15 : 3.75);
  const frames = spike ? 1 : Math.ceil(seconds * 60);
  for (let frame = 0; frame < frames; frame++) {
    const before = player.position.y;
    player.update(seconds / frames, true);
    const { x, y, z } = player.position;
    assert.ok(!player.collidesAt(x, y, z), `walk penetrated solid at ${describe(player.position)}`);
    if (!spike) assert.ok(Math.abs(y - before) <= 0.42, `ledge jump at ${describe(player.position)}`);
  }
  press('KeyW', false);
  if (crouched) press('KeyC', false);
  return player.position.clone();
}

function contained(index, position) {
  const [west, east, north, south] = limits[index];
  assert.ok(position.x >= west && position.x <= east && position.z >= north && position.z <= south,
    `escaped level at ${describe(position)}`);
}

function cameraClearance({ player, camera, boxes }) {
  player.addShake(0.45);
  player.update(0, false);
  const { x, y, z } = camera.position;
  assert.ok(Math.abs(x - player.position.x) <= 0.04);
  const corners = [];
  for (const side of [-1, 1]) for (const up of [-1, 1]) {
    const height = camera.near * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    corners.push(new THREE.Vector3(side * camera.aspect * height, up * height, -camera.near)
      .applyQuaternion(camera.quaternion).add(camera.position));
  }
  for (const box of boxes) {
    if (box.enabled === false) continue;
    const distance = Math.hypot(Math.max(box.minX - x, x - box.maxX, 0),
      Math.max(box.minY - y, y - box.maxY, 0), Math.max(box.minZ - z, z - box.maxZ, 0));
    assert.ok(distance >= camera.near, `shake at ${describe(camera.position)} within ${distance} of ${box.id ?? JSON.stringify(box)}`);
    if (distance > 0.36) continue;
    assert.ok(['x', 'y', 'z'].some(axis => corners.every(point => point[axis] <= box[`min${axis.toUpperCase()}`]) ||
      corners.every(point => point[axis] >= box[`max${axis.toUpperCase()}`])), `near plane crosses ${JSON.stringify(box)}`);
  }
}

async function controllerChecks() {
  globalThis.window = new EventTarget();
  const { FirstPersonController } = await server.ssrLoadModule('/src/engine/playerController.ts');
  const camera = new THREE.PerspectiveCamera(68, 16 / 9, 0.08, 220);
  const player = new FirstPersonController(camera, element, noop);
  let floor = 0.421;
  player.addElevationZone({ minX: -1, maxX: 1, minZ: -4, maxZ: 0, getFloorY: () => floor });
  assert.ok(walk(player, [0, 0, 1], 0, -3, false, true).z > 0);
  floor = 0.42;
  near(walk(player, [0, 0, 1], 0, -3, false, true).y, 0.42);
  const barrier = { minX: -2, maxX: 2, minZ: -0.26, maxZ: -0.01, minY: 0, maxY: 0.25 };
  player.addCollider(barrier);
  assert.ok(walk(player, [0, 0, 1], 0, -3, false, true).z > 0.34);
  floor = 0.2;
  barrier.minY = 1.86;
  barrier.maxY = 3;
  assert.ok(walk(player, [0, 0, 1], 0, -3, false, true).z > 0);
  floor = 0;
  barrier.minY = 1.15;
  player.teleport(0, 0, 0.335);
  press('KeyC', true);
  press('KeyC', false);
  assert.ok(player.crouching && !player.canStandUp());
  player.addCollider({ minX: 0.36, maxX: 0.61, minZ: -2, maxZ: 2, minY: 0, maxY: 3 });
  for (const pitch of [-1.38, 0, 1.38]) {
    player.pitch = pitch;
    for (let sample = 0; sample < 24; sample++) {
      player.yaw = sample * Math.PI / 12;
      cameraClearance({ player, camera, boxes: player.getColliders() });
    }
  }
  player.moveHorizontal(0, 0.1);
  player.update(0.1, true);
  assert.ok(!player.crouching);
  console.log('Controller PASS | 0.12 m substeps, 0.42 m step limit, ankle, lintel, stand-up, shake and near plane');
}

function flood(level) {
  const { player, spawn, index } = level;
  const cells = new Map();
  const queue = [];
  function visit(column, row) {
    const key = keyAt(column, row);
    const layer = index === 3 && player.position.y > 0.6 ? 1 : 0;
    const stack = cells.get(key) ?? [];
    if (stack.some(point => point.layer === layer)) return;
    const { x, y, z } = player.position;
    contained(index, player.position);
    const height = player.canStandUp() ? 1.66 : 0.92;
    assert.ok(!player.collidesAt(x, y, z, height), `BFS inside solid at ${describe(player.position)}`);
    const point = { x, y, z, height, layer, column, row };
    stack.push(point);
    cells.set(key, stack);
    queue.push(point);
  }
  player.teleport(...spawn.toArray());
  player.crouching = true;
  visit(0, 0);
  for (let head = 0; head < queue.length; head++) {
    const point = queue[head];
    for (const [dx, dz] of directions) {
      const column = point.column + dx, row = point.row + dz;
      if (index !== 3 && cells.has(keyAt(column, row))) continue;
      player.position.copy(point);
      player.moveHorizontal(dx * grid, dz * grid);
      if (Math.abs(player.position.x - spawn.x - column * grid) < 1e-5 &&
          Math.abs(player.position.z - spawn.z - row * grid) < 1e-5) visit(column, row);
    }
  }
  player.teleport(...spawn.toArray());
  return { cells, points: queue };
}

function reachable(items, points) {
  for (const item of items) {
    const target = item.getWorldPos?.() ?? item.mesh.getWorldPosition(new THREE.Vector3());
    const range = item.range ?? 3;
    const found = points.some(point => {
      if (item.id === 'act3_red_mask' && (point.y !== 0 || point.height !== 0.92)) return false;
      if (item.id === 'act3_east_drum' && point.y < 2.59) return false;
      if (item.id.startsWith('act3_hook') && point.y < 1.1) return false;
      if (item.id === 'act3_north_exit' && point.z > -12) return false;
      if (item.id.startsWith('act3_buffalo') && point.x > -10) return false;
      if (item.id === 'pro_tent_gear' && (point.z > 3.3 || point.z < 0 || point.x > -0.8)) return false;
      const horizontal = (point.x - target.x) ** 2 + (point.z - target.z) ** 2;
      return horizontal + (point.y + point.height - target.y) ** 2 <= range ** 2;
    });
    assert.ok(found, `unreachable ${item.id} at ${describe(target)} (range ${range})`);
  }
}

function clipHeight(vertices, height, sign) {
  const result = [];
  let previous = vertices.at(-1);
  for (const vertex of vertices) {
    const inside = (vertex.y - height) * sign >= 0;
    if (inside !== ((previous.y - height) * sign >= 0)) {
      const fraction = (height - previous.y) / (vertex.y - previous.y);
      result.push({ x: previous.x + fraction * (vertex.x - previous.x), y: height,
        z: previous.z + fraction * (vertex.z - previous.z) });
    }
    if (inside) result.push(vertex);
    previous = vertex;
  }
  return result;
}

function touchesPlayer(vertices, point, radius, bottom, top) {
  let polygon = vertices;
  if (bottom < point.y + 0.22) polygon = clipHeight(polygon, point.y + 0.22, 1);
  if (top > point.y + point.height) polygon = clipHeight(polygon, point.y + point.height, -1);
  let previous = polygon.at(-1), inside = false;
  for (const vertex of polygon) {
    const dx = vertex.x - previous.x, dz = vertex.z - previous.z;
    const east = point.x - previous.x, south = point.z - previous.z;
    const fraction = Math.min(1, Math.max(0, (dx * east + dz * south) / (dx * dx + dz * dz || 1)));
    if ((east - fraction * dx) ** 2 + (south - fraction * dz) ** 2 < radius ** 2) return true;
    if ((vertex.z > point.z) !== (previous.z > point.z) && east < dx * south / dz) inside = !inside;
    previous = vertex;
  }
  return inside;
}

function auditGeometry(level, { cells, points }) {
  const { scene, spawn, player } = level;
  const radius = player.getPlayerRadius() - 1e-6;
  const ceiling = points.reduce((high, point) => Math.max(high, point.y + point.height), 0);
  const minimum = points.reduce((low, point) => Math.min(low, point.y + 0.22), Infinity);
  const vertices = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  const failures = new Map();
  let meshes = 0, triangles = 0;
  function inspect(mesh, transform) {
    const { index, attributes: { position } } = mesh.geometry;
    for (let offset = 0; offset < (index?.count ?? position.count); offset += 3) {
      for (let corner = 0; corner < 3; corner++) {
        const vertex = index ? index.getX(offset + corner) : offset + corner;
        vertices[corner].fromBufferAttribute(position, vertex).applyMatrix4(transform);
      }
      const [first, second, third] = vertices;
      const bottom = Math.min(first.y, second.y, third.y), top = Math.max(first.y, second.y, third.y);
      if (top <= minimum || bottom >= ceiling) continue;
      triangles++;
      const left = Math.ceil((Math.min(first.x, second.x, third.x) - radius - spawn.x) / grid);
      const right = Math.floor((Math.max(first.x, second.x, third.x) + radius - spawn.x) / grid);
      const start = Math.ceil((Math.min(first.z, second.z, third.z) - radius - spawn.z) / grid);
      const end = Math.floor((Math.max(first.z, second.z, third.z) + radius - spawn.z) / grid);
      for (let row = start; row <= end; row++) {
        for (let column = left; column <= right; column++) {
          const stack = cells.get(keyAt(column, row));
          if (!stack) continue;
          for (const point of stack) {
            if (bottom >= point.y + point.height || top <= point.y + 0.22) continue;
            if (!touchesPlayer(vertices, point, radius, bottom, top)) continue;
            const name = mesh.name || mesh.geometry.type;
            const key = `${name} ${Math.round(point.x)} ${Math.round(point.z)}`;
            failures.set(key, `${name} triangle ${offset / 3} at ${describe(first)} intersects player ${describe(point)}`);
          }
        }
      }
    }
  }
  scene.updateMatrixWorld(true);
  scene.traverseVisible(mesh => {
    if (!mesh.isMesh || mesh.userData.skipNormalPass || mesh.geometry.type === 'PlaneGeometry') return;
    if (mesh.name === 'paving') return;
    if (mesh.userData.wind && level.index === 0) {
      const attribute = mesh.geometry.getAttribute('position');
      const vertex = new THREE.Vector3();
      for (let index = 0; index < attribute.count; index++) {
        vertex.fromBufferAttribute(attribute, index).applyMatrix4(mesh.matrixWorld);
        const across = Math.abs(vertex.x + 2.5) / 2.26;
        if (across < 1 && Math.abs(vertex.z - 1.5) < 2.26) {
          assert.ok(vertex.y > 3.06 - 1.37 * across + 0.06, `flag clips tent at ${describe(vertex)}`);
        }
      }
    }
    meshes++;
    if (!mesh.isInstancedMesh) return inspect(mesh, mesh.matrixWorld);
    const transform = new THREE.Matrix4();
    for (let instance = 0; instance < mesh.count; instance++) {
      mesh.getMatrixAt(instance, transform);
      inspect(mesh, transform.premultiply(mesh.matrixWorld));
    }
  });
  assert.ok(meshes > 0 && triangles > 0);
  if (failures.size) throw new Error(`${failures.size} penetration regions\n${[...failures.values()].join('\n')}`);
  return { meshes, triangles };
}

function lowDoor(player, start, dx, dz) {
  const standing = walk(player, start, dx, dz, false, true);
  const target = new THREE.Vector3(...start).add(new THREE.Vector3(dx, 0, dz));
  assert.ok(standing.distanceTo(target) > 0.8, `standing crossed low door at ${describe(standing)}`);
  const crawling = walk(player, start, dx, dz, true);
  near(crawling.distanceTo(target), 0);
}

function patrols({ patrolRoutes, boxes, tagged }) {
  assert.equal(patrolRoutes.length, 3);
  assert.equal(tagged('patrol').length, 3);
  const sample = new THREE.Vector3();
  for (const route of patrolRoutes) {
    assert.equal(route.length, 4);
    for (const [index, start] of route.entries()) {
      const end = route[(index + 1) % route.length];
      const sections = Math.ceil(start.distanceTo(end) / 0.04);
      for (let step = 0; step <= sections; step++) {
        sample.lerpVectors(start, end, step / sections);
        for (const box of boxes) {
          if (box.id === 'patrol' || box.enabled === false || box.minY > 1.92 || box.maxY < 0.14) continue;
          if (sample.x > box.minX - 0.46 && sample.x < box.maxX + 0.46 &&
              sample.z > box.minZ - 0.46 && sample.z < box.maxZ + 0.46) {
            assert.fail(`patrol ${describe(sample)} hits ${box.id ?? JSON.stringify(box)}`);
          }
        }
      }
    }
  }
}

function chase(level, id, east, south, frames) {
  const { tick, player, scene, boxes, tagged } = level;
  const actor = scene.getObjectByName(id);
  const body = tagged(id)[0];
  const card = actor.isMesh ? actor : actor.children.find(child => child.isMesh);
  const half = card.geometry.parameters.width / 2;
  const ray = new THREE.Ray(), hit = new THREE.Vector3(), bounds = new THREE.Box3();
  player.teleport(east, 0, south);
  assert.ok(!player.collidesAt(east, 0, south));
  for (let frame = 0; frame < frames; frame++) {
    tick(0.05);
    assert.ok(body.enabled && actor.visible);
    const { x, z } = actor.position;
    near((body.minX + body.maxX) / 2, x);
    near((body.minZ + body.maxZ) / 2, z);
    ray.direction.set(Math.cos(actor.rotation.y), 0, -Math.sin(actor.rotation.y));
    ray.origin.set(x, 0, z).addScaledVector(ray.direction, -half);
    for (const box of boxes) {
      if (!box.enabled || box === body || box.minY > body.maxY || box.maxY < 0.14) continue;
      if (body.maxX > box.minX && body.minX < box.maxX && body.maxZ > box.minZ && body.minZ < box.maxZ) {
        assert.fail(`${id} at ${describe(actor.position)} entered ${box.id ?? JSON.stringify(box)}`);
      }
      bounds.min.set(box.minX, -1, box.minZ);
      bounds.max.set(box.maxX, 1, box.maxZ);
      if (bounds.containsPoint(ray.origin) || (ray.intersectBox(bounds, hit) && hit.distanceTo(ray.origin) < 2 * half)) {
        assert.fail(`${id} sprite at ${describe(actor.position)} cuts through ${box.id ?? JSON.stringify(box)}`);
      }
    }
  }
  return actor.position;
}

function checkSpacing({ index, tagged }) {
  const pairs = [
    [['tent_flap', 'camp_crate'], ['flag_pole', 'pit_anchor'], ['tripod', 'camp_crate']],
    [['chamber_pillar', 'door_jamb'], ['sealed_door', 'cave_rock'], ['offering_chest', 'offering_jar'], ['island_phurba', 'bridge_post']],
    [['offering_chest', 'offering_jar'], ['corner_jar', 'offering_jar'], ['pedestal_lamp', 'door_jamb']],
    [['side_stand', 'carved_column'], ['south_stand', 'carved_column'], ['costume_rack', 'wardrobe_cabinet'],
      ['wardrobe_jar', 'costume_rack'], ['loft_drum', 'loft_rail']],
    [['mani_cairn', 'fallen_beam'], ['mani_cairn', 'bridge_rail'], ['mani_cairn', 'flag_pole'], ['flag_pole', 'bridge_post']],
    [['offering_chest', 'offering_jar'], ['fallen_urn', 'flag_pole'], ['fallen_urn', 'broken_column'], ['summit_gu', 'seal_pedestal']],
  ];
  for (const [first, second] of pairs[index]) {
    assert.ok(tagged(first).length && tagged(second).length, `missing ${first} or ${second}`);
    for (const left of tagged(first)) for (const right of tagged(second)) {
      assert.ok(left.maxX <= right.minX || left.minX >= right.maxX || left.maxZ <= right.minZ || left.minZ >= right.maxZ,
        `${first} overlaps ${second} at ${left.minX}, ${left.minZ}`);
    }
  }
}

function openPaths(level) {
  const { index, player, items, tagged, tick, use, inventory, events } = level;
  if (index === 1) {
    lowDoor(player, [0, 0, -1], 0, -3.3);
    assert.equal(tagged('kneeling_mummy').length, 6);
    assert.ok(walk(player, [0, 0, 3], 7.2, 0).x > 7);
    const initial = flood(level);
    reachable([...items.values()].filter(item => !['act1_island_relics', 'act1_to_act2'].includes(item.id)), initial.points);
    assert.ok(initial.points.every(point => point.z > -17));
    use('act1_river_lever');
    tick(2.2);
    const bridge = walk(player, [0, 0, -16], 0, -12.8);
    near(player.computeFloorY(0, -17.57), 0.168);
    near(player.computeFloorY(0, -21.89), 0.107);
    near(player.computeFloorY(0, -34.195), 0.118);
    near(bridge.z, -28.8);
    near(bridge.y, 0.396);
    const exit = walk(player, bridge.toArray(), 0, -15);
    assert.ok(exit.z > -38.2 && exit.z < -37.55);
    near(exit.y, 0.47, 0.04);
  } else if (index === 2) {
    const initial = flood(level);
    reachable([...items.values()].filter(item => !['act2_to_act3', 'act2_tape3'].includes(item.id)), initial.points);
    assert.ok(initial.points.every(point => point.z > -8.2));
    events.drum(new THREE.Vector3(0, 1, 2));
    for (const wall of ['east', 'west', 'south', 'north']) use(`act2_mantra_${wall}`);
    use('act2_restore_covenant');
    const deity = chase(level, 'wrathful_deity', -5, 0, 70);
    assert.ok(deity.x < 1 && Math.abs(deity.z) > 1.7);
    near(tagged('red_north_gate')[0].minY, 1.183);
    lowDoor(player, [0, 0, -7], 0, -2.5);
    tick(4.5);
    const exit = walk(player, [0, 0, -7], 0, -24);
    assert.ok(exit.z > -15.52 && exit.z < -14.9);
  } else if (index === 3) {
    patrols(level);
    lowDoor(player, [-5.65, 0, 0], -2.45, 0);
    lowDoor(player, [-5.3, 0, -0.5], 2.5, 0);
    assert.ok(player.crouching && !player.canStandUp());
    assert.ok(walk(player, [5.5, 0, 0], -4, 0).x > 4.24);
    assert.equal(walk(player, [7, 0, 1], 3.5, 0).y, 0);
    assert.ok(walk(player, [7, 0, 5.3], 4, 0).x < 8.12);
    player.teleport(0, 0, 7.5);
    tick(0.01);
    assert.equal(tagged('opera_gu')[0].enabled, false);
    const stage = walk(player, [0, 0, 5], 0, -3.5);
    near(stage.y, 1.16);
    near(walk(player, stage.toArray(), 0, 3.4, true).y, 0);
    const loft = walk(player, [11, 0, 7.8], 0, -11);
    near(loft.y, 2.6);
    assert.ok(loft.z < -0.68 && loft.z >= -1.2, `drum approach stopped at ${describe(loft)}`);
    const descent = walk(player, loft.toArray(), 0, 9);
    near(descent.y, 0);
    for (const east of [8.6, 9.6, 10.6, 11.6, 12.25]) {
      const top = walk(player, [east, 0, 7.7], 0, -5.3);
      near(top.y, 2.6);
      near(top.z, 2.4);
      near(walk(player, top.toArray(), 0, 5.3).y, 0);
    }
    const initial = flood(level);
    reachable([...items.values()].filter(item => item.id !== 'act3_north_exit'), initial.points);
    auditGeometry(level, initial);
    assert.ok(initial.points.every(point => point.z > -11.5));
    use('act3_wenba_pickup_live');
    use('act3_east_drum');
    use('act3_east_drum');
    use('act3_tashi_seals');
    use('act3_buffalo_3');
    const pursuer = chase(level, 'wardrobe_rolangs', -8.2, 0, 100);
    assert.ok(pursuer.x > -9 && pursuer.z > -0.5);
    chase(level, 'wardrobe_rolangs', -10.8, -3.4, 100);
    use('act3_red_mask');
    for (const hook of ['left', 'center', 'right']) use(`act3_hook_${hook}`);
    inventory.wearingMask = true;
    for (let beat = 0; beat < 3; beat++) events.drum(stage);
    tick(2.1);
    const exit = walk(player, [0, 0, -9], 0, -18);
    assert.ok(exit.z > -15.26 && exit.z < -14.65);
  }
}

function paths(level, { points }) {
  const { index, player, tagged, tick, use, events, physiology } = level;
  if (index === 0) {
    assert.ok(walk(player, [0, 0, -5], 0, -6).z > -7);
    assert.ok(walk(player, [-2.5, 0, 5], 0, -3).z < 2.1);
    use('pro_tent_gear');
    near(walk(player, [0, 0, -5], 0, -3.5).z, -8.5);
    player.teleport(0, 0, -6.4);
    tick(0.4);
    near(player.position.z, -8.5);
    assert.ok(player.position.y < 0);
    tick(2.3);
    assert.equal(events.next, 1);
  } else if (index === 1) {
    for (const point of points) {
      if (point.z >= -17.8 || point.z <= -36.5) continue;
      assert.ok(point.y > 0 && (Math.abs(point.x) < 1.35 || Math.hypot(point.x, point.z + 28.8) < 3.1),
        `off the river walk at ${describe(point)}`);
    }
    use('act1_phurba1');
    assert.equal(tagged('kneeling_mummy').filter(box => box.enabled).length, 5);
    chase(level, 'cave_rolangs', 0, 1, 220);
    const actor = tagged('cave_rolangs')[0];
    assert.ok(actor.minZ > -5 && actor.maxZ < -2.6, `cave pursuit stalled at ${JSON.stringify(actor)}`);
    use('act1_door_mortise');
    lowDoor(player, [0, 0, -1], 0, -3.3);
    use('act1_door_mortise');
    assert.ok(chase(level, 'cave_rolangs', 2.1, -14, 220).z < -12.5);
  } else if (index === 4) {
    const cairns = tagged('mani_cairn');
    assert.equal(cairns.length, 5);
    for (const box of cairns) {
      const center = (box.minX + box.maxX) / 2, south = (box.minZ + box.maxZ) / 2;
      const aisle = points.filter(point => Math.abs(point.z - south) < grid && point.x * center <= 0);
      assert.ok(aisle.length && Math.max(...aisle.map(point => Math.abs(point.x))) >= 1.2);
      const cover = points.find(point => Math.abs(point.x - center) < 0.4 && point.z > box.maxZ && point.z - south < 2.4);
      assert.ok(cover, `no cover at ${center}, ${south}`);
      player.teleport(cover.x, cover.y, cover.z, Math.PI);
      player.crouching = true;
      const before = physiology.avidyaThreat;
      if (box === cairns[0]) tick(8);
      tick(0.05);
      near(physiology.avidyaThreat, before);
    }
    const gate = walk(player, [0, 0, -23], 0, -25);
    near(gate.y, 1.6);
    assert.ok(gate.z > -29.62 && gate.z < -29);
    near(player.computeFloorY(0, 14.555), -0.056);
    near(player.computeFloorY(0, 21.31), 0.094);
  } else if (index === 5) {
    assert.equal(tagged('carved_column').length, 12);
    assert.equal(tagged('fallen_urn').length, 4);
    for (const east of [-4.5, 0, 4.5]) {
      const edge = walk(player, [east, 0, -9.6], 0, -30, false, true);
      assert.ok(edge.z > -11.5 && edge.z < -10);
    }
    near(walk(player, [0, 0, 6], 0, -6).y, 0.07);
    tick(16);
    use('act5_seal_ending_a');
    tick(8.3);
    assert.equal(events.ending, 'A');
  }
}

async function verify(index) {
  const level = await world(index);
  const { act, player, spawn, boxes, items } = level;
  try {
    assert.ok(!player.collidesAt(spawn.x, spawn.y, spawn.z), `blocked spawn ${describe(spawn)}`);
    near(player.computeFloorY(spawn.x, spawn.z), spawn.y);
    near(player.getPlayerRadius(), 0.36);
    checkSpacing(level);
    for (const [dx, dz] of directions) {
      contained(index, walk(player, spawn.toArray(), dx * 100, dz * 100, false, true));
      for (let repeat = 0; repeat < 12; repeat++) cameraClearance(level);
    }
    player.teleport(...spawn.toArray());
    openPaths(level);
    const region = flood(level);
    reachable(items.values(), region.points);
    const { meshes, triangles } = auditGeometry(level, region);
    paths(level, region);
    if (index === 5) {
      const alternate = await world(5);
      alternate.player.teleport(0, 0.07, 0);
      alternate.tick(16);
      alternate.events.drop();
      for (let beat = 0; beat < 3; beat++) alternate.events.drum(alternate.player.position);
      alternate.tick(11);
      assert.equal(alternate.events.ending, 'B');
      alternate.act.dispose();
    }
    console.log(`Act ${index} PASS | ${boxes.length} boxes | ${player.getElevationZones().length} elevations | ` +
      `${region.points.length} reachable samples | ${items.size} interactions | ${meshes} meshes | ${triangles} height-filtered triangles`);
  } finally {
    act.dispose();
  }
}

try {
  await controllerChecks();
  let failed = 0;
  for (const index of names.keys()) {
    try {
      await verify(index);
    } catch (error) {
      console.error(`Act ${index} FAIL`, error);
      failed++;
    }
  }
  if (failed) process.exitCode = 1;
  console.log(`${names.length - failed}/${names.length} acts passed, ${failed} failed`);
} finally {
  await server.close();
}
