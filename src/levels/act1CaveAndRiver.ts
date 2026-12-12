import * as THREE from 'three'; import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'; import { ActModule, AABBCollider, LevelContext } from '../data/types';
import { GlobalShaderUniforms } from '../shaders/celMaterial'; import { createGoldArrayMaterial, createLuWaterMaterial, createMantraRevealMaterial, createTalismanMaterial } from '../shaders/talismanShaders';
import { getMantraWheelTexture, loadArtTexture } from '../textures/assetLibrary'; import { PALETTE } from '../data/palette'; import {
  bell, buildKneelingMummy, buildPrayerFlagString, buildRedBellCord, buildStandingRolangs, buildTibetanLowDoor,
  buildTsaTsaCluster, buildWorldButterLamp, collectSolids, createPursuit, movingBody, pedestalLamp, configureAct, interact } from './levelUtils';
import { Point, Scenery, bowl, bridge, buildDetailedDryWell, caveShell, cobweb, collider, fieldNote, fitCollider, gold, ivory, liftGate, ochre, offeringChest, paving, phurba, portal, randomAt, red, releaseLevel, rockFace, rubble,
  scroll, shaft, stone, surface, tau, timber, vessel, walnut, place } from './sceneArchitecture';
function mergeAndDispose(geos: THREE.BufferGeometry[]) { const m = mergeGeometries(geos); for (const g of geos) g.dispose(); return m; }
function sealedChamber(cave: Scenery, ctx: LevelContext, globals: GlobalShaderUniforms) {
  const ch = cave.at(7.34,0,3.03, -Math.PI / 2); caveShell(ch,3.12,-3.68,6.74,4.24,7, false, false, ctx,.82); rockFace(ch,0,-2.81,9.5,4.84,0,3); fitCollider(ctx, ch.rock(-2.91,.64,-2.56,.58,1.9,.62,74, ochre,1));
  fitCollider(ctx, ch.rock(2.77,.89,-2.48,.67,2.11,.71,77, stone,1)); cobweb(ch, [2.71,3.66,-2.69],-1.21,1.69,.28); place(collider, ctx, [10.12,1.9,3,.5,3.8,7.6], [7.4,1.9,-.32,5.8,3.8,.5], [7.4,1.9,6.38,5.8,3.8,.5],
    [8.9,1.3,3,1.56,2.6,2.64, 'chamber_altar']);
  const tb = cave.at(8.9,0,3, -Math.PI / 2); for (const s of [-1,1]) { tb.slabs([s * .914,.385,0,.51,.79,1.24, '#816B54', 'rock',.081], [s * .914,.086,0,.61,.172,1.36, ochre, 'rock',.048]); }
  tb.slabs([0,.835,0,2.62,.25,1.41, stone, 'rock',.052], [0,1.73,-.683,1.72,1.61,.16, walnut, 'wood',.035]);
  for (let p = -3; p <= 3; p++) tb.slab(p * .226,1.746,-.594,.22,1.48,.071, timber); tb.ring(0,1.72,-.528,.655,.032, '#A0794A', 'metal',20);
  for (let i = 0; i < 8; i++) { const a = i * tau / 8; tb.orb(.67 * Math.cos(a),1.72 + .67 * Math.sin(a),-.495,.041,.044,.042, '#433D39', 'metal',5); } tb.cord([[-.86,1.82,-.51], [0,1.69,-.502], [.84,1.73,-.51]],.021, red);
  tb.cord([[.11,2.52,-.55], [0,1.69,-.486], [-.06,.984,-.53]],.019, red);
  for (let i = 0; i < 24; i++) { const a = i * tau / 24, x = -.94 + Math.cos(a) * .18, z = .46 + Math.sin(a) * .39; tb.orb(x,.994 - Math.max(0, z - .68) * 1.76, Math.min(.734, z),.035,.035,.035, '#624330', 'wood',4); }
  const bk = tb.at(-.027,.975,.351,.14);
  for (const s of [-1,1]) {
    bk.slab(.189 * s,.009,0,.38,.041,.53, walnut); bk.part(surface(6,2, (a, u) => [a * .38 * s,.043 + Math.sin(a * Math.PI) * .061, (u - .5) * .47]), ivory, 'cloth');
    for (let l = 0; l < 6; l++) { const d = l * .062 - .16; bk.cord([[s * .069,.079, d], [s * .19,.109, d], [s * .32,.078, d]],.006, l % 3 === 0 ? red : walnut, 'plain',3); } }
  scroll(tb,.82,.975,.43,.12); const door = cave.at(7.14,0,.09); portal(door, ctx, globals,0,0,0,1.87,2.61); collider(ctx,7.14,1.31,.27,2.4,2.62,1.04, 'sealed_door');
  for (const s of [-1,1]) { for (const off of [0,.68]) door.cord([[-1.14,1.38 + s * .74,.58], [0,1.24 + off * .41,.35], [1.14,1.38 - s * (.74 - off),.58]],.031, red); bell(door, s * 1.06,1.27,.58); }
  const strip = createTalismanMaterial(globals, loadArtTexture('tal_strip')); strip.uniforms.uFlutter.value = .84; door.add(new THREE.Mesh(mergeAndDispose(Array.from({ length: 16 }, (_, i) =>
    new THREE.PlaneGeometry(.27,.654,1,2).rotateZ(.65 * (randomAt(i * 3) - .5)) .translate((randomAt(i + 13) - .5) * 1.67,.48 + randomAt(i) * 1.95,.053 + i * .005))), strip));
  for (const z of [.89,5.27]) {
    const pil = cave.at(4.93,0, z); for (let r = 0; r < 6; r++) pil.slab(0,.368 + r * .727,0,.89 + randomAt(r) * .11,.757,.9, r % 2 ? ochre : stone, 'rock',.122).rotation.y = .11 * Math.sin(r);
    for (const s of [-1,1]) {
      const knots: Point[] = [];
      for (let i = 0; i < 28; i++) {
        const k = i * (58 / 28), ang = k * tau / 18; const rad = .52 / Math.max(Math.abs(Math.cos(ang)), Math.abs(Math.sin(ang))); knots.push([Math.cos(ang) * rad,.65 + k * .037 * s + (s < 0 ? 2.19 : 0), Math.sin(ang) * rad]); }
      pil.cord(knots,.022, red, 'cloth',36); bell(pil,-.53,1.76 + s * .42, s * .34); }
    fitCollider(ctx, pil, 'chamber_pillar'); rubble(pil,0,0,0,6, z,1, ctx); }
  buildRedBellCord(cave, [4.8,3.17,.41], [9.8,3.03,5.8],6); buildRedBellCord(cave, [4.8,3.04,5.6], [9.8,3.11,.4],5); buildPrayerFlagString(cave, globals, [4.91,3.41,5.2], [9.8,3.24,1.1],11,.38); ch.bake(globals); }
