import * as THREE from 'three';
import { GlobalShaderUniforms, createCelMaterial } from '../shaders/celMaterial';
import {
  createIllustratedSpriteMaterial,
  createLiveFlameMaterial,
  createSkyDomeMaterial,
} from '../shaders/talismanShaders';
import { ArtAssetKey, loadArtTexture } from '../textures/assetLibrary';
import { PALETTE } from '../data/palette';
import { AABBCollider, LevelContext } from '../data/types';

export function addSolidBox(
  parent: THREE.Object3D,
  ctx: LevelContext | null,
  globals: GlobalShaderUniforms,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  color: string = '#FFFFFF',
  opts: {
    texKey?: ArtAssetKey;
    timber?: boolean;
    textured?: boolean;
    repeat?: number;
    uvScale?: [number, number];
    preservePop?: number;
    noCollider?: boolean;
    colliderId?: string;
  } = {}
): { mesh: THREE.Mesh; collider?: AABBCollider } {
  let map: THREE.Texture | null = null;
  let uvScale = opts.uvScale;

  if (opts.texKey) {
    map = loadArtTexture(opts.texKey, 1, 1);
    if (!uvScale) {
      const span = Math.max(w, d);
      uvScale = [Math.max(1, Math.round(span / 3.2)), Math.max(1, Math.round(h / 3.2))];
    }
  } else if (opts.timber) {
    map = loadArtTexture('timber_painted', 1, 1);
    uvScale = uvScale ?? [1, 1];
  } else if (opts.textured !== false) {
    map = loadArtTexture('wall_ochre', 1, 1);
    if (!uvScale) {
      const span = Math.max(w, d);
      uvScale = [Math.max(1, Math.round(span / 3.6)), Math.max(1, Math.round(h / 3.4))];
    }
  }

  const tint = map && color === PALETTE.zadaOchre ? '#F2DFC6'
             : map && color === PALETTE.realgarEarth ? '#DFC29E'
             : map && color === PALETTE.deepEarth ? '#BA9776'
             : color;

  const mat = createCelMaterial(globals, {
    color: tint,
    map,
    uvScale,
    preserveColorInThangka: opts.preservePop ?? 0.0,
  });
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  mesh.position.set(x, y, z);
  parent.add(mesh);

  let collider: AABBCollider | undefined;
  if (ctx && !opts.noCollider) {
    collider = {
      id: opts.colliderId,
      minX: x - w / 2,
      maxX: x + w / 2,
      minY: y - h / 2,
      maxY: y + h / 2,
      minZ: z - d / 2,
      maxZ: z + d / 2,
      enabled: true,
    };
    ctx.addCollider(collider);
  }
  return { mesh, collider };
}

/**
 * 精致藏式彩绘木柱 + 莲花石础 + 斗拱雀替柱头 (参考 01_中层_红庙壁画殿.png)
 */
export function buildCarvedTibetanColumn(
  parent: THREE.Object3D,
  ctx: LevelContext | null,
  globals: GlobalShaderUniforms,
  x: number,
  baseY: number,
  z: number,
  height: number,
  radius = 0.42
): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, baseY, z);

  // Carved stone plinth
  const plinth = new THREE.Mesh(
    new THREE.BoxGeometry(radius * 2.5, 0.36, radius * 2.5),
    createCelMaterial(globals, { map: loadArtTexture('floor_flagstone'), color: '#CBB698', uvScale: [1, 1] })
  );
  plinth.position.y = 0.18;
  g.add(plinth);

  // Painted cinnabar/indigo/gold timber shaft
  const shaft = new THREE.Mesh(
    new THREE.BoxGeometry(radius * 1.9, height - 0.9, radius * 1.9),
    createCelMaterial(globals, {
      map: loadArtTexture('timber_painted'),
      color: '#FFFFFF',
      preserveColorInThangka: 0.92,
    })
  );
  shaft.position.y = 0.36 + (height - 0.9) / 2;
  g.add(shaft);

  // Tiered Tibetan corbel bracket capital (斗拱)
  const capMat = createCelMaterial(globals, {
    map: loadArtTexture('timber_painted'),
    color: '#FFE6C4',
    preserveColorInThangka: 1.0,
  });
  const cap1 = new THREE.Mesh(new THREE.BoxGeometry(radius * 2.8, 0.28, radius * 2.2), capMat);
  cap1.position.y = height - 0.42;
  const cap2 = new THREE.Mesh(new THREE.BoxGeometry(radius * 3.8, 0.28, radius * 2.4), capMat);
  cap2.position.y = height - 0.16;
  g.add(cap1, cap2);

  parent.add(g);
  if (ctx) {
    ctx.addCollider({
      minX: x - radius * 1.05,
      maxX: x + radius * 1.05,
      minY: baseY,
      maxY: baseY + height,
      minZ: z - radius * 1.05,
      maxZ: z + radius * 1.05,
      enabled: true,
    });
  }
  return g;
}

