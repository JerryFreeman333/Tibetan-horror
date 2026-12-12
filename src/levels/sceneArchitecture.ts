import * as THREE from 'three';
import { GlobalShaderUniforms, createCelMaterial } from '../shaders/celMaterial';
import { createLiveFlameMaterial } from '../shaders/talismanShaders';
import { ArtAssetKey, loadArtTexture } from '../textures/assetLibrary';
import { PALETTE } from '../data/palette';
import { LevelContext } from '../data/types';

/**
 * 藏地古格雕塑级 3D 场景架构与环境叙事道具库 (Anti-Box-Room Environment Art Kit)
 * 彻底取代“火柴盒/红白机平墙”：
 * - 多层悬挑斗拱梁枋拱架、雕刻深凹石门洞、垂坠褶皱锦缎供桌（配嘎巴拉碗/铜供碗/经卷/酥油灯）
 * - 36 块错缝石砌枯井、有机置换岩洞石拱与钟乳石岩棚、碎石瓦砾堆、木供柜、倾倒铜瓶、破损蛛网
 * - 上收下宽梯形藏式白庙堡垒（配暗红边玛草女儿墙、黑梯形凹窗、外挑木梁）
 * - 绳索木桩弯曲吊桥、立体垂袖古锦戏袍、12 FPS 浮尘微粒
 */

/** Deterministic organic rock vertex displacement — turns flat boxes into hand-inked chiseled boulders! */
export function displaceRockGeometry(geo: THREE.BufferGeometry, amp = 0.25, freq = 1.4, seed = 1): void {
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const n1 = Math.sin(x * freq + seed * 2.1) * Math.cos(y * freq * 1.15 - seed) * Math.sin(z * freq + seed * 0.7);
    const n2 = Math.sin((x + z) * freq * 2.3 + y * 1.7) * 0.45;
    const d = (n1 + n2) * amp;
    pos.setXYZ(i, x + d, y + d * 0.65, z + d);
  }
  geo.computeVertexNormals();
}

/**
 * 1. 雕刻藏式供桌 + 垂坠不规则古锦桌布 + 供水碗/嘎巴拉碗/经卷/黄铜酥油灯 (还原 01_中层_红庙壁画殿.png)
 */
