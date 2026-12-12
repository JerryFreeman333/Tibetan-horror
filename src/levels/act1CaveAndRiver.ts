import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { ActModule, AABBCollider, LevelContext } from '../data/types';
import { GlobalShaderUniforms, createCelMaterial, lightRig, setShrineLights } from '../shaders/celMaterial';
import {
  createGoldArrayMaterial,
  createLuWaterMaterial,
  createMantraRevealMaterial,
  createTalismanMaterial,
} from '../shaders/talismanShaders';
import { getMantraWheelTexture } from '../textures/proceduralArt';
import { loadArtTexture } from '../textures/assetLibrary';
import { PALETTE } from '../data/palette';
import {
  bell, buildKneelingMummy, buildPrayerFlagString, buildRedBellCord, buildStandingRolangs, buildTibetanLowDoor,
  buildTsaTsaCluster, buildWorldButterLamp, collectSolids, createPursuit, movingBody, pedestalLamp,
} from './levelUtils';
import {
  Point, Scenery, bowl, bridge, buildDetailedDryWell, caveShell, cobweb, collider, fieldNote, fitCollider, gold, ivory, liftGate, ochre,
  offeringChest, paving, phurba, portal, randomAt, red, releaseLevel, rockFace, rubble, scroll, shaft,
  stone, surface, tau, timber, vessel, walnut,
} from './sceneArchitecture';

function sealedChamber(cave: Scenery, ctx: LevelContext, globals: GlobalShaderUniforms) {
  const chamber = cave.at(7.34, 0, 3.03, -Math.PI / 2);
  caveShell(chamber, 3.12, -3.68, 6.74, 4.24, 7, false, false, ctx, 0.82);
  rockFace(chamber, 0, -2.81, 9.5, 4.84, 0, 3);
  fitCollider(ctx, chamber.rock(-2.91, 0.64, -2.56, 0.58, 1.9, 0.62, 74, ochre, 1));
  fitCollider(ctx, chamber.rock(2.77, 0.89, -2.48, 0.67, 2.11, 0.71, 77, stone, 1));
  cobweb(chamber, [2.71, 3.66, -2.69], -1.21, 1.69, 0.28);
  collider(ctx, 10.12, 1.9, 3, 0.5, 3.8, 7.6);
  collider(ctx, 7.4, 1.9, -0.32, 5.8, 3.8, 0.5);
  collider(ctx, 7.4, 1.9, 6.38, 5.8, 3.8, 0.5);
  collider(ctx, 8.9, 1.3, 3, 1.56, 2.6, 2.64, 'chamber_altar');
  const table = cave.at(8.9, 0, 3, -Math.PI / 2);
  for (const sign of [-1, 1]) {
    table.slab(sign * 0.914, 0.385, 0, 0.51, 0.79, 1.24, '#816B54', 'rock', 0.081);
    table.slab(sign * 0.914, 0.086, 0, 0.61, 0.172, 1.36, ochre, 'rock', 0.048);
  }
  table.slab(0, 0.835, 0, 2.62, 0.25, 1.41, stone, 'rock', 0.052);
  table.slab(0, 1.73, -0.683, 1.72, 1.61, 0.16, walnut, 'wood', 0.035);
  for (let plank = -3; plank <= 3; plank++) table.slab(plank * 0.226, 1.746, -0.594, 0.22, 1.48, 0.071, timber);
  table.ring(0, 1.72, -0.528, 0.655, 0.032, '#A0794A', 'metal', 32);
  for (let index = 0; index < 8; index++) {
    const angle = index * tau / 8;
    table.orb(0.67 * Math.cos(angle), 1.72 + 0.67 * Math.sin(angle), -0.495, 0.041, 0.044, 0.042, '#433D39', 'metal');
  }
  table.cord([[-0.86, 1.82, -0.51], [0, 1.69, -0.502], [0.84, 1.73, -0.51]], 0.021, red);
  table.cord([[0.11, 2.52, -0.55], [0, 1.69, -0.486], [-0.06, 0.984, -0.53]], 0.019, red);
  for (let index = 0; index < 45; index++) {
    const angle = index * tau / 45;
    const side = -0.94 + Math.cos(angle) * 0.18, along = 0.46 + Math.sin(angle) * 0.39;
    table.orb(side, 0.994 - Math.max(0, along - 0.68) * 1.76, Math.min(0.734, along), 0.033, 0.033, 0.033, '#624330', 'wood', 6);
  }
  const book = table.at(-0.027, 0.975, 0.351, 0.14);
  for (const sign of [-1, 1]) {
    book.slab(0.189 * sign, 0.009, 0, 0.38, 0.041, 0.53, walnut);
    book.part(surface(12, 5, (across, along) => [across * 0.38 * sign, 0.043 + Math.sin(across * Math.PI) * 0.061, (along - 0.5) * 0.47]), ivory, 'cloth');
    for (let line = 0; line < 9; line++) {
      const depth = line * 0.041 - 0.17;
      book.cord([[sign * 0.069, 0.079, depth], [sign * 0.19, 0.109, depth], [sign * 0.32, 0.078, depth]],
        0.006, line % 4 === 0 ? red : walnut, 'plain', 6);
    }
  }
  scroll(table, 0.82, 0.975, 0.43, 0.12);
  const door = cave.at(7.14, 0, 0.09);
  portal(door, ctx, globals, 0, 0, 0, 1.87, 2.61);
  collider(ctx, 7.14, 1.31, 0.27, 2.4, 2.62, 1.04, 'sealed_door');
  for (const sign of [-1, 1]) {
    for (const offset of [0, 0.68]) {
      door.cord([[-1.14, 1.38 + sign * 0.74, 0.58], [0, 1.24 + offset * 0.41, 0.35], [1.14, 1.38 - sign * (0.74 - offset), 0.58]], 0.031, red);
    }
    bell(door, sign * 1.06, 1.27, 0.58);
  }
  const strip = createTalismanMaterial(globals, loadArtTexture('tal_strip'));
  strip.uniforms.uFlutter.value = 0.84;
  const papers = [];
  for (let index = 0; index < 16; index++) {
    const paper = new THREE.PlaneGeometry(0.27, 0.654, 2, 5);
    paper.rotateZ(0.65 * (randomAt(index * 3) - 0.5));
    paper.translate((randomAt(index + 13) - 0.5) * 1.67, 0.48 + randomAt(index) * 1.95, 0.053 + index * 0.005);
    papers.push(paper);
  }
  door.add(new THREE.Mesh(mergeGeometries(papers), strip));
  for (const south of [0.89, 5.27]) {
    const pillar = cave.at(4.93, 0, south);
    for (let row = 0; row < 6; row++) {
      pillar.slab(0, 0.368 + row * 0.727, 0, 0.89 + randomAt(row) * 0.11, 0.757, 0.9,
        row % 2 ? ochre : stone, 'rock', 0.122).rotation.y = 0.11 * Math.sin(row);
    }
    for (const sign of [-1, 1]) {
      const knots: Point[] = [];
      for (let index = 0; index < 58; index++) {
        const angle = index * tau / 18;
        const radius = 0.52 / Math.max(Math.abs(Math.cos(angle)), Math.abs(Math.sin(angle)));
        knots.push([Math.cos(angle) * radius, 0.65 + index * 0.037 * sign + (sign < 0 ? 2.19 : 0), Math.sin(angle) * radius]);
      }
      pillar.cord(knots, 0.022, red, 'cloth', 72);
      bell(pillar, -0.53, 1.76 + sign * 0.42, sign * 0.34);
    }
    fitCollider(ctx, pillar, 'chamber_pillar');
    rubble(pillar, 0, 0, 0, 7, south, 1, ctx);
  }
  buildRedBellCord(cave, [4.8, 3.17, 0.41], [9.8, 3.03, 5.8], 6);
  buildRedBellCord(cave, [4.8, 3.04, 5.6], [9.8, 3.11, 0.4], 5);
  buildPrayerFlagString(cave, globals, [4.91, 3.41, 5.2], [9.8, 3.24, 1.1], 11, 0.38);
  chamber.bake(globals);
}