/**
 * 藏式密梁藻井木椽天花 (Exposed Wooden Rafters & Joists — Matches 01_TA & 01_红庙)
 */
export function buildCofferedCeiling(
  parent: THREE.Object3D,
  globals: GlobalShaderUniforms,
  cx: number,
  y: number,
  cz: number,
  width: number,
  depth: number,
  beamCount = 6
): void {
  const beamMat = createCelMaterial(globals, {
    map: loadArtTexture('timber_painted'),
    color: '#9F7C5D',
    uvScale: [2, 1],
    preserveColorInThangka: 0.35,
  });
  for (let i = 0; i < beamCount; i++) {
    const t = beamCount > 1 ? i / (beamCount - 1) - 0.5 : 0;
    const beam = new THREE.Mesh(new THREE.BoxGeometry(width, 0.32, 0.34), beamMat);
    beam.position.set(cx, y - 0.16, cz + t * (depth - 1.2));
    parent.add(beam);
  }
}

/**
 * 1.15m 藏式雕刻矮门 + 朱红雀替斗拱门楣 (ENV-02 — 还原 02_底层_干尸洞与藏式矮门.png)
 */
export function buildTibetanLowDoor(
  parent: THREE.Object3D,
  ctx: LevelContext,
  globals: GlobalShaderUniforms,
  cx: number,
  cy: number,
  cz: number,
  wallAxis: 'X' | 'Z',
  wallSpan: number,
  wallHeight: number
): {
  doorGroup: THREE.Group;
  lintelPos: THREE.Vector3;
  socketMesh: THREE.Mesh;
} {
  const g = new THREE.Group();
  parent.add(g);

  const doorW = 1.32;
  const doorH = 1.15;
  const thick = 0.52;
  const sideW = Math.max(0.4, (wallSpan - doorW) / 2);

  const timberMat = createCelMaterial(globals, {
    map: loadArtTexture('timber_painted'),
    color: '#F2C6B0',
    preserveColorInThangka: 0.95,
  });
  const corbelMat = createCelMaterial(globals, {
    color: PALETTE.gugeCinnabar,
    emissiveColor: PALETTE.butterGold,
    emissiveIntensity: 0.08,
    preserveColorInThangka: 1.0,
  });

  if (wallAxis === 'X') {
    addSolidBox(g, ctx, globals, cx - doorW / 2 - sideW / 2, cy + wallHeight / 2, cz, sideW, wallHeight, thick, PALETTE.realgarEarth);
    addSolidBox(g, ctx, globals, cx + doorW / 2 + sideW / 2, cy + wallHeight / 2, cz, sideW, wallHeight, thick, PALETTE.realgarEarth);
    const upperH = wallHeight - doorH;
    const { collider } = addSolidBox(g, ctx, globals, cx, cy + doorH + upperH / 2, cz, doorW + 0.1, upperH, thick, PALETTE.realgarEarth);
    if (collider) collider.isLowDoorHeader = true;

    // Ornate double-tier cinnabar Tibetan lintel + side carved posts + corner brackets!
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(doorW + 0.72, 0.28, thick + 0.18), timberMat);
    lintel.position.set(cx, cy + doorH + 0.14, cz);
    const lintelTop = new THREE.Mesh(new THREE.BoxGeometry(doorW + 0.98, 0.18, thick + 0.26), corbelMat);
    lintelTop.position.set(cx, cy + doorH + 0.34, cz);
    const postL = new THREE.Mesh(new THREE.BoxGeometry(0.24, doorH + 0.1, thick + 0.14), timberMat);
    postL.position.set(cx - doorW / 2 - 0.12, cy + doorH / 2, cz);
    const postR = new THREE.Mesh(new THREE.BoxGeometry(0.24, doorH + 0.1, thick + 0.14), timberMat);
    postR.position.set(cx + doorW / 2 + 0.12, cy + doorH / 2, cz);
    // Decorative Tibetan corner corbels inside top corners
    const brL = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.16, thick + 0.16), corbelMat);
    brL.position.set(cx - doorW / 2 + 0.12, cy + doorH - 0.06, cz);
    const brR = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.16, thick + 0.16), corbelMat);
    brR.position.set(cx + doorW / 2 - 0.12, cy + doorH - 0.06, cz);
    g.add(lintel, lintelTop, postL, postR, brL, brR);
  } else {
    addSolidBox(g, ctx, globals, cx, cy + wallHeight / 2, cz - doorW / 2 - sideW / 2, thick, wallHeight, sideW, PALETTE.realgarEarth);
    addSolidBox(g, ctx, globals, cx, cy + wallHeight / 2, cz + doorW / 2 + sideW / 2, thick, wallHeight, sideW, PALETTE.realgarEarth);
    const upperH = wallHeight - doorH;
    const { collider } = addSolidBox(g, ctx, globals, cx, cy + doorH + upperH / 2, cz, thick, upperH, doorW + 0.1, PALETTE.realgarEarth);
    if (collider) collider.isLowDoorHeader = true;

    const lintel = new THREE.Mesh(new THREE.BoxGeometry(thick + 0.18, 0.28, doorW + 0.72), timberMat);
    lintel.position.set(cx, cy + doorH + 0.14, cz);
    const lintelTop = new THREE.Mesh(new THREE.BoxGeometry(thick + 0.26, 0.18, doorW + 0.98), corbelMat);
    lintelTop.position.set(cx, cy + doorH + 0.34, cz);
    const postL = new THREE.Mesh(new THREE.BoxGeometry(thick + 0.14, doorH + 0.1, 0.24), timberMat);
    postL.position.set(cx, cy + doorH / 2, cz - doorW / 2 - 0.12);
    const postR = new THREE.Mesh(new THREE.BoxGeometry(thick + 0.14, doorH + 0.1, 0.24), timberMat);
    postR.position.set(cx, cy + doorH / 2, cz + doorW / 2 + 0.12);
    g.add(lintel, lintelTop, postL, postR);
  }

  const socketMat = createCelMaterial(globals, {
    color: PALETTE.butterGold,
    emissiveColor: PALETTE.butterGold,
    emissiveIntensity: 0.45,
    specularBlob: 0.9,
    preserveColorInThangka: 1.0,
  });
  const socketMesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), socketMat);
  socketMesh.position.set(
    wallAxis === 'X' ? cx : cx + 0.32,
    cy + doorH + 0.14,
    wallAxis === 'X' ? cz + 0.32 : cz
  );
  g.add(socketMesh);

  return {
    doorGroup: g,
    lintelPos: new THREE.Vector3(cx, cy + doorH, cz),
    socketMesh,
  };
}