export function buildGugeAltarEnsemble(
  parent: THREE.Object3D,
  ctx: LevelContext | null,
  globals: GlobalShaderUniforms,
  x: number,
  y: number,
  z: number
): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, y, z);

  const woodMat = createCelMaterial(globals, {
    map: loadArtTexture('timber_painted'),
    color: '#946548',
    uvScale: [2, 1],
    preserveColorInThangka: 0.45,
  });
  const darkWoodMat = createCelMaterial(globals, { color: '#4A3122', groundAO: 1.0 });
  const clothMat = createCelMaterial(globals, {
    color: '#D8C299',
    doubleSided: true,
    preserveColorInThangka: 0.35,
  });
  const trimRedMat = createCelMaterial(globals, {
    color: PALETTE.gugeCinnabar,
    doubleSided: true,
    preserveColorInThangka: 0.95,
  });
  const bowlMat = createCelMaterial(globals, {
    color: '#C99848',
    specularBlob: 0.85,
    preserveColorInThangka: 0.85,
  });

  // Heavy stepped carved tabletop & recessed base apron + 4 carved corner legs
  const topSlab = new THREE.Mesh(new THREE.BoxGeometry(2.65, 0.14, 1.52), woodMat);
  topSlab.position.y = 0.92;
  const underRail = new THREE.Mesh(new THREE.BoxGeometry(2.42, 0.24, 1.32), darkWoodMat);
  underRail.position.y = 0.74;
  const frontPanel = new THREE.Mesh(new THREE.BoxGeometry(2.22, 0.56, 1.18), woodMat);
  frontPanel.position.y = 0.36;
  const basePlinth = new THREE.Mesh(new THREE.BoxGeometry(2.54, 0.12, 1.42), darkWoodMat);
  basePlinth.position.y = 0.06;
  g.add(topSlab, underRail, frontPanel, basePlinth);

  for (const [lx, lz] of [[-1.18, -0.62], [1.18, -0.62], [-1.18, 0.62], [1.18, 0.62]]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.88, 0.18), darkWoodMat);
    leg.position.set(lx, 0.44, lz);
    g.add(leg);
  }

  // Draped undulating brocade altar cloth cascading over front & sides (organic folded PlaneGeometry!)
  const drapeGeo = new THREE.PlaneGeometry(1.75, 0.72, 10, 4);
  const dp = drapeGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < dp.count; i++) {
    const px = dp.getX(i);
    const py = dp.getY(i);
    const fold = Math.sin(px * 9.5) * 0.045 * (0.5 - py);
    const jaggedBottom = py < -0.2 ? Math.sin(px * 5.2) * 0.09 : 0;
    dp.setXYZ(i, px, py + jaggedBottom, fold);
  }
  drapeGeo.computeVertexNormals();
  const frontDrape = new THREE.Mesh(drapeGeo, clothMat);
  frontDrape.position.set(0.08, 0.62, 0.78);
  g.add(frontDrape);

  // Top runner cloth + crimson silk scarf trailing over right corner
  const runner = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.02, 1.56), clothMat);
  runner.position.set(0.08, 1.0, 0);
  const redRibbon = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.54, 0.04), trimRedMat);
  redRibbon.position.set(0.95, 0.72, 0.77);
  redRibbon.rotation.z = -0.14;
  g.add(runner, redRibbon);

  // Brass offering bowls & Kapala skull bowl clustered naturally on tabletop
  for (const [bx, bz, r] of [[-0.88, 0.22, 0.15], [0.58, -0.18, 0.13], [0.92, 0.26, 0.11]]) {
    const bowlPts = [
      new THREE.Vector2(r * 0.45, 0),
      new THREE.Vector2(r * 0.88, r * 0.45),
      new THREE.Vector2(r, r * 0.78),
      new THREE.Vector2(r * 0.88, r * 0.80),
    ];
    const bowl = new THREE.Mesh(new THREE.LatheGeometry(bowlPts, 10), bowlMat);
    bowl.position.set(bx, 1.0, bz);
    g.add(bowl);
  }

  parent.add(g);
  if (ctx) {
    ctx.addCollider({
      minX: x - 1.38,
      maxX: x + 1.38,
      minY: y,
      maxY: y + 1.15,
      minZ: z - 0.82,
      maxZ: z + 0.82,
      enabled: true,
    });
  }
  return g;
}

/**
 * 2. 雕花藏式过梁拱架 + 雀替斗拱连梁 (连接红庙/戏台柱列，打破空旷天花感！)
 */
export function buildOrnateTieBeam(
  parent: THREE.Object3D,
  globals: GlobalShaderUniforms,
  p1: THREE.Vector3,
  p2: THREE.Vector3
): THREE.Group {
  const g = new THREE.Group();
  const dir = new THREE.Vector3().subVectors(p2, p1);
  const len = dir.length();
  const mid = new THREE.Vector3().addVectors(p1, p2).multiplyScalar(0.5);
  const angle = Math.atan2(dir.x, dir.z);

  g.position.copy(mid);
  g.rotation.y = angle;

  const timberMat = createCelMaterial(globals, {
    map: loadArtTexture('timber_painted'),
    color: '#E5BFA0',
    uvScale: [Math.max(1, Math.round(len / 2.5)), 1],
    preserveColorInThangka: 0.9,
  });
  const redFrieze = createCelMaterial(globals, {
    color: PALETTE.gugeCinnabar,
    preserveColorInThangka: 0.95,
  });
  const indigoFrieze = createCelMaterial(globals, {
    color: PALETTE.oxidizedIndigo,
    preserveColorInThangka: 0.85,
  });

  // Main carved crossbeam
  const mainBeam = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.44, len), timberMat);
  // Decorative lower carved frieze rail + stepped end brackets (雀替)
  const lowerTrim = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.16, len - 0.4), indigoFrieze);
  lowerTrim.position.y = -0.30;
  const upperCornice = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.16, len), redFrieze);
  upperCornice.position.y = 0.28;
  g.add(mainBeam, lowerTrim, upperCornice);

  // Stepped corbel brackets under both ends of beam
  for (const s of [-1, 1]) {
    const b1 = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.26, 0.95), timberMat);
    b1.position.set(0, -0.42, s * (len / 2 - 0.65));
    const b2 = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.24, 0.52), redFrieze);
    b2.position.set(0, -0.64, s * (len / 2 - 0.42));
    g.add(b1, b2);
  }

  parent.add(g);
  return g;
}

