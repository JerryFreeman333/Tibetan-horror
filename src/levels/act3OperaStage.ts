import * as THREE from 'three';
import { ActModule, AABBCollider, LevelContext, OperaBeatPhase } from '../data/types';
import { GlobalShaderUniforms, createCelMaterial, setShrineLights } from '../shaders/celMaterial';
import { createIllustratedSpriteMaterial, createTalismanMaterial } from '../shaders/talismanShaders';
import { ArtAssetKey, loadArtTexture } from '../textures/assetLibrary';
import { PALETTE } from '../data/palette';
import {
  addSolidBox,
  buildCarvedTibetanColumn,
  buildGuHuaianNPC,
  buildOperaTroupeMummy,
  buildPrayerFlagString,
  buildSkyDome,
  buildStandingRolangs,
  buildTibetanLowDoor,
  buildWorldButterLamp,
} from './levelUtils';
import { ElevationZone } from '../engine/playerController';

interface PatrollingSkeleton {
  actor: ReturnType<typeof buildOperaTroupeMummy>;
  pos: THREE.Vector3;
  waypoints: THREE.Vector3[];
  wpIdx: number;
  kneeling: boolean;
}

/**
 * 第三幕：《空台傀儡戏》（中上层 · 废弃露天藏戏台）
 * 严格按《第三幕_废弃藏戏台_白盒机关详案.md》+ 符咒扩展 TAL-07（扎西送灵麻布符）完整实现！
 * - 空间拓扑：南侧观众席 / 中央露天高台戏台 / 东侧乐师二层阁楼 / 西侧后台道具库(1.15m矮门) / 戏台下地窖暗道(1.4m) / 北侧吊桥绞盘室
 * - 12 秒鼓钹状态机：0–8s 鼓动期(戴蓝面具可潜行) / 8–9.5s 预警快鼓 / 9.5–12s 铜钹炸响定格(不可移动或转镜!)
 * - 路线 A (东阁楼)：金刚橛钉停断臂自动敲鼓 → 15 秒静默窗口 → 取【神鹿面具】
 * - 路线 B (西道具库)：1.15m 矮门 → 5 张水牛面具临界缺氧敲达玛鲁辨真(#4松石水纹) + 取【扎西送灵麻布符×3】→ 惊醒戏服起尸急撤矮门
 * - 路线 C (戏台地窖)：头顶木缝干尸窥视潜行 → 解红绳取【红面护法面具】
 * - 悬梁煞戏：按「左白鹿、中青牛、右赤面」挂齐三面 + 拍附扎西送灵符 → 三戏服 12 FPS 悬空起舞、干尸跪拜 → 戴【温巴蓝面具】三击达玛鲁送灵 → 升起北铁栅拉吊桥 → 2秒白屏过曝进入第四幕！
 */
