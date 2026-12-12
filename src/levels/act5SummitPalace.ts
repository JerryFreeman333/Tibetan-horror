import * as THREE from 'three';
import { ActModule, LevelContext } from '../data/types';
import { GlobalShaderUniforms, createCelMaterial, lightRig, setShrineLights } from '../shaders/celMaterial';
import { createUnlitThangkaEntityMaterial } from '../shaders/talismanShaders';
import { loadArtTexture } from '../textures/assetLibrary';
import { PALETTE } from '../data/palette';
import {
  buildCarvedTibetanColumn, buildCofferedCeiling, buildGuHuaianNPC, buildPrayerFlagString,
  buildSilkTempleBanner, buildSkyDome,
} from './levelUtils';
import {
  Scenery, bowl, collider, driftingParticles, fitCollider, fortress, gold, ivory, offeringChest, paving, phurba,
  randomAt, releaseLevel, rubble, sculpt, stone, surface, tau, tieBeam, timber, vessel, walnut,
} from './sceneArchitecture';

function mandala(court: Scenery, globals: GlobalShaderUniforms) {
  const { sin, cos } = Math;
  for (const [inner, outer, sectors] of [[0.01, 0.92, 4], [0.95, 2.18, 8], [2.21, 3.72, 12], [3.75, 4.64, 20], [4.67, 5.2, 30]]) {
    for (let i = 0; i < sectors; i++) {
      const start = (i + 0.5) * tau / sectors, seed = i + sectors * 13;
      const h = 0.058 + 0.027 * randomAt(seed), span = tau / sectors - 0.012 / outer;
      court.part(surface(4, 2, (a, u) => {
        const ang = start + a * span, r = THREE.MathUtils.lerp(inner, outer, Math.min(Math.max((u - 0.2) / 0.6, 0), 1));
        return [r * cos(ang), u === 0 || u === 1 ? -0.018 : h, r * sin(ang)];
      }), ['#D4BA96', '#C5AA86', '#CDB290'][seed % 3], 'rock');
    }
  }
  const eng = court.at(0, 0, 0);
  for (const r of [0.37, 0.73, 1.05, 2.06, 2.31, 3.57, 3.89, 4.51, 4.81, 5.1])
    eng.ring(0, 0.08, 0, r, 0.012, '#97765B', 'plain', 36).rotation.x = Math.PI / 2;
  for (let i = 0; i < 24; i++) {
    const p = eng.at(0, 0.081, 0, i * tau / 24);
    for (const s of [-1, 1]) {
      p.cord([[0, 0, 2.34], [s * 0.25, 0, 2.57], [s * 0.26, 0, 2.94], [s * 0.13, 0, 3.28], [0, 0, 3.54]], 0.013, '#A27D5B', 'plain', 5);
      p.rod([0, 0, 4.47], [s * 0.48, 0, 3.93], 0.011, '#9C7858', 'plain');
    }
    if (i % 2 === 0) {
      p.slab(0, 0, 1.55, 0.46, 0.027, 0.46, '#AF8A5D', 'rock').rotation.y = Math.PI / 4;
      p.ring(0, 0.028, 1.55, 0.128, 0.017, '#79573C', 'plain').rotation.x = Math.PI / 2;
    }
    if (i % 5 === 0)
      p.cord([[0, 0.009, 5.23], [0.26, 0.008, 4.58], [0.16, 0.009, 4.11], [0.42, 0.009, 3.92], [0.36, 0.009, 3.57], [0.57, 0.009, 3.18]], 0.015, '#594234', 'plain', 4);
  }
  eng.bake(globals, false);
}