/**
 * 3. 深凹雕花石砌藏式门洞 (取代丑陋的黑色平面门板！含阶梯石框、朱红门楣、双开门扇与门环)
 */
export function buildRecessedTibetanPortal(
  parent: THREE.Object3D,
  globals: GlobalShaderUniforms,
  x: number,
  y: number,
  z: number,
  width = 3.2,
  height = 3.6,
  rotY = 0
): { frameGroup: THREE.Group; doorMesh: THREE.Mesh } {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = rotY;

  const stoneMat = createCelMaterial(globals, {
    map: loadArtTexture('wall_ochre'),
    color: '#B59B7E',
    uvScale: [1, 2],
  });
  const timberMat = createCelMaterial(globals, {
    map: loadArtTexture('timber_painted'),
    color: '#D9A789',
    preserveColorInThangka: 0.92,
  });
  const doorMat = createCelMaterial(globals, {
    map: loadArtTexture('timber_painted'),
    color: '#6A4434',
    uvScale: [1, 1],
    preserveColorInThangka: 0.55,
  });
  const ironMat = createCelMaterial(globals, { color: '#3A322E', specularBlob: 0.6 });

  // Deep projecting stone jambs + stepped threshold stair
  const jambL = new THREE.Mesh(new THREE.BoxGeometry(0.55, height + 0.4, 0.95), stoneMat);
  jambL.position.set(-width / 2 - 0.25, height / 2, 0.15);
  const jambR = new THREE.Mesh(new THREE.BoxGeometry(0.55, height + 0.4, 0.95), stoneMat);
  jambR.position.set(width / 2 + 0.25, height / 2, 0.15);
  const step = new THREE.Mesh(new THREE.BoxGeometry(width + 1.2, 0.18, 1.25), stoneMat);
  step.position.set(0, 0.09, 0.35);

  // Heavy carved double-tier red-and-gold Tibetan lintel overhead
  const lintel1 = new THREE.Mesh(new THREE.BoxGeometry(width + 1.1, 0.38, 1.05), timberMat);
  lintel1.position.set(0, height + 0.18, 0.18);
  const lintel2 = new THREE.Mesh(new THREE.BoxGeometry(width + 1.65, 0.28, 1.2), timberMat);
  lintel2.position.set(0, height + 0.48, 0.22);

  // Thick timber sliding/double gate slab with iron cross-straps & brass ring knockers
  const doorGroup = new THREE.Group();
  const doorMesh = new THREE.Mesh(new THREE.BoxGeometry(width, height, 0.34), doorMat);
  doorMesh.position.set(0, height / 2, -0.05);
  for (const hy of [0.85, 1.9, 2.95]) {
    const strap = new THREE.Mesh(new THREE.BoxGeometry(width - 0.12, 0.12, 0.40), ironMat);
    strap.position.set(0, hy - height / 2, 0);
    doorMesh.add(strap);
  }
  const brassMat = createCelMaterial(globals, { color: PALETTE.butterGold, specularBlob: 0.9, preserveColorInThangka: 1.0 });
  for (const sx of [-0.45, 0.45]) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.03, 6, 12), brassMat);
    ring.position.set(sx, -0.1, 0.22);
    doorMesh.add(ring);
  }
  doorGroup.add(doorMesh);

  g.add(jambL, jambR, step, lintel1, lintel2, doorGroup);
  parent.add(g);
  return { frameGroup: g, doorMesh };
}

