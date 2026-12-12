import * as THREE from 'three';
import { ActModule, LevelContext } from '../data/types';
import { GlobalShaderUniforms, lightRig, setShrineLights } from '../shaders/celMaterial';
import { createUnlitThangkaEntityMaterial } from '../shaders/talismanShaders';
import { loadArtTexture } from '../textures/assetLibrary';
import { PALETTE } from '../data/palette';
import { ElevationZone } from '../engine/playerController';
import { buildManiCairn, buildPrayerFlagString, buildSkyDome } from './levelUtils';
import {
  Point, Scenery, bridge, buildCanyon, collider, fbm, fitCollider, fortress, ivory, mesa, paintedRail, plasterWall, portal, randomAt, releaseLevel,
  rubble, stone, surface, timber, walnut,
} from './sceneArchitecture';

function causeway(parent: Scenery, ctx: LevelContext, start: number, end: number) {
  const segments = Math.ceil((start - end) * 3);
  const edge = (south: number) => 3.78 + 0.86 * fbm(0.28 * south, 1, 3) + 0.27 * Math.sin(south * 2.31);
  const along = (fraction: number) => start + (end - start) * fraction;
  parent.part(surface(22, segments, (across, up) => {
    const south = along(up), east = -8 + (edge(south) + 8) * across;
    return [east, -0.02 + 0.061 * fbm(east * 1.4, 0, south), south];
  }), '#C6AD89', 'paving');
  parent.part(surface(segments, 40, (across, up) => {
    const south = along(across), drop = 46 * (1 - up);
    const ridges = fbm(south * 0.52, drop * 0.058, 2.5);
    const shelf = Math.floor(drop / 7) * 0.78 + 0.29 * Math.tanh(5 * Math.sin(drop * 2.3 + ridges));
    return [edge(south) + Math.min(1, drop) * (shelf + ridges * 1.65), -drop, south];
  }), '#BA956B', 'sand');
  for (const south of [start, end]) {
    parent.part(surface(28, 25, (across, up) => {
      const east = -8 + (edge(south) + 8) * across;
      return [east, -44 * (1 - up), south + Math.sin(Math.PI * across) * (1 - up) * fbm(east, up, south)];
    }), '#AD8967', 'sand');
  }
  for (let south = start; south > end; south -= 2.26) {
    const side = edge(south);
    const rock = parent.rock(side - 0.16, -0.63, south, 0.69, 0.76 + randomAt(south) * 0.31, 1.08, south, stone);
    if (south > -24) fitCollider(ctx, rock);
    if (randomAt(south) < 0.64 && south > -24) rubble(parent, side - 0.69, 0, south, 9, south * 12, 0.84, ctx);
    if (randomAt(south + 1) < 0.54) {
      parent.slab(side - 0.62, 0.018, south + 0.41, 1.01, 0.094, 0.83, '#B0997A', 'rock', 0.048)
        .rotation.set(-0.15, south, -0.08);
    }
  }
}

