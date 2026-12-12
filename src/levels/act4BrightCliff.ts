import * as THREE from 'three';
import { ActModule, LevelContext } from '../data/types';
import { GlobalShaderUniforms, lightRig, setShrineLights } from '../shaders/celMaterial';
import { createUnlitThangkaEntityMaterial } from '../shaders/talismanShaders';
import { loadArtTexture } from '../textures/assetLibrary';
import { PALETTE } from '../data/palette';
import { ElevationZone } from '../engine/playerController';
import { buildManiCairn, buildPrayerFlagString, buildSkyDome } from './levelUtils';
import {
  Point, Scenery, bridge, buildCanyon, collider, fbm, fitCollider, fortress, ivory, mesa, paintedRail, plasterWall,
  portal, randomAt, releaseLevel, rubble, stone, surface, timber, walnut,
} from './sceneArchitecture';

function causeway(parent: Scenery, ctx: LevelContext, start: number, end: number) {
  const segs = Math.max(8, Math.ceil((start - end) * 0.9));
  const edge = (z: number) => 3.78 + 0.86 * fbm(0.28 * z, 1, 3) + 0.27 * Math.sin(z * 2.31);
  const along = (t: number) => start + (end - start) * t;
  parent.part(surface(8, segs, (a, u) => {
    const z = along(u), x = -8 + (edge(z) + 8) * a;
    return [x, -0.02 + 0.061 * fbm(x * 1.4, 0, z), z];
  }), '#C6AD89', 'paving');
  parent.part(surface(segs, 12, (a, u) => {
    const z = along(a), drop = 46 * (1 - u), rd = fbm(z * 0.52, drop * 0.058, 2.5);
    const sh = Math.floor(drop / 7) * 0.78 + 0.29 * Math.tanh(5 * Math.sin(drop * 2.3 + rd));
    return [edge(z) + Math.min(1, drop) * (sh + rd * 1.65), -drop, z];
  }), '#BA956B', 'sand');
  for (const z of [start, end]) {
    parent.part(surface(8, 8, (a, u) => {
      const x = -8 + (edge(z) + 8) * a;
      return [x, -44 * (1 - u), z + Math.sin(Math.PI * a) * (1 - u) * fbm(x, u, z)];
    }), '#AD8967', 'sand');
  }
  for (let z = start; z > end; z -= 2.26) {
    const side = edge(z), r = parent.rock(side - 0.16, -0.63, z, 0.69, 0.76 + randomAt(z) * 0.31, 1.08, z, stone);
    if (z > -24) fitCollider(ctx, r);
    if (randomAt(z) < 0.64 && z > -24) rubble(parent, side - 0.69, 0, z, 7, z * 12, 0.84, ctx);
    if (randomAt(z + 1) < 0.54)
      parent.slab(side - 0.62, 0.018, z + 0.41, 1.01, 0.094, 0.83, '#B0997A', 'rock', 0.048).rotation.set(-0.15, z, -0.08);
  }
}