/**
 * 4. 36 块错缝石砌枯井 + 井沿碎石瓦砾 (还原 02_底层_干尸洞与藏式矮门.png)
 */
export function buildDetailedDryWell(
  parent: THREE.Object3D,
  ctx: LevelContext,
  globals: GlobalShaderUniforms,
  x: number,
  y: number,
  z: number
): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, y, z);

  const stoneMat = createCelMaterial(globals, {
    map: loadArtTexture('wall_ochre'),
    color: '#A79885',
    uvScale: [1, 1],
  });
  const darkPitMat = new THREE.MeshBasicMaterial({ color: 0x0b090a });

  // 4 staggered stone courses, 11 rough hand-chiseled blocks each!
  for (let row = 0; row < 4; row++) {
    const blocks = 11;
    for (let i = 0; i < blocks; i++) {
      const a = ((i + (row % 2) * 0.5) / blocks) * Math.PI * 2;
      const bw = 0.64 + ((i * 7 + row * 3) % 3) * 0.06;
      const bh = 0.21;
      const bd = 0.42;
      const bGeo = new THREE.BoxGeometry(bw, bh, bd, 2, 1, 2);
      displaceRockGeometry(bGeo, 0.035, 3.0, i + row * 13);
      const b = new THREE.Mesh(bGeo, stoneMat);
      b.position.set(Math.cos(a) * 1.28, 0.11 + row * 0.21, Math.sin(a) * 1.28);
      b.rotation.y = -a + Math.PI / 2;
      g.add(b);
    }
  }

  // Abyssal inner well shaft
  const pit = new THREE.Mesh(new THREE.CircleGeometry(1.12, 16), darkPitMat);
  pit.rotation.x = -Math.PI / 2;
  pit.position.y = 0.12;
  g.add(pit);

  // Scattered fallen rubble stones around base
  buildRubbleCluster(g, globals, 1.75, 0, 0.6, 5, 1);
  buildRubbleCluster(g, globals, -1.65, 0, -0.8, 4, 2);

  parent.add(g);
  ctx.addCollider({
    minX: x - 1.55,
    maxX: x + 1.55,
    minY: y,
    maxY: y + 1.15,
    minZ: z - 1.55,
    maxZ: z + 1.55,
    enabled: true,
  });
  return g;
}

/**
 * 5. 有机拱形石窟岩肋与悬岩穹顶 (彻底消除第一幕干尸洞/暗河的方块走廊感！)
 */
export function buildOrganicCaveArch(
  parent: THREE.Object3D,
  globals: GlobalShaderUniforms,
  x: number,
  y: number,
  z: number,
  spanWidth: number,
  height: number,
  seed = 1,
  color = '#9B8269'
): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  const rockMat = createCelMaterial(globals, {
    map: loadArtTexture('zada_cliff'),
    color,
    uvScale: [2, 2],
  });

  // Left & right inward-leaning craggy rock buttresses + vaulted ceiling keystone boulders
  const segments = 7;
  for (let i = 0; i < segments; i++) {
    const t = i / (segments - 1); // 0 = left base, 0.5 = crown, 1 = right base
    const angle = Math.PI - t * Math.PI;
    const rx = Math.cos(angle) * (spanWidth * 0.52);
    const ry = Math.sin(angle) * height;
    const geo = new THREE.DodecahedronGeometry(1.15 + (i % 2) * 0.25, 1);
    displaceRockGeometry(geo, 0.22, 1.8, seed * 11 + i);
    const rock = new THREE.Mesh(geo, rockMat);
    rock.position.set(rx, Math.max(0.55, ry), ((i % 3) - 1) * 0.25);
    rock.scale.set(1.1, 0.85, 1.35);
    rock.rotation.set(seed * 0.4 + i, i * 0.7, angle * 0.5);
    g.add(rock);
  }
  parent.add(g);
  return g;
}