function whiteTemple(cliff: Scenery, ctx: LevelContext, globals: GlobalShaderUniforms) {
  buildCanyon(cliff, -7.44, -3, 82, -11, 34, 1, 4, 3.08);
  buildCanyon(cliff, 29, 1, 106, -47, 53, -1, 7, 5.48, '#C8AC83');
  buildCanyon(cliff, 17, 0, 94, -50, 34, -1, 6, 3.5, '#B89F81');
  for (let index = 0; index < 22; index++) {
    const east = 33 + randomAt(index) * 19, south = 41 - index * 4.7 + 4.6 * randomAt(index + 29);
    mesa(cliff, east, -14, south, 5 + randomAt(index + 3) * 4, 21 + randomAt(index + 14) * 24, index);
    mesa(cliff, 13 + randomAt(index) * 9, -48, south, 5.36, 31 + randomAt(index * 3) * 14, 24 + index);
  }
  for (let index = -6; index <= 6; index++) {
    mesa(cliff, index * 6.74, -15, -66 - randomAt(index) * 22, 8.41, 19 + randomAt(index + 6) * 17, index + 6);
  }
  causeway(cliff, ctx, 29, 20.92);
  causeway(cliff, ctx, 8.13, -32);
  cliff.rock(-3.21, -1.07, 14.5, 2.63, 1.03, 1.98, 18, '#C4A67D', 1);
  cliff.rock(-3.84, -7.47, 14.5, 3.04, 7.2, 3.75, 16, '#B69A76', 1);
  for (let index = 0; index < 4; index++) {
    const south = 3.77 - index * 7.61, height = [5.48, 3.74, 6.82, 4.53][index];
    fortress(cliff, -3.42 - randomAt(index) * 0.46, 0, south, Math.PI / 2, 7.56, height, index, true, ivory, 4.12, ctx);
    if (index % 2 === 0) fortress(cliff, -5.43, height - 0.26, south - 0.98, Math.PI / 2, 5.25, 3.72, index + 1);
    rubble(cliff, -2.98, 0, south, 12, index + 2, index === 1 ? 0.52 : 0.86, ctx);
    const fallen = cliff.at(-3.17, 0, south - (index === 1 ? 2.3 : 1.85));
    fallen.slab(0.264, 0.91, 0, 0.182, 2.37, 0.16, walnut).rotation.set(0.44, 0, 0.54);
    fallen.slab(0.39, 0.267, 0.45, 0.17, 0.15, 2.48, timber).rotation.set(0.22, index === 3 ? 0.32 : 0.44, 0);
    for (const beam of fallen.children) fitCollider(ctx, beam, 'fallen_beam');
  }
  fortress(cliff, -6.45, 0, -25.38, 0.21, 6.52, 7.63, 5, true, ivory, 3.8, ctx);
  let previous: Point | undefined;
  for (let index = 0; index < 5; index++) {
    const south = index === 0 ? 7.22 : 8 - index * 7.53 + 0.29 * Math.sin(index * 3.71);
    const top: Point = [3.28 + Math.sin(index * 7.81) * 0.48, 2.93 + randomAt(index + 1) * 1.21, south - 0.47];
    fitCollider(ctx, cliff.rod([2.94, 0, south], top, 0.084, timber, 'wood', 0.051), 'flag_pole');
    buildPrayerFlagString(cliff, globals, [-4.22, 4.55 + 0.84 * Math.sin(index * 5.4), south - 2.96], top, 14, 2.13);
    if (previous) buildPrayerFlagString(cliff, globals, previous, top, 14, 1.92);
    previous = top;
  }
  for (let index = 0; index < 8; index++) {
    const rise = 0.2 * (index + 1);
    cliff.slab(0, rise / 2, -24.48 - index * 0.55, 5.94 - 0.13 * index, rise, 0.55, '#CEB895', 'rock', 0.042);
  }
  cliff.slab(0, 0.8, -29.9, 5.11, 1.6, 2.63, '#CAB28E', 'rock', 0.061);
  const gatehouse = cliff.at(0, 1.6, -29.88);
  plasterWall(gatehouse, 0, 0, 0, 4.19, 1.51, ivory, 3.18, 0.087);
  gatehouse.slab(0, 4.5, -0.37, 5.84, 0.42, 0.94, '#472424');
  gatehouse.slab(0, 4.76, -0.39, 6.06, 0.143, 1.04, ivory, 'rock', 0.026);
  paintedRail(gatehouse, 0, 4.21, -0.21, 5.71, 0.17, 0.86);
  for (let index = -5; index <= 5; index++) {
    gatehouse.slab(index * 0.492, 4.043, -0.37, 0.142, 0.154, 1.49 + randomAt(index) * 0.34, timber);
  }
  for (const sign of [-1, 1]) {
    plasterWall(gatehouse, sign * 2.34, 0.21, 0, 1.37, 4.37, ivory, 0, 0.095);
    for (let course = 0; course < 8; course++) {
      const width = 1.42 - course * 0.119;
      cliff.slab(sign * (2.46 + 0.38 * width), 0.245 + course * 0.48, -29.67,
        width, 0.493, 1.49, course % 2 ? stone : '#C09F79', 'rock', 0.06).rotation.y = 0.15 * Math.sin(course + sign);
    }
    collider(ctx, sign * 2.34, 3, -29.8, 1.4, 6, 0.76, 'gatehouse_pier');
    fitCollider(ctx, cliff.rock(sign * 2.9, 0, -28.65, 1.26, 1.97, 1.71, 40 + sign), 'gatehouse_rock');
    rubble(cliff, sign * 2.46, 0, -23.6, 7, sign, 0.65, ctx);
  }
}