function brokenColumn(parent: Scenery, ctx: LevelContext, x: number, y: number, z: number, h: number) {
  const p = parent.at(x, y, z);
  p.slab(0, 0.096, 0, 1.02, 0.19, 1.02, stone, 'rock', 0.049);
  p.turned(0, 0.18, 0, [[0.5, 0], [0.484, 0.09], [0.401, 0.12], [0.368, 0.22]], ivory, 'rock', 8);
  const sh = new THREE.CylinderGeometry(0.319, 0.36, h, 8, 3);
  sculpt(sh, (a, r, b) => [a, r + (r > h * 0.49 ? a * 0.58 + 0.064 * Math.sin(31 * b) : 0), b]);
  p.part(sh, '#CFBFA3', 'rock', 0, h / 2 + 0.394, 0);
  fitCollider(ctx, p, 'broken_column');
  rubble(p, Math.sign(x) * 0.51, 0, 0.54, 6, h, 0.57, ctx);
}

function palaceWings(court: Scenery, ctx: LevelContext, globals: GlobalShaderUniforms) {
  collider(ctx, 0, 2, 12.85, 24, 4, 1.2);
  collider(ctx, 0, 3, -11.5, 10.2, 6, 1.2, 'palace_north');
  fortress(court, 0, 0, 12.42, Math.PI, 24.2, 4.41, 2, true, '#C0A481', 3.8, ctx);
  const frescoMat = createCelMaterial(globals, { map: loadArtTexture('mural_weathered'), color: '#DFC7AC' });
  const frescoGeo = new THREE.PlaneGeometry(3.95, 2.82);
  for (const s of [-1, 1]) {
    collider(ctx, s * 11.47, 3, 0, 1.2, 6, 25); collider(ctx, s * 8.5, 2, -11.38, 7, 4, 1.2);
    fortress(court, s * 8.47, 0, -10.94, 0, 7.13, 4.3, s === 1 ? 1 : 0, true, '#CEB498', 3.8, ctx);
    const side = court.at(s * 10.91, 0, 0, -s * Math.PI / 2);
    for (let bay = 0; bay < 3; bay++) {
      const off = 8 * (bay - 1);
      fortress(side, off, 0, 0, 0, 8.04, 4.31, bay, false, '#B69270');
      fortress(side, off, 4.25, -0.36, 0, 8.04, [4.36, 5.42, 4.67][bay], bay + (s > 0 ? 1 : 0), true, ivory);
      const fr = new THREE.Mesh(frescoGeo, frescoMat); fr.position.set(off, 1.91, -0.114); fr.rotation.x = -0.094; side.add(fr);
      if (bay !== 1) offeringChest(side, ctx, off - 0.47, 0.52, 0);
      else {
        const bm = side.slab(0, 1.51, 0.43, 0.17, 3.51, 0.237, timber); bm.rotation.z = 0.49;
        fitCollider(ctx, bm, 'colonnade_beam'); rubble(side, 0.57, 0, 0.594, 9, s, 1.11, ctx);
      }
    }
    buildCofferedCeiling(side, 0, 3.85, 0.99, 22.6, 3.47, 14);
    for (let i = 0; i <= 5; i++) {
      const off = i * 4.26 - 10.65;
      buildCarvedTibetanColumn(side, ctx, off, 0, 2.41, 3.61, 0.268);
      if (i) tieBeam(side, [off - 4.26, 3.59, 2.41], [off, 3.59, 2.41], 0.73);
      if (i === 1 || i === 4) buildSilkTempleBanner(side, off + 0.77, 3.72, 2.42, 1.13);
    }
    for (const [x, z, h] of [[5.8, 3.5, 1.85], [6.2, -3.5, 1.21]]) brokenColumn(court, ctx, x * s, 0, z, h);
    for (const z of [7.94, -6.2]) {
      const wr = court.at(s * (z > 0 ? 3.17 : 5.58), 0, z + (z > 0 ? 0.84 : 0.33 * s), 0.57 * s);
      fitCollider(ctx, wr.rod([-1.08, 0.39, 0], [1.1, 0.352, 0], 0.368, '#C2AD8E', 'rock', 0.327, 8), 'fallen_column');
      for (const end of [-1, 1]) wr.ring(end * 0.94, 0.36, 0, 0.358, 0.042, stone, 'rock').rotation.y = Math.PI / 2;
      const urn = vessel(wr, -s * 0.62, 0.393, 0.91, 1.32, true); urn.rotation.z = s * 1.48; fitCollider(ctx, urn, 'fallen_urn');
      const bm = wr.slab(-0.58, 0.109, -1.26, 2.35, 0.183, 0.149, walnut); bm.rotation.y = -0.29; fitCollider(ctx, bm, 'wreck_beam');
      rubble(wr, s * 0.57, 0, 0.72, 10, z, 0.88, ctx);
    }
    fitCollider(ctx, court.rod([s * 3.35, 0, 7.96], [s * 3.76, 3.04, 7.64], 0.082, timber), 'flag_pole');
    buildPrayerFlagString(court, globals, [s * 3.76, 2.96, 7.64], [s * 8.53, 3.63, 6.39], 8, 1.05);
    buildPrayerFlagString(court, globals, [s * 8.49, 3.68, -2.11], [s * 3.58, 3.18, -8.72], 14, 1.52);
    fitCollider(ctx, court.rod([s * 3.62, 0, -8.72], [s * 3.58, 3.3, -8.72], 0.058, timber), 'flag_pole');
  }
}