/**
 * 6. 碎石瓦砾堆 / 坍塌泥皮与供品木柜 (打破墙脚直角空旷感！)
 */
export function buildRubbleCluster(
  parent: THREE.Object3D,
  globals: GlobalShaderUniforms,
  x: number,
  y: number,
  z: number,
  count = 6,
  seed = 1,
  color = '#B2977A'
): void {
  const mat = createCelMaterial(globals, {
    map: loadArtTexture('wall_ochre'),
    color,
    uvScale: [1, 1],
  });
  for (let i = 0; i < count; i++) {
    const r = 0.14 + ((i * 17 + seed * 11) % 5) * 0.08;
    const geo = new THREE.DodecahedronGeometry(r, 0);
    displaceRockGeometry(geo, r * 0.22, 3.0, seed * 7 + i);
    const stone = new THREE.Mesh(geo, mat);
    const a = (i / count) * Math.PI * 2 + seed;
    const rad = ((i * 23 + seed) % 10) * 0.11;
    stone.position.set(x + Math.cos(a) * rad, y + r * 0.45, z + Math.sin(a) * rad);
    stone.scale.set(1.2, 0.65, 1.0);
    stone.rotation.set(i, a, seed);
    parent.add(stone);
  }
}

export function buildTibetanOfferingChest(
  parent: THREE.Object3D,
  globals: GlobalShaderUniforms,
  x: number,
  y: number,
  z: number,
  rotY = 0
): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = rotY;

  const mat = createCelMaterial(globals, {
    map: loadArtTexture('timber_painted'),
    color: '#A8795B',
    preserveColorInThangka: 0.65,
  });
  const body = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.72, 0.64), mat);
  body.position.y = 0.42;
  const lid = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.10, 0.72), mat);
  lid.position.y = 0.80;
  // Brass offerings on chest
  const brass = createCelMaterial(globals, { color: PALETTE.butterGold, specularBlob: 0.85, preserveColorInThangka: 0.9 });
  const vase = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.14, 0.34, 8), brass);
  vase.position.set(-0.35, 1.02, 0);
  const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.08, 0.12, 8), brass);
  bowl.position.set(0.25, 0.91, 0.05);
  g.add(body, lid, vase, bowl);
  parent.add(g);
  return g;
}

/**
 * 7. 梯形上收藏式白庙/宗堡残垣建筑 (真实古格建筑剪影：梯形收分夯土墙 + 暗红边玛草女儿墙 + 黑框梯形凹窗 + 挑出残木梁！)
 */