/**
 * 全景手绘天空穹顶 (Seamless Sky Dome — Zero normal outline!)
 */
export function buildSkyDome(
  parent: THREE.Object3D,
  globals: GlobalShaderUniforms,
  skyKey: 'sky_twilight' | 'sky_noon' | 'sky_apocalypse',
  spinSpeed = 0.0
): THREE.Mesh {
  const mat = createSkyDomeMaterial(globals, loadArtTexture(skyKey));
  mat.uniforms.uSpinSpeed.value = spinSpeed;
  const dome = new THREE.Mesh(new THREE.SphereGeometry(125, 32, 20), mat);
  dome.userData.skipNormalPass = true;
  parent.add(dome);
  return dome;
}

/**
 * 12 FPS 抽帧五色风马旗串
 */
export function buildPrayerFlagString(
  parent: THREE.Object3D,
  globals: GlobalShaderUniforms,
  p1: THREE.Vector3,
  p2: THREE.Vector3,
  count = 10,
  windStrength = 1.0
): void {
  const flagColors = ['#2A558C', '#E8DFCE', '#C83226', '#376B4E', '#E0A83B'];
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i <= count; i++) {
    const t = i / count;
    const v = new THREE.Vector3().lerpVectors(p1, p2, t);
    v.y -= Math.sin(t * Math.PI) * 0.32;
    pts.push(v);
  }
  const rope = new THREE.Line(
    new THREE.BufferGeometry().setFromPoints(pts),
    new THREE.LineBasicMaterial({ color: 0x2c221b })
  );
  parent.add(rope);

  const dir = new THREE.Vector3().subVectors(p2, p1);
  const angleY = Math.atan2(dir.x, dir.z) + Math.PI / 2;

  for (let i = 1; i < count; i++) {
    const pos = pts[i];
    const mat = createCelMaterial(globals, {
      color: flagColors[i % 5],
      windStrength,
      doubleSided: true,
      preserveColorInThangka: 0.85,
    });
    const flag = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 0.38, 2, 4), mat);
    flag.position.set(pos.x, pos.y - 0.19, pos.z);
    flag.rotation.y = angleY;
    parent.add(flag);
  }
}