function dryCavern(cave: Scenery, ctx: LevelContext, globals: GlobalShaderUniforms) {
  const en = cave.at(0,0,0);
  paving(en,0,-4,24,27.6, '#A89176', { opening: { center: -5.8, radius: 1.08 }, contacts: [[0,-9.8,2.24,2.24], [-2.5,3.2,1.35,1.39], [8.9,3,1.36,2.41], [4.93,.89,.95,.96], [4.93,5.27,.95,.96], [1.78,-1.58,.65,.65]], });
  caveShell(en,9.4,-3.28,9.24,4.93,1, true, false, ctx); rockFace(en,0,8.1,13,5.83, Math.PI); place(collider, ctx, [0,1.9,8.2,10,3.8,.5], [-3.9,1.9,2.8,.5,3.8,11.2]);
  for (const z of [-1.1,6.8]) collider(ctx,4.44,1.9, z,.5,3.8,3.2); for (let i = 0; i < 6; i++) { const z = 6.9 - 1.68 * i; fitCollider(ctx, en.rock(-4.43,.5, z,.83,1.28,1.21, i, '#7D654F',1)); rubble(en,-3.66,0, z,7, i,1, ctx); }
  collider(ctx,-2.5,.65,3.2,1.34,1.3,1.48); fitCollider(ctx, en.rock(-2.92,.36,3.2,1.04,.64,.94,3)); en.slab(-2.5,.783,3.2,1.32,.234,1.46, stone, 'rock',.067); bowl(en,-2.74,.9,3.69,.79);
  for (const s of [-1,1]) {
    for (let l = 0; l < 3; l++) { const ld = en.rock(s * (3.71 + .14 * l),.22 + 1.38 * l,-2.12,1.24,.91,.71, s * (l + 4), '#80684F',1); ld.rotation.z = s * (.27 + l * .12); if (l < 2) fitCollider(ctx, ld); }
    rubble(en, s * 3.16,0,-1.46,7,5 + s,1, ctx); }
  pedestalLamp(en, ctx, globals,1.78,0,-1.58); buildRedBellCord(en, [-3.86,3.76,-1.34], [3.92,3.37,-1.41],9); buildPrayerFlagString(en, globals, [-4.16,4.08,-1.18], [3.96,3.46,-1.92],16,.19);
  cobweb(en, [.72,1.17,-2.19],-.62,.68); cobweb(en, [-.69,1.17,-2.25],.51,.47); cobweb(en, [-4.14,3.13,-1.97],2.41,2.07,-.27); en.bake(globals); const cav = cave.at(0,0,0); caveShell(cav,-2.12,-17.79,10.12,5.81,2, false, false, ctx);
  for (const s of [-1,1]) {
    place(collider, ctx, [s * 4.57,1.9,-9.9,.5,3.8,14.4], [s * 5,1.9,-17.11,7,3.8,1.06]);
    rockFace(cav, s * 4.02,-16.95,4.98,6.51,0, s * 4); cobweb(cav, [s * 4.91,3.52,-6.12], -s * 1.87,2.11, s * .59); rubble(cav, s * 4.34,0,-6.28,9,5 + s,1, ctx); }
  cav.rock(0,5.61,-17,2.98,1.84,1.02,14, ochre,1); buildDetailedDryWell(cav, ctx); buildTsaTsaCluster(cav, globals); offeringChest(cav, ctx,3.76,-14.7, -Math.PI / 2);
  shaft(cav, globals, [.78,5.79,-10.68], [-.39,-.08,-9.73],.33,1.95, '#EEE8CD'); for (const [i, a] of [.27,1.023,2.169,4.12,5.55].entries())
    buildKneelingMummy(cav, ctx, Math.cos(a) * 2.89,-9.8 + Math.sin(a) * 2.89, -Math.PI / 2 - a, i);
  cav.bake(globals); const sleeper = buildKneelingMummy(cave, ctx,-2.6,-10.5,1.31,5); sleeper.body.bake(globals); return sleeper; }