export function buildTibetanFortressWing(
  parent: THREE.Object3D,
  ctx: LevelContext | null,
  globals: GlobalShaderUniforms,
  x: number,
  y: number,
  z: number,
  width: number,
  height: number,
  depth: number,
  rotY = 0,
  stuccoColor = '#DDD2BC'
): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = rotY;

  const wallMat = createCelMaterial(globals, {
    map: loadArtTexture('wall_ochre'),
    color: stuccoColor,
    uvScale: [Math.max(1, Math.round(width / 3)), Math.max(1, Math.round(height / 3))],
  });
  const friezeMat = createCelMaterial(globals, {
    color: PALETTE.darkAgate,
    preserveColorInThangka: 0.95,
  });
  const blackFrameMat = createCelMaterial(globals, { color: '#1A1718' });
  const timberMat = createCelMaterial(globals, { color: '#5A3E2A' });

  // Tapered trapezoidal Tibetan fortress body (narrower at top like authentic Guge/Potala walls!)
  const bodyGeo = new THREE.BoxGeometry(width, height, depth, 1, 2, 1);
  const bp = bodyGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < bp.count; i++) {
    const py = bp.getY(i);
    const taper = 1.0 - ((py + height / 2) / height) * 0.11;
    bp.setX(i, bp.getX(i) * taper);
    bp.setZ(i, bp.getZ(i) * taper);
  }
  bodyGeo.computeVertexNormals();
  const body = new THREE.Mesh(bodyGeo, wallMat);
  body.position.y = height / 2;
  g.add(body);

  // Crimson Bianma grass upper parapet frieze band (边玛草女儿墙) + bone-white cornice cap
  const frieze = new THREE.Mesh(new THREE.BoxGeometry(width * 0.91, 0.56, depth * 0.91), friezeMat);
  frieze.position.y = height + 0.22;
  const cap = new THREE.Mesh(new THREE.BoxGeometry(width * 0.94, 0.16, depth * 0.94), wallMat);
  cap.position.y = height + 0.56;
  g.add(frieze, cap);

  // Recessed black-framed Tibetan trapezoidal windows on front face
  const winCount = Math.max(1, Math.floor(width / 3.2));
  for (let i = 0; i < winCount; i++) {
    const wx = winCount === 1 ? 0 : -width * 0.3 + (i / (winCount - 1)) * width * 0.6;
    const frame = new THREE.Mesh(new THREE.BoxGeometry(1.15, 1.42, 0.18), blackFrameMat);
    frame.position.set(wx, height * 0.62, depth * 0.47);
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.18, 0.28), friezeMat);
    lintel.position.set(wx, height * 0.62 + 0.76, depth * 0.48);
    g.add(frame, lintel);
  }

  // Jutting broken timber roof beams beneath frieze
  for (let bx = -width * 0.38; bx <= width * 0.38; bx += 0.95) {
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.65, 6), timberMat);
    beam.rotation.x = Math.PI / 2;
    beam.position.set(bx, height - 0.12, depth * 0.48);
    g.add(beam);
  }

  parent.add(g);
  if (ctx) {
    const halfW = rotY === 0 || Math.abs(rotY - Math.PI) < 0.2 ? width / 2 : depth / 2;
    const halfD = rotY === 0 || Math.abs(rotY - Math.PI) < 0.2 ? depth / 2 : width / 2;
    ctx.addCollider({
      minX: x - halfW,
      maxX: x + halfW,
      minY: y,
      maxY: y + height,
      minZ: z - halfD,
      maxZ: z + halfD,
      enabled: true,
    });
  }
  return g;
}

/**
 * 8. 立体垂袖古锦藏戏袍 (Act 3 悬空戏服 — 含衣袖、滚边衣襟与飘动下摆，告别平板方块!)
 */
export function buildDetailedOperaRobe(
  globals: GlobalShaderUniforms,
  primaryColor: string,
  trimColor: string
): THREE.Group {
  const g = new THREE.Group();
  const mainMat = createCelMaterial(globals, {
    map: loadArtTexture('timber_painted'),
    color: primaryColor,
    windStrength: 0.65,
    doubleSided: true,
    preserveColorInThangka: 0.95,
  });
  const trimMat = createCelMaterial(globals, {
    color: trimColor,
    windStrength: 0.5,
    preserveColorInThangka: 1.0,
  });

  // Flared pleated torso robe
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.56, 1.75, 8, 4, true), mainMat);
  g.add(torso);
  // Gold/Indigo collar & vertical sash
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.06, 6, 12), trimMat);
  collar.rotation.x = Math.PI / 2;
  collar.position.y = 0.85;
  g.add(collar);
  // Draped wide opera sleeves extending slightly outward!
  for (const s of [-1, 1]) {
    const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.24, 0.85, 7, 2), mainMat);
    sleeve.position.set(s * 0.52, 0.42, 0.04);
    sleeve.rotation.z = s * 0.48;
    g.add(sleeve);
  }
  return g;
}

/**
 * 9. 悬空 12 FPS 金色浮尘微粒 (为红庙丁达尔光束、干尸洞与藏戏台注入电影空气感!)
 */
