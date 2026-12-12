import * as THREE from 'three';
import { ActModule, LevelContext } from '../data/types';
import { GlobalShaderUniforms, createCelMaterial, setShrineLights } from '../shaders/celMaterial';
import { createUnlitThangkaEntityMaterial } from '../shaders/talismanShaders';
import { loadArtTexture } from '../textures/assetLibrary';
import { PALETTE } from '../data/palette';
import {
  addSolidBox,
  buildManiCairn,
  buildPrayerFlagString,
  buildSkyDome,
  buildZadaCliffSpire,
} from './levelUtils';
import { ElevationZone } from '../engine/playerController';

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
  registerElevation: (z: ElevationZone) => void
): ActModule {
  let root = new THREE.Group();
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
      root = new THREE.Group();
      ctx.scene.add(root);

      cycleTimer = 4.0;
      warnedThisCycle = false;
      sweepStartedThisCycle = false;
      announcedTsan = false;
      peekTimer = 0;

      // Blinding Harsh Noon Daylight Terror + Panoramic Zada High-Noon Sky Dome! (03_绝壁垭口与白庙外廊_白昼恐怖.png)
      globals.uKeyLightDir.value.set(0.18, 0.94, -0.26).normalize();
      globals.uKeyLightColor.value.set('#FFF8E8');
      globals.uKeyLightIntensity.value = 1.48;
      globals.uAmbientColor.value.set('#A29076');
      globals.uShadowTint.value.set(PALETTE.oxidizedIndigo);
      globals.uFogColor.value.set('#EFE6D4');
      globals.uFogDensity.value = 0.011;
      globals.uDaylightMode.value = 1.0;
      setShrineLights(globals, []);
      ctx.scene.background = new THREE.Color('#EFE6D4');
      buildSkyDome(root, globals, 'sky_noon', 0.0);

      ctx.setEnvironmentAudio('BrightCliff');
      ctx.setPlayerPosition(0, 0, 22, 0);

      // Give Sungwa Amulet if player jumped directly to Act 4 so they can experience TAL-05!
      if (!ctx.inventory.hasSungwa && !ctx.inventory.sungwaBurned) {
        ctx.inventory.hasSungwa = true;
      }

      // Main cliff bridge & white temple causeway (Hand-inked flagstone surface!)
      const causeway = new THREE.Mesh(
        new THREE.BoxGeometry(6.4, 1.0, 56),
        createCelMaterial(globals, {
          map: loadArtTexture('floor_flagstone'),
          color: '#E8CFA6',
          uvScale: [2, 16],
        })
      );
      causeway.position.set(0, -0.5, -3);
      root.add(causeway);

      // Invisible cliff guardrails so player doesn't accidentally fall into void while keeping dizzying drop view
      ctx.addCollider({ minX: -3.5, maxX: -3.1, minY: 0, maxY: 3, minZ: -31, maxZ: 25, enabled: true });
      ctx.addCollider({ minX: 3.1, maxX: 3.5, minY: 0, maxY: 3, minZ: -31, maxZ: 25, enabled: true });
      ctx.addCollider({ minX: -4, maxX: 4, minY: 0, maxY: 3, minZ: 24.5, maxZ: 25.5, enabled: true });

      // Half-collapsed wooden cliff bridge planks over southern chasm (z: +21 to +8)
      const plankMat = createCelMaterial(globals, { color: '#7D5B3E' });
      for (let i = 0; i < 20; i++) {
        const plank = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.14, 0.52), plankMat);
        plank.position.set(Math.sin(i * 0.9) * 0.15, 0.06, 21 - i * 0.68);
        plank.rotation.y = Math.sin(i * 1.3) * 0.05;
        root.add(plank);
      }

      // Sculpted Jagged Zada Earth Forest vertical eroded cliff spires flanking the canyon!
      for (let i = 0; i < 14; i++) {
        const z = 22 - i * 4.4;
        const hL = 16 + (i % 4) * 5.5;
        const hR = 14 + ((i + 2) % 4) * 6.5;
        buildZadaCliffSpire(root, globals, -9.2 - (i % 3) * 2.4, -7, z, 4.2, hL, i + 1);
        buildZadaCliffSpire(root, globals, 13.0 + (i % 3) * 3.2, -9, z, 4.8, hR, i + 17);
      }
      // Wooden cliff bridge rope posts along southern wooden plank span!
      const postMat = createCelMaterial(globals, { map: loadArtTexture('timber_painted'), color: '#9E7855' });
      for (let z = 20; z >= 8; z -= 4) {
        for (const sx of [-2.75, 2.75]) {
          const post = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 1.35, 7), postMat);
          post.position.set(sx, 0.68, z);
          root.add(post);
        }
      }

      // White Temple Ruined Colonnade along West side (z: +6 to -22) — bone-white stucco + dark agate frieze!
      for (let i = 0; i < 4; i++) {
        const z = 4 - i * 7.5;
        addSolidBox(root, null, globals, -4.4, 2.2, z, 1.8, 4.4, 4.2, PALETTE.boneWhite);
        addSolidBox(root, null, globals, -4.4, 4.6, z, 2.0, 0.65, 4.4, PALETTE.darkAgate, { textured: false, preservePop: 1.0 });
      }

      // 5 Mani Stone Cairns (玛尼堆) for crouching & turning away from Tsan Rider!
      for (const [mx, mz] of MANI_COVERS) {
        buildManiCairn(root, ctx, globals, mx, 0, mz);
      }

      // Violently flapping 12 FPS five-color prayer flags overhead in highland gales!
      for (let z = 18; z >= -22; z -= 8) {
        buildPrayerFlagString(
          root,
          globals,
          new THREE.Vector3(-4.2, 3.6, z),
          new THREE.Vector3(3.6, 3.1, z - 2),
          11,
          2.6
        );
      }

      // Blinding Noon Sun + Crimson Avidya Solar Halo blooming when Tsan approaches!
      const sunDisc = new THREE.Mesh(
        new THREE.CircleGeometry(7.5, 24),
        new THREE.MeshBasicMaterial({ color: 0xfffdf2 })
      );
      sunDisc.position.set(0, 22, -62);
      root.add(sunDisc);

      crimsonHalo = new THREE.Mesh(
        new THREE.RingGeometry(7.6, 13.5, 28),
        new THREE.MeshBasicMaterial({ color: 0xc83226, transparent: true, opacity: 0.0, side: THREE.DoubleSide })
      );
      crimsonHalo.position.set(0, 22, -61.8);
      root.add(crimsonHalo);

      // === UNLIT 2D PLANAR RED THANGKA TSAN SHADOW RIDER (Nano Banana 1000/1000 Studio Cutout!) ===
      tsanMat = createUnlitThangkaEntityMaterial(globals, loadArtTexture('sprite_tsan'), '#FFFFFF', 0.85);
      tsanMesh = new THREE.Mesh(new THREE.PlaneGeometry(13.5, 13.5), tsanMat);
      tsanMesh.position.set(16, 7.2, -38);
      tsanMesh.visible = false;
      root.add(tsanMesh);

      // Summit Palace Stone Steps & Portal at North End (z = -28.5)
      for (let s = 0; s < 6; s++) {
        addSolidBox(root, null, globals, 0, 0.15 + s * 0.25, -24.5 - s * 0.65, 4.6, 0.3, 0.7, PALETTE.boneWhite);
      }
      registerElevation({
        minX: -3.2, maxX: 3.2, minZ: -30.5, maxZ: -24.2,
        getFloorY: (_x, z) => Math.max(0, Math.min(1.6, (-24.2 - z) * 0.36)),
      });

      const summitDoor = addSolidBox(root, null, globals, 0, 3.2, -29.8, 3.4, 4.0, 0.5, PALETTE.gugeCinnabar, { preservePop: 1.0 }).mesh;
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
      ctx.scene.remove(root);
    },
  };
}
