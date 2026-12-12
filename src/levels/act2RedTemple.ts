import * as THREE from 'three';
import { ActModule, AABBCollider, LevelContext } from '../data/types';
import { GlobalShaderUniforms, createCelMaterial, lightRig, setShrineLights } from '../shaders/celMaterial';
import {
  createMantraRevealMaterial,
  createUnlitThangkaEntityMaterial,
} from '../shaders/talismanShaders';
import { getMantraWheelTexture } from '../textures/proceduralArt';
import { loadArtTexture } from '../textures/assetLibrary';
import { PALETTE } from '../data/palette';
import {
  buildCarvedTibetanColumn, buildCofferedCeiling, buildPrayerFlagString, buildSilkTempleBanner,
  buildWorldButterLamp, collectSolids, createPursuit, movingBody, pedestalLamp,
} from './levelUtils';
import {
  Point, Scenery, buildGugeAltarEnsemble, cabinet, clerestory, cobweb, collider, drum, fieldNote, fieldRecorder,
  fitCollider, liftGate, offeringChest, paintedRail, plasterWall, portal, releaseLevel, rubble, shaft, stone,
  paving, tieBeam, vessel, walnut,
} from './sceneArchitecture';

const windowCenter: Point = [-3.18, 5.86, -7.95];
const lightFoot: Point = [0.9, 0, 1.42];

function templeWalls(hall: Scenery, ctx: LevelContext, globals: GlobalShaderUniforms) {
  paving(hall, 0, 0, 16.8, 16.8, '#B4A089', {
    contacts: [[0, 0, 2.76, 1.59], [3.6, 3.6, 1, 1], [-3.6, 3.6, 1, 1], [3.6, -3.6, 1, 1], [-3.6, -3.6, 1, 1],
      [-7.25, -4.4, 0.76, 1.85], [7.25, 4.4, 0.76, 1.85], [-7.25, 4.34, 0.76, 1.85], [5.39, -7.32, 1.85, 0.76]],
  });
  paving(hall, 0, -12.4, 5.4, 8);
  collider(ctx, 0, 3.4, 8.01, 16.6, 6.8, 0.5);
  plasterWall(hall, 0, 7.95, Math.PI, 16.65, 7.12);
  for (const sign of [-1, 1]) {
    collider(ctx, sign * 8.01, 3.4, 0, 0.5, 6.8, 16.6);
    collider(ctx, sign * 5, 3.4, -8.01, 6.6, 6.8, 0.5);
    collider(ctx, sign * 2.31, 2.2, -12.2, 0.5, 4.4, 8.2);
    const wall = plasterWall(hall, sign * 7.95, 0, -sign * Math.PI / 2, 16.65, 7.12);
    paintedRail(wall, 0, 6.53, 0, 16.66, 0.32, 0.2);
    plasterWall(hall, sign * 2.25, -12.2, -sign * Math.PI / 2, 8.25, 4.45, '#937B68');
    for (const south of [-5.95, 5.95]) {
      rubble(hall, sign * 7.42, 0, south + Math.sign(south) * 0.36, 11, sign * south * 4, 0.62, ctx);
      fitCollider(ctx, vessel(hall, sign * 6.52, 0, south, 0.86), 'corner_jar');
      cobweb(hall, [sign * 7.84, 6.68, south], -sign * 1.66, 1.63);
    }
  }
  collider(ctx, 0, 5.3, -8.2, 3.6, 3, 0.5);
  collider(ctx, 0, 2.2, -15.77, 5.6, 4.4, 0.69, 'temple_exit');
  plasterWall(hall, 0, -15.98, 0, 5.6, 4.45);
  plasterWall(hall, 5, -7.95, 0, 6.6, 7.12);
  plasterWall(hall, 0, -7.95, 0, 3.41, 3.51, stone, 3.61);
  plasterWall(hall, -5, -7.95, 0, 6.6, 5.07);
  plasterWall(hall, -5, -7.95, 0, 6.6, 0.47, stone, 6.65);
  plasterWall(hall, -6.13, -7.95, 0, 4.34, 1.58, stone, 5.07);
  plasterWall(hall, -2.05, -7.95, 0, 0.7, 1.58, stone, 5.07);
  clerestory(hall.at(...windowCenter), 1.56, 1.58, true);
  const fresco = new THREE.Mesh(new THREE.PlaneGeometry(5.36, 5.36), createCelMaterial(globals, {
    map: loadArtTexture('mural_full_south'), muralMap: loadArtTexture('mural_weathered'), muralPersistentReveal: 0.18,
  }));
  fresco.position.set(5.09, 3.48, -7.89);
  hall.add(fresco);
  for (const sign of [-1, 1]) {
    const top = sign === 1 ? 6.29 : 5.01;
    paintedRail(hall, sign * 5.06, top, -7.876, 5.54, 0.162, 0.083);
    for (let row = 0; row < 5; row++) {
      for (let index = 0; index < 5 - row; index++) {
        hall.slab(sign * (7.63 - index * 0.487 + row % 2 * 0.13), 0.54 + row * 0.245, -7.872,
          0.48, 0.24, 0.13, '#967255', 'rock', 0.031);
      }
    }
  }
  for (const south of [-9.2, -12.2, -15.2]) tieBeam(hall, [-2.32, 3.92, south], [2.32, 3.92, south], 0.76);
  buildCofferedCeiling(hall, 0, 4.35, -12.1, 5.3, 8.4, 3);
  buildCofferedCeiling(hall, 0, 6.94, 0, 16.4, 16.4, 9, 0.64);
  offeringChest(hall, ctx, -7.25, -4.4, Math.PI / 2);
  offeringChest(hall, ctx, 7.25, 4.4, -Math.PI / 2);
  offeringChest(hall, ctx, -7.25, 4.34, Math.PI / 2);
  offeringChest(hall, ctx, 5.39, -7.32, 0);
  rubble(hall, 7.2, 0, -3.8, 9, 4, 1, ctx);
  rubble(hall, -6.7, 0, -7.17, 13, 3, 1, ctx);
  pedestalLamp(hall, ctx, globals, -2.58, 0, -7.1);
  pedestalLamp(hall, ctx, globals, 3.56, 0, -7.06);
  buildWorldButterLamp(hall, globals, 5.46, 0.82, -7.51);
  buildWorldButterLamp(hall, globals, -1.74, 0.04, -13.3);
  collider(ctx, -1.74, 0.24, -13.3, 0.41, 0.42, 0.41);
}