/**
 * 藏式垂悬圆柱彩绸经幢 (Cylindrical Silk Temple Banners — 01_中层_红庙壁画殿.png)
 */
export function buildSilkTempleBanner(
  parent: THREE.Object3D,
  globals: GlobalShaderUniforms,
  x: number,
  topY: number,
  z: number
): void {
  const g = new THREE.Group();
  g.position.set(x, topY, z);
  const tierColors = [PALETTE.gugeCinnabar, PALETTE.oxidizedIndigo, PALETTE.butterGold, PALETTE.oxidizedTurquoise];
  for (let i = 0; i < 4; i++) {
    const cyl = new THREE.Mesh(
      new THREE.CylinderGeometry(0.32 - i * 0.02, 0.36 - i * 0.02, 0.42, 10, 1, true),
      createCelMaterial(globals, {
        color: tierColors[i],
        doubleSided: true,
        windStrength: 0.25,
        preserveColorInThangka: 0.95,
      })
    );
    cyl.position.y = -0.25 - i * 0.36;
    g.add(cyl);
  }
  parent.add(g);
}

/**
 * 红绳铜铃镇魔结界线 (04_环境概念_底层镇魔密室与矮门结界.png)
 */
export function buildRedBellCord(
  parent: THREE.Object3D,
  globals: GlobalShaderUniforms,
  p1: THREE.Vector3,
  p2: THREE.Vector3,
  bells = 4
): void {
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i <= 12; i++) {
    const t = i / 12;
    const v = new THREE.Vector3().lerpVectors(p1, p2, t);
    v.y -= Math.sin(t * Math.PI) * 0.24;
    pts.push(v);
  }
  const curve = new THREE.CatmullRomCurve3(pts);
  const cord = new THREE.Mesh(
    new THREE.TubeGeometry(curve, 14, 0.018, 6, false),
    createCelMaterial(globals, { color: PALETTE.gugeCinnabar, preserveColorInThangka: 1.0 })
  );
  parent.add(cord);

  const bellMat = createCelMaterial(globals, {
    color: PALETTE.butterGold,
    specularBlob: 0.9,
    preserveColorInThangka: 1.0,
  });
  for (let i = 1; i <= bells; i++) {
    const pos = curve.getPoint(i / (bells + 1));
    const bell = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.10, 8), bellMat);
    bell.position.set(pos.x, pos.y - 0.05, pos.z);
    parent.add(bell);
  }
}

/**
 * 雕塑感扎达土林锯齿岩柱 (Sculpted Zada Eroded Earth Forest Crag — NO flat boxes!)
 */
