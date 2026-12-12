import * as THREE from 'three';
import { ActModule, AABBCollider, LevelContext } from '../data/types';
import { GlobalShaderUniforms, createCelMaterial, lightRig, setShrineLights } from '../shaders/celMaterial';
import { createMantraRevealMaterial, createUnlitThangkaEntityMaterial } from '../shaders/talismanShaders';
import { getMantraWheelTexture, loadArtTexture } from '../textures/assetLibrary';
import { PALETTE } from '../data/palette';
import {
  buildCarvedTibetanColumn, buildCofferedCeiling, buildPrayerFlagString, buildSilkTempleBanner,
  buildWorldButterLamp, collectSolids, createPursuit, movingBody, pedestalLamp,
} from './levelUtils';
import {
  Point, Scenery, buildGugeAltarEnsemble, cabinet, clerestory, cobweb, collider, drum, fieldNote, fieldRecorder,
  fitCollider, liftGate, offeringChest, paintedRail, paving, plasterWall, portal, releaseLevel, rubble, shaft, stone,
  tieBeam, vessel, walnut,
} from './sceneArchitecture';

const windowCenter: Point = [-3.18, 5.86, -7.95], lightFoot: Point = [0.9, 0, 1.42];
const PILLAR_COORDS: [number, number][] = [[-3.6, -3.6], [3.6, -3.6], [-3.6, 3.6], [3.6, 3.6]];