interface MuralNode {
  wall: 'east' | 'west' | 'south' | 'north';
  mantraId: string;
  muralMat: THREE.ShaderMaterial;
  mantraMat: THREE.ShaderMaterial;
  revealedByDamaru: boolean;
  traced: boolean;
  pos: THREE.Vector3;
  echoVo: string;
  linVo: string;
}

/**
 * 第二幕：《朱砂剥落》（中层 · 红庙壁画殿）
 * - 拾取【达玛鲁双面手鼓】与《壁画修复记录·残页二》
 * - 主动将血氧压入临界（45%–25%），按 R / 右键 敲响达玛鲁触发 World-Space 球形壁画溶解 Shader
 * - 依次描摹东(身)/西(语)/南(意)/北(界)四壁底座伏藏种子字 (TAL-01)
 * - 修正北门镇水坛城（正插复约）→ 血氧骤降重度无明 → 右壁【2D 扁平愤怒相神像】12 FPS 降维步出墙体！
 * - 绕四根彩绘木柱躲避正面直视（直视刮脸 >2.2s 致死/触发松瓦护主），待北石门升起后按 C 滑铲脱出！
 */
export function createAct2RedTemple(globals: GlobalShaderUniforms): ActModule {
  let root = new Scenery();
  let ctx!: LevelContext;

  let murals: MuralNode[] = [];
  let tracedCount = 0;
  let covenantRestored = false;
  let northGateOpenProgress = 0; // 0..1
  let northGateMesh!: THREE.Group;
  let northGateCol: AABBCollider | undefined;

  // 2D Planar Wrathful Mural Deity stepping out of East wall!
  let deityMesh!: THREE.Mesh;
  let deityActive = false;
  const deityPos = new THREE.Vector3();
  const solids: AABBCollider[] = [];
  const pursue = createPursuit(solids, 0.96, -6.75, 6.75, -6.75, 6.75);
  let moveDeity!: ReturnType<typeof movingBody>;
  let directGazeTimer = 0;
  let escapedHall = false;

  const PILLAR_COORDS: Array<[number, number]> = [
    [-3.6, -3.6],
    [3.6, -3.6],
    [-3.6, 3.6],
    [3.6, 3.6],
  ];

  return {
    id: 2,
    name: '第二幕 · 朱砂剥落',
    subtitle: '中层 · 古格红庙壁画殿',

    build(context: LevelContext) {
      ctx = collectSolids(context, solids);
      root = new Scenery();
      ctx.scene.add(root);

      murals = [];
      tracedCount = 0;
      covenantRestored = false;
      northGateOpenProgress = 0;
      deityActive = false;
      deityPos.set(6.75, 2.2, 0);
      directGazeTimer = 0;
      escapedHall = false;

      // Dramatic Chiaroscuro Red Temple Lighting (Matches 01_中层_红庙壁画殿.png!):
      // Deep smoky indigo-charcoal upper rafters & corners; focused golden sunbeam & butter lamp pool on altar + murals!
      lightRig(root, globals, [0, 3, 0], 12.6, windowCenter, lightFoot);
      globals.uKeyLightDir.value.set(...windowCenter).sub(new THREE.Vector3(...lightFoot)).normalize();
      globals.uKeyLightColor.value.set('#F5D8A2');
      globals.uKeyLightIntensity.value = 0.29;
      globals.uAmbientColor.value.set('#1B1922');
      globals.uShadowTint.value.set(PALETTE.oxidizedIndigo);
      globals.uFogColor.value.set('#131218');
      globals.uFogDensity.value = 0.028;
      globals.uDaylightMode.value = 0.0;
      globals.uCeilingShadowY.value = 6.2;
      globals.uCeilingShadowStrength.value = 0.78;
      setShrineLights(globals, [
        { pos: [0, 1.69, 0.12], color: '#FFDB93', intensity: 2.08, radius: 5.7 },
        { pos: [5.16, 2.16, -5.72], color: '#FFD293', intensity: 1.6, radius: 6.8 },
        { pos: [-3.16, 5.62, -6.9], color: '#FFE6BE', intensity: 1.86, radius: 7.6 },
        { pos: [-2.49, 1.51, -6.75], color: '#FFC27A', intensity: 1.37, radius: 5.1 },
      ]);
      ctx.scene.background = new THREE.Color('#121117');

      ctx.setEnvironmentAudio('RedTemple');
      ctx.setPlayerPosition(0, 0, 6.2, 0);

      templeWalls(root, ctx, globals);
      for (const [east, south] of PILLAR_COORDS) {
        buildCarvedTibetanColumn(root, ctx, east, 0, south, 6.4);
        root.slab(east, 6.49, south, 0.48, 0.93, 0.48, walnut);
      }
      for (const sign of [-1, 1]) {
        const axis = sign * 3.6;
        tieBeam(root, [-3.6, 5.99, axis], [3.6, 5.99, axis]);
        tieBeam(root, [axis, 6.3, -3.6], [axis, 6.3, 3.6]);
        tieBeam(root, [axis, 6.3, -8], [axis, 6.3, -3.6], 0.77);
        tieBeam(root, [axis, 6.3, 3.6], [axis, 6.3, 8], 0.77);
        for (const side of [-1, 1]) tieBeam(root, [3.6 * side, 5.99, axis], [8 * side, 5.99, axis], 0.85);
        buildPrayerFlagString(root, globals, [-3.6, 5.78, axis], [3.6, 5.78, axis], 12, 0.35);
        buildPrayerFlagString(root, globals, [axis, 6.12, -3.6], [axis, 6.12, 3.6], 11, 0.33);
        buildSilkTempleBanner(root, axis, 6.32, 0.26);
      }
      buildSilkTempleBanner(root, 1.18, 6.01, -3.6, 1.59);
      shaft(root, globals, windowCenter, lightFoot, 0.72, 1.67, '#FFE0A4');
      buildGugeAltarEnsemble(root, ctx);
      buildWorldButterLamp(root, globals, 0, 0.992, 0.017, 1.29);
      northGateMesh = portal(root, ctx, globals, 0, 0, -8.1, 3.4, 3.6);
      northGateCol = fitCollider(ctx, northGateMesh, 'red_north_gate');
      // Pickup Damaru Hand Drum
      const damaruProp = drum(root, -0.55, 1.164, 0.1, 0.181, 0.48, true).bake(globals, false);
      if (ctx.inventory.hasDamaru) damaruProp.visible = false;

      ctx.addInteractable({
        id: 'act2_damaru',
        mesh: damaruProp,
        getWorldPos: () => new THREE.Vector3(-0.55, 1.12, 0.1),
        label: '拾取【达玛鲁双面手鼓】（按 R / 右键 发射声波显影）',
        range: 3.2,
        enabled: !ctx.inventory.hasDamaru,
        onInteract: () => {
          ctx.inventory.hasDamaru = true;
          ctx.setRightHandItem('damaru');
          damaruProp.visible = false;
          ctx.removeInteractable('act2_damaru');
          ctx.playSound('damaru', 0.9);
          ctx.unlockNote('NOTE_FIELD_2');
          ctx.sayLine('VO_LIN_ACT2_02');
          ctx.setObjective('按住 Space 屏息将血氧压入临界（45%–25% 黑唐卡金线态），按 R / 右键 敲响达玛鲁显影四壁，并描摹四壁底座种子字 (0/4)');
        },
      });

      // Readable Note 2 on Altar
      const note2 = fieldNote(root, globals, 0.65, 1.008, 0.15);
      ctx.addInteractable({
        id: 'act2_note2',
        mesh: note2,
        getWorldPos: () => new THREE.Vector3(0.65, 0.99, 0.15),
        label: '阅读《顾怀安壁画修复记录 · 残页二》',
        range: 3.0,
        enabled: true,
        onInteract: () => {
          ctx.unlockNote('NOTE_FIELD_2');
          ctx.showNote('NOTE_FIELD_2');
        },
      });

      // === FOUR MASSIVE 5m GUGE MURALS (East/West/South/North) + 4 BASE MANTRA WHEELS ===
      const muralDefs: Array<{
        wall: 'east' | 'west' | 'south' | 'north';
        mantraId: string;
        pos: THREE.Vector3;
        rotY: number;
        mantraPos: THREE.Vector3;
        echoVo: string;
        linVo: string;
      }> = [
        {
          wall: 'east', mantraId: 'MANTRA_BODY',
          pos: new THREE.Vector3(7.90, 3.6, 0), rotY: -Math.PI / 2,
          mantraPos: new THREE.Vector3(7.85, 1.35, 0),
          echoVo: 'VO_GHA_ECHO_02', linVo: 'VO_LIN_ACT2_03',
        },
        {
          wall: 'west', mantraId: 'MANTRA_SPEECH',
          pos: new THREE.Vector3(-7.90, 3.6, 0), rotY: Math.PI / 2,
          mantraPos: new THREE.Vector3(-7.85, 1.35, 0),
          echoVo: '', linVo: 'VO_LIN_ACT2_04',
        },
        {
          wall: 'south', mantraId: 'MANTRA_MIND',
          pos: new THREE.Vector3(0, 3.6, 7.90), rotY: Math.PI,
          mantraPos: new THREE.Vector3(0, 1.35, 7.85),
          echoVo: 'VO_GHA_ECHO_03', linVo: '',
        },
        {
          wall: 'north', mantraId: 'MANTRA_REALM',
          pos: new THREE.Vector3(-4.8, 2.86, -7.90), rotY: 0,
          mantraPos: new THREE.Vector3(-4.8, 1.35, -7.85),
          echoVo: '', linVo: 'VO_LIN_ACT2_05',
        },
      ];

      for (const d of muralDefs) {
        // Real Nano Banana Gouged Weathered Mural -> Full Museum-Grade Guge Wrathful Deity Mural!
        const fullKey = (d.wall === 'east' || d.wall === 'north') ? 'mural_full_east' : 'mural_full_south';
        const muralMat = createCelMaterial(globals, {
          color: '#FFFFFF',
          map: loadArtTexture('mural_weathered'),
          muralMap: loadArtTexture(fullKey),
          muralPersistentReveal: 0.34,
          preserveColorInThangka: 1.0,
        });
        const muralMesh = new THREE.Mesh(new THREE.PlaneGeometry(5.6, d.wall === 'north' ? 4.18 : 5.4), muralMat);
        muralMesh.position.copy(d.pos);
        muralMesh.rotation.y = d.rotY;
        root.add(muralMesh);

        const mantraMat = createMantraRevealMaterial(globals, getMantraWheelTexture(d.mantraId));
        const mantraMesh = new THREE.Mesh(new THREE.PlaneGeometry(1.45, 1.45), mantraMat);
        mantraMesh.position.copy(d.mantraPos);
        mantraMesh.rotation.y = d.rotY;
        root.add(mantraMesh);

        const node: MuralNode = {
          wall: d.wall,
          mantraId: d.mantraId,
          muralMat,
          mantraMat,
          revealedByDamaru: false,
          traced: false,
          pos: d.mantraPos.clone(),
          echoVo: d.echoVo,
          linVo: d.linVo,
        };
        murals.push(node);

        ctx.addInteractable({
          id: `act2_mantra_${d.wall}`,
          mesh: mantraMesh,
          label: `描摹底座伏藏印`,
          range: 3.4,
          enabled: true,
          getPrompt: () => {
            if (node.traced) return null;
            if (!node.revealedByDamaru) {
              return '泥皮封死底座咒轮（需先压低血氧至 45% 以下，按 R / 右键 敲响【达玛鲁】剥开壁画！）';
            }
            if (ctx.physiology.bloodOxygen > 48) {
              return '咒轮微弱（按住 Space 屏息将血氧压至临界 45% 以下即可描摹）';
            }
            return `按 E 蘸朱砂描摹壁画底座种子字 (${tracedCount}/4)`;
          },
          onInteract: () => {
            if (node.traced) return;
            if (!node.revealedByDamaru) {
              ctx.sayLine('VO_LIN_ACT2_02');
              return;
            }
            if (ctx.physiology.bloodOxygen > 48) {
              ctx.sayLine('VO_GHA_ECHO_01');
              return;
            }
            ctx.startMantraTracing(node.mantraId, () => {
              node.traced = true;
              node.mantraMat.uniforms.uActivated.value = 1.0;
              node.muralMat.uniforms.uMuralReveal.value = 1.0;
              tracedCount++;
              ctx.unlockMantra(node.mantraId);
              ctx.removeInteractable(`act2_mantra_${d.wall}`);

              const seq: string[] = [];
              if (node.echoVo) seq.push(node.echoVo);
              if (node.linVo) seq.push(node.linVo);
              if (seq.length) ctx.saySequence(seq, 0.35);

              if (tracedCount >= 4) {
                ctx.setObjective('四壁“身、语、意、界”种子字已全部补全！前往北门坛城按 E 正插金刚橛【修正镇水逆仪】');
              } else {
                ctx.setObjective(`临界缺氧敲响达玛鲁显影，并补全红庙四壁底座种子字 (${tracedCount}/4)`);
              }
            });
          },
        });
      }

      // Listen for Damaru strikes -> permanently peel nearby murals when in Critical Hypoxia!
      ctx.registerDamaruListener((origin) => {
        const isCrit = ctx.physiology.bloodOxygen <= 48;
        let peeledAny = false;
        for (const m of murals) {
          if (origin.distanceTo(m.pos) < 13.0 && isCrit) {
            if (!m.revealedByDamaru) peeledAny = true;
            m.revealedByDamaru = true;
          }
        }
        if (peeledAny && tracedCount === 0) {
          ctx.sayLine('VO_LIN_ACT2_03');
        }
      });

      // North Gate Covenant Restoration Pedestal (正插复约机关)
      fitCollider(ctx, cabinet(root, 2.3, 0, -7.02, 0, 0.9, 0.9, 1.1));
      const sealOrb = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.24, 0),
        createCelMaterial(globals, {
          color: PALETTE.oxidizedTurquoise,
          emissiveColor: PALETTE.butterGold,
          emissiveIntensity: 0.75,
          preserveColorInThangka: 1.0,
        })
      );
      sealOrb.position.set(2.3, 1.35, -7.02);
      root.add(sealOrb);

      ctx.addInteractable({
        id: 'act2_restore_covenant',
        mesh: sealOrb,
        label: '北门镇水坛城机关',
        range: 3.2,
        enabled: true,
        getPrompt: () => {
          if (covenantRestored) return null;
          if (tracedCount < 4) return `北门镇水坛城锁死（需先补全四壁底座伏藏种子字：${tracedCount}/4）`;
          return '按 E 正插【青铜金刚橛】修正逆仪，开启北门！';
        },
        onInteract: () => {
          if (covenantRestored || tracedCount < 4) return;
          covenantRestored = true;
          ctx.removeInteractable('act2_restore_covenant');
          ctx.playSound('phurba_pin', 1.0);
          ctx.playSound('kangling', 1.0);
          ctx.addScreenShake(0.32);

          // Plunge oxygen into Severe Avidya & Awaken the 2D Planar Mural Deity!
          ctx.physiology.bloodOxygen = Math.min(ctx.physiology.bloodOxygen, 19);
          deityActive = true;
          deityMesh.visible = true;
          moveDeity(deityPos);
          pursue.face(deityMesh, ctx.getPlayerPosition(), 4.2, 4.75);
          ctx.saySequence(['VO_LIN_ACT2_06', 'VO_GHA_ECHO_04'], 0.6);
          ctx.setObjective('壁画愤怒相降维步出墙体！按 F 吸氧压退无明，绕木柱勿直视其脸，待北门升至半人高按 C 弯腰滑铲冲出！');
        },
      });

      // === 2D PLANAR WRATHFUL MURAL DEITY (Nano Banana Studio Gouged-Face Wrathful Deity stepping out of wall!) ===
      const deityMat = createUnlitThangkaEntityMaterial(globals, loadArtTexture('sprite_deity_gouged'), '#FFFFFF', 0.85);
      deityMesh = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 4.4), deityMat);
      deityMesh.position.copy(deityPos);
      deityMesh.visible = false;
      root.add(deityMesh);
      moveDeity = movingBody(context, deityMesh, 0.75, 4.4, 'wrathful_deity');

      // North Stairwell: Tape 03 + Exit Door to Act 3 Opera Stage!
      const tape3 = fieldRecorder(root, globals, 1.2, 0.15, -11.5);
      root.slab(1.21, 0.039, -11.5, 0.52, 0.136, 0.47, stone, 'rock', 0.058).rotation.y = -0.18;

      ctx.addInteractable({
        id: 'act2_tape3',
        mesh: tape3,
        label: '拾取【科考录音笔 03】',
        range: 3.0,
        enabled: true,
        onInteract: () => {
          tape3.visible = false;
          ctx.removeInteractable('act2_tape3');
          ctx.playSound('pickup');
          ctx.unlockNote('NOTE_TAPE_03');
          ctx.saySequence(['VO_GHA_TAPE_03', 'VO_LIN_ACT2_08'], 0.4);
        },
      });

      const exitDoor = portal(root, ctx, globals, 0, 0, -15.52, 2.8, 3.6);
      ctx.addInteractable({
        id: 'act2_to_act3',
        mesh: exitDoor,
        getWorldPos: () => new THREE.Vector3(0, 2, -15.8),
        label: '推开戏院木门，进入第三幕【废弃露天藏戏台】',
        range: 3.5,
        enabled: true,
        onInteract: () => {
          ctx.transitionToAct(3, false);
        },
      });

      ctx.sayLine('VO_LIN_ACT2_01', 0.4);
      ctx.setObjective('调查红庙中央木祭坛：拾取【达玛鲁双面手鼓】与《顾怀安壁画修复记录·残页二》');
      root.bake(globals);
    },

    update(dt: number, _elapsed: number, stepped12: number) {
      const p = ctx.getPlayerPosition();

      // Smoothly animate murals (subtle antique pigment visible before Damaru, full blazing Guge mural after!)
      for (const m of murals) {
        const target = m.traced ? 1.0 : m.revealedByDamaru ? 0.92 : 0.34;
        const cur = m.muralMat.uniforms.uMuralReveal.value as number;
        m.muralMat.uniforms.uMuralReveal.value = cur + (target - cur) * Math.min(1, dt * 3.5);
      }

      // North Stone Gate grinds open slowly over 9 seconds (passable crouched once half open!)
      if (covenantRestored && northGateOpenProgress < 1.0) {
        northGateOpenProgress = Math.min(1.0, northGateOpenProgress + dt * 0.13);
        if (northGateCol) liftGate(northGateMesh, northGateCol, northGateOpenProgress * 2.6);
      }

      // Escaped into north corridor -> banish deity & play Tape 03 prompt!
      if (covenantRestored && !escapedHall && p.z < -8.9) {
        escapedHall = true;
        deityActive = false;
        deityMesh.visible = false;
        moveDeity(deityPos);
        ctx.sayLine('VO_LIN_ACT2_07');
        ctx.setObjective('收起走廊地面的【录音笔 03】，推开前方木门前往中上层【废弃露天藏戏台】');
      }

      // === 2D WRATHFUL MURAL DEITY CHASE & GAZE HORROR ===
      if (deityActive) {
        const toPlayer = new THREE.Vector3(p.x - deityPos.x, 0, p.z - deityPos.z);
        const dist = toPlayer.length();

        // Always billboard flat toward player (pure 2D paper plane!) with 12 FPS stepped hover
        if (dist > 0.8) {
          pursue.advance(deityPos, p, 2.05 * dt);
          moveDeity(deityPos);
        }
        deityMesh.position.y = 2.37 + Math.sin(stepped12 * 5.0) * 0.16;
        pursue.face(deityMesh, p, 4.2, 4.75);

        // Check whether player is occluded behind one of the 4 painted columns
        let blockedByPillar = false;
        const seg = new THREE.Vector2(deityPos.x - p.x, deityPos.z - p.z);
        const segLenSq = Math.max(0.01, seg.lengthSq());
        for (const [px, pz] of PILLAR_COORDS) {
          const t = Math.max(0, Math.min(1, ((px - p.x) * seg.x + (pz - p.z) * seg.y) / segLenSq));
          const cx = p.x + seg.x * t;
          const cz = p.z + seg.y * t;
          if (Math.hypot(cx - px, cz - pz) < 0.72) {
            blockedByPillar = true;
            break;
          }
        }

        // Direct gaze penalty (>2.2s staring at gouged face kills/triggers Sungwa!)
        const fwd = ctx.getPlayerForward();
        const dirToDeity = new THREE.Vector3(deityPos.x - p.x, 0, deityPos.z - p.z).normalize();
        const lookingAt = fwd.x * dirToDeity.x + fwd.z * dirToDeity.z > 0.65;

        if (!blockedByPillar && lookingAt && dist < 12) {
          directGazeTimer += dt;
          ctx.physiology.avidyaThreat = Math.min(100, ctx.physiology.avidyaThreat + dt * 52);
          ctx.addScreenShake(0.05);
          if (directGazeTimer > 2.3) {
            directGazeTimer = 0;
            const saved = ctx.triggerSungwaOrDie('直视红庙无面愤怒相超过两秒，意识遭壁画吞噬！——请绕四根彩绘木柱遮挡视线，切勿直视。');
            if (saved) deityPos.set(6.25, 2.2, 1.4);
          }
        } else {
          directGazeTimer = Math.max(0, directGazeTimer - dt * 1.4);
        }

        if (dist < 1.35) {
          const saved = ctx.triggerSungwaOrDie('被降维步出墙体的壁画护法吞噬！——快按 F 吸氧，待北门升至半人高按 C 弯腰滑出！');
          if (saved) deityPos.set(6.25, 2.2, 1.4);
        }
      }
    },

    dispose() {
      releaseLevel(root);
    },
  };
}