function riverGrotto(cave: Scenery, ctx: LevelContext, globals: GlobalShaderUniforms) {
  const riv = cave.at(0,0,0);
  for (const s of [-1,1]) {
    collider(ctx, s * 8.5,2.2,-28,.6,4.4,22); rockFace(riv, s * 5.53,-17.23,8,8.4, Math.PI, s + 3);
    for (const z of [-20.5,-32.2]) {
      const x = s * (z < -25 ? 5.2 : 4.8); fitCollider(ctx, riv.rock(x + s * .74,-.19, z,1.89,.81,1.58, z, '#63584F',1)); fitCollider(ctx, riv.rock(x + s * 1.09,2.81, z - 1.69,1.41,4.82,1.81, z + 2, '#716454',1));
      riv.rock(x + s * .13,5.45, z - 1.92,2.21,1.79,2.24, z + s, '#7D6E5B',1); pedestalLamp(riv, ctx, globals, x,.37, z); const sl = riv.at(x + s * .37,2.74, z + .081, -s * .25);
      for (const r of [.275,.407]) sl.ring(0,0,0, r,.014, gold, 'gilt',16); for (let i = 0; i < 8; i++) sl.rod([0,0,0], [Math.cos(i * tau / 8) * .46, Math.sin(i * tau / 8) * .46,0],.011, gold, 'gilt'); }
  }
  collider(ctx,0,2.2,-38.45,17.6,4.4,.64, 'river_exit'); caveShell(riv,-16.76,-40.13,16.62,7.13,3, false, true); rockFace(riv,0,-39.14,21,8.4); bridge(riv, ctx,-17.57,-26.21,.168,3.02,.061,0);
  bridge(riv, ctx,-31.48,-36.91,.168,3.02,.05,6);
  ctx.addElevationZone({ minX: -3.16, maxX: 3.16, minZ: -31.96, maxZ: -25.64, getFloorY: (x, z) => { const r = Math.hypot(x, z + 28.8); return r > 3.16 ? 0 : THREE.MathUtils.clamp(.396 - (r - 2.3) * .45,.222,.396); }, });
  ctx.addElevationZone({ minX: -2, maxX: 2, minZ: -38.4, maxZ: -36.44, getFloorY: (_x, z) => Math.min(.47,.17 + (-36.44 - z) * .31) });
  for (const s of [-1,1]) { collider(ctx, s * 2.02,.9,-37.45,.22,2,2); for (let r = -6; r <= 6; r++) { const e = Math.sqrt(3.09 ** 2 - (r * .42) ** 2); collider(ctx, s * (e + .42),.85,-28.8 + r * .42,.84,2,.44, 'island_rim'); } }
  const alt = riv.at(0,0,-28.8); alt.turned(0,0,0, [[3.34,-.16], [3.07,.18], [2.64,.18], [2.43,.29], [2.3,.396], [0,.396]], stone, 'paving',18); for (let i = 0; i < 18; i++)
    alt.at(0,0,0, i * tau / 18).slab(0,.101,2.867,.92,.241,.57, i % 2 ? '#827260' : ochre, 'rock',.055);
  for (const r of [1.06,1.28,1.96,2.18]) alt.ring(0,.402,0, r,.02, '#987450', 'metal',24).rotation.x = Math.PI / 2;
  for (const [x, z, sz] of [[-1.53,1.26,2.13], [-2.08,-1.03,2.77], [.98,-1.93,3.47], [2.09,-.84,2.69], [1.48,1.23,1.92]]) {
    const id = phurba(alt, x,.35, z, sz); id.rotation.z = sz > 3 ? .055 : -.16 * x; id.rotation.x = z * (sz > 3 ? .045 : .094); fitCollider(ctx, id, 'island_phurba'); }
  fitCollider(ctx, alt.cord([[-1.82,1.57,1.4], [-2.36,1.14,0], [-2.52,1.71,-1.17]],.023, '#A58D6F')); alt.cord([[-2.52,1.71,-1.17], [-.97,2.57,-1.72], [.86,2.66,-2.13]],.023, '#A58D6F');
  fitCollider(ctx, alt.cord([[.86,2.66,-2.13], [1.5,1.47,-1.39], [2.47,1.65,-.94]],.02, red)); fitCollider(ctx, alt.cord([[2.47,1.65,-.94], [2.49,1.06,.52], [1.71,1.31,1.34]],.02, red));
  buildWorldButterLamp(alt, globals,-.84,.41,.36,1.17); collider(ctx,-.84,.65,-28.44,.47,.5,.47); fitCollider(ctx, bowl(alt,.94,.41,.65)); fitCollider(ctx, vessel(alt,1.38,.41,.43,.49));
  for (const z of [-21.88,-33.77]) {
    for (const s of [-1,1]) buildPrayerFlagString(riv, globals, [s * 6.47,4.71, z], [0,5.61, z + 1.45],12,.54); riv.cord([[0,5.61, z + 1.45], [.041,6.5, z + 1.45], [.13,8.29, z + 1.43]],.023, walnut); }
  for (let st = 0; st < 4; st++) riv.slab(0, st * .054,-36.84 - st * .42,3.94,.29 + st * .098,.51, stone, 'rock',.043); return riv.bake(globals); }
