import * as THREE from 'three';
import { ActModule, AABBCollider, LevelContext } from '../data/types';
import { GlobalShaderUniforms, createCelMaterial, setShrineLights } from '../shaders/celMaterial';
import {
  createMantraRevealMaterial,
  createTyndallBeamMaterial,
  createUnlitThangkaEntityMaterial,
} from '../shaders/talismanShaders';
import { getMantraWheelTexture } from '../textures/proceduralArt';
import { loadArtTexture } from '../textures/assetLibrary';
import { PALETTE } from '../data/palette';
import {
  addSolidBox,
  buildCarvedTibetanColumn,
  buildCofferedCeiling,
  buildPrayerFlagString,
  buildSilkTempleBanner,
  buildWorldButterLamp,
} from './levelUtils';
import {
  buildFloatingDustMotes,
  buildGugeAltarEnsemble,
  buildOrnateTieBeam,
  buildPedestalButterLamp,
  buildRecessedTibetanPortal,
  buildRubbleCluster,
  buildTibetanOfferingChest,
} from './sceneArchitecture';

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
  let root = new THREE.Group();
  let ctx!: LevelContext;

  let murals: MuralNode[] = [];
  let tracedCount = 0;
  let covenantRestored = false;
  let northGateOpenProgress = 0; // 0..1
  let northGateMesh!: THREE.Mesh;
  let northGateCol: AABBCollider | undefined;

  // 2D Planar Wrathful Mural Deity stepping out of East wall!
  let deityMesh!: THREE.Mesh;
  let deityActive = false;
  let deityPos = new THREE.Vector3(7.4, 2.2, 0);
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
      ctx = context;
      root = new THREE.Group();
      ctx.scene.add(root);

      murals = [];
      tracedCount = 0;
      covenantRestored = false;
      northGateOpenProgress = 0;
      deityActive = false;
      deityPos.set(7.4, 2.2, 0);
      directGazeTimer = 0;
      escapedHall = false;

      // Dramatic Chiaroscuro Red Temple Lighting (Matches 01_中层_红庙壁画殿.png!):
      // Deep smoky indigo-charcoal upper rafters & corners; focused golden sunbeam & butter lamp pool on altar + murals!
      globals.uKeyLightDir.value.set(-0.52, 0.78, 0.34).normalize();
      globals.uKeyLightColor.value.set('#F5D8A2');
      globals.uKeyLightIntensity.value = 0.42;
      globals.uAmbientColor.value.set('#1F1B24');
      globals.uShadowTint.value.set(PALETTE.oxidizedIndigo);
      globals.uFogColor.value.set('#131218');
      globals.uFogDensity.value = 0.028;
      globals.uDaylightMode.value = 0.0;
      globals.uCeilingShadowY.value = 6.2;
      globals.uCeilingShadowStrength.value = 0.78;
      setShrineLights(globals, [
        { pos: [0, 1.85, 0.2], color: '#FFCB66', intensity: 2.25, radius: 9.5 },     // Central Draped Altar Sunbeam + Lamp Pool
        { pos: [6.4, 3.0, 0], color: '#F2A260', intensity: 1.35, radius: 7.5 },      // East Mural dramatic warm accent
        { pos: [-5.6, 3.6, -2.5], color: '#E8C588', intensity: 1.25, radius: 7.8 },  // High Window shaft spill
        { pos: [0, 1.5, -7.2], color: '#FFBC58', intensity: 1.15, radius: 6.2 },     // North Recessed Portal pedestal lamps
      ]);
      ctx.scene.background = new THREE.Color('#121117');

      ctx.setEnvironmentAudio('RedTemple');
      ctx.setPlayerPosition(0, 0, 6.2, 0);

      // Aged Dusty Sandstone Flagstone Floor (Muted antique palette — NEVER neon orange!)
      const floor = new THREE.Mesh(
        new THREE.PlaneGeometry(18, 28),
        createCelMaterial(globals, {
          map: loadArtTexture('floor_flagstone'),
          color: '#BBA486',
          uvScale: [6, 9],
          groundAO: 0.0,
        })
      );
      floor.rotation.x = -Math.PI / 2;
      floor.position.set(0, 0, -3);
      root.add(floor);

      const ceiling = new THREE.Mesh(
        new THREE.PlaneGeometry(18, 28),
        createCelMaterial(globals, {
          map: loadArtTexture('timber_painted'),
          color: '#3A2620',
          uvScale: [4, 6],
          doubleSided: true,
        })
      );
      ceiling.rotation.x = Math.PI / 2;
      ceiling.position.set(0, 6.8, -3);
      root.add(ceiling);
      buildCofferedCeiling(root, globals, 0, 6.75, 0, 16.4, 15.6, 8);

      // Perimeter Hall Walls (Dusty antique Guge mud-plaster tone + projecting stone dado plinths along floor!)
      addSolidBox(root, ctx, globals, 0, 3.4, 8.2, 16.6, 6.8, 0.5, '#B69C7D'); // South
      addSolidBox(root, ctx, globals, -8.2, 3.4, 0, 0.5, 6.8, 16.6, '#B69C7D'); // West
      addSolidBox(root, ctx, globals, 8.2, 3.4, 0, 0.5, 6.8, 16.6, '#B69C7D'); // East
      addSolidBox(root, ctx, globals, -5.0, 3.4, -8.2, 6.6, 6.8, 0.5, '#B69C7D');
      addSolidBox(root, ctx, globals, 5.0, 3.4, -8.2, 6.6, 6.8, 0.5, '#B69C7D');
      addSolidBox(root, ctx, globals, 0, 5.3, -8.2, 3.6, 3.0, 0.5, '#B69C7D');

      // Projecting stone dado skirting along wall bases + rubble piles & offering chests!
      addSolidBox(root, null, globals, -7.85, 0.25, 0, 0.35, 0.5, 16.0, '#8A7660');
      addSolidBox(root, null, globals, 7.85, 0.25, 0, 0.35, 0.5, 16.0, '#8A7660');
      buildTibetanOfferingChest(root, globals, -7.25, 0, -4.4, Math.PI / 2);
      buildTibetanOfferingChest(root, globals, 7.25, 0, 4.4, -Math.PI / 2);
      buildTibetanOfferingChest(root, globals, -6.8, 0, 5.2, Math.PI / 2);
      buildRubbleCluster(root, globals, -7.3, 0, 2.8, 6, 3, '#A68D72');
      buildRubbleCluster(root, globals, 7.1, 0, -3.8, 7, 5, '#A68D72');
      buildRubbleCluster(root, globals, 4.4, 0, -7.4, 5, 8, '#A68D72');

      // Deeply Recessed Carved Tibetan North Stone Portal (Replaces flat black rectangle!)
      const portal = buildRecessedTibetanPortal(root, globals, 0, 0, -8.1, 3.2, 3.6, 0);
      northGateMesh = portal.doorMesh;
      northGateCol = {
        id: 'red_north_gate',
        minX: -1.7, maxX: 1.7, minY: 0, maxY: 3.6, minZ: -8.5, maxZ: -7.7, enabled: true,
      };
      ctx.addCollider(northGateCol);
      buildPedestalButterLamp(root, globals, -2.35, 0, -7.2);
      buildPedestalButterLamp(root, globals, 3.55, 0, -7.2);

      // North Stairwell Corridor
      addSolidBox(root, ctx, globals, -2.5, 2.2, -12.2, 0.5, 4.4, 8.2, '#9E856B');
      addSolidBox(root, ctx, globals, 2.5, 2.2, -12.2, 0.5, 4.4, 8.2, '#9E856B');
      addSolidBox(root, ctx, globals, 0, 2.2, -16.2, 5.6, 4.4, 0.5, '#9E856B');

      // 4 Tall Carved Painted Tibetan Timber Columns + Ornate Multi-Beam Tie-Beam Canopy (梁枋 + 雀替)!
      for (const [px, pz] of PILLAR_COORDS) {
        buildCarvedTibetanColumn(root, ctx, globals, px, 0, pz, 6.4, 0.42);
      }
      buildOrnateTieBeam(root, globals, new THREE.Vector3(-3.6, 5.5, -3.6), new THREE.Vector3(3.6, 5.5, -3.6));
      buildOrnateTieBeam(root, globals, new THREE.Vector3(-3.6, 5.5, 3.6), new THREE.Vector3(3.6, 5.5, 3.6));
      buildOrnateTieBeam(root, globals, new THREE.Vector3(-3.6, 5.5, -3.6), new THREE.Vector3(-3.6, 5.5, 3.6));
      buildOrnateTieBeam(root, globals, new THREE.Vector3(3.6, 5.5, -3.6), new THREE.Vector3(3.6, 5.5, 3.6));

      // Hanging Cylindrical Silk Temple Banners (经幢)
      buildSilkTempleBanner(root, globals, 0, 6.4, -2.2);
      buildSilkTempleBanner(root, globals, -3.6, 6.4, 0);
      buildSilkTempleBanner(root, globals, 3.6, 6.4, 0);

      // Deeply Recessed Grated Tibetan High Clerestory Window on West Upper Wall
      const winFrame = new THREE.Group();
      winFrame.position.set(-7.92, 5.2, -1.2);
      winFrame.rotation.y = Math.PI / 2;
      const winGlow = new THREE.Mesh(
        new THREE.PlaneGeometry(1.55, 1.55),
        new THREE.MeshBasicMaterial({ color: 0xfff3cf })
      );
      winGlow.userData.skipNormalPass = true;
      winFrame.add(winGlow);
      const barMat = createCelMaterial(globals, { color: '#2B211C' });
      for (let b = -0.55; b <= 0.55; b += 0.275) {
        const bar = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.6, 0.14), barMat);
        bar.position.set(b, 0, 0.06);
        winFrame.add(bar);
      }
      root.add(winFrame);

      // Drifting 12 FPS Golden Dust Motes floating through the Tyndall sunbeam!
      buildFloatingDustMotes(root, new THREE.Vector3(-1.2, 0.6, 0), [7.5, 5.2, 6.5], 160, 0xf6d892);

      // Crossbeams & Prayer Banners overhead
      buildPrayerFlagString(root, globals, new THREE.Vector3(-3.6, 5.2, -3.6), new THREE.Vector3(3.6, 5.2, -3.6), 9, 0.4);
      buildPrayerFlagString(root, globals, new THREE.Vector3(-3.6, 5.2, 3.6), new THREE.Vector3(3.6, 5.2, 3.6), 9, 0.4);
      buildPrayerFlagString(root, globals, new THREE.Vector3(-3.6, 5.2, -3.6), new THREE.Vector3(-3.6, 5.2, 3.6), 9, 0.4);
      buildPrayerFlagString(root, globals, new THREE.Vector3(3.6, 5.2, -3.6), new THREE.Vector3(3.6, 5.2, 3.6), 9, 0.4);

      // Knife-sharp volumetric Tyndall dust beam slanting from high window onto central altar!
      const beam = new THREE.Mesh(
        new THREE.CylinderGeometry(0.65, 2.1, 8.4, 14, 1, true),
        createTyndallBeamMaterial(globals, '#F6DA9D')
      );
      beam.position.set(-2.2, 3.6, 0.2);
      beam.rotation.z = -0.52;
      beam.userData.skipNormalPass = true;
      root.add(beam);

      // Sculpted Carved Wooden Tibetan Altar Ensemble with Draped Brocade Cloth, Kapala Bowls & Butter Lamp!
      buildGugeAltarEnsemble(root, ctx, globals, 0, 0, 0);
      buildWorldButterLamp(root, globals, 0, 1.0, 0);

      // Pickup Damaru Hand Drum
      const damaruProp = new THREE.Mesh(
        new THREE.CylinderGeometry(0.18, 0.18, 0.26, 12),
        createCelMaterial(globals, {
          color: PALETTE.boneWhite,
          emissiveColor: PALETTE.butterGold,
          emissiveIntensity: 0.65,
          preserveColorInThangka: 1.0,
        })
      );
      damaruProp.rotation.z = Math.PI / 2;
      damaruProp.position.set(-0.55, 1.12, 0.1);
      if (ctx.inventory.hasDamaru) damaruProp.visible = false;
      root.add(damaruProp);

      ctx.addInteractable({
        id: 'act2_damaru',
        mesh: damaruProp,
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
      const note2 = new THREE.Mesh(
        new THREE.BoxGeometry(0.32, 0.04, 0.26),
        createCelMaterial(globals, { color: PALETTE.boneWhite, emissiveColor: PALETTE.gugeCinnabar, emissiveIntensity: 0.4, preserveColorInThangka: 1.0 })
      );
      note2.position.set(0.65, 0.99, 0.15);
      root.add(note2);
      ctx.addInteractable({
        id: 'act2_note2',
        mesh: note2,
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
          pos: new THREE.Vector3(-4.8, 3.6, -7.90), rotY: 0,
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
        const muralMesh = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 5.4), muralMat);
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
      const pedestal = addSolidBox(root, ctx, globals, 2.3, 0.55, -7.2, 0.9, 1.1, 0.9, '#644835').mesh;
      const sealOrb = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.24, 0),
        createCelMaterial(globals, {
          color: PALETTE.oxidizedTurquoise,
          emissiveColor: PALETTE.butterGold,
          emissiveIntensity: 0.75,
          preserveColorInThangka: 1.0,
        })
      );
      sealOrb.position.set(2.3, 1.35, -7.2);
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

      // North Stairwell: Tape 03 + Exit Door to Act 3 Opera Stage!
      const tape3 = new THREE.Mesh(
        new THREE.BoxGeometry(0.2, 0.08, 0.3),
        createCelMaterial(globals, { color: '#2E343B', emissiveColor: PALETTE.gugeCinnabar, emissiveIntensity: 0.9, preserveColorInThangka: 1.0 })
      );
      tape3.position.set(1.2, 0.15, -11.5);
      root.add(tape3);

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

      const exitDoor = addSolidBox(root, null, globals, 0, 2.0, -15.8, 2.8, 3.6, 0.4, PALETTE.gugeCinnabar, { preservePop: 1.0 }).mesh;
      ctx.addInteractable({
        id: 'act2_to_act3',
        mesh: exitDoor,
        label: '推开戏院木门，进入第三幕【废弃露天藏戏台】',
        range: 3.5,
        enabled: true,
        onInteract: () => {
          ctx.transitionToAct(3, false);
        },
      });

      ctx.sayLine('VO_LIN_ACT2_01', 0.4);
      ctx.setObjective('调查红庙中央木祭坛：拾取【达玛鲁双面手鼓】与《顾怀安壁画修复记录·残页二》');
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
        const liftY = northGateOpenProgress * 2.6;
        northGateMesh.position.y = 1.9 + liftY;
        if (northGateCol) {
          northGateCol.minY = liftY;
          if (northGateOpenProgress > 0.45) {
            northGateCol.isLowDoorHeader = true; // Now crouch-slidable!
          }
        }
      }

      // Escaped into north corridor -> banish deity & play Tape 03 prompt!
      if (covenantRestored && !escapedHall && p.z < -8.9) {
        escapedHall = true;
        deityActive = false;
        deityMesh.visible = false;
        ctx.sayLine('VO_LIN_ACT2_07');
        ctx.setObjective('收起走廊地面的【录音笔 03】，推开前方木门前往中上层【废弃露天藏戏台】');
      }

      // === 2D WRATHFUL MURAL DEITY CHASE & GAZE HORROR ===
      if (deityActive) {
        const toPlayer = new THREE.Vector3(p.x - deityPos.x, 0, p.z - deityPos.z);
        const dist = toPlayer.length();

        // Always billboard flat toward player (pure 2D paper plane!) with 12 FPS stepped hover
        deityMesh.lookAt(p.x, deityPos.y, p.z);
        if (dist > 0.8) {
          toPlayer.normalize();
          deityPos.x += toPlayer.x * 2.05 * dt;
          deityPos.z += toPlayer.z * 2.05 * dt;
        }
        deityMesh.position.set(
          Math.round(deityPos.x * 16) / 16,
          2.25 + Math.sin(stepped12 * 5.0) * 0.16,
          Math.round(deityPos.z * 16) / 16
        );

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
            if (saved) deityPos.set(6.5, 2.2, 4.0);
          }
        } else {
          directGazeTimer = Math.max(0, directGazeTimer - dt * 1.4);
        }

        if (dist < 1.35) {
          const saved = ctx.triggerSungwaOrDie('被降维步出墙体的壁画护法吞噬！——快按 F 吸氧，待北门升至半人高按 C 弯腰滑出！');
          if (saved) deityPos.set(6.5, 2.2, 4.0);
        }
      }
    },

    dispose() {
      ctx.scene.remove(root);
    },
  };
}