function dryCavern(cave: Scenery, ctx: LevelContext, globals: GlobalShaderUniforms) {
  const entry = cave.at(0, 0, 0);
  paving(entry, 0, -4, 24, 27.6, '#A89176', {
    opening: { center: -5.8, radius: 1.08 },
    contacts: [[0, -9.8, 2.24, 2.24], [-2.5, 3.2, 1.35, 1.39], [8.9, 3, 1.36, 2.41],
      [4.93, 0.89, 0.95, 0.96], [4.93, 5.27, 0.95, 0.96], [1.78, -1.58, 0.65, 0.65]],
  });
  caveShell(entry, 9.4, -3.28, 9.24, 4.93, 1, true, false, ctx);
  rockFace(entry, 0, 8.1, 13, 5.83, Math.PI);
  collider(ctx, 0, 1.9, 8.2, 10, 3.8, 0.5);
  collider(ctx, -3.9, 1.9, 2.8, 0.5, 3.8, 11.2);
  for (const south of [-1.1, 6.8]) collider(ctx, 4.44, 1.9, south, 0.5, 3.8, 3.2);
  for (let index = 0; index < 6; index++) {
    const south = 6.9 - 1.68 * index;
    fitCollider(ctx, entry.rock(-4.43, 0.5, south, 0.83, 1.28, 1.21, index, '#7D654F', 1));
    rubble(entry, -3.66, 0, south, 9, index, 1, ctx);
  }
  collider(ctx, -2.5, 0.65, 3.2, 1.34, 1.3, 1.48);
  fitCollider(ctx, entry.rock(-2.92, 0.36, 3.2, 1.04, 0.64, 0.94, 3));
  entry.slab(-2.5, 0.783, 3.2, 1.32, 0.234, 1.46, stone, 'rock', 0.067);
  bowl(entry, -2.74, 0.9, 3.69, 0.79);
  for (const sign of [-1, 1]) {
    for (let layer = 0; layer < 3; layer++) {
      const ledge = entry.rock(sign * (3.71 + 0.14 * layer), 0.22 + 1.38 * layer, -2.12,
        1.24, 0.91, 0.71, sign * (layer + 4), '#80684F', 1);
      ledge.rotation.z = sign * (0.27 + layer * 0.12);
      if (layer < 2) fitCollider(ctx, ledge);
    }
    rubble(entry, sign * 3.16, 0, -1.46, 9, 5 + sign, 1, ctx);
  }
  pedestalLamp(entry, ctx, globals, 1.78, 0, -1.58);
  buildRedBellCord(entry, [-3.86, 3.76, -1.34], [3.92, 3.37, -1.41], 9);
  buildPrayerFlagString(entry, globals, [-4.16, 4.08, -1.18], [3.96, 3.46, -1.92], 16, 0.19);
  cobweb(entry, [0.72, 1.17, -2.19], -0.62, 0.68);
  cobweb(entry, [-0.69, 1.17, -2.25], 0.51, 0.47);
  cobweb(entry, [-4.14, 3.13, -1.97], 2.41, 2.07, -0.27);
  entry.bake(globals);
  const cavern = cave.at(0, 0, 0);
  caveShell(cavern, -2.12, -17.79, 10.12, 5.81, 2, false, false, ctx);
  for (const sign of [-1, 1]) {
    collider(ctx, sign * 4.57, 1.9, -9.9, 0.5, 3.8, 14.4);
    collider(ctx, sign * 5, 1.9, -17.11, 7, 3.8, 1.06);
    rockFace(cavern, sign * 4.02, -16.95, 4.98, 6.51, 0, sign * 4);
    cobweb(cavern, [sign * 4.91, 3.52, -6.12], -sign * 1.87, 2.11, sign * 0.59);
    rubble(cavern, sign * 4.34, 0, -6.28, 12, 5 + sign, 1, ctx);
  }
  cavern.rock(0, 5.61, -17, 2.98, 1.84, 1.02, 14, ochre, 1);
  buildDetailedDryWell(cavern, ctx);
  buildTsaTsaCluster(cavern, globals);
  offeringChest(cavern, ctx, 3.76, -14.7, -Math.PI / 2);
  shaft(cavern, globals, [0.78, 5.79, -10.68], [-0.39, -0.08, -9.73], 0.33, 1.95, '#EEE8CD');
  for (let index = 0; index < 5; index++) {
    const angle = [0.27, 1.023, 2.169, 4.12, 5.55][index];
    buildKneelingMummy(cavern, ctx, Math.cos(angle) * 2.89, -9.8 + Math.sin(angle) * 2.89, -Math.PI / 2 - angle, index);
  }
  cavern.bake(globals);
  const sleeper = buildKneelingMummy(cave, ctx, -2.6, -10.5, 1.31, 5);
  sleeper.body.bake(globals);
  return sleeper;
}