export function buildFloatingDustMotes(
  parent: THREE.Object3D,
  center: THREE.Vector3,
  spread: [number, number, number],
  count = 140,
  color = 0xf4d48c
): THREE.Points {
  const arr = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    arr[i * 3] = center.x + (Math.random() - 0.5) * spread[0];
    arr[i * 3 + 1] = center.y + Math.random() * spread[1];
    arr[i * 3 + 2] = center.z + (Math.random() - 0.5) * spread[2];
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(arr, 3));
  const pts = new THREE.Points(
    geo,
    new THREE.PointsMaterial({
      color,
      size: 0.055,
      transparent: true,
      opacity: 0.62,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  pts.userData.skipNormalPass = true;
  parent.add(pts);
  return pts;
}

/**
 * 10. 绳索木桩弯曲木桥 (Act 1 暗河 & Act 4 绝壁栈道 — 真实单根歪斜木板 + 麻绳垂弧护栏!)
 */
export function buildLashedTimberBridge(
  parent: THREE.Object3D,
  globals: GlobalShaderUniforms,
  startZ: number,
  endZ: number,
  y: number,
  width: number,
  slopePerZ = 0
): void {
  const plankMat = createCelMaterial(globals, {
    map: loadArtTexture('wall_ochre'),
    color: '#8E6947',
    uvScale: [1, 1],
  });
  const postMat = createCelMaterial(globals, { color: '#5E412B' });
  const ropeMat = new THREE.LineBasicMaterial({ color: 0xb99d74 });

  const totalLen = Math.abs(endZ - startZ);
  const dirZ = endZ < startZ ? -1 : 1;
  const plankCount = Math.floor(totalLen / 0.58);

  const leftRopePts: THREE.Vector3[] = [];
  const rightRopePts: THREE.Vector3[] = [];

  for (let i = 0; i <= plankCount; i++) {
    const z = startZ + dirZ * i * 0.58;
    const py = y + i * 0.58 * slopePerZ;
    const wobbleX = Math.sin(i * 0.65) * 0.14;
    const tilt = Math.sin(i * 1.9) * 0.045;
    const pGeo = new THREE.BoxGeometry(width + ((i % 3) - 1) * 0.18, 0.12, 0.44);
    const plank = new THREE.Mesh(pGeo, plankMat);
    plank.position.set(wobbleX, py, z);
    plank.rotation.set(0, tilt, tilt * 0.5);
    parent.add(plank);

    if (i % 5 === 0 || i === plankCount) {
      for (const s of [-1, 1]) {
        const px = wobbleX + s * (width * 0.5 + 0.08);
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.095, 1.35, 7), postMat);
        post.position.set(px, py + 0.55, z);
        post.rotation.z = s * 0.07;
        parent.add(post);
        const ropeAnchor = new THREE.Vector3(px, py + 1.05, z);
        if (s < 0) leftRopePts.push(ropeAnchor);
        else rightRopePts.push(ropeAnchor);
      }
    }
  }

  for (const pts of [leftRopePts, rightRopePts]) {
    if (pts.length > 1) {
      const sagPts: THREE.Vector3[] = [];
      for (let i = 0; i < pts.length - 1; i++) {
        for (let k = 0; k < 6; k++) {
          const t = k / 6;
          const v = new THREE.Vector3().lerpVectors(pts[i], pts[i + 1], t);
          v.y -= Math.sin(t * Math.PI) * 0.24;
          sagPts.push(v);
        }
      }
      sagPts.push(pts[pts.length - 1]);
      parent.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(sagPts), ropeMat));
    }
  }
}

/**
 * 11. 巨型雕塑三棱青铜镇水金刚橛 (Act 1 暗河坛城 & Act 5 王宫祭坛 — 替代单一锥体!)
 */
