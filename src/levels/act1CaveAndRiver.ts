import * as THREE from 'three';
import { ActModule, AABBCollider, LevelContext } from '../data/types';
import { GlobalShaderUniforms, createCelMaterial, setShrineLights } from '../shaders/celMaterial';
import {
  createGoldArrayMaterial,
  createLuWaterMaterial,
  createMantraRevealMaterial,
  createTalismanMaterial,
  createTyndallBeamMaterial,
} from '../shaders/talismanShaders';
import { getMantraWheelTexture } from '../textures/proceduralArt';
import { loadArtTexture } from '../textures/assetLibrary';
import { PALETTE } from '../data/palette';
import {
  addSolidBox,
  buildCofferedCeiling,
  buildKneelingMummy,
  buildPrayerFlagString,
  buildRedBellCord,
  buildStandingRolangs,
  buildTibetanLowDoor,
  buildTsaTsaCluster,
  buildWorldButterLamp,
} from './levelUtils';
import {
  buildDetailedDryWell,
  buildFloatingDustMotes,
  buildGiantSculptedPhurba,
  buildLashedTimberBridge,
  buildOrganicCaveArch,
  buildPedestalButterLamp,
  buildRecessedTibetanPortal,
  buildRubbleCluster,
  buildTibetanOfferingChest,
} from './sceneArchitecture';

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
  let root = new THREE.Group();
  let ctx!: LevelContext;

  // Dynamic elements
  let rolangs!: ReturnType<typeof buildStandingRolangs>;
  let rolangsState: 'dormant' | 'chasing' | 'pinned' = 'dormant';
  let rolangsPos = new THREE.Vector3(-2.6, 0, -10.5);
  let doorWardedTimer = 0; // TAL-02 Dharani strip active holdback timer (18s)
  let wardStripMesh!: THREE.Mesh;
  let wardStripMat!: THREE.ShaderMaterial;
  let doorMantraTraced = false;
  let doorMantraMat!: THREE.ShaderMaterial;
  let phurbaPinnedInDoor = false;
  let phurbaDoorMesh!: THREE.Mesh;
  let goldArrayMat!: THREE.ShaderMaterial;
  let goldArrayTimer = 0;
  let riverGateOpen = false;
  let riverGateMesh!: THREE.Mesh;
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
      ctx = context;
      root = new THREE.Group();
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
      globals.uKeyLightDir.value.set(0.25, 0.92, 0.25).normalize();
      globals.uKeyLightColor.value.set('#E8CEA2');
      globals.uKeyLightIntensity.value = 0.30;
      globals.uAmbientColor.value.set('#1C191F');
      globals.uShadowTint.value.set(PALETTE.smokedCharcoal);
      globals.uFogColor.value.set('#141216');
      globals.uFogDensity.value = 0.036;
      globals.uDaylightMode.value = 0.0;
      globals.uCeilingShadowY.value = 3.5;
      globals.uCeilingShadowStrength.value = 0.82;
      setShrineLights(globals, [
        { pos: [-2.2, 1.5, 3.2], color: '#FFCB66', intensity: 1.9, radius: 7.5 },    // Entry Butter Lamp Ledge
        { pos: [8.6, 1.6, 3.2], color: '#FFC65C', intensity: 2.0, radius: 8.0 },     // Demon-Subduing Chamber Altar
        { pos: [0, 2.4, -9.8], color: '#F0DFBA', intensity: 1.85, radius: 8.5 },     // Dry Well Skylight Shaft
        { pos: [0, 1.8, -28.8], color: '#58D6CA', intensity: 2.3, radius: 11.5 },    // Dark River Lu Mandala Glow
      ]);
      ctx.scene.background = new THREE.Color('#131115');

      ctx.setEnvironmentAudio('DryCave');
      ctx.setPlayerPosition(0, 0, 5.2, 0);

      // Aged Flagstone Cavern Floor + Organic Vaulted Rock Arches Overhead!
      const floor = new THREE.Mesh(
        new THREE.PlaneGeometry(26, 54),
        createCelMaterial(globals, {
          map: loadArtTexture('floor_flagstone'),
          color: '#B69D80',
          uvScale: [8, 16],
          groundAO: 0.0,
        })
      );
      floor.rotation.x = -Math.PI / 2;
      floor.position.set(1, 0, -15);
      root.add(floor);

      const ceiling = new THREE.Mesh(
        new THREE.PlaneGeometry(26, 54),
        createCelMaterial(globals, {
          map: loadArtTexture('zada_cliff'),
          color: '#4A3A2E',
          uvScale: [8, 14],
          doubleSided: true,
        })
      );
      ceiling.rotation.x = Math.PI / 2;
      ceiling.position.set(1, 3.8, -15);
      root.add(ceiling);
      buildCofferedCeiling(root, globals, 0, 3.78, 2.5, 9.6, 10, 5);

      // Sculpted Organic Displaced Cave Rock Arches framing Entry, Dry Well & Dark River Grotto!
      buildOrganicCaveArch(root, globals, 0, 0, 4.2, 9.2, 3.7, 1, '#9E8368');
      buildOrganicCaveArch(root, globals, 0, 0, -5.8, 10.2, 3.8, 2, '#967B62');
      buildOrganicCaveArch(root, globals, 0, 0, -13.5, 10.2, 3.8, 3, '#8F765E');
      buildOrganicCaveArch(root, globals, 0, 0, -21.5, 15.8, 4.5, 4, '#596A7A');
      buildOrganicCaveArch(root, globals, 0, 0, -28.8, 16.5, 4.7, 5, '#526578');
      buildOrganicCaveArch(root, globals, 0, 0, -35.5, 15.0, 4.4, 6, '#596A7A');

      // Cavern Dust Motes & Ground Rubble
      buildFloatingDustMotes(root, new THREE.Vector3(0, 0.5, -9.8), [8, 3.2, 12], 120, 0xe8d5b0);
      buildRubbleCluster(root, globals, -3.8, 0, 5.2, 6, 1);
      buildRubbleCluster(root, globals, 3.4, 0, -4.2, 5, 2);
      buildTibetanOfferingChest(root, globals, 3.8, 0, -14.2, -Math.PI / 2);

      // === ZONE 1A: ENTRY FOYER (z: 8 to -2.5) ===
      addSolidBox(root, ctx, globals, 0, 1.9, 8.2, 10, 3.8, 0.5, PALETTE.realgarEarth); // South wall
      addSolidBox(root, ctx, globals, -4.8, 1.9, 2.8, 0.5, 3.8, 11.2, PALETTE.realgarEarth); // West wall
      // East wall has opening into Demon-Subduing Chamber (x: 4.5..10.5, z: 0..6)
      addSolidBox(root, ctx, globals, 4.6, 1.9, -1.1, 0.5, 3.8, 3.2, PALETTE.realgarEarth);
      addSolidBox(root, ctx, globals, 4.6, 1.9, 6.8, 0.5, 3.8, 3.2, PALETTE.realgarEarth);

      // Pickup Brass Butter Lamp on entry stone ledge
      const ledge = addSolidBox(root, ctx, globals, -2.5, 0.45, 3.2, 1.2, 0.9, 1.4, '#6A513B').mesh;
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

      // === ZONE 1B: 底层镇魔密室 (Demon-Subduing Talisman Chamber — Expansion 04_环境概念) ===
      addSolidBox(root, ctx, globals, 10.2, 1.9, 3.0, 0.5, 3.8, 7.6, '#6E523A'); // East back wall
      addSolidBox(root, ctx, globals, 7.4, 1.9, -0.6, 5.8, 3.8, 0.5, '#6E523A'); // North wall
      addSolidBox(root, ctx, globals, 7.4, 1.9, 6.6, 5.8, 3.8, 0.5, '#6E523A'); // South wall

      // Red cords with small brass bells criss-crossing ceiling (04_环境概念)
      buildRedBellCord(root, globals, new THREE.Vector3(4.8, 3.1, 0.2), new THREE.Vector3(9.8, 2.8, 5.8), 5);
      buildRedBellCord(root, globals, new THREE.Vector3(4.8, 2.9, 5.6), new THREE.Vector3(9.8, 3.0, 0.4), 5);
      buildPrayerFlagString(root, globals, new THREE.Vector3(5.0, 2.7, 3.0), new THREE.Vector3(9.8, 2.7, 3.0), 7, 0.35);

      // Wall-plastered REAL Concept Art Dharani strips reacting dynamically to <20% Avidya corruption shader!
      const stripTex = loadArtTexture('tal_strip');
      for (let i = 0; i < 8; i++) {
        const sMesh = new THREE.Mesh(
          new THREE.PlaneGeometry(0.42, 0.78),
          createTalismanMaterial(globals, stripTex)
        );
        sMesh.position.set(9.88, 1.2 + (i % 3) * 0.65, 0.4 + i * 0.72);
        sMesh.rotation.y = -Math.PI / 2;
        sMesh.rotation.z = ((i % 3) - 1) * 0.14;
        root.add(sMesh);
      }

      // Demon-Subduing Chamber Stone Altar with REAL Concept Art Khorlo Wheel, Dharani Strips & Sungwa Amulet!
      addSolidBox(root, ctx, globals, 8.9, 0.48, 3.0, 1.4, 0.96, 2.6, '#8F7154');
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
      wardStripMesh.position.set(0, 0.85, -2.33);
      wardStripMesh.visible = false;
      root.add(wardStripMesh);

      // Pinned Phurba mesh on Low Door mortise + TAL-06 5-meter Black-Thangka Gold Array ring!
      phurbaDoorMesh = new THREE.Mesh(
        new THREE.ConeGeometry(0.08, 0.55, 3),
        createCelMaterial(globals, { color: PALETTE.oxidizedTurquoise, emissiveColor: PALETTE.butterGold, emissiveIntensity: 0.7, preserveColorInThangka: 1.0 })
      );
      phurbaDoorMesh.rotation.x = Math.PI / 2;
      phurbaDoorMesh.position.set(0, 1.25, -2.15);
      phurbaDoorMesh.visible = false;
      root.add(phurbaDoorMesh);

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

      // === ZONE 1C: DRY WELL & KNEELING MUMMIES CHAMBER (Nano Banana Carved Tsa-Tsa Cave Walls!) ===
      addSolidBox(root, ctx, globals, -5.2, 1.9, -9.9, 0.5, 3.8, 14.4, '#E8D2B5', { texKey: 'cave_tsatsa', uvScale: [4, 1] }); // West Tsa-Tsa Wall
      addSolidBox(root, ctx, globals, 5.2, 1.9, -9.9, 0.5, 3.8, 14.4, '#E8D2B5', { texKey: 'cave_tsatsa', uvScale: [4, 1] });  // East Tsa-Tsa Wall

      // 36-Stone Hand-Chiseled Masonry Dry Well (Replaces flat torus!)
      buildDetailedDryWell(root, ctx, globals, 0, 0, -9.8);

      // Skylight shaft falling onto dry well
      const shaft = new THREE.Mesh(
        new THREE.ConeGeometry(2.2, 4.2, 12, 1, true),
        createTyndallBeamMaterial(globals, '#D9C9AA')
      );
      shaft.position.set(0, 2.0, -9.8);
      shaft.userData.skipNormalPass = true;
      root.add(shaft);

      // 6 Kneeling Mummies surrounding well (5 static + 1 that wakes into Ro-langs!)
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 + 0.3;
        if (i === 2) continue; // Reserved for awakening Ro-langs!
        const m = buildKneelingMummy(globals);
        m.position.set(Math.cos(a) * 2.75, 0, -9.8 + Math.sin(a) * 2.75);
        m.rotation.y = Math.atan2(-Math.cos(a), -Math.sin(a));
        root.add(m);
      }

      // Hundreds of GPU-instanced bone-white Tsa-Tsa clay votives along West & East niches!
      const tsaTransforms: Array<{ pos: THREE.Vector3; rotY: number; scale?: number }> = [];
      for (let row = 0; row < 4; row++) {
        for (let col = 0; col < 22; col++) {
          const z = -4.2 - col * 0.52;
          const y = 0.85 + row * 0.45;
          tsaTransforms.push({ pos: new THREE.Vector3(-4.82, y, z), rotY: Math.PI / 2, scale: 0.9 + (col % 3) * 0.1 });
          tsaTransforms.push({ pos: new THREE.Vector3(4.82, y, z), rotY: -Math.PI / 2, scale: 0.9 + (row % 3) * 0.1 });
        }
      }
      buildTsaTsaCluster(root, globals, tsaTransforms);

      // Field Note Fragment 1 at well rim
      const note1Mesh = new THREE.Mesh(
        new THREE.BoxGeometry(0.32, 0.04, 0.24),
        createCelMaterial(globals, { color: PALETTE.boneWhite, emissiveColor: PALETTE.butterGold, emissiveIntensity: 0.4, preserveColorInThangka: 1.0 })
      );
      note1Mesh.position.set(0.85, 0.78, -8.75);
      root.add(note1Mesh);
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
      const phurba1Prop = new THREE.Mesh(
        new THREE.ConeGeometry(0.09, 0.65, 3),
        createCelMaterial(globals, { color: PALETTE.oxidizedTurquoise, emissiveColor: PALETTE.butterGold, emissiveIntensity: 0.75, specularBlob: 0.9, preserveColorInThangka: 1.0 })
      );
      phurba1Prop.rotation.x = Math.PI;
      phurba1Prop.position.set(0, 1.05, -11.05);
      root.add(phurba1Prop);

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
          rolangs.group.visible = true;
          ctx.sayLine('VO_LIN_ACT1_04');
          ctx.setObjective('起尸苏醒！立刻按 C 弯腰钻回 1.15m 矮门！在门外按 T 贴【驱邪咒条】或按 E 钉入【金刚橛】定格它');
        },
      });

      // The awakening Ro-langs!
      rolangs = buildStandingRolangs(globals);
      rolangs.group.position.copy(rolangsPos);
      rolangs.group.visible = false;
      root.add(rolangs.group);

      // North Stone Gate into Dark River (Deeply Recessed Tibetan Portal!)
      addSolidBox(root, ctx, globals, -3.4, 1.9, -17.0, 3.8, 3.8, 0.5, '#967B62');
      addSolidBox(root, ctx, globals, 3.4, 1.9, -17.0, 3.8, 3.8, 0.5, '#967B62');
      const rPortal = buildRecessedTibetanPortal(root, globals, 0, 0, -17.0, 2.9, 3.2, 0);
      riverGateMesh = rPortal.doorMesh;
      riverGateCol = { id: 'river_gate', minX: -1.5, maxX: 1.5, minY: 0, maxY: 3.2, minZ: -17.3, maxZ: -16.7, enabled: true };
      ctx.addCollider(riverGateCol);

      const leverMesh = new THREE.Mesh(
        new THREE.CylinderGeometry(0.06, 0.08, 0.85, 8),
        createCelMaterial(globals, { color: PALETTE.gugeCinnabar, emissiveColor: PALETTE.butterGold, emissiveIntensity: 0.45, preserveColorInThangka: 1.0 })
      );
      leverMesh.position.set(2.2, 1.25, -16.5);
      leverMesh.rotation.x = 0.4;
      root.add(leverMesh);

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
          if (riverGateCol) riverGateCol.enabled = false;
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

      // === ZONE 1D: 地底镇水暗河与鲁神石窟 (z: -17.5 to -38.5) ===
      addSolidBox(root, ctx, globals, -8.5, 2.2, -28.0, 0.6, 4.4, 22.0, PALETTE.oxidizedIndigo);
      addSolidBox(root, ctx, globals, 8.5, 2.2, -28.0, 0.6, 4.4, 22.0, PALETTE.oxidizedIndigo);
      addSolidBox(root, ctx, globals, 0, 2.2, -39.0, 17.6, 4.4, 0.6, PALETTE.oxidizedIndigo);

      // Black-lacquer Dark River plane with Custom GLSL Lu Spirit Eye Shader!
      luWaterMat = createLuWaterMaterial(globals);
      const riverPlane = new THREE.Mesh(new THREE.PlaneGeometry(17, 21), luWaterMat);
      riverPlane.rotation.x = -Math.PI / 2;
      riverPlane.position.set(0, 0.06, -28.2);
      root.add(riverPlane);

      // Rickety Lashed-Rope Wooden Plank Bridge across Black Lu River! (04_地底_镇水暗河.png)
      buildLashedTimberBridge(root, globals, -17.8, -26.2, 0.16, 2.25, 0);
      buildLashedTimberBridge(root, globals, -31.8, -37.2, 0.16, 2.25, 0.24);

      // Riverside Rock Pedestal Butter Lamps glowing over black water!
      buildPedestalButterLamp(root, globals, -4.8, 0.2, -20.5);
      buildPedestalButterLamp(root, globals, 4.8, 0.2, -20.5);
      buildPedestalButterLamp(root, globals, -5.2, 0.2, -32.2);
      buildPedestalButterLamp(root, globals, 5.2, 0.2, -32.2);

      // Tiered Carved Stone Mandala Island ringed by 5 GIANT SCULPTED 3-Bladed Bronze Phurbas!
      const island1 = new THREE.Mesh(
        new THREE.CylinderGeometry(3.1, 3.5, 0.36, 12),
        createCelMaterial(globals, { map: loadArtTexture('floor_flagstone'), color: '#9D8E7A', uvScale: [2, 2] })
      );
      island1.position.set(0, 0.18, -28.8);
      const island2 = new THREE.Mesh(
        new THREE.CylinderGeometry(2.35, 2.6, 0.22, 12),
        createCelMaterial(globals, { map: loadArtTexture('floor_flagstone'), color: '#B4A48D', uvScale: [2, 2] })
      );
      island2.position.set(0, 0.44, -28.8);
      root.add(island1, island2);

      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        buildGiantSculptedPhurba(root, globals, Math.cos(a) * 2.15, 1.15, -28.8 + Math.sin(a) * 2.15, 1.05, false);
      }

      // Khorlo Seal slot on island (REAL Concept Art Khorlo Wheel when nailed!)
      khorloAltarMesh = new THREE.Mesh(
        new THREE.PlaneGeometry(1.75, 1.75),
        createTalismanMaterial(globals, loadArtTexture('tal_khorlo'))
      );
      khorloAltarMesh.rotation.x = -Math.PI / 2;
      khorloAltarMesh.position.set(0, 0.50, -28.8);
      khorloAltarMesh.visible = false;
      root.add(khorloAltarMesh);

      // Prayer flags over dark river
      buildPrayerFlagString(root, globals, new THREE.Vector3(-6, 3.2, -22), new THREE.Vector3(6, 3.2, -22), 11, 0.65);
      buildPrayerFlagString(root, globals, new THREE.Vector3(-6, 3.1, -33), new THREE.Vector3(6, 3.1, -33), 11, 0.75);

      // Pickup Phurba #2 + Penicillin Vial + Tape 02 on Mandala Island!
      const phurba2 = new THREE.Mesh(
        new THREE.ConeGeometry(0.09, 0.65, 3),
        createCelMaterial(globals, { color: PALETTE.butterGold, emissiveColor: PALETTE.glowTurquoise, emissiveIntensity: 0.75, specularBlob: 0.9, preserveColorInThangka: 1.0 })
      );
      phurba2.rotation.x = Math.PI;
      phurba2.position.set(0.3, 0.85, -28.8);
      root.add(phurba2);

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
      const exitDoor = addSolidBox(root, null, globals, 0, 2.2, -38.4, 2.6, 3.4, 0.4, PALETTE.gugeCinnabar, { preservePop: 1.0 }).mesh;
      ctx.addInteractable({
        id: 'act1_to_act2',
        mesh: exitDoor,
        label: '踏上石梯，前往第二幕【中层 · 红庙壁画殿】',
        range: 3.8,
        enabled: true,
        onInteract: () => {
          ctx.transitionToAct(2, false);
        },
      });

      ctx.sayLine('VO_LIN_ACT1_01', 0.4);
      ctx.setObjective('拾取左侧石台燃着的【黄铜酥油灯】，探索东侧【镇魔密室】与前方 1.15m 藏式矮门');
    },

    update(dt: number, elapsed: number, _stepped12: number, stepped10: number) {
      const p = ctx.getPlayerPosition();

      // Slide North Gate up smoothly when lever pulled
      if (riverGateOpen && riverGateMesh.position.y < 4.5) {
        riverGateMesh.position.y += dt * 1.4;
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
          toPlayer.normalize();
          // Rigid slow turn + 1.85 m/s lumbering stalk
          const nextZ = rolangsPos.z + toPlayer.z * 1.85 * dt;
          const nextX = rolangsPos.x + toPlayer.x * 1.85 * dt;

          // FOLK HORROR RULE: Ro-langs is 1.88m rigid spine & CANNOT pass through z = -2.6 (1.15m Low Door)!
          const blockedByLowDoor = rolangsPos.z < -2.6 && nextZ >= -3.15;
          const blockedByRiverGate = !riverGateOpen && nextZ < -16.2;

          if (blockedByLowDoor) {
            rolangsPos.z = -3.15;
            rolangsPos.x += (0 - rolangsPos.x) * Math.min(1, dt * 1.8);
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
          } else if (!blockedByRiverGate) {
            // Simple dodge around dry well at (0, -9.8)
            const wellDist = Math.hypot(nextX, nextZ + 9.8);
            if (wellDist > 1.75) {
              rolangsPos.x = Math.max(-4.5, Math.min(4.5, nextX));
              rolangsPos.z = Math.max(-16.2, Math.min(-3.15, nextZ));
            } else {
              rolangsPos.x += (rolangsPos.x >= 0 ? 1 : -1) * 1.6 * dt;
            }
          }

          // 10 FPS stepped limb & stride animation!
          rolangs.group.position.set(
            Math.round(rolangsPos.x * 18) / 18,
            Math.abs(Math.sin(stepped10 * 5.5)) * 0.08,
            Math.round(rolangsPos.z * 18) / 18
          );
          rolangs.group.rotation.y = Math.atan2(p.x - rolangsPos.x, p.z - rolangsPos.z);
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
      ctx.scene.remove(root);
    },
  };
}