function summitAltar(court: Scenery, ctx: LevelContext) {
  collider(ctx, 0, 0.5, -5.47, 5.24, 1, 2.56, 'summit_dais');
  collider(ctx, 0, 2.25, -5.2, 0.74, 2.5, 0.64, 'summit_phurba');
  collider(ctx, 0, 0.65, -1.6, 0.84, 1.2, 0.84, 'seal_pedestal');
  for (let t = 0; t < 5; t++) {
    const w = 5.24 - 0.42 * t, d = 2.56 - 0.26 * t, tint = t % 2 ? stone : '#CCB89B';
    for (let b = -2; b <= 2; b++) {
      const tr = Math.abs(b) === 2 ? Math.max(0, w / 2 - 1.91) : 0;
      court.slab(b * w / 5 - Math.sign(b) * tr / 2, 0.1 + t * 0.2, -5.47, w / 5 - tr - 0.009, 0.198, d, tint, 'rock', 0.025);
      if (tr) for (const s of [-1, 1]) {
        const sp = d / 2 - 0.52 + s * 0.24;
        court.slab(Math.sign(b) * (1.91 + tr / 2), 0.1 + t * 0.2, -5.71 + s * (0.52 + sp / 2), tr - 0.009, 0.198, sp, tint, 'rock', 0.025);
      }
    }
  }
  for (const s of [-1, 1]) { brokenColumn(court, ctx, 2.43 * s, 0, -5.71, s > 0 ? 1.55 : 1.94); vessel(court, 1.32 * s, 1.01, -5.62, 0.74, true); }
  bowl(court, 0.54, 1.002, -5.08, 1.59, true); phurba(court, 0, 1, -5.2, 2.42, true);
  court.turned(0, 0.076, -1.6, [[0.38, 0], [0.38, 0.07], [0.22, 0.14], [0.15, 0.34], [0.264, 0.41], [0.293, 0.52]], '#9F7951', 'rock');
  court.ring(0, 0.598, -1.6, 0.29, 0.029, gold).rotation.x = Math.PI / 2;
}