export function buildZadaCliffSpire(
  parent: THREE.Object3D,
  globals: GlobalShaderUniforms,
  x: number,
  baseY: number,
  z: number,
  radius: number,
  height: number,
  seed = 1
): void {
  const mat = createCelMaterial(globals, {
    map: loadArtTexture('zada_cliff'),
    color: '#F5E4C8',
    uvScale: [2, Math.max(2, Math.round(height / 4))],
  });
  const geo = new THREE.CylinderGeometry(radius * 0.42, radius * 1.12, height, 7, 4);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const vx = pos.getX(i);
    const vy = pos.getY(i);
    const vz = pos.getZ(i);
    const jag = 1.0 + Math.sin(vy * 0.8 + seed * 3.1 + Math.atan2(vz, vx) * 3.0) * 0.18;
    pos.setXYZ(i, vx * jag, vy, vz * jag);
  }
  geo.computeVertexNormals();
  const spire = new THREE.Mesh(geo, mat);
  spire.position.set(x, baseY + height / 2, z);
  spire.rotation.y = seed * 1.1;
  parent.add(spire);
}

/**
 * GPU InstancedMesh 骨白擦擦泥塑群
 */
export function buildTsaTsaCluster(
  parent: THREE.Object3D,
  globals: GlobalShaderUniforms,
  transforms: Array<{ pos: THREE.Vector3; rotY: number; scale?: number }>
): THREE.InstancedMesh {
  const geo = new THREE.ConeGeometry(0.075, 0.20, 6);
  const mat = createCelMaterial(globals, {
    color: PALETTE.boneWhite,
    preserveColorInThangka: 0.35,
  });
  const inst = new THREE.InstancedMesh(geo, mat, transforms.length);
  const dummy = new THREE.Object3D();
  transforms.forEach((tr, idx) => {
    dummy.position.copy(tr.pos);
    dummy.rotation.set(0, tr.rotY, 0);
    dummy.scale.setScalar(tr.scale ?? 1.0);
    dummy.updateMatrix();
    inst.setMatrixAt(idx, dummy.matrix);
  });
  inst.instanceMatrix.needsUpdate = true;
  parent.add(inst);
  return inst;
}

/**
 * 跪拜干尸 (Kneeling Ancient Dry Corpse)
 */
export function buildKneelingMummy(globals: GlobalShaderUniforms): THREE.Group {
  const g = new THREE.Group();
  const skinMat = createCelMaterial(globals, { color: '#9C7F60' });
  const robeMat = createCelMaterial(globals, { color: '#8A382B', preserveColorInThangka: 0.72 });
  const skullMat = createCelMaterial(globals, { color: '#DACAB0' });

  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.56, 0.34), robeMat);
  torso.position.set(0, 0.44, 0.12);
  torso.rotation.x = 0.68;
  g.add(torso);

  const head = new THREE.Mesh(new THREE.DodecahedronGeometry(0.15, 0), skullMat);
  head.position.set(0, 0.62, 0.42);
  g.add(head);

  const legs = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.22, 0.56), robeMat);
  legs.position.set(0, 0.12, -0.06);
  g.add(legs);

  for (const s of [-0.22, 0.22]) {
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.035, 0.56, 6), skinMat);
    arm.position.set(s, 0.24, 0.46);
    arm.rotation.x = 0.55;
    g.add(arm);
  }
  return g;
}

/**
 * 博物馆级手绘【僵直起尸 (Ro-langs)】(采用 Nano Banana 透明手绘立绘 + 10 FPS 阶梯僵步!)
 */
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

/**
 * 藏戏骷髅/蓝面具戏班干尸 (采用真实原版概念图高清面具 cutout + 古锦戏袍!)
 */