function whiteTemple(cliff: Scenery, ctx: LevelContext, globals: GlobalShaderUniforms) {
  buildCanyon(cliff, -7.44, -3, 82, -11, 34, 1, 4, 3.08);
  buildCanyon(cliff, 29, 1, 106, -47, 53, -1, 7, 5.48, '#C8AC83');
  buildCanyon(cliff, 17, 0, 94, -50, 34, -1, 6, 3.5, '#B89F81');
  for (let i = 0; i < 14; i++) {
    const x = 33 + randomAt(i) * 19, z = 41 - i * 7.4 + 4.6 * randomAt(i + 29);
    mesa(cliff, x, -14, z, 6 + randomAt(i + 3) * 4, 21 + randomAt(i + 14) * 24, i);
    mesa(cliff, 13 + randomAt(i) * 9, -48, z, 6.2, 31 + randomAt(i * 3) * 14, 24 + i);
  }
  for (let i = -5; i <= 5; i += 2)
    mesa(cliff, i * 8.1, -15, -66 - randomAt(i) * 22, 9.5, 19 + randomAt(i + 6) * 17, i + 6);
  causeway(cliff, ctx, 29, 20.92); causeway(cliff, ctx, 8.13, -32);
  cliff.rock(-3.21, -1.07, 14.5, 2.63, 1.03, 1.98, 18, '#C4A67D', 1);
  cliff.rock(-3.84, -7.47, 14.5, 3.04, 7.2, 3.75, 16, '#B69A76', 1);
  for (let i = 0; i < 4; i++) {
    const z = 3.77 - i * 7.61, h = [5.48, 3.74, 6.82, 4.53][i];
    fortress(cliff, -3.42 - randomAt(i) * 0.46, 0, z, Math.PI / 2, 7.56, h, i, true, ivory, 4.12, ctx);
    if (i % 2 === 0) fortress(cliff, -5.43, h - 0.26, z - 0.98, Math.PI / 2, 5.25, 3.72, i + 1);
    rubble(cliff, -2.98, 0, z, 9, i + 2, i === 1 ? 0.52 : 0.86, ctx);
    const f = cliff.at(-3.17, 0, z - (i === 1 ? 2.3 : 1.85));
    f.slab(0.264, 0.91, 0, 0.182, 2.37, 0.16, walnut).rotation.set(0.44, 0, 0.54);
    f.slab(0.39, 0.267, 0.45, 0.17, 0.15, 2.48, timber).rotation.set(0.22, i === 3 ? 0.32 : 0.44, 0);
    for (const b of f.children) fitCollider(ctx, b, 'fallen_beam');
  }
  fortress(cliff, -6.45, 0, -25.38, 0.21, 6.52, 7.63, 5, true, ivory, 3.8, ctx);
  let prev: Point | undefined;
  for (let i = 0; i < 5; i++) {
    const z = i === 0 ? 7.22 : 8 - i * 7.53 + 0.29 * Math.sin(i * 3.71);
    const top: Point = [3.28 + Math.sin(i * 7.81) * 0.48, 2.93 + randomAt(i + 1) * 1.21, z - 0.47];
    fitCollider(ctx, cliff.rod([2.94, 0, z], top, 0.084, timber, 'wood', 0.051), 'flag_pole');
    buildPrayerFlagString(cliff, globals, [-4.22, 4.55 + 0.84 * Math.sin(i * 5.4), z - 2.96], top, 14, 2.13);
    if (prev) buildPrayerFlagString(cliff, globals, prev, top, 14, 1.92);
    prev = top;
  }
  for (let i = 0; i < 8; i++) {
    const r = 0.2 * (i + 1);
    cliff.slab(0, r / 2, -24.48 - i * 0.55, 5.94 - 0.13 * i, r, 0.55, '#CEB895', 'rock', 0.042);
  }
  cliff.slab(0, 0.8, -29.9, 5.11, 1.6, 2.63, '#CAB28E', 'rock', 0.061);
  const g = cliff.at(0, 1.6, -29.88);
  plasterWall(g, 0, 0, 0, 4.19, 1.51, ivory, 3.18, 0.087);
  g.slab(0, 4.5, -0.37, 5.84, 0.42, 0.94, '#472424');
  g.slab(0, 4.76, -0.39, 6.06, 0.143, 1.04, ivory, 'rock', 0.026);
  paintedRail(g, 0, 4.21, -0.21, 5.71, 0.17, 0.86);
  for (let i = -5; i <= 5; i++) g.slab(i * 0.492, 4.043, -0.37, 0.142, 0.154, 1.49 + randomAt(i) * 0.34, timber);
  for (const s of [-1, 1]) {
    plasterWall(g, s * 2.34, 0.21, 0, 1.37, 4.37, ivory, 0, 0.095);
    for (let c = 0; c < 8; c++) {
      const w = 1.42 - c * 0.119;
      cliff.slab(s * (2.46 + 0.38 * w), 0.245 + c * 0.48, -29.67, w, 0.493, 1.49, c % 2 ? stone : '#C09F79', 'rock', 0.06).rotation.y = 0.15 * Math.sin(c + s);
    }
    collider(ctx, s * 2.34, 3, -29.8, 1.4, 6, 0.76, 'gatehouse_pier');
    fitCollider(ctx, cliff.rock(s * 2.9, 0, -28.65, 1.26, 1.97, 1.71, 40 + s), 'gatehouse_rock');
    rubble(cliff, s * 2.46, 0, -23.6, 6, s, 0.65, ctx);
  }
}

