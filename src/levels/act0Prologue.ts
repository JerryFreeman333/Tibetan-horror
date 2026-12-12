import * as THREE from 'three';
import { ActModule, LevelContext } from '../data/types';
import { GlobalShaderUniforms, createCelMaterial, setShrineLights } from '../shaders/celMaterial';
import { PALETTE } from '../data/palette';
import { loadArtTexture } from '../textures/assetLibrary';
import { addSolidBox, buildPrayerFlagString, buildSkyDome, buildZadaCliffSpire } from './levelUtils';

/**
 * 序幕：《暴雪无人营》(海拔 4200m 扎达土林黄昏暴雪)
 * 流程：拾取录音笔 01 → 进帐篷拾取便携氧气瓶与录音笔 04 → 走向风马旗后方垂直盗洞裂隙 → 夯土崩塌坠入第一幕！
 */
export function createAct0Prologue(globals: GlobalShaderUniforms): ActModule {
  let root = new THREE.Group();
  let ctx!: LevelContext;
  let snowPoints: THREE.Points | null = null;
  let gotTape1 = false;
  let gotOxyAndTape4 = false;
  let falling = false;
  let fallTimer = 0;

  return {
    id: 0,
    name: '序幕 · 暴雪无人营',
    subtitle: '海拔四千二百米 · 象萨遗址外围科考营地',

    build(context: LevelContext) {
      ctx = context;
      root = new THREE.Group();
      ctx.scene.add(root);
      gotTape1 = false;
      gotOxyAndTape4 = false;
      falling = false;
      fallTimer = 0;

      // Low-saturation cold twilight snowcamp lighting + Panoramic Twilight Sky Dome!
      globals.uKeyLightDir.value.set(0.35, 0.65, -0.7).normalize();
      globals.uKeyLightColor.value.set('#E2E8F0');
      globals.uKeyLightIntensity.value = 1.05;
      globals.uAmbientColor.value.set('#5C6675');
      globals.uShadowTint.value.set(PALETTE.oxidizedIndigo);
      globals.uFogColor.value.set('#444C59');
      globals.uFogDensity.value = 0.032;
      globals.uDaylightMode.value = 0.45;
      setShrineLights(globals, [
        { pos: [-2.5, 1.8, 1.2], color: '#FFCA70', intensity: 1.4 },
      ]);
      ctx.scene.background = new THREE.Color('#3A424E');
      buildSkyDome(root, globals, 'sky_twilight', 0.002);

      ctx.setEnvironmentAudio('SnowCamp');
      ctx.setPlayerPosition(0, 0, 10, 0);

      // Snow-dusted Zada stone plateau floor
      const floor = new THREE.Mesh(
        new THREE.PlaneGeometry(46, 46),
        createCelMaterial(globals, {
          map: loadArtTexture('floor_flagstone'),
          color: '#D8D4CC',
          uvScale: [9, 9],
        })
      );
      floor.rotation.x = -Math.PI / 2;
      root.add(floor);

      // Sculpted Jagged Zada Earth Forest Cliff Spires + Invisible Camp Colliders
      for (let i = -3; i <= 3; i++) {
        buildZadaCliffSpire(root, globals, -13.5, -1, i * 4.2, 3.8, 12 + Math.abs(i) * 2, i + 4);
        buildZadaCliffSpire(root, globals, 13.5, -1, i * 4.2, 3.8, 13 + ((i + 5) % 3) * 2.5, i + 11);
      }
      buildZadaCliffSpire(root, globals, -7, -1, -15, 5.2, 16, 2);
      buildZadaCliffSpire(root, globals, 7, -1, -15, 5.2, 17, 9);
      ctx.addCollider({ minX: -12, maxX: -10.5, minY: 0, maxY: 6, minZ: -14, maxZ: 14, enabled: true });
      ctx.addCollider({ minX: 10.5, maxX: 12, minY: 0, maxY: 6, minZ: -14, maxZ: 14, enabled: true });
      ctx.addCollider({ minX: -12, maxX: 12, minY: 0, maxY: 6, minZ: 12.5, maxZ: 14, enabled: true });
      ctx.addCollider({ minX: -12, maxX: 12, minY: 0, maxY: 6, minZ: -14, maxZ: -12.5, enabled: true });

      // Half-buried expedition tent (blue-grey modern fabric contrasting red flags)
      const tentMat = createCelMaterial(globals, { color: PALETTE.modernSlate, doubleSided: true });
      const tentRoof = new THREE.Mesh(new THREE.ConeGeometry(3.2, 2.4, 4), tentMat);
      tentRoof.position.set(-2.5, 1.8, 1.5);
      tentRoof.rotation.y = Math.PI / 4;
      root.add(tentRoof);
      addSolidBox(root, ctx, globals, -4.6, 0.9, 1.5, 0.3, 1.8, 3.8, PALETTE.modernSlate, { textured: false });
      addSolidBox(root, ctx, globals, -2.5, 0.9, -0.4, 4.0, 1.8, 0.3, PALETTE.modernSlate, { textured: false });

      // Fallen total station & equipment crate (Tape 01)
      const crate = addSolidBox(root, ctx, globals, 2.6, 0.4, 4.2, 1.1, 0.8, 0.9, '#6E5A46', { textured: false }).mesh;
      const tape1 = new THREE.Mesh(
        new THREE.BoxGeometry(0.18, 0.08, 0.28),
        createCelMaterial(globals, { color: '#2E343B', emissiveColor: PALETTE.gugeCinnabar, emissiveIntensity: 0.85, preserveColorInThangka: 1.0 })
      );
      tape1.position.set(2.6, 0.86, 4.2);
      root.add(tape1);

      ctx.addInteractable({
        id: 'pro_tape1',
        mesh: tape1,
        label: '拾取【科考录音笔 01】',
        range: 3.0,
        enabled: true,
        onInteract: () => {
          if (gotTape1) return;
          gotTape1 = true;
          tape1.visible = false;
          ctx.removeInteractable('pro_tape1');
          ctx.playSound('pickup');
          ctx.unlockNote('NOTE_TAPE_01');
          ctx.saySequence(['VO_LIN_PRO_02', 'VO_GHA_TAPE_01'], 0.4);
          ctx.setObjective('检查半埋在雪中的主帐篷，寻找便携氧气瓶与顾怀安留下的线索');
        },
      });

      // Inside tent: Portable Oxygen Cylinder + Cracked Tablet + Tape 04
      const table = addSolidBox(root, null, globals, -2.8, 0.4, 0.8, 1.5, 0.8, 0.9, '#5A4A3A', { textured: false }).mesh;
      const oxyMesh = new THREE.Mesh(
        new THREE.CylinderGeometry(0.12, 0.12, 0.52, 10),
        createCelMaterial(globals, { color: '#9BA8B4', emissiveColor: PALETTE.glowTurquoise, emissiveIntensity: 0.4, specularBlob: 0.8, preserveColorInThangka: 1.0 })
      );
      oxyMesh.position.set(-2.5, 1.06, 0.8);
      root.add(oxyMesh);

      const tape4 = new THREE.Mesh(
        new THREE.BoxGeometry(0.18, 0.08, 0.28),
        createCelMaterial(globals, { color: '#2E343B', emissiveColor: PALETTE.gugeCinnabar, emissiveIntensity: 1.0, preserveColorInThangka: 1.0 })
      );
      tape4.position.set(-3.0, 0.86, 0.9);
      root.add(tape4);

      ctx.addInteractable({
        id: 'pro_tent_gear',
        mesh: oxyMesh,
        label: '拾取【便携氧气瓶】并播放【录音笔 04】',
        range: 3.4,
        enabled: true,
        onInteract: () => {
          if (gotOxyAndTape4) return;
          gotOxyAndTape4 = true;
          oxyMesh.visible = false;
          tape4.visible = false;
          ctx.removeInteractable('pro_tent_gear');
          ctx.inventory.oxygenCharges = 6;
          ctx.playSound('pickup');
          ctx.playSound('kangling', 0.45);
          ctx.unlockNote('NOTE_TAPE_04');
          ctx.saySequence(['VO_LIN_PRO_03', 'VO_GHA_TAPE_04', 'VO_LIN_PRO_04'], 0.4);
          ctx.setObjective('穿过帐篷后方狂风抽打的风马旗，探查地面的垂直暗道裂隙');
        },
      });

      // Prayer flag lines whipping violently at 12 FPS around the rear vertical fissure
      buildPrayerFlagString(root, globals, new THREE.Vector3(-4, 2.8, -5.5), new THREE.Vector3(4, 2.6, -5.5), 11, 1.8);
      buildPrayerFlagString(root, globals, new THREE.Vector3(-3, 2.4, -9.0), new THREE.Vector3(3.5, 2.9, -7.2), 9, 2.1);

      // Vertical fissure / pit behind tent
      const pit = new THREE.Mesh(
        new THREE.CylinderGeometry(1.9, 1.6, 0.2, 12),
        new THREE.MeshBasicMaterial({ color: 0x0e0c0d })
      );
      pit.position.set(0, 0.04, -8.5);
      root.add(pit);

      // Rim stones + climbing rope anchor
      const anchor = new THREE.Mesh(
        new THREE.CylinderGeometry(0.12, 0.14, 1.2, 8),
        createCelMaterial(globals, { color: '#6E4C30', emissiveColor: PALETTE.butterGold, emissiveIntensity: 0.25 })
      );
      anchor.position.set(1.8, 0.6, -7.8);
      root.add(anchor);

      ctx.addInteractable({
        id: 'pro_fissure',
        mesh: pit,
        label: '靠近查探垂直暗道裂隙',
        range: 3.6,
        enabled: true,
        getPrompt: () => (gotOxyAndTape4 ? '查探垂直暗道裂隙（进入象萨底层）' : '先检查帐篷内的氧气瓶与录音笔'),
        onInteract: () => {
          if (!gotOxyAndTape4) {
            ctx.sayLine('VO_LIN_PRO_02');
            return;
          }
          if (falling) return;
          falling = true;
          ctx.removeInteractable('pro_fissure');
          ctx.playSound('collapse', 1.0);
          ctx.addScreenShake(0.4);
          ctx.sayLine('VO_LIN_PRO_05');
        },
      });

      // Swirling 12 FPS blizzard snow particles
      const count = 420;
      const posArr = new Float32Array(count * 3);
      for (let i = 0; i < count; i++) {
        posArr[i * 3] = (Math.random() - 0.5) * 28;
        posArr[i * 3 + 1] = Math.random() * 8;
        posArr[i * 3 + 2] = (Math.random() - 0.5) * 28;
      }
      const snowGeo = new THREE.BufferGeometry();
      snowGeo.setAttribute('position', new THREE.BufferAttribute(posArr, 3));
      snowPoints = new THREE.Points(
        snowGeo,
        new THREE.PointsMaterial({ color: 0xe6dcc8, size: 0.12, transparent: true, opacity: 0.85, depthWrite: false })
      );
      snowPoints.userData.skipNormalPass = true;
      root.add(snowPoints);

      ctx.sayLine('VO_LIN_PRO_01', 0.4);
      ctx.setObjective('暴雪封山：调查右侧装备箱的【录音笔 01】与主帐篷内的【便携氧气瓶】');
    },

    update(dt: number, _elapsed: number, steppedTime12: number) {
      if (snowPoints) {
        const pos = snowPoints.geometry.attributes.position as THREE.BufferAttribute;
        for (let i = 0; i < pos.count; i++) {
          let x = pos.getX(i) + dt * 5.2;
          let y = pos.getY(i) - dt * 2.8;
          if (x > 14) x = -14;
          if (y < 0) y = 8;
          pos.setXYZ(i, x, y, pos.getZ(i));
        }
        pos.needsUpdate = true;
      }

      // Automatic trigger if player walks directly over the fissure after grabbing oxygen
      if (gotOxyAndTape4 && !falling) {
        const p = ctx.getPlayerPosition();
        if (Math.hypot(p.x, p.z + 8.5) < 2.2) {
          falling = true;
          ctx.playSound('collapse', 1.0);
          ctx.addScreenShake(0.4);
          ctx.sayLine('VO_LIN_PRO_05');
        }
      }

      if (falling) {
        fallTimer += dt;
        const p = ctx.getPlayerPosition();
        ctx.setPlayerPosition(p.x, Math.max(-7, -fallTimer * fallTimer * 5.2), p.z);
        ctx.addScreenShake(0.18);
        if (fallTimer > 2.2) {
          ctx.transitionToAct(1, false);
        }
      }
      void steppedTime12;
    },

    dispose() {
      ctx.scene.remove(root);
    },
  };
}