/**
 * 第四幕：《白昼红影》（外 · 扎达土林绝壁栈道与白庙外廊）
 * - 开场 2.0 秒纯骨白过曝致盲 + 狂风排山倒海
 * - 极高对比刺眼正午白昼（#E6DCC8 惨白烈日 + 刀刻赭黄土林 + 深靛硬阴影）
 * - 不可对抗威胁【赞影骑士 (Tsan)】：纯无光照 2D 扁平红唐卡战马红影巡游山口！
 * - 铁律：刚洞尖啸 + 10秒铜钦次声轰鸣响起 → 4秒内躲到沿途【玛尼堆】或白庙残墙后按 C 下蹲 + 强制【背对山口，严禁直视】！
 * - 融入符咒扩展 TAL-05【松瓦护身咒包】：若不慎瞥见赞影红影，腰间松瓦自燃冒 4 秒浓黑手绘烟雾硬扛致死一击！
 */
export function createAct4BrightCliff(
  globals: GlobalShaderUniforms,
  registerElevation?: (z: ElevationZone) => void
): ActModule {
  let root = new Scenery();
  let ctx!: LevelContext;

  let tsanMesh!: THREE.Mesh;
  let tsanMat!: THREE.ShaderMaterial;
  let crimsonHalo!: THREE.Mesh;

  // Tsan cycle: 0..8s calm -> 8..12s Kangling+Dungchen 4s warning -> 12..19s Tsan Red Pass Sweep!
  let cycleTimer = 3.5;
  let warnedThisCycle = false;
  let sweepStartedThisCycle = false;
  let announcedTsan = false;
  let peekTimer = 0;

  // Mani Cairn cover coordinates along cliffway (z: 20 -> -26)
  const MANI_COVERS: Array<[number, number]> = [
    [-1.4, 14.5],
    [1.6, 5.5],
    [-1.5, -3.5],
    [1.4, -12.5],
    [-1.3, -20.5],
  ];

  return {
    id: 4,
    name: '第四幕 · 白昼红影',
    subtitle: '扎达土林绝壁栈道 · 白庙外廊（正午强光）',

    build(context: LevelContext) {
      ctx = context;
      root = new Scenery();
      ctx.scene.add(root);

      cycleTimer = 4.0;
      warnedThisCycle = false;
      sweepStartedThisCycle = false;
      announcedTsan = false;
      peekTimer = 0;

      // Blinding Harsh Noon Daylight Terror + Panoramic Zada High-Noon Sky Dome! (03_绝壁垭口与白庙外廊_白昼恐怖.png)
      lightRig(root, globals, [0, 0, -3], 31);
      globals.uKeyLightDir.value.set(0.62, 0.91, -0.41).normalize();
      globals.uKeyLightColor.value.set('#FFF8E8');
      globals.uKeyLightIntensity.value = 1.48;
      globals.uAmbientColor.value.set('#887969');
      globals.uShadowTint.value.set(PALETTE.oxidizedIndigo);
      globals.uFogColor.value.set('#EFE6D4');
      globals.uFogDensity.value = 0.011;
      globals.uDaylightMode.value = 1.0;
      setShrineLights(globals, []);
      ctx.scene.background = new THREE.Color('#EFE6D4');
      buildSkyDome(root, globals, 'sky_noon', 0.0);

      ctx.setEnvironmentAudio('BrightCliff');
      ctx.setPlayerPosition(0, 0, 22, 0);
      whiteTemple(root, ctx, globals);
      const elevation = registerElevation ?? ctx.addElevationZone;
      bridge(root, ctx, 21.31, 7.8, 0.094, 5.75, 0.15, 3, elevation);
      for (const [east, south] of MANI_COVERS) buildManiCairn(root, ctx, east, south, south > 8 ? -0.056 : 0);

      // Give Sungwa Amulet if player jumped directly to Act 4 so they can experience TAL-05!
      if (!ctx.inventory.hasSungwa && !ctx.inventory.sungwaBurned) {
        ctx.inventory.hasSungwa = true;
      }

      // Invisible cliff guardrails so player doesn't accidentally fall into void while keeping dizzying drop view
      collider(ctx, -3.25, 2.8, 0, 0.5, 5.6, 50);
      collider(ctx, 3.29, 2.8, 0, 0.46, 5.6, 50);
      for (const sign of [-1, 1]) collider(ctx, sign * 2.77, 2.8, -27.46, 0.58, 5.6, 7.1);
      collider(ctx, 0, 2.8, 25, 8, 5.6, 1);
      collider(ctx, 0, 2.8, -29.84, 6.4, 5.6, 0.64, 'gatehouse_wall');

      // Blinding Noon Sun + Crimson Avidya Solar Halo blooming when Tsan approaches!
      const sunDisc = new THREE.Mesh(
        new THREE.CircleGeometry(7.5, 24),
        new THREE.MeshBasicMaterial({ color: new THREE.Color(2.3, 2.18, 1.65), depthWrite: false })
      );
      sunDisc.userData.skipNormalPass = true;
      sunDisc.position.set(0, 22, -62);
      root.add(sunDisc);

      crimsonHalo = new THREE.Mesh(
        new THREE.RingGeometry(7.6, 13.5, 28),
        new THREE.MeshBasicMaterial({ color: 0xc83226, transparent: true, opacity: 0.0, side: THREE.DoubleSide, depthWrite: false })
      );
      crimsonHalo.position.set(0, 22, -61.8);
      crimsonHalo.userData.skipNormalPass = true;
      root.add(crimsonHalo);

      // === UNLIT 2D PLANAR RED THANGKA TSAN SHADOW RIDER (Nano Banana 1000/1000 Studio Cutout!) ===
      tsanMat = createUnlitThangkaEntityMaterial(globals, loadArtTexture('sprite_tsan'), '#FFFFFF', 0.85);
      tsanMesh = new THREE.Mesh(new THREE.PlaneGeometry(13.5, 13.5), tsanMat);
      tsanMesh.position.set(16, 7.2, -38);
      tsanMesh.visible = false;
      root.add(tsanMesh);

      elevation({
        minX: -3.2, maxX: 3.2, minZ: -30.5, maxZ: -23.65,
        getFloorY: (_east, south) => Math.min(1.6, (-23.65 - south) * 0.2 / 0.55),
      });

      const summitDoor = portal(root, ctx, globals, 0, 1.6, -29.62, 3.4, 3.2);
      ctx.addInteractable({
        id: 'act4_to_act5',
        mesh: summitDoor,
        label: '踏上山顶石阶，直面第五幕【崩塌王宫坛城】',
        range: 4.0,
        enabled: true,
        onInteract: () => {
          ctx.sayLine('VO_LIN_ACT4_04');
          ctx.inventory.oxygenCharges = 0; // Oxygen hits zero as Lin Chuan reaches summit!
          ctx.transitionToAct(5, false);
        },
      });

      ctx.sayLine('VO_LIN_ACT4_01', 0.6);
      ctx.setObjective('穿越正午绝壁栈道登顶王宫：听见【刚洞尖啸与铜钦长号】立即躲至【玛尼堆】后按 C 蹲下并【完全背对山口】！');
      root.bake(globals);
    },

    update(dt: number, _elapsed: number, stepped12: number) {
      const p = ctx.getPlayerPosition();

      // Cycle: 0..8s calm -> 8..12s 4-second Horn Countdown -> 12..18.5s Tsan Red Rider Patrol Sweep!
      cycleTimer += dt;
      if (cycleTimer >= 19.0) {
        cycleTimer = 0;
        warnedThisCycle = false;
        sweepStartedThisCycle = false;
        tsanMesh.visible = false;
        if (announcedTsan) {
          ctx.sayLine('VO_LIN_ACT4_03');
        }
      }

      if (cycleTimer >= 8.0 && !warnedThisCycle) {
        warnedThisCycle = true;
        ctx.playSound('kangling', 1.0);
        ctx.playSound('dungchen', 1.0);
        ctx.addScreenShake(0.16);
        if (!announcedTsan) {
          announcedTsan = true;
          ctx.sayLine('VO_LIN_ACT4_02');
        }
      }

      const haloMat = crimsonHalo.material as THREE.MeshBasicMaterial;
      if (cycleTimer >= 8.0 && cycleTimer < 12.0) {
        // 4-second Crimson Halo bloom warning!
        const w = (cycleTimer - 8.0) / 4.0;
        haloMat.opacity = w * 0.85;
        ctx.setObjective(`【铜钦轰鸣预警 ${Math.ceil(12 - cycleTimer)}s！】快躲进玛尼堆后按 C 下蹲，并将视角完全背对北方山口！`);
      } else if (cycleTimer >= 12.0 && cycleTimer < 18.5) {
        if (!sweepStartedThisCycle) {
          sweepStartedThisCycle = true;
          tsanMesh.visible = true;
        }
        haloMat.opacity = 0.92;
        const t = (cycleTimer - 12.0) / 6.5;
        // Unlit 2D Tsan Rider sweeps across the northern pass at 12 FPS stepped motion!
        const riderX = 24 - t * 48;
        const riderZ = Math.min(-18, p.z - 16);
        tsanMesh.position.set(
          Math.round(riderX * 4) / 4,
          6.8 + Math.sin(stepped12 * 8.0) * 0.5,
          riderZ
        );
        tsanMesh.lookAt(p.x, tsanMesh.position.y, p.z);

        // Evaluate Daytime Terror Rule:
        // Safe ONLY if crouching near a Mani Cairn AND looking AWAY from northern pass (fwd.z > 0.2)!
        const fwd = ctx.getPlayerForward();
        const facingAway = fwd.z > 0.15;
        const nearCover = MANI_COVERS.some(([mx, mz]) => Math.hypot(p.x - mx, p.z - mz) < 2.65);
        const safe = ctx.isPlayerCrouching() && facingAway && nearCover;

        if (!safe) {
          peekTimer += dt;
          ctx.physiology.avidyaThreat = Math.min(100, ctx.physiology.avidyaThreat + dt * 55);
          ctx.physiology.bloodOxygen = Math.max(8, ctx.physiology.bloodOxygen - dt * 10);
          ctx.addScreenShake(0.08);
          if (peekTimer > 0.7 && peekTimer < 0.9) {
            ctx.sayLine('VO_LIN_ENV_TSAN_PEEK');
          }
          if (peekTimer > 2.35) {
            peekTimer = 0;
            // TAL-05 Sungwa Amulet auto-burn saves player ONCE with 4s thick black 2D smoke!
            const saved = ctx.triggerSungwaOrDie(
              '正午直视【赞影骑士】失魂狂躁！——铜钦轰鸣时必须在 4 秒内躲在玛尼堆后按 C 下蹲，并转身背对山口！'
            );
            if (saved) {
              // Brief grace window to dash behind cover through black smoke
              cycleTimer = 18.2;
            }
          }
        } else {
          peekTimer = Math.max(0, peekTimer - dt * 2.0);
          ctx.setObjective('保持下蹲背对山口……赞影马蹄正从头顶掠过！');
        }
      } else {
        haloMat.opacity = Math.max(0, haloMat.opacity - dt * 1.5);
        peekTimer = Math.max(0, peekTimer - dt * 2.0);
        if (announcedTsan) {
          ctx.setObjective('铜钦暂歇！沿绝壁栈道向北疾奔至下一座玛尼堆，登顶山顶王宫');
        }
      }
    },

    dispose() {
      releaseLevel(root);
    },
  };
}