export function buildOperaTroupeMummy(
  globals: GlobalShaderUniforms,
  maskKind: 'skull' | 'wenba' | 'red' = 'skull',
  seated = false
): { group: THREE.Group; headPivot: THREE.Group } {
  const g = new THREE.Group();
  const robeMat = createCelMaterial(globals, {
    map: loadArtTexture('timber_painted'),
    color: maskKind === 'skull' ? '#B87854' : '#6A8CB5',
    preserveColorInThangka: 0.78,
  });

  const bodyH = seated ? 0.70 : 1.32;
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.30, bodyH, 8), robeMat);
  body.position.y = seated ? 0.46 : 0.74;
  g.add(body);

  const headPivot = new THREE.Group();
  headPivot.position.y = seated ? 0.98 : 1.62;

  const maskKey: ArtAssetKey =
    maskKind === 'skull' ? 'mask_skull' : maskKind === 'wenba' ? 'mask_wenba' : 'mask_red';
  const maskMat = createIllustratedSpriteMaterial(globals, loadArtTexture(maskKey), {
    warmBoost: 0.4,
    goldRim: 0.85,
  });
  const maskPlane = new THREE.Mesh(new THREE.PlaneGeometry(0.48, 0.56), maskMat);
  maskPlane.position.z = 0.16;
  headPivot.add(maskPlane);

  const cranium = new THREE.Mesh(
    new THREE.SphereGeometry(0.14, 8, 8),
    createCelMaterial(globals, { color: '#3B3028' })
  );
  headPivot.add(cranium);
  g.add(headPivot);

  return { group: g, headPivot };
}

/**
 * 执念导师顾怀安 (采用 Nano Banana 精绘立绘 sprite_gu_front.png + 可切换佩戴的真实裂纹红面具!)
 */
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

/**
 * 玛尼石堆掩体 (Act 4 绝壁防赞影掩体)
 */
export function buildManiCairn(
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
    color: '#EAE0CE',
    uvScale: [1, 1],
  });
  const redStoneMat = createCelMaterial(globals, {
    color: PALETTE.gugeCinnabar,
    preserveColorInThangka: 1.0,
  });

  const tiers = [
    { r: 0.98, h: 0.42, y: 0.21 },
    { r: 0.74, h: 0.38, y: 0.60 },
    { r: 0.52, h: 0.34, y: 0.96 },
    { r: 0.32, h: 0.28, y: 1.26 },
  ];
  tiers.forEach((t, idx) => {
    const m = new THREE.Mesh(
      new THREE.CylinderGeometry(t.r * 0.85, t.r, t.h, 7),
      idx === 2 ? redStoneMat : stoneMat
    );
    m.position.y = t.y;
    m.rotation.y = idx * 0.65;
    g.add(m);
  });

  const pole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.03, 0.04, 1.75, 6),
    createCelMaterial(globals, { color: '#5A3E28' })
  );
  pole.position.y = 1.95;
  g.add(pole);

  parent.add(g);
  ctx.addCollider({
    minX: x - 0.85,
    maxX: x + 0.85,
    minY: y,
    maxY: y + 1.5,
    minZ: z - 0.85,
    maxZ: z + 0.85,
    enabled: true,
  });
  return g;
}

/**
 * 场景内置黄铜酥油灯台（配 12 FPS 无硬框手绘暖金火苗 Shader）
 */
export function buildWorldButterLamp(
  parent: THREE.Object3D,
  globals: GlobalShaderUniforms,
  x: number,
  y: number,
  z: number
): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  const brass = createCelMaterial(globals, {
    color: PALETTE.butterGold,
    specularBlob: 0.95,
    preserveColorInThangka: 1.0,
  });
  const pts = [
    new THREE.Vector2(0.09, 0.0),
    new THREE.Vector2(0.04, 0.08),
    new THREE.Vector2(0.035, 0.14),
    new THREE.Vector2(0.14, 0.22),
    new THREE.Vector2(0.16, 0.27),
  ];
  const chalice = new THREE.Mesh(new THREE.LatheGeometry(pts, 12), brass);
  g.add(chalice);

  // Crossed billboard live 12 FPS glowing flames (skipNormalPass = true -> zero polygon outline!)
  const fMat = createLiveFlameMaterial(globals);
  const f1 = new THREE.Mesh(new THREE.PlaneGeometry(0.32, 0.44), fMat);
  f1.position.y = 0.42;
  f1.userData.skipNormalPass = true;
  const f2 = new THREE.Mesh(new THREE.PlaneGeometry(0.32, 0.44), fMat);
  f2.position.y = 0.42;
  f2.rotation.y = Math.PI / 2;
  f2.userData.skipNormalPass = true;
  g.add(f1, f2);

  parent.add(g);
  return g;
}