function templeWalls(hall: Scenery, ctx: LevelContext, globals: GlobalShaderUniforms) {
  paving(hall, 0, 0, 16.8, 16.8, '#B4A089', {
    contacts: [[0, 0, 2.76, 1.59], [3.6, 3.6, 1, 1], [-3.6, 3.6, 1, 1], [3.6, -3.6, 1, 1], [-3.6, -3.6, 1, 1],
      [-7.25, -4.4, 0.76, 1.85], [7.25, 4.4, 0.76, 1.85], [-7.25, 4.34, 0.76, 1.85], [5.39, -7.32, 1.85, 0.76]],
  });
  paving(hall, 0, -12.4, 5.4, 8);
  collider(ctx, 0, 3.4, 8.01, 16.6, 6.8, 0.5);
  plasterWall(hall, 0, 7.95, Math.PI, 16.65, 7.12);
  for (const s of [-1, 1]) {
    collider(ctx, s * 8.01, 3.4, 0, 0.5, 6.8, 16.6);
    collider(ctx, s * 5, 3.4, -8.01, 6.6, 6.8, 0.5);
    collider(ctx, s * 2.31, 2.2, -12.2, 0.5, 4.4, 8.2);
    const w = plasterWall(hall, s * 7.95, 0, -s * Math.PI / 2, 16.65, 7.12);
    paintedRail(w, 0, 6.53, 0, 16.66, 0.32, 0.2);
    plasterWall(hall, s * 2.25, -12.2, -s * Math.PI / 2, 8.25, 4.45, '#937B68');
    for (const z of [-5.95, 5.95]) {
      rubble(hall, s * 7.42, 0, z + Math.sign(z) * 0.36, 9, s * z * 4, 0.62, ctx);
      fitCollider(ctx, vessel(hall, s * 6.52, 0, z, 0.86), 'corner_jar');
      cobweb(hall, [s * 7.84, 6.68, z], -s * 1.66, 1.63);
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
  fresco.position.set(5.09, 3.48, -7.89); hall.add(fresco);
  for (const s of [-1, 1]) {
    paintedRail(hall, s * 5.06, s === 1 ? 6.29 : 5.01, -7.876, 5.54, 0.162, 0.083);
    for (let r = 0; r < 5; r++) for (let i = 0; i < 5 - r; i++)
      hall.slab(s * (7.63 - i * 0.487 + r % 2 * 0.13), 0.54 + r * 0.245, -7.872, 0.48, 0.24, 0.13, '#967255', 'rock', 0.031);
  }
  for (const z of [-9.2, -12.2, -15.2]) tieBeam(hall, [-2.32, 3.92, z], [2.32, 3.92, z], 0.76);
  buildCofferedCeiling(hall, 0, 4.35, -12.1, 5.3, 8.4, 3);
  buildCofferedCeiling(hall, 0, 6.94, 0, 16.4, 16.4, 9, 0.64);
  for (const [x, z, r] of [[-7.25, -4.4, Math.PI / 2], [7.25, 4.4, -Math.PI / 2], [-7.25, 4.34, Math.PI / 2], [5.39, -7.32, 0]])
    offeringChest(hall, ctx, x, z, r);
  rubble(hall, 7.2, 0, -3.8, 8, 4, 1, ctx); rubble(hall, -6.7, 0, -7.17, 10, 3, 1, ctx);
  pedestalLamp(hall, ctx, globals, -2.58, 0, -7.1); pedestalLamp(hall, ctx, globals, 3.56, 0, -7.06);
  buildWorldButterLamp(hall, globals, 5.46, 0.82, -7.51);
  buildWorldButterLamp(hall, globals, -1.74, 0.04, -13.3);
  collider(ctx, -1.74, 0.24, -13.3, 0.41, 0.42, 0.41);
}

interface MuralNode {
  wall: 'east' | 'west' | 'south' | 'north'; mantraId: string;
  muralMat: THREE.ShaderMaterial; mantraMat: THREE.ShaderMaterial;
  revealedByDamaru: boolean; traced: boolean; pos: THREE.Vector3; echoVo: string; linVo: string;
}

export function createAct2RedTemple(globals: GlobalShaderUniforms): ActModule {
  let root = new Scenery(), ctx!: LevelContext, murals: MuralNode[] = [];
  let tracedCount = 0, covenantRestored = false, northGateOpenProgress = 0;
  let northGateMesh!: THREE.Group, northGateCol: AABBCollider | undefined;
  let deityMesh!: THREE.Mesh, deityActive = false, directGazeTimer = 0, escapedHall = false;
  const deityPos = new THREE.Vector3(), solids: AABBCollider[] = [];
  const pursue = createPursuit(solids, 0.96, -6.75, 6.75, -6.75, 6.75);
  let moveDeity!: ReturnType<typeof movingBody>;
  const damaruPos = new THREE.Vector3(-0.55, 1.12, 0.1), note2Pos = new THREE.Vector3(0.65, 0.99, 0.15), exitPos = new THREE.Vector3(0, 2, -15.8);

  return {
    id: 2, name: '第二幕 · 朱砂剥落', subtitle: '中层 · 古格红庙壁画殿',
    build(context: LevelContext) {
      ctx = collectSolids(context, solids); root = new Scenery(); ctx.scene.add(root);
      murals = []; tracedCount = 0; covenantRestored = deityActive = escapedHall = false;
      northGateOpenProgress = directGazeTimer = 0; deityPos.set(6.75, 2.2, 0);

      lightRig(root, globals, [0, 3, 0], 12.6, windowCenter, lightFoot);
      globals.uKeyLightDir.value.set(...windowCenter).sub(new THREE.Vector3(...lightFoot)).normalize();
      globals.uKeyLightColor.value.set('#F5D8A2'); globals.uKeyLightIntensity.value = 0.29;
      globals.uAmbientColor.value.set('#1B1922'); globals.uShadowTint.value.set(PALETTE.oxidizedIndigo);
      globals.uFogColor.value.set('#131218'); globals.uFogDensity.value = 0.028; globals.uDaylightMode.value = 0.0;
      globals.uCeilingShadowY.value = 6.2; globals.uCeilingShadowStrength.value = 0.78;
      setShrineLights(globals, [
        { pos: [0, 1.69, 0.12], color: '#FFDB93', intensity: 2.08, radius: 5.7 },
        { pos: [5.16, 2.16, -5.72], color: '#FFD293', intensity: 1.6, radius: 6.8 },
        { pos: [-3.16, 5.62, -6.9], color: '#FFE6BE', intensity: 1.86, radius: 7.6 },
        { pos: [-2.49, 1.51, -6.75], color: '#FFC27A', intensity: 1.37, radius: 5.1 },
      ]);
      ctx.scene.background = new THREE.Color('#121117');
      ctx.setEnvironmentAudio('RedTemple'); ctx.setPlayerPosition(0, 0, 6.2, 0);

      templeWalls(root, ctx, globals);
      for (const [x, z] of PILLAR_COORDS) { buildCarvedTibetanColumn(root, ctx, x, 0, z, 6.4); root.slab(x, 6.49, z, 0.48, 0.93, 0.48, walnut); }
      for (const s of [-1, 1]) {
        const ax = s * 3.6;
        tieBeam(root, [-3.6, 5.99, ax], [3.6, 5.99, ax]); tieBeam(root, [ax, 6.3, -3.6], [ax, 6.3, 3.6]);
        tieBeam(root, [ax, 6.3, -8], [ax, 6.3, -3.6], 0.77); tieBeam(root, [ax, 6.3, 3.6], [ax, 6.3, 8], 0.77);
        for (const sd of [-1, 1]) tieBeam(root, [3.6 * sd, 5.99, ax], [8 * sd, 5.99, ax], 0.85);
        buildPrayerFlagString(root, globals, [-3.6, 5.78, ax], [3.6, 5.78, ax], 12, 0.35);
        buildPrayerFlagString(root, globals, [ax, 6.12, -3.6], [ax, 6.12, 3.6], 11, 0.33);
        buildSilkTempleBanner(root, ax, 6.32, 0.26);
      }
      buildSilkTempleBanner(root, 1.18, 6.01, -3.6, 1.59);
      shaft(root, globals, windowCenter, lightFoot, 0.72, 1.67, '#FFE0A4');
      buildGugeAltarEnsemble(root, ctx);
      buildWorldButterLamp(root, globals, 0, 0.992, 0.017, 1.29);
      northGateMesh = portal(root, ctx, globals, 0, 0, -8.1, 3.4, 3.6);
      northGateCol = fitCollider(ctx, northGateMesh, 'red_north_gate');

      const damaruProp = drum(root, -0.55, 1.164, 0.1, 0.181, 0.48, true).bake(globals, false);
      if (ctx.inventory.hasDamaru) damaruProp.visible = false;
      ctx.addInteractable({
        id: 'act2_damaru', mesh: damaruProp, getWorldPos: () => damaruPos,
        label: '拾取【达玛鲁双面手鼓】（按 R / 右键 发射声波显影）', range: 3.2, enabled: !ctx.inventory.hasDamaru,
        onInteract: () => {
          ctx.inventory.hasDamaru = true; ctx.setRightHandItem('damaru'); damaruProp.visible = false;
          ctx.removeInteractable('act2_damaru'); ctx.playSound('damaru', 0.9); ctx.unlockNote('NOTE_FIELD_2');
          ctx.sayLine('VO_LIN_ACT2_02');
          ctx.setObjective('按住 Space 屏息将血氧压入临界（45%–25% 黑唐卡金线态），按 R / 右键 敲响达玛鲁显影四壁，并描摹四壁底座种子字 (0/4)');
        },
      });

      const note2 = fieldNote(root, globals, 0.65, 1.008, 0.15);
      ctx.addInteractable({
        id: 'act2_note2', mesh: note2, getWorldPos: () => note2Pos, label: '阅读《顾怀安壁画修复记录 · 残页二》', range: 3.0, enabled: true,
        onInteract: () => { ctx.unlockNote('NOTE_FIELD_2'); ctx.showNote('NOTE_FIELD_2'); },
      });

      const defs: ['east' | 'west' | 'south' | 'north', string, Point, number, Point, string, string][] = [
        ['east', 'MANTRA_BODY', [7.9, 3.6, 0], -Math.PI / 2, [7.85, 1.35, 0], 'VO_GHA_ECHO_02', 'VO_LIN_ACT2_03'],
        ['west', 'MANTRA_SPEECH', [-7.9, 3.6, 0], Math.PI / 2, [-7.85, 1.35, 0], '', 'VO_LIN_ACT2_04'],
        ['south', 'MANTRA_MIND', [0, 3.6, 7.9], Math.PI, [0, 1.35, 7.85], 'VO_GHA_ECHO_03', ''],
        ['north', 'MANTRA_REALM', [-4.8, 2.86, -7.9], 0, [-4.8, 1.35, -7.85], '', 'VO_LIN_ACT2_05'],
      ];
      for (const [wall, mantraId, p, rotY, mp, echoVo, linVo] of defs) {
        const muralMat = createCelMaterial(globals, {
          color: '#FFFFFF', map: loadArtTexture('mural_weathered'),
          muralMap: loadArtTexture(wall === 'east' || wall === 'north' ? 'mural_full_east' : 'mural_full_south'),
          muralPersistentReveal: 0.34, preserveColorInThangka: 1.0,
        });
        const mm = new THREE.Mesh(new THREE.PlaneGeometry(5.6, wall === 'north' ? 4.18 : 5.4), muralMat);
        mm.position.set(...p); mm.rotation.y = rotY; root.add(mm);
        const mantraMat = createMantraRevealMaterial(globals, getMantraWheelTexture(mantraId));
        const mn = new THREE.Mesh(new THREE.PlaneGeometry(1.45, 1.45), mantraMat);
        mn.position.set(...mp); mn.rotation.y = rotY; root.add(mn);
        const node: MuralNode = { wall, mantraId, muralMat, mantraMat, revealedByDamaru: false, traced: false, pos: new THREE.Vector3(...mp), echoVo, linVo };
        murals.push(node);
        ctx.addInteractable({
          id: `act2_mantra_${wall}`, mesh: mn, label: '描摹底座伏藏印', range: 3.4, enabled: true,
          getPrompt: () => node.traced ? null
            : !node.revealedByDamaru ? '泥皮封死底座咒轮（需先压低血氧至 45% 以下，按 R / 右键 敲响【达玛鲁】剥开壁画！）'
            : ctx.physiology.bloodOxygen > 48 ? '咒轮微弱（按住 Space 屏息将血氧压至临界 45% 以下即可描摹）'
            : `按 E 蘸朱砂描摹壁画底座种子字 (${tracedCount}/4)`,
          onInteract: () => {
            if (node.traced) return;
            if (!node.revealedByDamaru) { ctx.sayLine('VO_LIN_ACT2_02'); return; }
            if (ctx.physiology.bloodOxygen > 48) { ctx.sayLine('VO_GHA_ECHO_01'); return; }
            ctx.startMantraTracing(node.mantraId, () => {
              node.traced = true; node.mantraMat.uniforms.uActivated.value = 1.0; node.muralMat.uniforms.uMuralReveal.value = 1.0;
              tracedCount++; ctx.unlockMantra(node.mantraId); ctx.removeInteractable(`act2_mantra_${wall}`);
              const seq = [node.echoVo, node.linVo].filter(Boolean);
              if (seq.length) ctx.saySequence(seq, 0.35);
              ctx.setObjective(tracedCount >= 4
                ? '四壁“身、语、意、界”种子字已全部补全！前往北门坛城按 E 正插金刚橛【修正镇水逆仪】'
                : `临界缺氧敲响达玛鲁显影，并补全红庙四壁底座种子字 (${tracedCount}/4)`);
            });
          },
        });
      }

      ctx.registerDamaruListener((origin) => {
        const isCrit = ctx.physiology.bloodOxygen <= 48;
        let peeled = false;
        for (const m of murals) if (origin.distanceTo(m.pos) < 13.0 && isCrit) { if (!m.revealedByDamaru) peeled = true; m.revealedByDamaru = true; }
        if (peeled && tracedCount === 0) ctx.sayLine('VO_LIN_ACT2_03');
      });

      fitCollider(ctx, cabinet(root, 2.3, 0, -7.02, 0, 0.9, 0.9, 1.1));
      const sealOrb = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0),
        createCelMaterial(globals, { color: PALETTE.oxidizedTurquoise, emissiveColor: PALETTE.butterGold, emissiveIntensity: 0.75, preserveColorInThangka: 1.0 }));
      sealOrb.position.set(2.3, 1.35, -7.02); root.add(sealOrb);
      ctx.addInteractable({
        id: 'act2_restore_covenant', mesh: sealOrb, label: '北门镇水坛城机关', range: 3.2, enabled: true,
        getPrompt: () => covenantRestored ? null
          : tracedCount < 4 ? `北门镇水坛城锁死（需先补全四壁底座伏藏种子字：${tracedCount}/4）`
          : '按 E 正插【青铜金刚橛】修正逆仪，开启北门！',
        onInteract: () => {
          if (covenantRestored || tracedCount < 4) return;
          covenantRestored = true; ctx.removeInteractable('act2_restore_covenant');
          ctx.playSound('phurba_pin', 1.0); ctx.playSound('kangling', 1.0); ctx.addScreenShake(0.32);
          ctx.physiology.bloodOxygen = Math.min(ctx.physiology.bloodOxygen, 19);
          deityActive = true; deityMesh.visible = true; moveDeity(deityPos);
          pursue.face(deityMesh, ctx.getPlayerPosition(), 4.2, 4.75);
          ctx.saySequence(['VO_LIN_ACT2_06', 'VO_GHA_ECHO_04'], 0.6);
          ctx.setObjective('壁画愤怒相降维步出墙体！按 F 吸氧压退无明，绕木柱勿直视其脸，待北门升至半人高按 C 弯腰滑铲冲出！');
        },
      });

      deityMesh = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 4.4),
        createUnlitThangkaEntityMaterial(globals, loadArtTexture('sprite_deity_gouged'), '#FFFFFF', 0.85));
      deityMesh.position.copy(deityPos); deityMesh.visible = false; root.add(deityMesh);
      moveDeity = movingBody(context, deityMesh, 0.75, 4.4, 'wrathful_deity');

      const tape3 = fieldRecorder(root, globals, 1.2, 0.15, -11.5);
      root.slab(1.21, 0.039, -11.5, 0.52, 0.136, 0.47, stone, 'rock', 0.058).rotation.y = -0.18;
      ctx.addInteractable({
        id: 'act2_tape3', mesh: tape3, label: '拾取【科考录音笔 03】', range: 3.0, enabled: true,
        onInteract: () => {
          tape3.visible = false; ctx.removeInteractable('act2_tape3'); ctx.playSound('pickup');
          ctx.unlockNote('NOTE_TAPE_03'); ctx.saySequence(['VO_GHA_TAPE_03', 'VO_LIN_ACT2_08'], 0.4);
        },
      });

      const exitDoor = portal(root, ctx, globals, 0, 0, -15.52, 2.8, 3.6);
      ctx.addInteractable({
        id: 'act2_to_act3', mesh: exitDoor, getWorldPos: () => exitPos,
        label: '推开戏院木门，进入第三幕【废弃露天藏戏台】', range: 3.5, enabled: true,
        onInteract: () => ctx.transitionToAct(3, false),
      });
      ctx.sayLine('VO_LIN_ACT2_01', 0.4);
      ctx.setObjective('调查红庙中央木祭坛：拾取【达玛鲁双面手鼓】与《顾怀安壁画修复记录·残页二》');
      root.bake(globals);
    },

    update(dt: number, _e: number, stepped12: number) {
      const p = ctx.getPlayerPosition();
      for (const m of murals) {
        const cur = m.muralMat.uniforms.uMuralReveal.value as number, tgt = m.traced ? 1.0 : m.revealedByDamaru ? 0.92 : 0.34;
        if (Math.abs(tgt - cur) > 0.002) m.muralMat.uniforms.uMuralReveal.value = cur + (tgt - cur) * Math.min(1, dt * 3.5);
      }
      if (covenantRestored && northGateOpenProgress < 1.0) {
        northGateOpenProgress = Math.min(1.0, northGateOpenProgress + dt * 0.13);
        if (northGateCol) liftGate(northGateMesh, northGateCol, northGateOpenProgress * 2.6);
      }
      if (covenantRestored && !escapedHall && p.z < -8.9) {
        escapedHall = true; deityActive = false; deityMesh.visible = false; moveDeity(deityPos);
        ctx.sayLine('VO_LIN_ACT2_07');
        ctx.setObjective('收起走廊地面的【录音笔 03】，推开前方木门前往中上层【废弃露天藏戏台】');
      }
      if (deityActive) {
        const dx = deityPos.x - p.x, dz = deityPos.z - p.z, dist = Math.hypot(dx, dz);
        if (dist > 0.8) { pursue.advance(deityPos, p, 2.05 * dt); moveDeity(deityPos); }
        deityMesh.position.y = 2.37 + Math.sin(stepped12 * 5.0) * 0.16;
        pursue.face(deityMesh, p, 4.2, 4.75);
        let blocked = false;
        const lenSq = Math.max(0.01, dx * dx + dz * dz);
        for (const [px, pz] of PILLAR_COORDS) {
          const t = Math.max(0, Math.min(1, ((px - p.x) * dx + (pz - p.z) * dz) / lenSq));
          if (Math.hypot(p.x + dx * t - px, p.z + dz * t - pz) < 0.72) { blocked = true; break; }
        }
        const fwd = ctx.getPlayerForward(), inv = 1 / Math.max(0.001, dist);
        if (!blocked && (fwd.x * dx + fwd.z * dz) * inv > 0.65 && dist < 12) {
          directGazeTimer += dt;
          ctx.physiology.avidyaThreat = Math.min(100, ctx.physiology.avidyaThreat + dt * 52);
          ctx.addScreenShake(0.05);
          if (directGazeTimer > 2.3) {
            directGazeTimer = 0;
            if (ctx.triggerSungwaOrDie('直视红庙无面愤怒相超过两秒，意识遭壁画吞噬！——请绕四根彩绘木柱遮挡视线，切勿直视。'))
              deityPos.set(6.25, 2.2, 1.4);
          }
        } else directGazeTimer = Math.max(0, directGazeTimer - dt * 1.4);
        if (dist < 1.35 && ctx.triggerSungwaOrDie('被降维步出墙体的壁画护法吞噬！——快按 F 吸氧，待北门升至半人高按 C 弯腰滑出！'))
          deityPos.set(6.25, 2.2, 1.4);
      }
    },
    dispose() { releaseLevel(root); },
  };
}