function riverGrotto(cave: Scenery, ctx: LevelContext, globals: GlobalShaderUniforms) {
  const river = cave.at(0, 0, 0);
  for (const sign of [-1, 1]) {
    collider(ctx, sign * 8.5, 2.2, -28, 0.6, 4.4, 22);
    rockFace(river, sign * 5.53, -17.23, 8, 8.4, Math.PI, sign + 3);
    for (const south of [-20.5, -32.2]) {
      const east = sign * (south < -25 ? 5.2 : 4.8);
      fitCollider(ctx, river.rock(east + sign * 0.74, -0.19, south, 1.89, 0.81, 1.58, south, '#63584F', 1));
      fitCollider(ctx, river.rock(east + sign * 1.09, 2.81, south - 1.69, 1.41, 4.82, 1.81, south + 2, '#716454', 1));
      river.rock(east + sign * 0.13, 5.45, south - 1.92, 2.21, 1.79, 2.24, south + sign, '#7D6E5B', 1);
      pedestalLamp(river, ctx, globals, east, 0.37, south);
      const seal = river.at(east + sign * 0.37, 2.74, south + 0.081, -sign * 0.25);
      for (const radius of [0.275, 0.407]) seal.ring(0, 0, 0, radius, 0.014, gold, 'gilt', 24);
      for (let index = 0; index < 8; index++) {
        seal.rod([0, 0, 0], [Math.cos(index * tau / 8) * 0.46, Math.sin(index * tau / 8) * 0.46, 0], 0.011, gold, 'gilt');
      }
    }
  }
  collider(ctx, 0, 2.2, -38.45, 17.6, 4.4, 0.64, 'river_exit');
  caveShell(river, -16.76, -40.13, 16.62, 7.13, 3, false, true);
  rockFace(river, 0, -39.14, 21, 8.4);
  bridge(river, ctx, -17.57, -26.21, 0.168, 3.02, 0.061, 0);
  bridge(river, ctx, -31.48, -36.91, 0.168, 3.02, 0.05, 6);
  ctx.addElevationZone({
    minX: -3.16, maxX: 3.16, minZ: -31.96, maxZ: -25.64,
    getFloorY: (east, south) => {
      const radius = Math.hypot(east, south + 28.8);
      return radius > 3.16 ? 0 : THREE.MathUtils.clamp(0.396 - (radius - 2.3) * 0.45, 0.222, 0.396);
    },
  });
  ctx.addElevationZone({
    minX: -2, maxX: 2, minZ: -38.4, maxZ: -36.44,
    getFloorY: (_east, south) => Math.min(0.47, 0.17 + (-36.44 - south) * 0.31),
  });
  for (const sign of [-1, 1]) {
    collider(ctx, sign * 2.02, 0.9, -37.45, 0.22, 2, 2);
    for (let row = -6; row <= 6; row++) {
      const edge = Math.sqrt(3.09 ** 2 - (row * 0.42) ** 2);
      collider(ctx, sign * (edge + 0.42), 0.85, -28.8 + row * 0.42, 0.84, 2, 0.44, 'island_rim');
    }
  }
  const altar = river.at(0, 0, -28.8);
  altar.turned(0, 0, 0, [[3.34, -0.16], [3.07, 0.18], [2.64, 0.18], [2.43, 0.29], [2.3, 0.396], [0, 0.396]], stone, 'paving', 24);
  for (let index = 0; index < 22; index++) {
    const ring = altar.at(0, 0, 0, index * tau / 22);
    ring.slab(0, 0.101, 2.867, 0.808, 0.241, 0.57, index % 2 ? '#827260' : ochre, 'rock', 0.055);
  }
  for (const radius of [1.06, 1.28, 1.96, 2.18]) altar.ring(0, 0.402, 0, radius, 0.02, '#987450', 'metal', 48).rotation.x = Math.PI / 2;
  for (const [east, south, size] of [[-1.53, 1.26, 2.13], [-2.08, -1.03, 2.77], [0.98, -1.93, 3.47], [2.09, -0.84, 2.69], [1.48, 1.23, 1.92]]) {
    const idol = phurba(altar, east, 0.35, south, size);
    idol.rotation.z = size > 3 ? 0.055 : -0.16 * east;
    idol.rotation.x = south * (size > 3 ? 0.045 : 0.094);
    fitCollider(ctx, idol, 'island_phurba');
  }
  fitCollider(ctx, altar.cord([[-1.82, 1.57, 1.4], [-2.36, 1.14, 0], [-2.52, 1.71, -1.17]], 0.023, '#A58D6F'));
  altar.cord([[-2.52, 1.71, -1.17], [-0.97, 2.57, -1.72], [0.86, 2.66, -2.13]], 0.023, '#A58D6F');
  fitCollider(ctx, altar.cord([[0.86, 2.66, -2.13], [1.5, 1.47, -1.39], [2.47, 1.65, -0.94]], 0.02, red));
  fitCollider(ctx, altar.cord([[2.47, 1.65, -0.94], [2.49, 1.06, 0.52], [1.71, 1.31, 1.34]], 0.02, red));
  buildWorldButterLamp(altar, globals, -0.84, 0.41, 0.36, 1.17);
  collider(ctx, -0.84, 0.65, -28.44, 0.47, 0.5, 0.47);
  fitCollider(ctx, bowl(altar, 0.94, 0.41, 0.65));
  fitCollider(ctx, vessel(altar, 1.38, 0.41, 0.43, 0.49));
  for (const south of [-21.88, -33.77]) {
    for (const sign of [-1, 1]) buildPrayerFlagString(river, globals, [sign * 6.47, 4.71, south], [0, 5.61, south + 1.45], 12, 0.54);
    river.cord([[0, 5.61, south + 1.45], [0.041, 6.5, south + 1.45], [0.13, 8.29, south + 1.43]], 0.023, walnut);
  }
  for (let step = 0; step < 4; step++) {
    river.slab(0, step * 0.054, -36.84 - step * 0.42, 3.94, 0.29 + step * 0.098, 0.51, stone, 'rock', 0.043);
  }
  return river.bake(globals);
}