export function createAct1CaveAndRiver(globals: GlobalShaderUniforms): ActModule {
  let root = new Scenery(), ctx!: LevelContext, rolangs!: ReturnType<typeof buildStandingRolangs>; let rolangsState: 'dormant' | 'chasing' | 'pinned' = 'dormant';
  const rolangsPos = new THREE.Vector3(-2.6,0,-10.5), solids: AABBCollider[] = []; const pursue = createPursuit(solids,.42,-3.95,3.95,-16.2,-3.58), doorway = new THREE.Vector3(-.97,0,-3.72);
  const mortisePos = new THREE.Vector3(0,1.29,-2.28), exitPos = new THREE.Vector3(0,2.2,-38.4); let moveRolangs!: ReturnType<typeof movingBody>, doorWardedTimer = 0, wardStripMesh!: THREE.Mesh, wardStripMat!: THREE.ShaderMaterial;
  let doorMantraTraced = false, doorMantraMat!: THREE.ShaderMaterial, phurbaPinnedInDoor = false, phurbaDoorMesh!: Scenery; let goldArrayMat!: THREE.ShaderMaterial, goldArrayTimer = 0, riverGateOpen = false, grotto!: Scenery;
  let riverGateMesh!: THREE.Group, riverGateCol: AABBCollider | undefined, luWaterMat!: THREE.ShaderMaterial; let luEyeTimer = 0, luEyeOpen = 0, luSealed = false, khorloAltarMesh!: THREE.Mesh;
  let riverViolationAccum = 0, gotPhurba2 = false, enteredWellChamber = false, enteredRiver = false, lastDoorHitSound = 0;
  return {
    id: 1, name: '第一幕 · 坠入枯井', subtitle: '底层干尸洞 · 镇魔密室 · 镇水暗河',
    build(context: LevelContext) {
      ctx = collectSolids(context, solids); rolangsState = 'dormant'; rolangsPos.set(-2.6,0,-10.5); doorWardedTimer = goldArrayTimer = luEyeTimer = luEyeOpen = riverViolationAccum = lastDoorHitSound = 0;
      doorMantraTraced = phurbaPinnedInDoor = riverGateOpen = luSealed = gotPhurba2 = enteredWellChamber = enteredRiver = false; root = configureAct(ctx,globals,'DryCave',5.2,[[0,2,-9.8],0,[.46,.85,-.39],'#D3CEC6',.185],
        ['#191820','#141216',.036,0,'#131115',5.32,.7],[ { pos: [-2.2,1.5,3.2], color: '#FFCB66', intensity: 1.9, radius: 7.5 }, { pos: [8.6,1.6,3.2], color: '#FFC65C', intensity: 2.0, radius: 8.0 },
        { pos: [0,3.43,-9.8], color: '#FFF1D7', intensity: 2.63, radius: 9.1 }, { pos: [1.78,1.5,-1.24], color: '#FFD58B', intensity: 1.72, radius: 5.8 }, ]);
      const sleeper = dryCavern(root, ctx, globals); sealedChamber(root, ctx, globals); grotto = riverGrotto(root, ctx, globals); const lampProp = buildWorldButterLamp(root, globals,-2.5,.9,3.2,1).bake(globals);
      if (ctx.inventory.hasLamp) lampProp.visible = false;
      interact(ctx, 'act1_lamp', lampProp, '拾取【黄铜酥油灯】（按 L 开关照明）',3.0, {
        enabled: !ctx.inventory.hasLamp,
        onInteract: () => { ctx.inventory.hasLamp = ctx.inventory.lampLit = true; lampProp.visible = false;
          ctx.removeInteractable('act1_lamp'); ctx.playSound('pickup'); ctx.setObjective('先探查东侧【镇魔密室】收集符咒与松瓦护身包，或按 C 弯腰钻过前方 1.15m 藏式矮门'); },
      });
      const stripTex = loadArtTexture('tal_strip'); const wp = new THREE.Mesh(mergeAndDispose(Array.from({ length: 8 }, (_, i) =>
        new THREE.PlaneGeometry(.42,.78,1,2).rotateZ(((i % 3) - 1) * .14).translate(.4 + i * .72,1.2 + (i % 3) * .65,0))), createTalismanMaterial(globals, stripTex));
      wp.rotation.y = -Math.PI / 2; wp.position.x = 9.88; root.add(wp); buildWorldButterLamp(root, globals,8.8,.96,3.8);
      const khorloDisp = new THREE.Mesh(new THREE.PlaneGeometry(1.25,1.25), createTalismanMaterial(globals, loadArtTexture('tal_khorlo')));
      khorloDisp.position.set(9.45,1.72,3.0); khorloDisp.rotation.y = -Math.PI / 2; root.add(khorloDisp); const bundle = new THREE.Mesh(new THREE.PlaneGeometry(.68,.54), createTalismanMaterial(globals, loadArtTexture('tal_sungwa')));
      bundle.position.set(8.55,1.26,2.35); bundle.rotation.y = -Math.PI / 2; root.add(bundle);
      interact(ctx, 'act1_chamber_talismans', bundle, '收集【驱邪咒条 ×3】【降魔咒轮 ×1】【松瓦护身咒包】',3.4, {
        onInteract: () => { ctx.inventory.dharaniStrips += 3; ctx.inventory.khorloSeals += 1;
          ctx.inventory.hasSungwa = true; ctx.inventory.sungwaBurned = false; bundle.visible = khorloDisp.visible = false; ctx.removeInteractable('act1_chamber_talismans');
          ctx.playSound('pickup'); ctx.sayLine('VO_LIN_ENV_MANTRA_CHAMBER'); ctx.setObjective('返回入口通道：可按住 Space 屏息进入临界缺氧，描摹矮门旁石壁【伏藏咒轮】，再弯腰钻入干尸洞'); },
      });
      const lowDoor = buildTibetanLowDoor(root, ctx, globals,0,0,-2.6, 'X',9.8,3.8); doorMantraMat = createMantraRevealMaterial(globals, getMantraWheelTexture('MANTRA_HUM'));
      const dmp = new THREE.Mesh(new THREE.PlaneGeometry(1.45,1.45), doorMantraMat); dmp.position.set(-1.65,1.48,-2.34); root.add(dmp);
      interact(ctx, 'act1_trace_door_mantra', dmp, '描摹石壁【镇门伏藏咒轮】',3.0, {
        getPrompt: () => doorMantraTraced ? null : ctx.physiology.bloodOxygen > 46 ? '石壁有隐约刻痕（需按住 Space 屏息将血氧压至临界 45% 以下显影）' : '按 E 蘸朱砂描摹【镇门种子字】（完成后钉入金刚橛将展开 5 米结界！）',
        onInteract: () => { if (doorMantraTraced) return;
          if (ctx.physiology.bloodOxygen > 46) { ctx.sayLine('VO_GHA_ECHO_01'); return; }
          ctx.startMantraTracing('MANTRA_HUM', () => { doorMantraTraced = true; doorMantraMat.uniforms.uActivated.value = 1.0; ctx.unlockMantra('MANTRA_HUM'); ctx.removeInteractable('act1_trace_door_mantra');
            ctx.setObjective('镇门咒轮已激活！按 C 弯腰钻过 1.15m 矮门，拔出枯井边第一枚【青铜金刚橛】'); });
        },
      });
      wardStripMat = createTalismanMaterial(globals, stripTex); wardStripMesh = new THREE.Mesh(new THREE.PlaneGeometry(.42,.88), wardStripMat);
      wardStripMesh.position.set(0,.85,-2.013); wardStripMesh.visible = false; root.add(wardStripMesh); phurbaDoorMesh = phurba(root,0,1.25,-2.15,.55).bake(globals);
      phurbaDoorMesh.rotation.x = Math.PI / 2; phurbaDoorMesh.visible = false; goldArrayMat = createGoldArrayMaterial(globals); const ring = new THREE.Mesh(new THREE.PlaneGeometry(10,10), goldArrayMat);
      ring.rotation.x = -Math.PI / 2; ring.position.set(0,.04,-2.6); root.add(ring);
      interact(ctx, 'act1_door_mortise', lowDoor.socketMesh, '矮门阵眼',3.1, {
        getWorldPos: () => mortisePos, getPrompt: () => phurbaPinnedInDoor ? '按 E 冒险拔回【青铜金刚橛】（门外起尸将立刻苏醒！）' : ctx.inventory.phurbaHeld > 0
            ? (doorMantraTraced ? '按 E 钉入【青铜金刚橛】激活 5 米金线结界阵（或按 T 贴驱邪咒条）' : '按 E 将【青铜金刚橛】钉入矮门阵眼定格起尸（或按 T 贴驱邪咒条）') : (ctx.inventory.dharaniStrips > 0 && doorWardedTimer <= 0) ? '按 T 拍附【驱邪镇煞咒条】封锁矮门 18 秒' : null,
        onInteract: () => {
          if (phurbaPinnedInDoor) {
            phurbaPinnedInDoor = phurbaDoorMesh.visible = false; goldArrayTimer = goldArrayMat.uniforms.uActive.value = 0; ctx.inventory.phurbaHeld += 1; ctx.playSound('phurba_pull'); ctx.sayLine('VO_LIN_ITEM_PHURBA_PULL');
            if (rolangsState === 'pinned') { rolangsState = 'chasing'; ctx.playSound('rolangs_rise',.9); }
          } else if (ctx.inventory.phurbaHeld > 0) {
            phurbaPinnedInDoor = phurbaDoorMesh.visible = true; ctx.inventory.phurbaHeld -= 1; ctx.playSound('phurba_pin'); if (rolangsState === 'chasing') rolangsState = 'pinned';
            if (doorMantraTraced) {
              goldArrayTimer = 30.0; goldArrayMat.uniforms.uActive.value = 1.0; ctx.playSound('mantra_activate',1.0); ctx.sayLine('VO_LIN_ITEM_PHURBA_ARRAY');
            } else ctx.sayLine('VO_LIN_ITEM_PHURBA_PIN'); ctx.setObjective('起尸已被镇伏！前往枯井北侧拉动【暗河石闸】（离开前别忘了考虑是否折返拔回金刚橛）'); }
        },
      });
      ctx.registerTalismanActionListener((kind) => { const p = ctx.getPlayerPosition();
        if (kind === 'strip' && ctx.inventory.dharaniStrips > 0 && Math.hypot(p.x, p.z + 2.6) < 4.2) {
          ctx.inventory.dharaniStrips -= 1; doorWardedTimer = 18.0; wardStripMesh.visible = true; wardStripMat.uniforms.uWardFlash.value = 1.0; ctx.playSound('talisman_ward_hit',1.0); ctx.sayLine('VO_LIN_ITEM_STRIP_WARD'); return true; }
        if (kind === 'khorlo' && ctx.inventory.khorloSeals > 0 && !luSealed && p.z < -17.5) {
          ctx.inventory.khorloSeals -= 1; luSealed = true; luWaterMat.uniforms.uSealed.value = 1.0; khorloAltarMesh.visible = true; ctx.playSound('phurba_pin',1.0); ctx.playSound('mantra_activate',.9);
          ctx.setObjective('降魔咒轮已将【鲁神眼纹】永久镇死！安全穿过暗河木桥获取第二枚金刚橛'); return true; }
        return false; });
      const note1 = fieldNote(root, globals,.85,.78,-8.75);
      interact(ctx, 'act1_note1', note1, '阅读《顾怀安田野手记 · 残页一》',2.8, { onInteract: () => { ctx.unlockNote('NOTE_FIELD_1'); ctx.showNote('NOTE_FIELD_1'); ctx.sayLine('VO_LIN_ACT1_03'); }, }); const phurba1 = root.at(0,1.05,-11.05);
      phurba(phurba1,0,-.327,0,.68); phurba1.orb(0,.219,0,.072,.069,.072, gold, 'gilt'); phurba1.bake(globals);
      interact(ctx, 'act1_phurba1', phurba1, '拔出第一枚【青铜金刚橛】',2.8, {
        onInteract: () => { phurba1.visible = false; ctx.removeInteractable('act1_phurba1');
          ctx.inventory.phurbaOwned = Math.max(ctx.inventory.phurbaOwned,1); ctx.inventory.phurbaHeld += 1; ctx.setRightHandItem('phurba'); ctx.playSound('phurba_pull',1.0); ctx.playSound('rolangs_rise',1.0); ctx.addScreenShake(.22);
          rolangsState = 'chasing'; sleeper.body.visible = sleeper.box.enabled = false; rolangs.group.visible = true; moveRolangs(rolangsPos); pursue.face(rolangs.group, ctx.getPlayerPosition(),1.55,2.13,.15);
          ctx.sayLine('VO_LIN_ACT1_04'); ctx.setObjective('起尸苏醒！立刻按 C 弯腰钻回 1.15m 矮门！在门外按 T 贴【驱邪咒条】或按 E 钉入【金刚橛】定格它'); },
      });
      rolangs = buildStandingRolangs(globals); rolangs.group.position.copy(rolangsPos); rolangs.group.visible = false; root.add(rolangs.group); moveRolangs = movingBody(context, rolangs.group,.36,2.05, 'cave_rolangs');
      riverGateMesh = portal(root, ctx, globals,0,0,-17,3,3.2); riverGateCol = fitCollider(ctx, riverGateMesh, 'river_gate'); const iron = '#483F39', housing = root.at(2.2,1.25,-16.5), lever = housing.at(0,0,0);
      housing.slab(0,0,-.3,.34,.91,.18,walnut);
      for (const side of [-1,1]) {
        housing.slabs([side*.124,0,-.07,.088,.39,.424, '#704A36'], [side*.126,0,.138,.095,.14,.026, iron, 'metal']);
        for (const stop of [-1,1]) housing.slab(side*.102,stop*.273,-.163,.129,.063,.134,iron,'metal'); }
      housing.rod([-.174,0,0],[.174,0,0],.067,iron,'metal'); lever.rod([0,-.32,0],[0,.33,0],.051,iron,'metal',.036); lever.turned(0,0,0,[[0,-.42],[.09,-.37],[.094,-.31],[.051,-.26]],'#AD7C47');
      lever.turned(0,.23,0,[[.063,0],[.058,.067],[.068,.185],[.04,.209],[0,.213]],walnut,'wood'); lever.ring(0,.24,0,.06,.009).rotation.x = Math.PI/2; lever.rotation.x = .4; lever.bake(globals,false);
      collider(ctx,2.2,1.25,-16.58,.35,1.05,.71);
      interact(ctx, 'act1_river_lever', lever, '拉动【镇水暗河石闸】',2.8, {
        onInteract: () => { if (riverGateOpen) return;
          riverGateOpen = true; lever.rotation.x = -.5; ctx.removeInteractable('act1_river_lever'); ctx.playSound('collapse',.65); ctx.addScreenShake(.14);
          if (phurbaPinnedInDoor) {
            ctx.sayLine('VO_LIN_ACT1_06'); ctx.setObjective('暗河石门已开！可折返拔回矮门上的【金刚橛】（起尸将苏醒），或直接向北深入镇水暗河');
          } else ctx.setObjective('向北穿过石门，进入地底【镇水暗河与鲁神石窟】'); },
      });
      luWaterMat = createLuWaterMaterial(globals); const rp = new THREE.Mesh(new THREE.PlaneGeometry(20,22.1), luWaterMat); rp.rotation.x = -Math.PI / 2; rp.position.set(0,.06,-28.2); root.add(rp);
      khorloAltarMesh = new THREE.Mesh(new THREE.PlaneGeometry(1.75,1.75), createTalismanMaterial(globals, loadArtTexture('tal_khorlo')));
      khorloAltarMesh.rotation.x = -Math.PI / 2; khorloAltarMesh.position.set(0,.5,-28.8); khorloAltarMesh.visible = false; root.add(khorloAltarMesh); const phurba2 = root.at(.61,.85,-28.8); phurba(phurba2,0,-.449,0,.839);
      phurba2.slab(-.19,-.384,.44,.17,.083,.28, '#594C45', 'metal',.018); phurba2.orb(0,.204,0,.082,.071,.082, PALETTE.glowTurquoise, 'gilt'); phurba2.bake(globals);
      const relicBox = collider(ctx,.63,.82,-28.8,.22,.85,.23, 'island_relics');
      interact(ctx, 'act1_island_relics', phurba2, '拔取【第二枚青铜金刚橛】并拾取【录音笔 02】',3.2, {
        onInteract: () => { if (gotPhurba2) return;
          gotPhurba2 = true; phurba2.visible = relicBox.enabled = false; ctx.removeInteractable('act1_island_relics'); ctx.inventory.phurbaOwned = 2; ctx.inventory.phurbaHeld = Math.min(2, ctx.inventory.phurbaHeld + 1);
          ctx.playSound('pickup'); ctx.unlockNote('NOTE_TAPE_02'); ctx.saySequence(['VO_LIN_ACT1_10', 'VO_GHA_TAPE_02', 'VO_LIN_ACT1_11'],.4); ctx.setObjective('沿暗河尽头的石阶向上攀升，前往中层【红庙壁画殿】'); },
      });
      const exitDoor = portal(root, ctx, globals,0,.47,-38.22,2.6,3.4); interact(ctx, 'act1_to_act2', exitDoor, '踏上石梯，前往第二幕【中层 · 红庙壁画殿】',3.8, { getWorldPos: () => exitPos, onInteract: () => ctx.transitionToAct(2, false), });
      ctx.sayLine('VO_LIN_ACT1_01',.4); ctx.setObjective('拾取左侧石台燃着的【黄铜酥油灯】，探索东侧【镇魔密室】与前方 1.15m 藏式矮门'); root.bake(globals); },
    update(dt: number, elapsed: number, _s12: number, stepped10: number) {
      const p = ctx.getPlayerPosition(); grotto.visible = riverGateOpen || p.z < -16.6; const riverMix = THREE.MathUtils.smoothstep(-p.z,14.5,18.8), onRiver = p.z < -11; const acc = globals.uShrineLightPos.value[3];
      if (onRiver !== (acc.z < -11)) {
        if (onRiver) acc.set(0,2.81,-28.8); else acc.set(1.78,1.5,-1.24); globals.uShrineLightCol.value[3].set(onRiver ? '#BDE3DC' : '#FFD58B'); globals.uShrineLightInt.value[3] = onRiver ? 2.36 : 1.72;
        globals.uShrineLightRadius.value[3] = onRiver ? 8.1 : 5.8; }
      const rear = THREE.MathUtils.smoothstep(-p.z,24,29);
      for (let idx = 0; idx < 2; idx++) {
        const pos = globals.uShrineLightPos.value[idx], side = idx ? 1 : -1; pos.set(idx === 0 ? -2.2 : 8.6,1.56,3.2); pos.x += (side * (4.8 + rear * .4) - pos.x) * riverMix; pos.z -= (23.7 + 11.7 * rear) * riverMix;
        globals.uShrineLightInt.value[idx] = (idx === 0 ? 1.9 : 2) * Math.abs(riverMix * 2 - 1); }
      if (riverGateOpen && riverGateCol && riverGateCol.minY < 2.9) liftGate(riverGateMesh, riverGateCol, Math.min(2.9, riverGateCol.minY + dt * 1.4));
      if (!enteredWellChamber && p.z < -3.6) { enteredWellChamber = true; ctx.sayLine('VO_LIN_ACT1_02'); }
      if (!enteredRiver && p.z < -17.8) {
        enteredRiver = true; ctx.setEnvironmentAudio('DarkRiver'); globals.uFogColor.value.set(PALETTE.deepIndigo); ctx.scene.background = new THREE.Color(PALETTE.deepIndigo); ctx.sayLine('VO_LIN_ACT1_09');
        ctx.setObjective('鲁神暗河：松石眼纹睁亮时必须【原地静止 + 按住 Space 屏息】！（也可按 K 钉入降魔咒轮永久锁死）'); }
      if (doorWardedTimer > 0) {
        doorWardedTimer = Math.max(0, doorWardedTimer - dt * (ctx.physiology.bloodOxygen < 20 ? 2.0 : 1.0)); wardStripMat.uniforms.uWardFlash.value = Math.max(0, wardStripMat.uniforms.uWardFlash.value - dt * 1.8);
        if (doorWardedTimer <= 0) wardStripMesh.visible = false; }
      if (goldArrayTimer > 0) {
        goldArrayTimer = Math.max(0, goldArrayTimer - dt); goldArrayMat.uniforms.uActive.value = Math.min(1, goldArrayTimer * .5);
        if (ctx.physiology.bloodOxygen < 20) ctx.physiology.bloodOxygen = Math.max(8, ctx.physiology.bloodOxygen - dt * 1.5); }
      if (rolangsState === 'chasing') {
        const dist = Math.hypot(p.x - rolangsPos.x, p.z - rolangsPos.z); const distDoor = Math.hypot(rolangsPos.x, rolangsPos.z + 2.6), frozen = goldArrayTimer > 0 && distDoor < 5.2;
        if (!frozen && dist > .4) {
          const atDoor = p.z > -3.58; pursue.advance(rolangsPos, atDoor ? doorway : p,1.85 * dt); moveRolangs(rolangsPos);
          if (atDoor && distDoor < 1.6 && elapsed - lastDoorHitSound > 1.85) {
            lastDoorHitSound = elapsed; if (doorWardedTimer > 0) { wardStripMat.uniforms.uWardFlash.value = 1.0; ctx.playSound('talisman_ward_hit',1.0); }
            else { ctx.playSound('rolangs_door_hit',1.0); ctx.addScreenShake(.1); if (p.z > -2.2) ctx.sayLine('VO_LIN_ACT1_05'); } }
          rolangs.group.position.y = Math.abs(Math.sin(stepped10 * 5.5)) * .08; pursue.face(rolangs.group, p,1.55,2.13,.15); rolangs.leftLeg.rotation.x = Math.sin(stepped10 * 5.5) * .45;
          rolangs.rightLeg.rotation.x = -Math.sin(stepped10 * 5.5) * .45; rolangs.armsGroup.rotation.x = Math.sin(stepped10 * 4.0) * .14; }
        const sameSide = p.z < -2.6 && rolangsPos.z < -2.6; if (sameSide && dist < 4.5) ctx.physiology.avidyaThreat = Math.max(ctx.physiology.avidyaThreat, (1 - dist / 4.5) * 85);
        if (sameSide && dist < 1.05 && !frozen && ctx.triggerSungwaOrDie('被僵直起尸触碰同化——切记按 C 弯腰钻过 1.15m 藏式矮门，并用金刚橛或驱邪咒条镇伏！')) { rolangsPos.set(-3.2,0,-11.5); moveRolangs(rolangsPos); pursue.face(rolangs.group, p,1.55,2.13,.15); } }
      if (p.z < -17.8) {
        if (!luSealed) {
          luEyeTimer += dt; luEyeOpen += ((luEyeTimer % 9.0 > 5.5 ? 1 : 0) - luEyeOpen) * Math.min(1, dt * 4.5); luWaterMat.uniforms.uEyeOpen.value = luEyeOpen;
          if (!(Math.abs(p.x) < 1.35 || Math.hypot(p.x, p.z + 28.8) < 3.1 || p.z < -36.5)) {
            ctx.physiology.avidyaThreat = Math.min(100, ctx.physiology.avidyaThreat + dt * 55); ctx.physiology.bloodOxygen = Math.max(5, ctx.physiology.bloodOxygen - dt * 16); }
          if (luEyeOpen > .65 && p.z > -36.5 && (ctx.isPlayerMoving() || !ctx.physiology.isHoldingBreath)) {
            riverViolationAccum += dt; ctx.physiology.avidyaThreat = Math.min(100, ctx.physiology.avidyaThreat + dt * 48); ctx.physiology.bloodOxygen = Math.max(5, ctx.physiology.bloodOxygen - dt * 11);
            if (riverViolationAccum > 2.4) { riverViolationAccum = 0; ctx.triggerSungwaOrDie('惊扰暗河鲁神之眼，遭水诅夺魄！——松石眼纹睁亮时务必停步并按住 Space 屏息，或按 K 钉入降魔咒轮。'); }
          } else riverViolationAccum = Math.max(0, riverViolationAccum - dt * 1.8);
        } else if (luEyeOpen > 0) { luEyeOpen = Math.max(0, luEyeOpen - dt * 3); luWaterMat.uniforms.uEyeOpen.value = luEyeOpen; } }
    },
    dispose() { releaseLevel(root); }, };
}