function buildXiaoman(root: Scenery) {
  const mk = (pts: [number, number][], curve?: [number, number, number, number, number, number]) => {
    const sh = new THREE.Shape(); sh.moveTo(...pts[0]);
    if (curve) sh.bezierCurveTo(...curve);
    for (let i = 1; i < pts.length; i++) sh.lineTo(...pts[i]);
    sh.closePath(); return new THREE.ShapeGeometry(sh);
  };
  const mat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.4, 1.25, 0.9), transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false });
  const body = new THREE.Mesh(mk([[-0.082, 1.27], [0.26, 1.237], [0.369, 0.774], [0.25, 0.734], [0.158, 0.948],
    [0.286, 0.338], [0.157, 0.295], [0.177, 0.043], [0.053, 0.025], [0.019, 0.294], [-0.048, 0.043],
    [-0.195, 0.023], [-0.153, 0.328], [-0.287, 0.36], [-0.179, 1.052], [-0.378, 1.184], [-0.316, 1.336]],
    [-0.34, 1.67, 0.35, 1.76, 0.117, 1.29]), mat);
  body.position.set(4.78, 0, -8.45); body.visible = false;
  const sl = new THREE.Shape(); sl.moveTo(-0.073, -0.042); sl.lineTo(-0.094, 0.27); sl.lineTo(-0.063, 0.28);
  sl.bezierCurveTo(-0.127, 0.48, 0.076, 0.485, 0.026, 0.297); sl.lineTo(0.059, 0.293); sl.lineTo(0.073, -0.039); sl.closePath();
  const sleeve = new THREE.Mesh(new THREE.ShapeGeometry(sl), mat); sleeve.position.set(-0.333, 1.26, 0); body.add(sleeve);
  root.add(body); return { body, sleeve, mat };
}