/**
 * 第一幕：《坠入枯井》—— 底层干尸洞 + 镇魔密室（符咒扩展）+ 1.15m 矮门死斗 + 镇水暗河鲁神之眼
 * 完整融合主包与符咒扩展包：
 * - 入口石台拾取【黄铜酥油灯】
 * - 东侧【底层镇魔密室】(04_环境概念)：满墙符咒、红绳铜铃、拾取【驱邪咒条 ×3】【降魔咒轮 ×1】【松瓦护身咒包】
 * - 临界缺氧 (<45%) 描摹矮门侧石壁【伏藏种子字 TAL-01】→ 解锁【金刚橛缠咒结界阵 TAL-06】！
 * - 1.15m 藏式矮门 → 干尸洞枯井（6具跪拜干尸 + 数百尊擦擦泥塑）→ 拔出第1枚【青铜金刚橛】唤醒【起尸】！
 * - 矮门博弈：按 C 钻回矮门将僵直起尸卡在门外 → 可按 T 贴【驱邪咒条 TAL-02】顶住 18 秒，或按 E 钉入【金刚橛】（若先描摹咒轮则展开 5 米金线结界！）
 * - 拉动暗河闸门，并可抉择折返起尸面前亲手拔回金刚橛！
 * - 穿越【镇水暗河】：观察水面发光松石【鲁神眼纹】闭眼过桥、睁眼静止屏息（或按 K 钉入【降魔咒轮 TAL-03】永久锁死鲁眼！）→ 拾取第2枚金刚橛与录音笔 02 → 登石梯入第二幕红庙！
 */