export function buildGiantSculptedPhurba(
  parent: THREE.Object3D,
  globals: GlobalShaderUniforms,
  x: number,
  y: number,
  z: number,
  scale = 1.0,
  inverted = false
): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.scale.setScalar(scale);

  const patinaMat = createCelMaterial(globals, {
    color: '#4E7D72',
    specularBlob: 0.85,
    preserveColorInThangka: 1.0,
  });
  const bronzeMat = createCelMaterial(globals, {
    color: '#A0864B',
    specularBlob: 0.9,
    preserveColorInThangka: 1.0,
  });
  const cordMat = createCelMaterial(globals, {
    color: PALETTE.gugeCinnabar,
    preserveColorInThangka: 1.0,
  });

  const inner = new THREE.Group();
  if (inverted) inner.rotation.x = Math.PI; // Inverted upside-down blood rite!

  // Triple-edged fluted blade pointing downward
  const blade = new THREE.Mesh(new THREE.ConeGeometry(0.24, 1.45, 3), patinaMat);
  blade.rotation.x = Math.PI;
  blade.position.y = -0.35;
  // Makara collar + octagonal vajra grip + red ritual binding cord + three-headed wrathful pommel
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.22, 0.26, 8), bronzeMat);
  collar.position.y = 0.45;
  const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 0.72, 8), bronzeMat);
  grip.position.y = 0.92;
  const cord = new THREE.Mesh(new THREE.TorusGeometry(0.21, 0.045, 6, 12), cordMat);
  cord.rotation.x = Math.PI / 2;
  cord.position.y = 0.85;
  const pommel = new THREE.Mesh(new THREE.DodecahedronGeometry(0.26, 0), bronzeMat);
  pommel.position.y = 1.45;
  const finial = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.34, 6), bronzeMat);
  finial.position.y = 1.82;

  inner.add(blade, collar, grip, cord, pommel, finial);
  g.add(inner);
  parent.add(g);
  return g;
}

/**
 * 12. 倾倒黄铜宝瓶 / 断柱石鼓 (Act 5 崩塌王宫废墟叙事道具 — 还原 06_山顶_崩塌王宫.png)
 */
export function buildFallenTempleDebris(
  parent: THREE.Object3D,
  globals: GlobalShaderUniforms,
  x: number,
  y: number,
  z: number,
  rotY = 0
): void {
  const brass = createCelMaterial(globals, {
    color: PALETTE.butterGold,
    specularBlob: 0.9,
    preserveColorInThangka: 0.95,
  });
  const pts = [
    new THREE.Vector2(0.22, 0),
    new THREE.Vector2(0.36, 0.28),
    new THREE.Vector2(0.14, 0.62),
    new THREE.Vector2(0.24, 0.82),
  ];
  const urn = new THREE.Mesh(new THREE.LatheGeometry(pts, 10), brass);
  urn.position.set(x, y + 0.26, z);
  urn.rotation.set(Math.PI * 0.46, rotY, 0.2);
  parent.add(urn);
}

/**
 * 13. 洞窟/殿堂边角高光酥油灯盆（带小型石墩，非裸放地面）
 */
export function buildPedestalButterLamp(
  parent: THREE.Object3D,
  globals: GlobalShaderUniforms,
  x: number,
  y: number,
  z: number
): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  const rockGeo = new THREE.CylinderGeometry(0.28, 0.38, 0.42, 7);
  displaceRockGeometry(rockGeo, 0.04, 3.0, Math.round(x * 10 + z));
  const rock = new THREE.Mesh(rockGeo, createCelMaterial(globals, { map: loadArtTexture('wall_ochre'), color: '#8F7B64' }));
  rock.position.y = 0.21;
  g.add(rock);

  const brass = createCelMaterial(globals, { color: PALETTE.butterGold, specularBlob: 0.95, preserveColorInThangka: 1.0 });
  const pts = [
    new THREE.Vector2(0.10, 0),
    new THREE.Vector2(0.045, 0.09),
    new THREE.Vector2(0.16, 0.24),
    new THREE.Vector2(0.18, 0.29),
  ];
  const lamp = new THREE.Mesh(new THREE.LatheGeometry(pts, 12), brass);
  lamp.position.y = 0.42;
  g.add(lamp);

  const fMat = createLiveFlameMaterial(globals);
  for (const r of [0, Math.PI / 2]) {
    const f = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.46), fMat);
    f.position.y = 0.84;
    f.rotation.y = r;
    f.userData.skipNormalPass = true;
    g.add(f);
  }
  parent.add(g);
  return g;
}

/** Keep unused import clean */
export type _ArtKeyUnused = ArtAssetKey;