const MANI_COVERS: [number, number][] = [[-1.4, 14.5], [1.6, 5.5], [-1.5, -3.5], [1.4, -12.5], [-1.3, -20.5]];

export function createAct4BrightCliff(globals: GlobalShaderUniforms, registerElevation?: (z: ElevationZone) => void): ActModule {
  let root = new Scenery(), ctx!: LevelContext, tsanMesh!: THREE.Mesh, crimsonHalo!: THREE.Mesh;
  let cycleTimer = 3.5, warned = false, swept = false, announced = false, peekTimer = 0;

  return {
    id: 4, name: '第四幕 · 白昼红影', subtitle: '扎达土林绝壁栈道 · 白庙外廊（正午强光）',
    build(context: LevelContext) {
      ctx = context; root = new Scenery(); ctx.scene.add(root);
      cycleTimer = 4.0; warned = swept = announced = false; peekTimer = 0;
      lightRig(root, globals, [0, 0, -3], 31);
      globals.uKeyLightDir.value.set(0.62, 0.91, -0.41).normalize();
      globals.uKeyLightColor.value.set('#FFF8E8'); globals.uKeyLightIntensity.value = 1.48;
      globals.uAmbientColor.value.set('#887969'); globals.uShadowTint.value.set(PALETTE.oxidizedIndigo);
      globals.uFogColor.value.set('#EFE6D4'); globals.uFogDensity.value = 0.011; globals.uDaylightMode.value = 1.0;
      setShrineLights(globals, []);
      ctx.scene.background = new THREE.Color('#EFE6D4');
      buildSkyDome(root, globals, 'sky_noon', 0.0);
      ctx.setEnvironmentAudio('BrightCliff'); ctx.setPlayerPosition(0, 0, 22, 0);

      whiteTemple(root, ctx, globals);
      const elevation = registerElevation ?? ctx.addElevationZone;
      bridge(root, ctx, 21.31, 7.8, 0.094, 5.75, 0.15, 3, elevation);
      for (const [x, z] of MANI_COVERS) buildManiCairn(root, ctx, x, z, z > 8 ? -0.056 : 0);
      if (!ctx.inventory.hasSungwa && !ctx.inventory.sungwaBurned) ctx.inventory.hasSungwa = true;

      collider(ctx, -3.25, 2.8, 0, 0.5, 5.6, 50); collider(ctx, 3.29, 2.8, 0, 0.46, 5.6, 50);
      for (const s of [-1, 1]) collider(ctx, s * 2.77, 2.8, -27.46, 0.58, 5.6, 7.1);
      collider(ctx, 0, 2.8, 25, 8, 5.6, 1); collider(ctx, 0, 2.8, -29.84, 6.4, 5.6, 0.64, 'gatehouse_wall');

      const sun = new THREE.Mesh(new THREE.CircleGeometry(7.5, 20),
        new THREE.MeshBasicMaterial({ color: new THREE.Color(1.4, 1.35, 1.1), depthWrite: false }));
      sun.position.set(0, 22, -62); root.add(sun);
      crimsonHalo = new THREE.Mesh(new THREE.RingGeometry(7.6, 13.5, 24),
        new THREE.MeshBasicMaterial({ color: 0xc83226, transparent: true, opacity: 0.0, side: THREE.DoubleSide, depthWrite: false }));
      crimsonHalo.position.set(0, 22, -61.8); root.add(crimsonHalo);

      tsanMesh = new THREE.Mesh(new THREE.PlaneGeometry(13.5, 13.5),
        createUnlitThangkaEntityMaterial(globals, loadArtTexture('sprite_tsan'), '#FFFFFF', 0.85));
      tsanMesh.position.set(16, 7.2, -38); tsanMesh.visible = false; root.add(tsanMesh);

      elevation({ minX: -3.2, maxX: 3.2, minZ: -30.5, maxZ: -23.65, getFloorY: (_x, z) => Math.min(1.6, (-23.65 - z) * 0.2 / 0.55) });
      const summitDoor = portal(root, ctx, globals, 0, 1.6, -29.62, 3.4, 3.2);
      ctx.addInteractable({
        id: 'act4_to_act5', mesh: summitDoor, label: '踏上山顶石阶，直面第五幕【崩塌王宫坛城】', range: 4.0, enabled: true,
        onInteract: () => { ctx.sayLine('VO_LIN_ACT4_04'); ctx.inventory.oxygenCharges = 0; ctx.transitionToAct(5, false); },
      });
      ctx.sayLine('VO_LIN_ACT4_01', 0.6);
      ctx.setObjective('穿越正午绝壁栈道登顶王宫：听见【刚洞尖啸与铜钦长号】立即躲至【玛尼堆】后按 C 蹲下并【完全背对山口】！');
      root.bake(globals);
    },

    update(dt: number, _e: number, stepped12: number) {
      const p = ctx.getPlayerPosition();
      cycleTimer += dt;
      if (cycleTimer >= 19.0) {
        cycleTimer = 0; warned = swept = false; tsanMesh.visible = false;
        if (announced) ctx.sayLine('VO_LIN_ACT4_03');
      }
      if (cycleTimer >= 8.0 && !warned) {
        warned = true; ctx.playSound('kangling', 1.0); ctx.playSound('dungchen', 1.0); ctx.addScreenShake(0.16);
        if (!announced) { announced = true; ctx.sayLine('VO_LIN_ACT4_02'); }
      }
      const haloMat = crimsonHalo.material as THREE.MeshBasicMaterial;
      if (cycleTimer >= 8.0 && cycleTimer < 12.0) {
        haloMat.opacity = ((cycleTimer - 8.0) / 4.0) * 0.85;
        ctx.setObjective(`【铜钦轰鸣预警 ${Math.ceil(12 - cycleTimer)}s！】快躲进玛尼堆后按 C 下蹲，并将视角完全背对北方山口！`);
      } else if (cycleTimer >= 12.0 && cycleTimer < 18.5) {
        if (!swept) { swept = true; tsanMesh.visible = true; }
        haloMat.opacity = 0.92;
        const rx = 24 - ((cycleTimer - 12.0) / 6.5) * 48;
        tsanMesh.position.set(Math.round(rx * 4) / 4, 6.8 + Math.sin(stepped12 * 8.0) * 0.5, Math.min(-18, p.z - 16));
        tsanMesh.lookAt(p.x, tsanMesh.position.y, p.z);
        const safe = ctx.isPlayerCrouching() && ctx.getPlayerForward().z > 0.15
          && MANI_COVERS.some(([mx, mz]) => Math.hypot(p.x - mx, p.z - mz) < 2.65);
        if (!safe) {
          peekTimer += dt;
          ctx.physiology.avidyaThreat = Math.min(100, ctx.physiology.avidyaThreat + dt * 55);
          ctx.physiology.bloodOxygen = Math.max(8, ctx.physiology.bloodOxygen - dt * 10);
          ctx.addScreenShake(0.08);
          if (peekTimer > 0.7 && peekTimer < 0.9) ctx.sayLine('VO_LIN_ENV_TSAN_PEEK');
          if (peekTimer > 2.35) {
            peekTimer = 0;
            if (ctx.triggerSungwaOrDie('正午直视【赞影骑士】失魂狂躁！——铜钦轰鸣时必须在 4 秒内躲在玛尼堆后按 C 下蹲，并转身背对山口！'))
              cycleTimer = 18.2;
          }
        } else {
          peekTimer = Math.max(0, peekTimer - dt * 2.0);
          ctx.setObjective('保持下蹲背对山口……赞影马蹄正从头顶掠过！');
        }
      } else {
        haloMat.opacity = Math.max(0, haloMat.opacity - dt * 1.5);
        peekTimer = Math.max(0, peekTimer - dt * 2.0);
        if (announced) ctx.setObjective('铜钦暂歇！沿绝壁栈道向北疾奔至下一座玛尼堆，登顶山顶王宫');
      }
    },
    dispose() { releaseLevel(root); },
  };
}