export function createAct1CaveAndRiver(globals: GlobalShaderUniforms): ActModule {
  let root = new Scenery();
  let ctx!: LevelContext;

  // Dynamic elements
  let rolangs!: ReturnType<typeof buildStandingRolangs>;
  let rolangsState: 'dormant' | 'chasing' | 'pinned' = 'dormant';
  let rolangsPos = new THREE.Vector3(-2.6, 0, -10.5);
  const solids: AABBCollider[] = [];
  const pursue = createPursuit(solids, 0.42, -3.95, 3.95, -16.2, -3.58);
  const doorway = new THREE.Vector3(-0.97, 0, -3.72);
  let moveRolangs!: ReturnType<typeof movingBody>;
  let doorWardedTimer = 0; // TAL-02 Dharani strip active holdback timer (18s)
  let wardStripMesh!: THREE.Mesh;
  let wardStripMat!: THREE.ShaderMaterial;
  let doorMantraTraced = false;
  let doorMantraMat!: THREE.ShaderMaterial;
  let phurbaPinnedInDoor = false;
  let phurbaDoorMesh!: Scenery;
  let goldArrayMat!: THREE.ShaderMaterial;
  let goldArrayTimer = 0;
  let riverGateOpen = false;
  let grotto!: Scenery;
  let riverGateMesh!: THREE.Group;
  let riverGateCol: AABBCollider | undefined;

  // Dark River Lu Spirit Eye cycle
  let luWaterMat!: THREE.ShaderMaterial;
  let luEyeTimer = 0;
  let luEyeOpen = 0; // 0..1
  let luSealed = false;
  let khorloAltarMesh!: THREE.Mesh;
  let riverViolationAccum = 0;
  let gotPhurba2 = false;
  let enteredWellChamber = false;
  let enteredRiver = false;
  let lastDoorHitSound = 0;

  return {
    id: 1,
    name: '第一幕 · 坠入枯井',
    subtitle: '底层干尸洞 · 镇魔密室 · 镇水暗河',

    build(context: LevelContext) {
      ctx = collectSolids(context, solids);
      root = new Scenery();
      ctx.scene.add(root);

      rolangsState = 'dormant';
      rolangsPos.set(-2.6, 0, -10.5);
      doorWardedTimer = 0;
      doorMantraTraced = false;
      phurbaPinnedInDoor = false;
      goldArrayTimer = 0;
      riverGateOpen = false;
      luEyeTimer = 0;
      luEyeOpen = 0;
      luSealed = false;
      riverViolationAccum = 0;
      gotPhurba2 = false;
      enteredWellChamber = false;
      enteredRiver = false;

      // Dramatic Subterranean Cavern Chiaroscuro (Matches 02_底层_干尸洞 & 04_镇水暗河!)
      lightRig(root, globals, [0, 2, -9.8], 0);
      globals.uKeyLightDir.value.set(0.46, 0.85, -0.39).normalize();
      globals.uKeyLightColor.value.set('#D3CEC6');
      globals.uKeyLightIntensity.value = 0.185;
      globals.uAmbientColor.value.set('#191820');
      globals.uShadowTint.value.set(PALETTE.smokedCharcoal);
      globals.uFogColor.value.set('#141216');
      globals.uFogDensity.value = 0.036;
      globals.uDaylightMode.value = 0.0;
      globals.uCeilingShadowY.value = 5.32;
      globals.uCeilingShadowStrength.value = 0.7;
      setShrineLights(globals, [
        { pos: [-2.2, 1.5, 3.2], color: '#FFCB66', intensity: 1.9, radius: 7.5 },    // Entry Butter Lamp Ledge
        { pos: [8.6, 1.6, 3.2], color: '#FFC65C', intensity: 2.0, radius: 8.0 },     // Demon-Subduing Chamber Altar
        { pos: [0, 3.43, -9.8], color: '#FFF1D7', intensity: 2.63, radius: 9.1 },
        { pos: [1.78, 1.5, -1.24], color: '#FFD58B', intensity: 1.72, radius: 5.8 },
      ]);
      ctx.scene.background = new THREE.Color('#131115');

      ctx.setEnvironmentAudio('DryCave');
      ctx.setPlayerPosition(0, 0, 5.2, 0);
      const sleeper = dryCavern(root, ctx, globals);
      sealedChamber(root, ctx, globals);
      grotto = riverGrotto(root, ctx, globals);

      // Pickup Brass Butter Lamp on entry stone ledge
      const lampProp = buildWorldButterLamp(root, globals, -2.5, 0.9, 3.2);
      if (ctx.inventory.hasLamp) lampProp.visible = false;
      ctx.addInteractable({
        id: 'act1_lamp',
        mesh: lampProp,
        label: '拾取【黄铜酥油灯】（按 L 开关照明）',
        range: 3.0,
        enabled: !ctx.inventory.hasLamp,
        onInteract: () => {
          ctx.inventory.hasLamp = true;
          ctx.inventory.lampLit = true;
          lampProp.visible = false;
          ctx.removeInteractable('act1_lamp');
          ctx.playSound('pickup');
          ctx.setObjective('先探查东侧【镇魔密室】收集符咒与松瓦护身包，或按 C 弯腰钻过前方 1.15m 藏式矮门');
        },
      });

      // Wall-plastered REAL Concept Art Dharani strips reacting dynamically to <20% Avidya corruption shader!
      const stripTex = loadArtTexture('tal_strip');
      const strips = Array.from({ length: 8 }, (_, index) =>
        new THREE.PlaneGeometry(0.42, 0.78, 2, 5).rotateZ(((index % 3) - 1) * 0.14)
          .translate(0.4 + index * 0.72, 1.2 + (index % 3) * 0.65, 0));
      const wallPapers = new THREE.Mesh(mergeGeometries(strips), createTalismanMaterial(globals, stripTex));
      wallPapers.rotation.y = -Math.PI / 2;
      wallPapers.position.x = 9.88;
      root.add(wallPapers);

      // Demon-Subduing Chamber Stone Altar with REAL Concept Art Khorlo Wheel, Dharani Strips & Sungwa Amulet!
      buildWorldButterLamp(root, globals, 8.8, 0.96, 3.8);

      const khorloDisplay = new THREE.Mesh(
        new THREE.PlaneGeometry(1.25, 1.25),
        createTalismanMaterial(globals, loadArtTexture('tal_khorlo'))
      );
      khorloDisplay.position.set(9.45, 1.72, 3.0);
      khorloDisplay.rotation.y = -Math.PI / 2;
      root.add(khorloDisplay);

      const talismanBundle = new THREE.Mesh(
        new THREE.PlaneGeometry(0.68, 0.54),
        createTalismanMaterial(globals, loadArtTexture('tal_sungwa'))
      );
      talismanBundle.position.set(8.55, 1.26, 2.35);
      talismanBundle.rotation.y = -Math.PI / 2;
      root.add(talismanBundle);

      ctx.addInteractable({
        id: 'act1_chamber_talismans',
        mesh: talismanBundle,
        label: '收集【驱邪咒条 ×3】【降魔咒轮 ×1】【松瓦护身咒包】',
        range: 3.4,
        enabled: true,
        onInteract: () => {
          ctx.inventory.dharaniStrips += 3;
          ctx.inventory.khorloSeals += 1;
          ctx.inventory.hasSungwa = true;
          ctx.inventory.sungwaBurned = false;
          talismanBundle.visible = false;
          khorloDisplay.visible = false;
          ctx.removeInteractable('act1_chamber_talismans');
          ctx.playSound('pickup');
          ctx.sayLine('VO_LIN_ENV_MANTRA_CHAMBER');
          ctx.setObjective('返回入口通道：可按住 Space 屏息进入临界缺氧，描摹矮门旁石壁【伏藏咒轮】，再弯腰钻入干尸洞');
        },
      });

      // === 1.15m TIBETAN LOW DOOR (z = -2.6, between Entry and Well Chamber) ===
      const lowDoor = buildTibetanLowDoor(root, ctx, globals, 0, 0, -2.6, 'X', 9.8, 3.8);

      // TAL-01 Glowing Terma Mantra Wheel etched next to the Low Door! (Reveals at O2 < 45%)
      doorMantraMat = createMantraRevealMaterial(globals, getMantraWheelTexture('MANTRA_HUM'));
      const doorMantraPlane = new THREE.Mesh(new THREE.PlaneGeometry(1.45, 1.45), doorMantraMat);
      doorMantraPlane.position.set(-1.65, 1.48, -2.34);
      root.add(doorMantraPlane);

      ctx.addInteractable({
        id: 'act1_trace_door_mantra',
        mesh: doorMantraPlane,
        label: '描摹石壁【镇门伏藏咒轮】',
        range: 3.0,
        enabled: true,
        getPrompt: () => {
          if (doorMantraTraced) return null;
          if (ctx.physiology.bloodOxygen > 46) return '石壁有隐约刻痕（需按住 Space 屏息将血氧压至临界 45% 以下显影）';
          return '按 E 蘸朱砂描摹【镇门种子字】（完成后钉入金刚橛将展开 5 米结界！）';
        },
        onInteract: () => {
          if (doorMantraTraced) return;
          if (ctx.physiology.bloodOxygen > 46) {
            ctx.sayLine('VO_GHA_ECHO_01');
            return;
          }
          ctx.startMantraTracing('MANTRA_HUM', () => {
            doorMantraTraced = true;
            doorMantraMat.uniforms.uActivated.value = 1.0;
            ctx.unlockMantra('MANTRA_HUM');
            ctx.removeInteractable('act1_trace_door_mantra');
            ctx.setObjective('镇门咒轮已激活！按 C 弯腰钻过 1.15m 矮门，拔出枯井边第一枚【青铜金刚橛】');
          });
        },
      });

      // TAL-02 Dharani Warding Strip mesh attached to Low Door lintel (hidden until slapped on)
      wardStripMat = createTalismanMaterial(globals, stripTex);
      wardStripMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.88), wardStripMat);
      wardStripMesh.position.set(0, 0.85, -2.013);
      wardStripMesh.visible = false;
      root.add(wardStripMesh);

      // Pinned Phurba mesh on Low Door mortise + TAL-06 5-meter Black-Thangka Gold Array ring!
      phurbaDoorMesh = phurba(root, 0, 1.25, -2.15, 0.55).bake(globals);
      phurbaDoorMesh.rotation.x = Math.PI / 2;
      phurbaDoorMesh.visible = false;

      goldArrayMat = createGoldArrayMaterial(globals);
      const goldArrayRing = new THREE.Mesh(new THREE.PlaneGeometry(10, 10), goldArrayMat);
      goldArrayRing.rotation.x = -Math.PI / 2;
      goldArrayRing.position.set(0, 0.04, -2.6);
      goldArrayRing.userData.skipNormalPass = true;
      root.add(goldArrayRing);

      // Interactable on Low Door Mortise: Pin / Pull Phurba OR Slap Dharani Strip!
      ctx.addInteractable({
        id: 'act1_door_mortise',
        mesh: lowDoor.socketMesh,
        getWorldPos: () => new THREE.Vector3(0, 1.29, -2.28),
        label: '矮门阵眼',
        range: 3.1,
        enabled: true,
        getPrompt: () => {
          if (phurbaPinnedInDoor) return '按 E 冒险拔回【青铜金刚橛】（门外起尸将立刻苏醒！）';
          if (ctx.inventory.phurbaHeld > 0) {
            return doorMantraTraced
              ? '按 E 钉入【青铜金刚橛】激活 5 米金线结界阵（或按 T 贴驱邪咒条）'
              : '按 E 将【青铜金刚橛】钉入矮门阵眼定格起尸（或按 T 贴驱邪咒条）';
          }
          if (ctx.inventory.dharaniStrips > 0 && doorWardedTimer <= 0) {
            return '按 T 拍附【驱邪镇煞咒条】封锁矮门 18 秒';
          }
          return null;
        },
        onInteract: () => {
          if (phurbaPinnedInDoor) {
            // Cruel dilemma: pulling the Phurba wakes the Ro-langs!
            phurbaPinnedInDoor = false;
            phurbaDoorMesh.visible = false;
            goldArrayTimer = 0;
            goldArrayMat.uniforms.uActive.value = 0;
            ctx.inventory.phurbaHeld += 1;
            ctx.playSound('phurba_pull');
            ctx.sayLine('VO_LIN_ITEM_PHURBA_PULL');
            if (rolangsState === 'pinned') {
              rolangsState = 'chasing';
              ctx.playSound('rolangs_rise', 0.9);
            }
          } else if (ctx.inventory.phurbaHeld > 0) {
            phurbaPinnedInDoor = true;
            phurbaDoorMesh.visible = true;
            ctx.inventory.phurbaHeld -= 1;
            ctx.playSound('phurba_pin');
            if (rolangsState === 'chasing') rolangsState = 'pinned';
            if (doorMantraTraced) {
              // TAL-06 Resonance Array Upgrade!
              goldArrayTimer = 30.0;
              goldArrayMat.uniforms.uActive.value = 1.0;
              ctx.playSound('mantra_activate', 1.0);
              ctx.sayLine('VO_LIN_ITEM_PHURBA_ARRAY');
            } else {
              ctx.sayLine('VO_LIN_ITEM_PHURBA_PIN');
            }
            ctx.setObjective('起尸已被镇伏！前往枯井北侧拉动【暗河石闸】（离开前别忘了考虑是否折返拔回金刚橛）');
          }
        },
      });

      // Talisman shortcut listener (T = slap Dharani strip on Low Door, K = nail Khorlo in Dark River)
      ctx.registerTalismanActionListener((kind) => {
        const p = ctx.getPlayerPosition();
        if (kind === 'strip') {
          if (ctx.inventory.dharaniStrips > 0 && Math.hypot(p.x, p.z + 2.6) < 4.2) {
            ctx.inventory.dharaniStrips -= 1;
            doorWardedTimer = 18.0;
            wardStripMesh.visible = true;
            wardStripMat.uniforms.uWardFlash.value = 1.0;
            ctx.playSound('talisman_ward_hit', 1.0);
            ctx.sayLine('VO_LIN_ITEM_STRIP_WARD');
            return true;
          }
        } else if (kind === 'khorlo') {
          if (ctx.inventory.khorloSeals > 0 && !luSealed && p.z < -17.5) {
            ctx.inventory.khorloSeals -= 1;
            luSealed = true;
            luWaterMat.uniforms.uSealed.value = 1.0;
            khorloAltarMesh.visible = true;
            ctx.playSound('phurba_pin', 1.0);
            ctx.playSound('mantra_activate', 0.9);
            ctx.setObjective('降魔咒轮已将【鲁神眼纹】永久镇死！安全穿过暗河木桥获取第二枚金刚橛');
            return true;
          }
        }
        return false;
      });

      // Field Note Fragment 1 at well rim
      const note1Mesh = fieldNote(root, globals, 0.85, 0.78, -8.75);
      ctx.addInteractable({
        id: 'act1_note1',
        mesh: note1Mesh,
        label: '阅读《顾怀安田野手记 · 残页一》',
        range: 2.8,
        enabled: true,
        onInteract: () => {
          ctx.unlockNote('NOTE_FIELD_1');
          ctx.showNote('NOTE_FIELD_1');
          ctx.sayLine('VO_LIN_ACT1_03');
        },
      });

      // Phurba #1 embedded in wellside stone — pulling wakes the Ro-langs!
      const phurba1Prop = root.at(0, 1.05, -11.05);
      phurba(phurba1Prop, 0, -0.327, 0, 0.68);
      phurba1Prop.orb(0, 0.219, 0, 0.072, 0.069, 0.072, gold, 'gilt');
      phurba1Prop.bake(globals);

      ctx.addInteractable({
        id: 'act1_phurba1',
        mesh: phurba1Prop,
        label: '拔出第一枚【青铜金刚橛】',
        range: 2.8,
        enabled: true,
        onInteract: () => {
          phurba1Prop.visible = false;
          ctx.removeInteractable('act1_phurba1');
          ctx.inventory.phurbaOwned = Math.max(ctx.inventory.phurbaOwned, 1);
          ctx.inventory.phurbaHeld += 1;
          ctx.setRightHandItem('phurba');
          ctx.playSound('phurba_pull', 1.0);
          ctx.playSound('rolangs_rise', 1.0);
          ctx.addScreenShake(0.22);

          // Ro-langs rises rigidly!
          rolangsState = 'chasing';
          sleeper.body.visible = false;
          sleeper.box.enabled = false;
          rolangs.group.visible = true;
          moveRolangs(rolangsPos);
          pursue.face(rolangs.group, ctx.getPlayerPosition(), 1.55, 2.13, 0.15);
          ctx.sayLine('VO_LIN_ACT1_04');
          ctx.setObjective('起尸苏醒！立刻按 C 弯腰钻回 1.15m 矮门！在门外按 T 贴【驱邪咒条】或按 E 钉入【金刚橛】定格它');
        },
      });

      // The awakening Ro-langs!
      rolangs = buildStandingRolangs(globals);
      rolangs.group.position.copy(rolangsPos);
      rolangs.group.visible = false;
      root.add(rolangs.group);
      moveRolangs = movingBody(context, rolangs.group, 0.36, 2.05, 'cave_rolangs');

      riverGateMesh = portal(root, ctx, globals, 0, 0, -17, 3, 3.2);
      riverGateCol = fitCollider(ctx, riverGateMesh, 'river_gate');

      const leverMesh = new THREE.Mesh(
        new THREE.CylinderGeometry(0.06, 0.08, 0.85, 8),
        createCelMaterial(globals, { color: PALETTE.gugeCinnabar, emissiveColor: PALETTE.butterGold, emissiveIntensity: 0.45, preserveColorInThangka: 1.0 })
      );
      leverMesh.position.set(2.2, 1.25, -16.5);
      leverMesh.rotation.x = 0.4;
      root.add(leverMesh);
      const handle = new Scenery();
      handle.turned(0, 0.318, 0, [[0.057, 0], [0.105, 0.026], [0.083, 0.083], [0.09, 0.12], [0, 0.15]], gold);
      handle.ring(0, 0.235, 0, 0.071, 0.013).rotation.x = Math.PI / 2;
      leverMesh.add(handle.bake(globals));
      root.rod([2.2, 1.25, -17.25], [2.2, 1.25, -16.5], 0.162, '#645548', 'metal', 0.134);
      root.ring(2.2, 1.25, -16.51, 0.141, 0.023);
      collider(ctx, 2.2, 1.25, -16.58, 0.35, 1.05, 0.71);

      ctx.addInteractable({
        id: 'act1_river_lever',
        mesh: leverMesh,
        label: '拉动【镇水暗河石闸】',
        range: 2.8,
        enabled: true,
        onInteract: () => {
          if (riverGateOpen) return;
          riverGateOpen = true;
          leverMesh.rotation.x = -0.5;
          ctx.removeInteractable('act1_river_lever');
          ctx.playSound('collapse', 0.65);
          ctx.addScreenShake(0.14);
          if (phurbaPinnedInDoor) {
            ctx.sayLine('VO_LIN_ACT1_06');
            ctx.setObjective('暗河石门已开！可折返拔回矮门上的【金刚橛】（起尸将苏醒），或直接向北深入镇水暗河');
          } else {
            ctx.setObjective('向北穿过石门，进入地底【镇水暗河与鲁神石窟】');
          }
        },
      });

      // Black-lacquer Dark River plane with Custom GLSL Lu Spirit Eye Shader!
      luWaterMat = createLuWaterMaterial(globals);
      const riverPlane = new THREE.Mesh(new THREE.PlaneGeometry(20, 22.1), luWaterMat);
      riverPlane.rotation.x = -Math.PI / 2;
      riverPlane.position.set(0, 0.06, -28.2);
      root.add(riverPlane);

      // Khorlo Seal slot on island (REAL Concept Art Khorlo Wheel when nailed!)
      khorloAltarMesh = new THREE.Mesh(
        new THREE.PlaneGeometry(1.75, 1.75),
        createTalismanMaterial(globals, loadArtTexture('tal_khorlo'))
      );
      khorloAltarMesh.rotation.x = -Math.PI / 2;
      khorloAltarMesh.position.set(0, 0.50, -28.8);
      khorloAltarMesh.visible = false;
      root.add(khorloAltarMesh);

      // Pickup Phurba #2 + Penicillin Vial + Tape 02 on Mandala Island!
      const phurba2 = root.at(0.61, 0.85, -28.8);
      phurba(phurba2, 0, -0.449, 0, 0.839);
      phurba2.slab(-0.19, -0.384, 0.44, 0.17, 0.083, 0.28, '#594C45', 'metal', 0.018);
      phurba2.orb(0, 0.204, 0, 0.082, 0.071, 0.082, PALETTE.glowTurquoise, 'gilt');
      phurba2.bake(globals);
      const relicBox = collider(ctx, 0.63, 0.82, -28.8, 0.22, 0.85, 0.23, 'island_relics');

      ctx.addInteractable({
        id: 'act1_island_relics',
        mesh: phurba2,
        label: '拔取【第二枚青铜金刚橛】并拾取【录音笔 02】',
        range: 3.2,
        enabled: true,
        onInteract: () => {
          if (gotPhurba2) return;
          gotPhurba2 = true;
          phurba2.visible = false;
          relicBox.enabled = false;
          ctx.removeInteractable('act1_island_relics');
          ctx.inventory.phurbaOwned = 2;
          ctx.inventory.phurbaHeld = Math.min(2, ctx.inventory.phurbaHeld + 1);
          ctx.playSound('pickup');
          ctx.unlockNote('NOTE_TAPE_02');
          ctx.saySequence(['VO_LIN_ACT1_10', 'VO_GHA_TAPE_02', 'VO_LIN_ACT1_11'], 0.4);
          ctx.setObjective('沿暗河尽头的石阶向上攀升，前往中层【红庙壁画殿】');
        },
      });

      // Exit portal door to Act 2 Red Temple (z = -37.2)
      const exitDoor = portal(root, ctx, globals, 0, 0.47, -38.22, 2.6, 3.4);
      ctx.addInteractable({
        id: 'act1_to_act2',
        mesh: exitDoor,
        getWorldPos: () => new THREE.Vector3(0, 2.2, -38.4),
        label: '踏上石梯，前往第二幕【中层 · 红庙壁画殿】',
        range: 3.8,
        enabled: true,
        onInteract: () => {
          ctx.transitionToAct(2, false);
        },
      });

      ctx.sayLine('VO_LIN_ACT1_01', 0.4);
      ctx.setObjective('拾取左侧石台燃着的【黄铜酥油灯】，探索东侧【镇魔密室】与前方 1.15m 藏式矮门');
      root.bake(globals);
    },

    update(dt: number, elapsed: number, _stepped12: number, stepped10: number) {
      const p = ctx.getPlayerPosition();
      grotto.visible = riverGateOpen || p.z < -16.6;
      const riverMix = THREE.MathUtils.smoothstep(-p.z, 14.5, 18.8);
      const onRiver = p.z < -11;
      const accent = globals.uShrineLightPos.value[3];
      if (onRiver !== (accent.z < -11)) {
        if (onRiver) accent.set(0, 2.81, -28.8);
        else accent.set(1.78, 1.5, -1.24);
        globals.uShrineLightCol.value[3].set(onRiver ? '#BDE3DC' : '#FFD58B');
        globals.uShrineLightInt.value[3] = onRiver ? 2.36 : 1.72;
        globals.uShrineLightRadius.value[3] = onRiver ? 8.1 : 5.8;
      }
      for (const [index, sign] of [[0, -1], [1, 1]]) {
        const pos = globals.uShrineLightPos.value[index];
        pos.set(index === 0 ? -2.2 : 8.6, 1.56, 3.2);
        const rear = THREE.MathUtils.smoothstep(-p.z, 24, 29);
        pos.x += (sign * (4.8 + rear * 0.4) - pos.x) * riverMix;
        pos.z -= (23.7 + 11.7 * rear) * riverMix;
        globals.uShrineLightInt.value[index] = (index === 0 ? 1.9 : 2) * Math.abs(riverMix * 2 - 1);
      }

      // Slide North Gate up smoothly when lever pulled
      if (riverGateOpen && riverGateCol && riverGateCol.minY < 2.9) {
        liftGate(riverGateMesh, riverGateCol, Math.min(2.9, riverGateCol.minY + dt * 1.4));
      }

      // First entry into Dry Well Chamber triggers narrative
      if (!enteredWellChamber && p.z < -3.6) {
        enteredWellChamber = true;
        ctx.sayLine('VO_LIN_ACT1_02');
      }

      // Switch ambience when entering Dark River cavern
      if (!enteredRiver && p.z < -17.8) {
        enteredRiver = true;
        ctx.setEnvironmentAudio('DarkRiver');
        globals.uFogColor.value.set(PALETTE.deepIndigo);
        ctx.scene.background = new THREE.Color(PALETTE.deepIndigo);
        ctx.sayLine('VO_LIN_ACT1_09');
        ctx.setObjective('鲁神暗河：松石眼纹睁亮时必须【原地静止 + 按住 Space 屏息】！（也可按 K 钉入降魔咒轮永久锁死）');
      }

      // Decay Dharani Strip ward timer (TAL-02: decays 2x faster if O2 < 20% Avidya corruption!)
      if (doorWardedTimer > 0) {
        const decayMult = ctx.physiology.bloodOxygen < 20 ? 2.0 : 1.0;
        doorWardedTimer = Math.max(0, doorWardedTimer - dt * decayMult);
        wardStripMat.uniforms.uWardFlash.value = Math.max(0, wardStripMat.uniforms.uWardFlash.value - dt * 1.8);
        if (doorWardedTimer <= 0) {
          wardStripMesh.visible = false;
        }
      }

      // TAL-06 5-meter Black-Thangka Gold Line Resonance Array timer
      if (goldArrayTimer > 0) {
        goldArrayTimer = Math.max(0, goldArrayTimer - dt);
        goldArrayMat.uniforms.uActive.value = Math.min(1, goldArrayTimer * 0.5);
        // Backfire under <20% Severe Avidya: drains O2 slightly until Phurba pulled!
        if (ctx.physiology.bloodOxygen < 20) {
          ctx.physiology.bloodOxygen = Math.max(8, ctx.physiology.bloodOxygen - dt * 1.5);
        }
      }

      // === RO-LANGS (起尸) RULE-BASED AI (10 FPS stepped motion + cannot bend under 1.15m door!) ===
      if (rolangsState === 'chasing') {
        const toPlayer = new THREE.Vector3(p.x - rolangsPos.x, 0, p.z - rolangsPos.z);
        const dist = toPlayer.length();

        // Check TAL-06 5-meter Gold Array freeze
        const distToDoor = Math.hypot(rolangsPos.x, rolangsPos.z + 2.6);
        const arrayFrozen = goldArrayTimer > 0 && distToDoor < 5.2;

        if (!arrayFrozen && dist > 0.4) {
          const atDoor = p.z > -3.58;
          pursue.advance(rolangsPos, atDoor ? doorway : p, 1.85 * dt);
          moveRolangs(rolangsPos);
          if (atDoor && distToDoor < 1.6) {
            if (elapsed - lastDoorHitSound > 1.85) {
              lastDoorHitSound = elapsed;
              if (doorWardedTimer > 0) {
                wardStripMat.uniforms.uWardFlash.value = 1.0;
                ctx.playSound('talisman_ward_hit', 1.0);
              } else {
                ctx.playSound('rolangs_door_hit', 1.0);
                ctx.addScreenShake(0.1);
                if (p.z > -2.2) ctx.sayLine('VO_LIN_ACT1_05');
              }
            }
          }

          // 10 FPS stepped limb & stride animation!
          rolangs.group.position.y = Math.abs(Math.sin(stepped10 * 5.5)) * 0.08;
          pursue.face(rolangs.group, p, 1.55, 2.13, 0.15);
          rolangs.leftLeg.rotation.x = Math.sin(stepped10 * 5.5) * 0.45;
          rolangs.rightLeg.rotation.x = -Math.sin(stepped10 * 5.5) * 0.45;
          rolangs.armsGroup.rotation.x = Math.sin(stepped10 * 4.0) * 0.14;
        }

        // Threat & lethal touch check (only on same side of low door)
        const sameSide = (p.z < -2.6 && rolangsPos.z < -2.6);
        if (sameSide && dist < 4.5) {
          ctx.physiology.avidyaThreat = Math.max(ctx.physiology.avidyaThreat, (1 - dist / 4.5) * 85);
        }
        if (sameSide && dist < 1.05 && !arrayFrozen) {
          const saved = ctx.triggerSungwaOrDie('被僵直起尸触碰同化——切记按 C 弯腰钻过 1.15m 藏式矮门，并用金刚橛或驱邪咒条镇伏！');
          if (saved) {
            // Push Ro-langs back after Sungwa burst
            rolangsPos.set(-3.2, 0, -11.5);
            moveRolangs(rolangsPos);
            pursue.face(rolangs.group, p, 1.55, 2.13, 0.15);
          }
        }
      }

      // === LU SPIRIT DARK RIVER RULE (z < -17.8) ===
      if (p.z < -17.8) {
        if (!luSealed) {
          luEyeTimer += dt;
          // 9-second rhythm: 5.5s closed safe -> 3.5s wide staring turquoise eyes!
          const phase = luEyeTimer % 9.0;
          const targetOpen = phase > 5.5 ? 1.0 : 0.0;
          luEyeOpen += (targetOpen - luEyeOpen) * Math.min(1, dt * 4.5);
          luWaterMat.uniforms.uEyeOpen.value = luEyeOpen;

          // Step off wooden bridge into black water OR move/breathe while Lu eyes are open!
          const onBridgeOrIsland =
            Math.abs(p.x) < 1.35 ||
            Math.hypot(p.x, p.z + 28.8) < 3.1 ||
            p.z < -36.5;

          if (!onBridgeOrIsland) {
            ctx.physiology.avidyaThreat = Math.min(100, ctx.physiology.avidyaThreat + dt * 55);
            ctx.physiology.bloodOxygen = Math.max(5, ctx.physiology.bloodOxygen - dt * 16);
          }

          if (luEyeOpen > 0.65 && p.z > -36.5) {
            const noisy = ctx.isPlayerMoving() || !ctx.physiology.isHoldingBreath;
            if (noisy) {
              riverViolationAccum += dt;
              ctx.physiology.avidyaThreat = Math.min(100, ctx.physiology.avidyaThreat + dt * 48);
              ctx.physiology.bloodOxygen = Math.max(5, ctx.physiology.bloodOxygen - dt * 11);
              if (riverViolationAccum > 2.4) {
                riverViolationAccum = 0;
                ctx.triggerSungwaOrDie('惊扰暗河鲁神之眼，遭水诅夺魄！——松石眼纹睁亮时务必停步并按住 Space 屏息，或按 K 钉入降魔咒轮。');
              }
            } else {
              riverViolationAccum = Math.max(0, riverViolationAccum - dt * 1.5);
            }
          } else {
            riverViolationAccum = Math.max(0, riverViolationAccum - dt * 2.0);
          }
        } else {
          luEyeOpen = Math.max(0, luEyeOpen - dt * 3);
          luWaterMat.uniforms.uEyeOpen.value = luEyeOpen;
        }
      }
    },

    dispose() {
      releaseLevel(root);
    },
  };
}