export function createAct5SummitPalace(globals: GlobalShaderUniforms): ActModule {
  let root = new Scenery(), ctx!: LevelContext, guNpc!: ReturnType<typeof buildGuHuaianNPC>;
  let colossusMesh!: THREE.Mesh, colossusMat!: THREE.ShaderMaterial, flameSky!: THREE.ShaderMaterial;
  let goldenSandPoints: ReturnType<typeof driftingParticles> | null = null;
  let xiaoman!: ReturnType<typeof buildXiaoman>;
  let stage: 'approach' | 'confront' | 'trial' | 'endingA' | 'endingB' = 'approach';
  let stageTimer = 0, trueBeats = 0, endingTriggered = false;
  const fogEndA = new THREE.Color('#1A1718'), fogEndB = new THREE.Color(PALETTE.boneWhite);

  const triggerEndingA = () => {
    stage = 'endingA'; stageTimer = 0;
    ctx.playSound('phurba_pin', 1.0); ctx.playSound('dungchen', 0.9); ctx.addScreenShake(0.32);
    const mat = createCelMaterial(globals, { color: PALETTE.smokedCharcoal, emissiveColor: PALETTE.butterGold, emissiveIntensity: 0.75, preserveColorInThangka: 1.0 });
    const chains = new THREE.InstancedMesh(new THREE.TorusGeometry(0.113, 0.026, 4, 8), mat, 4 * 32);
    const link = new THREE.Object3D(); link.scale.set(0.86, 1.64, 1);
    for (let i = 0; i < 4; i++) {
      const inc = (i - 1.5) * 0.28;
      for (let r = 0; r < 32; r++) {
        const a = (r - 14) * 0.36;
        link.position.set((i - 1.5) * 2.5 - Math.sin(inc) * a, 4 + Math.cos(inc) * a, -9);
        link.rotation.set(0, r % 2 ? 1.12 : -0.42, inc, 'ZYX'); link.updateMatrix(); chains.setMatrixAt(i * 32 + r, link.matrix);
      }
    }
    root.add(chains);
    ctx.saySequence(['VO_LIN_END_A', 'VO_GHA_END_A'], 0.8);
    ctx.setObjective('执念成障……脊柱正在逐渐冰冷僵直……');
  };

  const triggerEndingB = () => {
    stage = 'endingB'; stageTimer = 0; ctx.physiology.avidyaThreat = 0; ctx.physiology.bloodOxygen = 96;
    ctx.saySequence(['VO_LIN_END_B_02', 'VO_GHA_END_B_02'], 0.8);
    ctx.setObjective('凡所有相，皆是心造。既见净光，各归其途。');
  };

  return {
    id: 5, name: '第五幕 · 第四十九日正午', subtitle: '山顶 · 崩塌王宫坛城',
    build(context: LevelContext) {
      ctx = context; root = new Scenery(); ctx.scene.add(root);
      stage = 'approach'; stageTimer = trueBeats = 0; endingTriggered = false; goldenSandPoints = null;
      ctx.inventory.hasDamaru = ctx.inventory.hasLamp = true;
      ctx.inventory.phurbaOwned = Math.max(ctx.inventory.phurbaOwned, 2);
      ctx.inventory.phurbaHeld = Math.max(ctx.inventory.phurbaHeld, 1);
      ctx.inventory.droppedRelicsForTrueEnding = false; ctx.setRightHandItem('damaru');

      lightRig(root, globals, [0, 2, 0], 18);
      globals.uKeyLightDir.value.set(-0.37, 0.96, -0.57).normalize();
      globals.uKeyLightColor.value.set('#FFF2CE'); globals.uKeyLightIntensity.value = 1.38;
      globals.uAmbientColor.value.set('#7C5A46'); globals.uShadowTint.value.set(PALETTE.smokedCharcoal);
      globals.uFogColor.value.set('#6E3324'); globals.uFogDensity.value = 0.011; globals.uDaylightMode.value = 0.85;
      setShrineLights(globals, [{ pos: [0, 3, -5], color: '#FF9E44', intensity: 2.4 }, { pos: [0, 2.2, 0.5], color: '#FFD27A', intensity: 1.8 }]);
      ctx.scene.background = new THREE.Color('#2B1412');
      flameSky = buildSkyDome(root, globals, 'sky_apocalypse', 0.004).material;
      ctx.setEnvironmentAudio('SummitPalace'); ctx.setPlayerPosition(0, 0, 11.5, 0);

      paving(root, 0, 0, 26, 26, '#CBB291', {
        contacts: [[0, -5.47, 5.25, 2.53], [-5.8, 3.5, 1, 1], [5.8, 3.5, 1, 1], [-6.2, -3.5, 1, 1],
          [6.2, -3.5, 1, 1], [3.17, 8.78, 2.06, 0.76], [-3.17, 8.78, 2.06, 0.76]],
      });
      mandala(root, globals);
      ctx.addElevationZone({ minX: -5.2, maxX: 5.2, minZ: -5.2, maxZ: 5.2, getFloorY: (x, z) => Math.hypot(x, z) <= 5.2 ? 0.07 : 0 });
      palaceWings(root, ctx, globals); summitAltar(root, ctx);

      guNpc = buildGuHuaianNPC(globals, false); guNpc.group.position.set(0, 0.07, -3.4); guNpc.group.rotation.y = Math.PI;
      collider(ctx, 0, 1.02, -3.4, 0.85, 1.9, 0.75, 'summit_gu'); root.add(guNpc.group);

      colossusMat = createUnlitThangkaEntityMaterial(globals, loadArtTexture('sprite_avidya_colossus'), '#FFFFFF', 0.85);
      colossusMesh = new THREE.Mesh(new THREE.PlaneGeometry(16, 16), colossusMat);
      colossusMesh.position.set(0, 8.2, -12.5); colossusMesh.visible = false; root.add(colossusMesh);
      xiaoman = buildXiaoman(root);

      const sandCount = 260, sandArr = new Float32Array(sandCount * 3);
      for (let i = 0; i < sandCount; i++) {
        sandArr[i * 3] = (Math.random() - 0.5) * 14; sandArr[i * 3 + 1] = Math.random() * 12; sandArr[i * 3 + 2] = -12 + (Math.random() - 0.5) * 14;
      }
      const sandGeo = new THREE.BufferGeometry(); sandGeo.setAttribute('position', new THREE.BufferAttribute(sandArr, 3));
      goldenSandPoints = driftingParticles(sandGeo, '#FFDE82', 92, 0);
      goldenSandPoints.material.blending = THREE.AdditiveBlending; goldenSandPoints.visible = false; root.add(goldenSandPoints);

      const sealAltar = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 0),
        createCelMaterial(globals, { color: PALETTE.gugeCinnabar, emissiveColor: PALETTE.butterGold, emissiveIntensity: 0.8, preserveColorInThangka: 1.0 }));
      sealAltar.position.set(0, 0.9, -1.6); root.add(sealAltar);
      ctx.addInteractable({
        id: 'act5_seal_ending_a', mesh: sealAltar, label: '坛城镇魔阵眼', range: 3.4, enabled: true,
        getPrompt: () => stage !== 'trial' ? null
          : ctx.inventory.droppedRelicsForTrueEnding ? '已放下一切金刚橛与符咒——迎面迈入坛城中央直视巨影，按 R / 右键 敲响三声【达玛鲁】破妄！'
          : '【抉择】按 E 刺入金刚橛/符咒强行镇压（结局A）｜或按 G 放下全部法器直视巨影并敲响达玛鲁（真结局B）',
        onInteract: () => { if (stage === 'trial' && !ctx.inventory.droppedRelicsForTrueEnding) triggerEndingA(); },
      });
      ctx.registerTalismanActionListener(() => {
        if (stage === 'trial' && !ctx.inventory.droppedRelicsForTrueEnding) { triggerEndingA(); return true; }
        return false;
      });
      ctx.registerDropRelicsListener(() => {
        if (stage !== 'trial' || ctx.inventory.droppedRelicsForTrueEnding) return;
        ctx.inventory.droppedRelicsForTrueEnding = true;
        ctx.inventory.phurbaHeld = ctx.inventory.dharaniStrips = ctx.inventory.khorloSeals = 0;
        ctx.setRightHandItem('damaru'); ctx.playSound('pickup', 0.8);
        ctx.saySequence(['VO_LIN_END_B_01', 'VO_GHA_END_B_01'], 0.35);
        ctx.setObjective('已放下全部金刚橛与符咒！迎面走向坛城中央直视【无明巨影】双眼，按 R / 右键 平稳敲响三声【达玛鲁】！(0/3)');
      });
      ctx.registerDamaruListener(() => {
        if (stage !== 'trial' || !ctx.inventory.droppedRelicsForTrueEnding) return;
        if (ctx.getPlayerForward().z >= -0.35 || ctx.getPlayerPosition().z > 6.0) {
          ctx.setObjective('请向北迈入坛城中央、抬头直视无明巨影双眼，再平稳按 R / 右键 敲响【达玛鲁】！'); return;
        }
        trueBeats++; ctx.playSound('mantra_activate', 1.0);
        ctx.physiology.bloodOxygen = Math.min(95, ctx.physiology.bloodOxygen + 24);
        ctx.physiology.avidyaThreat = Math.max(0, ctx.physiology.avidyaThreat - 35);
        if (trueBeats === 1) ctx.setObjective('第一声达玛鲁落下：血云退潮，巨影动摇！继续迎面直视并敲响第二声！(1/3)');
        else if (trueBeats === 2) ctx.setObjective('第二声达玛鲁落下：烈焰化作温暖金砂！敲响第三声彻底破妄！(2/3)');
        else triggerEndingB();
      });
      ctx.setObjective('走近崩塌王宫中央坛城，直面跪在巨型金刚橛前的导师顾怀安');
      root.bake(globals);
    },

    update(dt: number, _e: number, stepped12: number) {
      const p = ctx.getPlayerPosition();
      if (stage === 'approach' && p.z < 5.5) {
        stage = 'confront'; stageTimer = 0;
        ctx.saySequence(['VO_GHA_ACT5_01', 'VO_LIN_ACT5_01', 'VO_GHA_ACT5_02', 'VO_LIN_ACT5_02'], 0.35);
      }
      if (stage === 'confront') {
        stageTimer += dt;
        if (stageTimer > 6.5) guNpc.group.rotation.y = 0;
        if (stageTimer > 15.5) {
          stage = 'trial'; stageTimer = 0; guNpc.maskMesh.visible = colossusMesh.visible = true;
          ctx.playSound('dungchen', 1.0); ctx.playSound('kangling', 1.0); ctx.addScreenShake(0.38);
          ctx.sayLine('VO_GHA_ACT5_03');
          ctx.setObjective('【终局哲学抉择】按 E 在坛城刺入金刚橛镇压（执念结局 A）｜或按 G 放下一切法器，迎面直视巨影敲三声达玛鲁（破妄真结局 B）');
        }
      }
      if (stage === 'trial') {
        colossusMesh.position.y = 7.6 + Math.sin(stepped12 * 3.5) * 0.35;
        colossusMesh.lookAt(p.x, colossusMesh.position.y, p.z);
        colossusMat.uniforms.uDissolve.value += (trueBeats * 0.28 - colossusMat.uniforms.uDissolve.value) * Math.min(1, dt * 3);
        if (!ctx.inventory.droppedRelicsForTrueEnding) ctx.physiology.avidyaThreat = Math.min(92, ctx.physiology.avidyaThreat + dt * 12);
      }
      if (stage === 'endingA') {
        stageTimer += dt;
        ctx.physiology.stiffFreezeFactor = Math.min(1, stageTimer / 5.5); ctx.setPlayerStiff(ctx.physiology.stiffFreezeFactor);
        colossusMesh.position.y = Math.max(-5, 7.6 - stageTimer * 2.2);
        globals.uFogColor.value.lerp(fogEndA, dt * 0.4);
        globals.uFogDensity.value = Math.min(0.08, globals.uFogDensity.value + dt * 0.01);
        if (stageTimer > 8.2 && !endingTriggered) { endingTriggered = true; ctx.triggerEnding('A'); }
      }
      if (stage === 'endingB') {
        stageTimer += dt;
        colossusMat.uniforms.uDissolve.value = Math.min(1.05, stageTimer * 0.38);
        flameSky.uniforms.uFlameFade.value = Math.min(1, stageTimer * 0.25);
        if (goldenSandPoints) {
          goldenSandPoints.visible = true; goldenSandPoints.material.uniforms.opacity.value = Math.min(0.9, stageTimer * 0.45);
          const pos = goldenSandPoints.geometry.attributes.position as THREE.BufferAttribute;
          for (let i = 0; i < pos.count; i++) pos.setY(i, (pos.getY(i) + dt * 1.45) % 14);
          pos.needsUpdate = true;
        }
        xiaoman.body.visible = true; xiaoman.sleeve.rotation.z = 0.23 + Math.sin(stepped12 * 4.56) * 0.41;
        xiaoman.mat.opacity = Math.sin(Math.min(1, stageTimer / 7.5) * Math.PI) * 0.85;
        guNpc.group.position.y = Math.max(-0.45, guNpc.group.position.y - dt * 0.16);
        guNpc.maskMesh.position.set(0.45, 0.1, 0.65); guNpc.maskMesh.rotation.x = Math.PI / 2;
        ctx.physiology.paleScrollFactor = Math.min(1.0, Math.max(0, (stageTimer - 2.2) / 5.5));
        globals.uFogColor.value.lerp(fogEndB, dt * 0.5);
        if (stageTimer > 7.8 && stageTimer < 8.1) ctx.playSound('pure_water_drop', 1.0);
        if (stageTimer > 10.5 && !endingTriggered) { endingTriggered = true; ctx.triggerEnding('B'); }
      }
    },
    dispose() { releaseLevel(root); },
  };
}