export function createAct3OperaStage(
  globals: GlobalShaderUniforms,
  registerElevation: (z: ElevationZone) => void
): ActModule {
  let root = new THREE.Group();
  let ctx!: LevelContext;

  // Stage beat state machine
  let encounterStarted = false;
  let ritualComplete = false;
  let beatClock = 0; // 0..12s loop
  let currentPhase: OperaBeatPhase = 'DrumMove';
  let lastSlowDrumBeat = -1;
  let lastWarnTick = -1;
  let cymbalTriggeredThisCycle = false;
  let drumMutedTimer = 0; // 15s silence when Phurba pins East Loft severed-arm drum!

  // Entities
  let guNpc!: ReturnType<typeof buildGuHuaianNPC>;
  let skeletons: PatrollingSkeleton[] = [];
  let propRolangs!: ReturnType<typeof buildStandingRolangs>;
  let propRolangsActive = false;
  let propRolangsPos = new THREE.Vector3(-11.2, 0, -2.5);

  // Buffalo mask puzzle (5 masks, index 3 = 4th from left is TRUE!)
  let buffaloMeshes: THREE.Mesh[] = [];
  let buffaloRevealed = false;

  // Stage 3-hook hanging state (expected: left='deer', center='buffalo', right='red')
  const placedMasks: Record<'left' | 'center' | 'right', string | null> = {
    left: null,
    center: null,
    right: null,
  };
  let hookDisplays: Record<'left' | 'center' | 'right', THREE.Mesh> = {} as never;
  let hangingRobes: THREE.Mesh[] = [];
  let tashiAppliedCount = 0;
  let tashiSealMeshes: THREE.Mesh[] = [];
  let masksCorrectlyPlaced = false;
  let zhaxiDrumBeats = 0;

  // North Iron Gate & Drawbridge
  let northGateMesh!: THREE.Mesh;
  let northGateCol: AABBCollider | undefined;
  let winchPulled = false;

  // Beat HUD stamp
  const beatGlyphEl = document.getElementById('opera-beat-glyph')!;
  const beatLabelEl = document.getElementById('opera-beat-label')!;

  // Cellar trapdoor & red-eye peek flash
  let cellarPeekGlow!: THREE.Mesh;

  return {
    id: 3,
    name: '第三幕 · 空台傀儡戏',
    subtitle: '中上层宗堡中庭 · 废弃露天藏戏台',

    build(context: LevelContext) {
      ctx = context;
      root = new THREE.Group();
      ctx.scene.add(root);

      encounterStarted = false;
      ritualComplete = false;
      beatClock = 0;
      currentPhase = 'DrumMove';
      lastSlowDrumBeat = -1;
      lastWarnTick = -1;
      cymbalTriggeredThisCycle = false;
      drumMutedTimer = 0;
      skeletons = [];
      propRolangsActive = false;
      propRolangsPos.set(-11.2, 0, -2.5);
      buffaloMeshes = [];
      buffaloRevealed = false;
      placedMasks.left = null;
      placedMasks.center = null;
      placedMasks.right = null;
      hangingRobes = [];
      tashiAppliedCount = 0;
      tashiSealMeshes = [];
      masksCorrectlyPlaced = false;
      zhaxiDrumBeats = 0;
      winchPulled = false;

      // Twilight ochre & theatrical warm sunset lighting + Panoramic Twilight Sky Dome! (05_废弃露天藏戏台)
      globals.uKeyLightDir.value.set(-0.65, 0.50, -0.55).normalize();
      globals.uKeyLightColor.value.set('#F5BE7C');
      globals.uKeyLightIntensity.value = 0.96;
      globals.uAmbientColor.value.set('#584440');
      globals.uShadowTint.value.set(PALETTE.oxidizedIndigo);
      globals.uFogColor.value.set('#44302D');
      globals.uFogDensity.value = 0.015;
      globals.uDaylightMode.value = 0.35;
      setShrineLights(globals, [
        { pos: [0, 2.6, 0.2], color: '#FFC968', intensity: 2.2 },     // Central Opera Stage spotlight
        { pos: [10.6, 3.8, -1.5], color: '#FFB454', intensity: 1.6 }, // East Musician Loft
        { pos: [-11.5, 2.0, 0], color: '#E8A85A', intensity: 1.7 },   // West Prop Warehouse altar
        { pos: [2.0, 0.4, -3.2], color: '#FF9A4C', intensity: 1.4 },  // Understage Cellar lamp
      ]);
      ctx.scene.background = new THREE.Color('#342529');
      buildSkyDome(root, globals, 'sky_twilight', 0.0015);

      ctx.setEnvironmentAudio('OperaCourt');
      ctx.setPlayerPosition(0, 0, 11.2, 0);

      // Ensure player has core tools if jumped directly here
      ctx.inventory.hasLamp = true;
      ctx.inventory.hasDamaru = true;
      if (ctx.inventory.phurbaOwned < 1) {
        ctx.inventory.phurbaOwned = 2;
        ctx.inventory.phurbaHeld = 2;
      }

      // Main Courtyard Hand-Inked Stone Flagstone Floor
      const floor = new THREE.Mesh(
        new THREE.PlaneGeometry(36, 36),
        createCelMaterial(globals, {
          map: loadArtTexture('floor_flagstone'),
          color: '#DEC29E',
          uvScale: [11, 11],
        })
      );
      floor.rotation.x = -Math.PI / 2;
      root.add(floor);

      // Perimeter Dzong Courtyard Walls
      addSolidBox(root, ctx, globals, 0, 3.0, 13.5, 28, 6, 0.6, PALETTE.zadaOchre); // South wall
      addSolidBox(root, ctx, globals, -14.2, 3.0, 0, 0.6, 6, 28, PALETTE.zadaOchre); // Far West
      addSolidBox(root, ctx, globals, 13.5, 3.0, 0, 0.6, 6, 28, PALETTE.zadaOchre);  // Far East
      // North wall with Iron Portcullis Gate (x: -2..+2, z: -11.5)
      addSolidBox(root, ctx, globals, -8.2, 3.0, -11.5, 12.2, 6, 0.6, PALETTE.zadaOchre);
      addSolidBox(root, ctx, globals, 8.2, 3.0, -11.5, 11.6, 6, 0.6, PALETTE.zadaOchre);
      const gateObj = addSolidBox(root, ctx, globals, 0, 1.8, -11.5, 4.2, 3.6, 0.35, '#3E3331', { colliderId: 'opera_north_gate' });
      northGateMesh = gateObj.mesh;
      northGateCol = gateObj.collider;

      // === CENTRAL RAISED OPEN-AIR OPERA STAGE (x: -4.2..+4.2, z: -4.2..+2.2, y: 1.0) ===
      // Stage deck with hollow understage cellar below!
      addSolidBox(root, ctx, globals, 0, 0.5, -1.0, 8.4, 1.0, 6.4, '#6B482E', { noCollider: true });
      // Colliders framing stage perimeter except front stairs (z=2.2) & stage-left cellar opening (x=-4.2)
      registerElevation({
        minX: -4.3, maxX: 4.3, minZ: -4.3, maxZ: 2.3,
        getFloorY: (x, z) => {
          // If player entered the cellar crawlspace (y < 0.25 and x < -2.6 -> inside understage)
          return ctx.getPlayerPosition().y < 0.3 && z < 1.8 && x > -4.3 && x < 4.1 && ctx.isPlayerCrouching() ? -0.35 : 1.0;
        },
      });
      // South stairs onto Stage (z: 2.3..4.1, x: -1.6..1.6)
      for (let s = 0; s < 4; s++) {
        addSolidBox(root, null, globals, 0, 0.14 + s * 0.24, 3.8 - s * 0.45, 3.2, 0.24, 0.48, '#7A5437', { textured: false });
      }
      registerElevation({
        minX: -1.7, maxX: 1.7, minZ: 2.2, maxZ: 4.1,
        getFloorY: (_x, z) => Math.max(0, Math.min(1.0, (4.1 - z) / 1.9)),
      });

      // 4 Stage Carved Painted Timber Columns & Overhead Hanging Beam (y = 4.6)
      for (const [sx, sz] of [[-3.8, -3.8], [3.8, -3.8], [-3.8, 1.8], [3.8, 1.8]]) {
        buildCarvedTibetanColumn(root, ctx, globals, sx, 1.0, sz, 3.8, 0.24);
      }
      addSolidBox(root, null, globals, 0, 4.7, 1.6, 8.4, 0.35, 0.38, '#7A251E', { textured: false, preservePop: 0.9 });
      addSolidBox(root, null, globals, 0, 4.7, -3.6, 8.4, 0.35, 0.38, '#7A251E', { textured: false, preservePop: 0.9 });

      // Overhead Prayer Flags criss-crossing courtyard
      buildPrayerFlagString(root, globals, new THREE.Vector3(-8, 4.6, 8), new THREE.Vector3(8, 4.6, 8), 12, 1.1);
      buildPrayerFlagString(root, globals, new THREE.Vector3(-8, 4.8, -6), new THREE.Vector3(8, 4.8, -6), 12, 1.1);

      // 3 Hanging Empty Opera Costumes + 3 Mask Hook Slots (Left / Center / Right) + TAL-07 Tashi Linen Seal mounts
      const robeColors = ['#C4512C', '#2B4E6E', '#9C2420'];
      const hookSlots: Array<{ key: 'left' | 'center' | 'right'; x: number; label: string }> = [
        { key: 'left', x: -2.1, label: '左悬梁挂钩' },
        { key: 'center', x: 0, label: '中悬梁挂钩' },
        { key: 'right', x: 2.1, label: '右悬梁挂钩' },
      ];

      hookSlots.forEach((slot, idx) => {
        const robe = new THREE.Mesh(
          new THREE.BoxGeometry(0.95, 1.85, 0.24),
          createCelMaterial(globals, { color: robeColors[idx], windStrength: 0.55, preserveColorInThangka: 0.95 })
        );
        robe.position.set(slot.x, 2.75, -1.6);
        root.add(robe);
        hangingRobes.push(robe);

        // Real Concept Art Mask display above costume
        const maskDisp = new THREE.Mesh(
          new THREE.PlaneGeometry(0.82, 0.92),
          createIllustratedSpriteMaterial(globals, loadArtTexture('mask_deer'), { warmBoost: 0.4, goldRim: 0.85 })
        );
        maskDisp.position.set(slot.x, 3.88, -1.42);
        maskDisp.visible = false;
        root.add(maskDisp);
        hookDisplays[slot.key] = maskDisp;

        // TAL-07 Real Concept Art Tashi Linen Seal visual on costume
        const tashiMesh = new THREE.Mesh(
          new THREE.PlaneGeometry(0.42, 0.78),
          createTalismanMaterial(globals, loadArtTexture('tal_strip'))
        );
        tashiMesh.position.set(slot.x, 2.75, -1.46);
        tashiMesh.visible = false;
        root.add(tashiMesh);
        tashiSealMeshes.push(tashiMesh);

        // Interactable Hook!
        ctx.addInteractable({
          id: `act3_hook_${slot.key}`,
          mesh: robe,
          label: slot.label,
          range: 3.4,
          enabled: true,
          getPrompt: () => {
            if (masksCorrectlyPlaced) {
              if (!tashiMesh.visible && ctx.inventory.tashiSeals > 0) {
                return `按 E 为戏服拍附《扎西》送灵麻布符 (${tashiAppliedCount}/3)`;
              }
              return null;
            }
            const cur = placedMasks[slot.key];
            if (cur) return `${slot.label}（已挂：${cur}）· 按 E 取下重排`;
            const avail: string[] = [];
            if (ctx.inventory.hasDeerMask && !Object.values(placedMasks).includes('神鹿面具')) avail.push('神鹿面具');
            if (ctx.inventory.hasBuffaloMask && !Object.values(placedMasks).includes('水牛面具')) avail.push('水牛面具');
            if (ctx.inventory.hasRedMask && !Object.values(placedMasks).includes('红面护法')) avail.push('红面护法');
            if (avail.length === 0) return `${slot.label}（尚无可用正戏面具——前往东阁楼/西衣库/戏台地窖寻回）`;
            return `按 E 悬梁挂上【${avail[0]}】至${slot.label}`;
          },
          onInteract: () => {
            if (masksCorrectlyPlaced) {
              if (!tashiMesh.visible && ctx.inventory.tashiSeals > 0) {
                ctx.inventory.tashiSeals -= 1;
                tashiMesh.visible = true;
                tashiAppliedCount++;
                ctx.playSound('talisman_ward_hit', 1.0);
              }
              return;
            }
            if (placedMasks[slot.key]) {
              placedMasks[slot.key] = null;
              maskDisp.visible = false;
              ctx.playSound('pickup');
              return;
            }
            const nextMask: { name: string; texKey: ArtAssetKey } | null =
              ctx.inventory.hasDeerMask && !Object.values(placedMasks).includes('神鹿面具') ? { name: '神鹿面具', texKey: 'mask_deer' } :
              ctx.inventory.hasBuffaloMask && !Object.values(placedMasks).includes('水牛面具') ? { name: '水牛面具', texKey: 'mask_buffalo' } :
              ctx.inventory.hasRedMask && !Object.values(placedMasks).includes('红面护法') ? { name: '红面护法', texKey: 'mask_red' } : null;

            if (!nextMask) return;
            placedMasks[slot.key] = nextMask.name;
            (maskDisp.material as THREE.ShaderMaterial).uniforms.uMap.value = loadArtTexture(nextMask.texKey);
            maskDisp.visible = true;
            ctx.playSound('pickup');

            // Apply Tashi seal automatically if player already collected them
            if (!tashiMesh.visible && ctx.inventory.tashiSeals > 0) {
              ctx.inventory.tashiSeals -= 1;
              tashiMesh.visible = true;
              tashiAppliedCount++;
              ctx.playSound('talisman_ward_hit', 0.8);
            }

            // Check when all 3 hooks filled!
            if (placedMasks.left && placedMasks.center && placedMasks.right) {
              if (
                placedMasks.left === '神鹿面具' &&
                placedMasks.center === '水牛面具' &&
                placedMasks.right === '红面护法'
              ) {
                masksCorrectlyPlaced = true;
                ctx.playSound('mantra_activate', 1.0);
                // Courtyard skeletons kneel facing stage!
                for (const sk of skeletons) sk.kneeling = true;
                ctx.setObjective('三面具按「左白鹿、中青牛、右赤面」归位！站定戏台中央、按 M 戴上【温巴蓝面具】，按 R / 右键 平稳三击【达玛鲁】煞戏送灵！');
              } else {
                // Wrong order penalty!
                ctx.playSound('wrong_screech', 1.0);
                ctx.physiology.bloodOxygen = Math.max(12, ctx.physiology.bloodOxygen - 20);
                ctx.addScreenShake(0.26);
                ctx.sayLine('VO_LIN_ENV_WRONG_ORDER');
                // Drop masks back off hooks so player re-hangs correctly
                (['left', 'center', 'right'] as const).forEach((k) => {
                  placedMasks[k] = null;
                  hookDisplays[k].visible = false;
                });
              }
            }
          },
        });
      });

      // Opening Gu Huaian NPC sitting on stage chair + Wenba Blue Mask + Opera Master's Will Trunk
      guNpc = buildGuHuaianNPC(globals, false);
      guNpc.group.position.set(0, 1.0, 0.4);
      root.add(guNpc.group);

      const wenbaProp = new THREE.Mesh(
        new THREE.PlaneGeometry(0.55, 0.62),
        createIllustratedSpriteMaterial(globals, loadArtTexture('mask_wenba'), { warmBoost: 0.4, goldRim: 0.9 })
      );
      wenbaProp.position.set(0, 1.55, 0.6);
      wenbaProp.visible = false;
      root.add(wenbaProp);

      ctx.addInteractable({
        id: 'act3_wenba_mask',
        mesh: wenbaProp,
        label: '拾取【温巴蓝面具】（按 M 佩戴伪装）并阅读《藏戏班主遗书》',
        range: 3.2,
        enabled: false,
        onInteract: () => {
          ctx.inventory.hasWenbaMask = true;
          wenbaProp.visible = false;
          ctx.removeInteractable('act3_wenba_mask');
          ctx.playSound('pickup');
          ctx.unlockNote('NOTE_OPERA_WILL');
          ctx.showNote('NOTE_OPERA_WILL');
          ctx.saySequence(['VO_LIN_ACT3_04', 'VO_GHA_ACT3_06'], 0.5);
          ctx.setObjective('按 M 戴温巴蓝面具，听鼓走路、听钹绝对静止！分三路寻回：【东阁楼·神鹿】、【西道具库·水牛与扎西符】、【戏台地窖·红面】');
        },
      });

      // === SOUTH AUDIENCE SEATING & 3 PATROLLING SKELETON OPERA MUMMIES ===
      for (let i = -3; i <= 3; i++) {
        if (i === 0) continue;
        const seated = buildOperaTroupeMummy(globals, i % 2 === 0 ? 'skull' : 'wenba', true);
        seated.group.position.set(i * 1.9, 0, 9.2);
        seated.group.rotation.y = Math.PI;
        root.add(seated.group);
      }

      const patrolRoutes = [
        [new THREE.Vector3(-4.5, 0, 5.2), new THREE.Vector3(4.5, 0, 5.2), new THREE.Vector3(5.6, 0, -5.5)],
        [new THREE.Vector3(5.2, 0, 4.0), new THREE.Vector3(5.2, 0, -6.5), new THREE.Vector3(-1.5, 0, -6.5)],
        [new THREE.Vector3(-5.2, 0, -5.8), new THREE.Vector3(-5.2, 0, 4.5), new THREE.Vector3(1.5, 0, 6.2)],
      ];
      patrolRoutes.forEach((wps) => {
        const actor = buildOperaTroupeMummy(globals, 'skull', false);
        actor.group.position.copy(wps[0]);
        root.add(actor.group);
        skeletons.push({ actor, pos: wps[0].clone(), waypoints: wps, wpIdx: 1, kneeling: false });
      });

      // === ROUTE A: EAST MUSICIAN'S 2ND-FLOOR LOFT (x: 8.0..12.8, y: 2.6, z: -4..+3) ===
      addSolidBox(root, ctx, globals, 10.4, 2.45, -0.5, 4.8, 0.3, 7.2, '#6E4C32'); // Loft floor deck
      // Wooden access ramp/ladder along z: 3.0..7.2
      for (let r = 0; r < 9; r++) {
        addSolidBox(root, null, globals, 9.2, 0.15 + r * 0.30, 6.8 - r * 0.45, 1.8, 0.2, 0.42, '#7D5435', { textured: false });
      }
      registerElevation({
        minX: 8.1, maxX: 12.8, minZ: -4.2, maxZ: 7.2,
        getFloorY: (_x, z) => (z <= 3.1 ? 2.6 : Math.max(0, ((7.2 - z) / 4.1) * 2.6)),
      });

      // Auto-beating single-headed opera drum + Deer Mask locked in mortise!
      const loftDrum = new THREE.Mesh(
        new THREE.CylinderGeometry(0.55, 0.55, 0.32, 14),
        createCelMaterial(globals, { color: PALETTE.gugeCinnabar, emissiveColor: PALETTE.butterGold, emissiveIntensity: 0.28, preserveColorInThangka: 1.0 })
      );
      loftDrum.rotation.z = Math.PI / 2;
      loftDrum.position.set(11.0, 3.45, -1.8);
      root.add(loftDrum);

      const deerMaskProp = new THREE.Mesh(
        new THREE.PlaneGeometry(0.62, 0.68),
        createIllustratedSpriteMaterial(globals, loadArtTexture('mask_deer'), { warmBoost: 0.4, goldRim: 0.9 })
      );
      deerMaskProp.position.set(10.65, 3.15, -1.1);
      deerMaskProp.rotation.y = -Math.PI / 2;
      root.add(deerMaskProp);

      ctx.addInteractable({
        id: 'act3_east_drum',
        mesh: loftDrum,
        label: '东阁楼断臂藏戏鼓',
        range: 3.2,
        enabled: true,
        getPrompt: () => {
          if (ctx.inventory.hasDeerMask) return drumMutedTimer > 0 ? '断臂鼓已被金刚橛钉停静默中' : null;
          if (drumMutedTimer <= 0) return '按 E 用【青铜金刚橛】钉停断臂鼓（全场静默 15 秒并解锁神鹿面具！）';
          return '按 E 取走卡在鼓架木榫内的【神鹿面具】！';
        },
        onInteract: () => {
          if (ctx.inventory.hasDeerMask) return;
          if (drumMutedTimer <= 0) {
            drumMutedTimer = 15.0;
            ctx.playSound('phurba_pin', 1.0);
            ctx.sayLine('VO_LIN_ACT3_05');
          } else {
            ctx.inventory.hasDeerMask = true;
            deerMaskProp.visible = false;
            ctx.removeInteractable('act3_east_drum');
            ctx.playSound('pickup');
            ctx.sayLine('VO_GHA_ACT3_07');
          }
        },
      });

      // === ROUTE B: WEST BACKSTAGE PROP WAREHOUSE (x: -13.8..-7.0, z: -6.5..+2.5) ===
      // Wall separating courtyard & warehouse with 1.15m Tibetan Low Door at x=-7.0, z=0!
      buildTibetanLowDoor(root, ctx, globals, -7.0, 0, 0, 'Z', 9.0, 4.2);
      addSolidBox(root, ctx, globals, -10.5, 2.1, -4.6, 7.2, 4.2, 0.45, PALETTE.deepEarth);
      addSolidBox(root, ctx, globals, -10.5, 2.1, 4.6, 7.2, 4.2, 0.45, PALETTE.deepEarth);

      // Hanging brocade robe maze dividers inside warehouse
      addSolidBox(root, ctx, globals, -9.2, 1.5, -1.6, 0.25, 3.0, 2.6, '#7C2B25', { textured: false, preservePop: 0.85 });
      addSolidBox(root, ctx, globals, -10.6, 1.5, 1.5, 0.25, 3.0, 2.6, '#264463', { textured: false, preservePop: 0.85 });

      // TAL-07 Pickup: 3x 《扎西》送灵麻布符 on side crate
      const tashiBundle = new THREE.Mesh(
        new THREE.PlaneGeometry(0.58, 0.78),
        createTalismanMaterial(globals, loadArtTexture('tal_strip'))
      );
      tashiBundle.position.set(-8.6, 1.1, 3.6);
      tashiBundle.rotation.x = -Math.PI / 3;
      root.add(tashiBundle);
      ctx.addInteractable({
        id: 'act3_tashi_seals',
        mesh: tashiBundle,
        label: '收集【《扎西》送灵麻布符 ×3】（贴附戏服煞戏）',
        range: 3.0,
        enabled: true,
        onInteract: () => {
          ctx.inventory.tashiSeals = 3;
          tashiBundle.visible = false;
          ctx.removeInteractable('act3_tashi_seals');
          ctx.playSound('pickup');
        },
      });

      // Altar with 5 IDENTICAL Real Concept Art Water Buffalo Masks (#4 from left = idx 3 is TRUE!)
      addSolidBox(root, ctx, globals, -12.9, 0.5, 0, 1.1, 1.0, 6.2, '#6E523A');
      for (let i = 0; i < 5; i++) {
        const mz = -2.2 + i * 1.1;
        const mMat = createIllustratedSpriteMaterial(globals, loadArtTexture('mask_buffalo'), {
          warmBoost: 0.42,
          goldRim: 0.9,
        });
        const mMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.68, 0.72), mMat);
        mMesh.position.set(-12.3, 1.38, mz);
        mMesh.rotation.y = Math.PI / 2;
        root.add(mMesh);
        buffaloMeshes.push(mMesh);

        const maskIdx = i;
        ctx.addInteractable({
          id: `act3_buffalo_${i}`,
          mesh: mMesh,
          label: `水牛面具（左数第 ${i + 1} 张）`,
          range: 2.8,
          enabled: true,
          getPrompt: () => {
            if (ctx.inventory.hasBuffaloMask) return null;
            return buffaloRevealed
              ? `按 E 拿起水牛面具 #${maskIdx + 1}${maskIdx === 3 ? '（松石镇水波纹真品！）' : '（渗血朱砂赝品）'}`
              : `水牛面具 #${maskIdx + 1}（五张完全一致——压低血氧至临界并按 R 敲达玛鲁辨真！）`;
          },
          onInteract: () => {
            if (ctx.inventory.hasBuffaloMask) return;
            if (maskIdx === 3) {
              ctx.inventory.hasBuffaloMask = true;
              mMesh.visible = false;
              for (let k = 0; k < 5; k++) ctx.removeInteractable(`act3_buffalo_${k}`);
              ctx.playSound('pickup');
              ctx.playSound('rolangs_rise', 1.0);
              propRolangsActive = true;
              propRolangs.group.visible = true;
              ctx.saySequence(['VO_GHA_ACT3_08', 'VO_LIN_ACT3_07'], 0.6);
              ctx.setObjective('真品【水牛面具】到手！戏服起尸苏醒，立刻按 C 弯腰冲回 1.15m 矮门！');
            } else {
              // Cursed fake burns O2!
              ctx.physiology.bloodOxygen = Math.max(12, ctx.physiology.bloodOxygen - 16);
              ctx.playSound('talisman_corrupt_whisper', 1.0);
              ctx.addScreenShake(0.2);
              ctx.sayLine('VO_LIN_ENV_FAKE_MASK');
            }
          },
        });
      }

      // Dormant Ro-langs actor inside prop warehouse
      propRolangs = buildStandingRolangs(globals);
      propRolangs.group.position.copy(propRolangsPos);
      propRolangs.group.visible = false;
      root.add(propRolangs.group);

      // === ROUTE C: UNDERSTAGE CELLAR (Beneath Stage: x: -3.5..+3.5, z: -3.5..+1.5, y: -0.35) ===
      // Low 1.4m crawlspace entered by crouching at stage-left opening (-4.4, 0, -1.0)
      cellarPeekGlow = new THREE.Mesh(
        new THREE.PlaneGeometry(4.5, 0.35),
        new THREE.MeshBasicMaterial({ color: 0xc83226, transparent: true, opacity: 0.0, side: THREE.DoubleSide })
      );
      cellarPeekGlow.rotation.x = Math.PI / 2;
      cellarPeekGlow.position.set(0, 0.85, -1.0);
      root.add(cellarPeekGlow);

      const redMaskProp = new THREE.Mesh(
        new THREE.PlaneGeometry(0.60, 0.66),
        createIllustratedSpriteMaterial(globals, loadArtTexture('mask_red'), { warmBoost: 0.4, goldRim: 0.9 })
      );
      redMaskProp.position.set(2.5, 0.35, -3.2);
      root.add(redMaskProp);
      buildWorldButterLamp(root, globals, 2.0, 0.02, -3.2);

      ctx.addInteractable({
        id: 'act3_red_mask',
        mesh: redMaskProp,
        label: '小心解开戏台地窖红绳，取走【红面护法面具】',
        range: 3.0,
        enabled: true,
        onInteract: () => {
          if (ctx.inventory.hasRedMask) return;
          ctx.inventory.hasRedMask = true;
          redMaskProp.visible = false;
          ctx.removeInteractable('act3_red_mask');
          ctx.playSound('pickup');
          ctx.sayLine('VO_LIN_ACT3_08');
        },
      });

      // === DAMARU LISTENER FOR ACT 3 (Buffalo Mask Truth + Stage Zhaxi 3-Beat Finale!) ===
      ctx.registerDamaruListener((origin) => {
        // 1) In West Prop Warehouse during critical hypoxia -> reveal Buffalo Mask #4 turquoise water ripples vs fake blood cracks!
        if (origin.x < -7.0 && ctx.physiology.bloodOxygen <= 48 && !buffaloRevealed) {
          buffaloRevealed = true;
          buffaloMeshes.forEach((m, idx) => {
            (m.material as THREE.ShaderMaterial).uniforms.uBuffaloEffect.value = idx === 3 ? 1.0 : -1.0;
          });
          propRolangsActive = true;
          propRolangs.group.visible = true;
          ctx.playSound('rolangs_rise', 0.9);
          ctx.sayLine('VO_LIN_ACT3_06');
          return;
        }

        // 2) On Center Stage after 3 Masks placed correctly -> 3 Zhaxi Damaru Beats while wearing Wenba Mask!
        if (masksCorrectlyPlaced && !ritualComplete && Math.hypot(origin.x, origin.z + 0.5) < 4.5) {
          if (!ctx.inventory.wearingMask) {
            ctx.setObjective('必须先按 M 戴上【温巴蓝面具】，再敲响三声【达玛鲁】完成《扎西》煞戏送灵！');
            return;
          }
          zhaxiDrumBeats++;
          const idx = zhaxiDrumBeats - 1;
          if (hangingRobes[idx]) hangingRobes[idx].visible = false;
          if (tashiSealMeshes[idx]) tashiSealMeshes[idx].visible = false;
          ctx.playSound('mantra_activate', 0.9);

          if (zhaxiDrumBeats === 1) {
            ctx.sayLine('VO_LIN_ACT3_09');
            ctx.setObjective('第一鼓：白鹿引魂（继续按 R 敲响第二鼓！）');
          } else if (zhaxiDrumBeats === 2) {
            ctx.setObjective('第二鼓：青牛渡厄（继续按 R 敲响第三鼓终局煞戏！）');
          } else if (zhaxiDrumBeats >= 3) {
            ritualComplete = true;
            beatGlyphEl.classList.add('hidden');
            if (northGateCol) northGateCol.enabled = false;
            ctx.playSound('kangling', 1.0);
            ctx.sayLine('VO_GHA_ACT3_09');
            ctx.setObjective('三鼓煞戏礼成，北侧铁栅已升起！前往北门拉动吊桥绞盘并推门迈向【第四幕·白昼红影】');
          }
        }
      });

      // === NORTH CLIFF DRAWBRIDGE WINCH & EXIT DOOR (z: -12.5..-14.8) ===
      const winch = new THREE.Mesh(
        new THREE.CylinderGeometry(0.32, 0.32, 1.1, 10),
        createCelMaterial(globals, { color: PALETTE.butterGold, emissiveColor: PALETTE.gugeCinnabar, emissiveIntensity: 0.45, preserveColorInThangka: 1.0 })
      );
      winch.position.set(1.5, 1.0, -13.2);
      root.add(winch);

      ctx.addInteractable({
        id: 'act3_north_exit',
        mesh: winch,
        label: '拉下吊桥绞盘，推开厚木门迈入第四幕【白昼绝壁】',
        range: 3.6,
        enabled: true,
        onInteract: () => {
          if (!ritualComplete) return;
          winchPulled = true;
          ctx.playSound('collapse', 0.7);
          // 2.0-second PURE BONE-WHITE OVEREXPOSURE FLASH into Act 4!
          ctx.transitionToAct(4, true);
        },
      });

      // Start opening confrontation
      ctx.saySequence(['VO_GHA_ACT3_01', 'VO_LIN_ACT3_01', 'VO_GHA_ACT3_02', 'VO_LIN_ACT3_02', 'VO_GHA_ACT3_04'], 0.35);
      ctx.setObjective('走近暮色戏台与顾怀安对峙……');
    },

    update(dt: number, elapsed: number, stepped12: number, stepped10: number) {
      const p = ctx.getPlayerPosition();

      // Trigger explosive bronze cymbal & wake opera troupe once player approaches stage!
      if (!encounterStarted && p.z < 7.8) {
        encounterStarted = true;
        ctx.playSound('opera_cymbal', 1.0);
        ctx.addScreenShake(0.28);
        guNpc.group.visible = false;
        const wenbaMesh = root.children.find(() => false);
        void wenbaMesh;
        // Reveal Wenba Blue Mask on stage
        ctx.addInteractable({
          id: 'act3_wenba_pickup_live',
          mesh: new THREE.Object3D(),
          getWorldPos: () => new THREE.Vector3(0, 1.4, 0.5),
          label: '拾取戏台木椅上的【温巴蓝面具】与《藏戏班主遗书》',
          range: 3.4,
          enabled: true,
          onInteract: () => {
            ctx.inventory.hasWenbaMask = true;
            ctx.removeInteractable('act3_wenba_pickup_live');
            ctx.playSound('pickup');
            ctx.unlockNote('NOTE_OPERA_WILL');
            ctx.showNote('NOTE_OPERA_WILL');
            ctx.saySequence(['VO_LIN_ACT3_04', 'VO_GHA_ACT3_06'], 0.5);
            ctx.setObjective('按 M 佩戴【温巴蓝面具】，听鼓潜行、听钹立定！集齐三面具：东阁楼神鹿、西道具库水牛(左4)、戏台下地窖红面');
          },
        });
        // Add Real Concept Art Wenba Blue Mask on stage chair
        const glowMask = new THREE.Mesh(
          new THREE.PlaneGeometry(0.72, 0.80),
          createIllustratedSpriteMaterial(globals, loadArtTexture('mask_wenba'), {
            unlit: true,
            goldRim: 1.0,
          })
        );
        glowMask.position.set(0, 1.52, 0.5);
        root.add(glowMask);

        beatGlyphEl.classList.remove('hidden');
        ctx.sayLine('VO_LIN_ACT3_03');
      }

      // Lift North Gate smoothly after Zhaxi Finale
      if (ritualComplete && northGateMesh.position.y < 5.4) {
        northGateMesh.position.y += dt * 1.8;
      }

      // 12 FPS inflated hanging costumes dancing once all 3 masks hung!
      if (masksCorrectlyPlaced && !ritualComplete) {
        hangingRobes.forEach((r, idx) => {
          r.rotation.y = Math.sin(stepped12 * 5.0 + idx) * 0.45;
          r.position.y = 2.75 + Math.sin(stepped12 * 6.0 + idx * 2) * 0.18;
        });
      }

      // === 12-SECOND TIBETAN OPERA DRUM / CYMBAL STATE MACHINE ===
      if (encounterStarted && !ritualComplete && !masksCorrectlyPlaced) {
        if (drumMutedTimer > 0) {
          drumMutedTimer = Math.max(0, drumMutedTimer - dt);
          currentPhase = 'Muted';
          beatGlyphEl.className = 'opera-beat-glyph muted';
          beatLabelEl.textContent = `鼓停静默 · ${Math.ceil(drumMutedTimer)}s`;
          ctx.setOperaBeatAudio('Muted');
        } else {
          beatClock = (beatClock + dt) % 12.0;

          if (beatClock < 8.0) {
            currentPhase = 'DrumMove';
            cymbalTriggeredThisCycle = false;
            beatGlyphEl.className = 'opera-beat-glyph';
            beatLabelEl.textContent = '鼓动 · 戴面具行步';
            const slowIdx = Math.floor(beatClock / 1.5);
            if (slowIdx !== lastSlowDrumBeat) {
              lastSlowDrumBeat = slowIdx;
              ctx.playSound('opera_drum', 0.85);
            }
          } else if (beatClock < 9.5) {
            currentPhase = 'Warn';
            beatGlyphEl.className = 'opera-beat-glyph warn';
            beatLabelEl.textContent = '急鼓预警 · 准备定格！';
            const warnIdx = Math.floor((beatClock - 8.0) / 0.25);
            if (warnIdx !== lastWarnTick) {
              lastWarnTick = warnIdx;
              ctx.playSound('opera_drum_fast', 0.9);
            }
          } else {
            currentPhase = 'CymbalFreeze';
            beatGlyphEl.className = 'opera-beat-glyph freeze';
            beatLabelEl.textContent = '哐——！绝对静止定格！';
            if (!cymbalTriggeredThisCycle) {
              cymbalTriggeredThisCycle = true;
              ctx.playSound('opera_cymbal', 1.0);
              ctx.addScreenShake(0.14);
            }
          }
          ctx.setOperaBeatAudio(currentPhase);
        }

        // Check Understage Cellar 3cm ceiling slit peeking during Cymbal Freeze!
        const inCellar = p.y < 0.2 && Math.abs(p.x) < 4.0 && p.z > -4.2 && p.z < 1.8;
        const inWarehouse = p.x < -7.2;
        const inCourtyardOpen = !inCellar && !inWarehouse && p.y < 2.2;

        (cellarPeekGlow.material as THREE.MeshBasicMaterial).opacity =
          currentPhase === 'CymbalFreeze' && inCellar ? 0.72 : 0.0;

        if (currentPhase === 'CymbalFreeze') {
          if (inCellar && (ctx.isPlayerMoving() || ctx.inventory.lampLit)) {
            ctx.physiology.avidyaThreat = Math.min(100, ctx.physiology.avidyaThreat + dt * 48);
          } else if (inCourtyardOpen) {
            // Wearing mask: moving OR turning camera sharply blows disguise!
            if (ctx.inventory.wearingMask) {
              if (ctx.isPlayerMoving() || ctx.getPlayerTurnSpeed() > 1.8) {
                ctx.physiology.avidyaThreat = Math.min(100, ctx.physiology.avidyaThreat + dt * 65);
                if (ctx.physiology.avidyaThreat > 95) {
                  ctx.triggerSungwaOrDie('铜钹炸响瞬间移动或转镜，被戏班干尸识破活人身份！——钹响 2.5 秒内务必彻底静止。');
                }
              }
            } else {
              // Naked face during Cymbal Freeze in open courtyard -> all skeletons snap-stare!
              ctx.physiology.avidyaThreat = Math.min(100, ctx.physiology.avidyaThreat + dt * 52);
              if (ctx.physiology.avidyaThreat > 96) {
                ctx.triggerSungwaOrDie('未戴【温巴蓝面具】暴露在铜钹凝视之下！——请按 M 戴上面具伪装，或在盲区摘面换气。');
              }
            }
          }
        }

        // Update 3 patrolling Skeleton Mummies (10 FPS stepped motion)
        for (const sk of skeletons) {
          if (sk.kneeling) {
            sk.actor.group.scale.y = 0.65;
            sk.actor.group.lookAt(0, 1.0, -1.0);
            continue;
          }
          if (currentPhase === 'CymbalFreeze') {
            // Snap-stare at player!
            sk.actor.headPivot.lookAt(p.x, p.y + 1.5, p.z);
          } else {
            const target = sk.waypoints[sk.wpIdx];
            const dir = new THREE.Vector3().subVectors(target, sk.pos);
            if (dir.length() < 0.6) {
              sk.wpIdx = (sk.wpIdx + 1) % sk.waypoints.length;
            } else {
              dir.normalize();
              const speed = currentPhase === 'Muted' ? 0.6 : 1.55;
              sk.pos.addScaledVector(dir, speed * dt);
              sk.actor.group.position.set(
                Math.round(sk.pos.x * 16) / 16,
                Math.abs(Math.sin(stepped10 * 5.0)) * 0.06,
                Math.round(sk.pos.z * 16) / 16
              );
              sk.actor.group.rotation.y = Math.atan2(dir.x, dir.z);
            }

            // Close proximity check if unmasked in open courtyard
            const dPlayer = Math.hypot(p.x - sk.pos.x, p.z - sk.pos.z);
            if (inCourtyardOpen && dPlayer < (ctx.inventory.wearingMask ? 1.45 : 3.6) && currentPhase !== 'Muted') {
              ctx.physiology.avidyaThreat = Math.min(100, ctx.physiology.avidyaThreat + dt * 42);
              if (dPlayer < 1.05 && !ctx.inventory.wearingMask) {
                ctx.triggerSungwaOrDie('赤面直撞巡逻骷髅干尸！——在庭院请按 M 戴上温巴蓝面具保持距离。');
              }
            }
          }
        }
      }

      // West Prop Warehouse Ro-langs Actor (blocked by 1.15m Low Door at x = -7.0!)
      if (propRolangsActive) {
        const dx = p.x - propRolangsPos.x;
        const dz = p.z - propRolangsPos.z;
        const dist = Math.hypot(dx, dz);
        if (p.x < -7.1 && dist > 0.5) {
          propRolangsPos.x = Math.min(-7.55, propRolangsPos.x + (dx / dist) * 1.9 * dt);
          propRolangsPos.z = Math.max(-4.1, Math.min(4.1, propRolangsPos.z + (dz / dist) * 1.9 * dt));
          propRolangs.group.position.set(
            Math.round(propRolangsPos.x * 16) / 16,
            Math.abs(Math.sin(stepped10 * 6)) * 0.07,
            Math.round(propRolangsPos.z * 16) / 16
          );
          propRolangs.group.rotation.y = Math.atan2(dx, dz);
          if (dist < 1.05) {
            const saved = ctx.triggerSungwaOrDie('被道具库戏服起尸抓住！——拿到左数第4张真水牛面具后立刻按 C 弯腰冲出 1.15m 矮门！');
            if (saved) propRolangsPos.set(-12.5, 0, -3.5);
          }
        }
      }
      void elapsed;
      void winchPulled;
    },

    dispose() {
      beatGlyphEl.classList.add('hidden');
      ctx.scene.remove(root);
    },
  };
}
