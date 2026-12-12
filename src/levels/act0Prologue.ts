import * as THREE from 'three';
import { ActModule, LevelContext } from '../data/types';
import { GlobalShaderUniforms, createCelMaterial, lightRig, setShrineLights } from '../shaders/celMaterial';
import { PALETTE } from '../data/palette';
import { buildPrayerFlagString, buildSkyDome } from './levelUtils';
import {
  Point, Scenery, buildCanyon, collider, driftingParticles, fbm, fieldRecorder, fitCollider, gold, mesa, paving, randomAt, releaseLevel, rubble,
  surface, tau, timber, walnut,
} from './sceneArchitecture';

function campShelter(camp: Scenery, ctx: LevelContext) {
  collider(ctx, -4.6, 0.92, 1.5, 0.32, 1.84, 4.03);
  collider(ctx, -2.5, 1.53, -0.49, 4.2, 3.06, 0.12);
  collider(ctx, -0.38, 1.79, 1.5, 0.36, 0.32, 4.52);
  collider(ctx, -2.8, 0.4, 0.8, 1.5, 0.8, 0.9, 'camp_table');
  const tent = camp.at(-2.5, 0, 1.5);
  const cloth = '#7C8583', piping = '#444849';
  for (const sign of [-1, 1]) {
    collider(ctx, -2.5 + sign * 1.56, 0.93, 3.51, 1.16, 1.86, 0.21, 'tent_flap');
    tent.part(surface(19, 12, (across, up) => {
      const wrinkle = Math.sin(across * 24 + up * 6) * Math.sin(up * Math.PI);
      return [sign * (2.26 * across + 0.026 * wrinkle), 3.06 - 1.37 * across - 0.16 * Math.sin(across * Math.PI) + 0.042 * wrinkle,
        (up - 0.5) * 4.52];
    }), cloth, 'cloth');
    if (sign < 0) {
      tent.part(surface(14, 9, (across, up) => [
        -2.08 + 0.04 * up + Math.sin(19 * across + up) * 0.045, 1.82 * up, across * 3.98 - 1.99,
      ]), PALETTE.modernSlate, 'cloth');
    } else {
      tent.rod([2.059, 1.78, -1.98], [2.059, 1.78, 1.98], 0.122, cloth, 'cloth');
      for (const along of [-1.85, -0.54, 0.54, 1.85]) tent.ring(2.059, 1.78, along, 0.125, 0.022, piping, 'cloth');
    }
    tent.part(surface(9, 10, (across, up) => {
      const crease = Math.sin(Math.PI * up);
      const side = 2.06 - (0.88 + up * 0.84 - 0.38 * crease) * across;
      return [sign * side, up * (1.775 + 1.08 * across), 2.006 + Math.sin(across * 16 + up * 3) * 0.073];
    }), '#90938A', 'cloth');
    tent.rod([sign * 2.26, 1.69, 2.26], [0, 3.06, 2.26], 0.041, piping);
    tent.rod([sign * 2.08, 0, 1.98], [sign * 2.08, 1.81, 1.98], 0.04, piping);
    for (const along of [-1.94, 0, 1.94]) {
      if (sign > 0 && along === 0) continue;
      const peg: Point = [3.46 * sign, 0.075, along * 1.33];
      collider(ctx, -2.5 + sign * 2.46, 0.94, 1.5 + along * 1.08, 0.7, 1.87, Math.abs(along) * 0.17 + 0.06);
      collider(ctx, -2.5 + sign * 3.14, 0.45, 1.5 + along * 1.245, 0.83, 0.91, Math.abs(along) * 0.17 + 0.07);
      tent.cord([[sign * 2.14, 1.737, along], [sign * 2.72, 0.9, along * 1.16], peg], 0.015, '#D9B87B');
      tent.rod([peg[0], 0, peg[2]], [peg[0] + sign * 0.046, 0.28, peg[2]], 0.031, walnut);
      tent.cord([[0, 3.082, along], [1.12 * sign, 2.23, along], [2.25 * sign, 1.72, along]], 0.022, piping);
    }
  }
  tent.part(surface(16, 8, (across, up) => [(across - 0.5) * 4.16, up * (3.055 - 2.54 * Math.abs(across - 0.5)), -1.99]), '#525C63', 'cloth');
  tent.rod([0, 3.04, -2.34], [0, 3.04, 2.34], 0.051, piping);
  tent.slab(-0.3, 0.753, -0.7, 1.5, 0.09, 0.9, timber, 'wood', 0.024);
  for (const sign of [-1, 1]) for (const side of [-1, 1]) {
    tent.rod([-0.3 + sign * 0.59, 0, -0.7 + side * 0.39], [-0.3 - sign * 0.59, 0.74, -0.7 + side * 0.39], 0.027, '#77726C', 'metal');
  }
  const tripod = camp.at(3.63, 0, 3.26, -0.38);
  for (let index = 0; index < 3; index++) {
    const leg = tripod.at(0, 0, 0, index * tau / 3);
    leg.rod([0, 0, 0.689], [0, 1.5, 0.1], 0.026, '#423A34', 'metal');
    leg.rod([0, 0.46, 0.504], [0, 1.45, 0.113], 0.044, gold, 'metal');
    leg.ring(0, 0.46, 0.504, 0.049, 0.014, '#363233').rotation.x = 1.16;
  }
  tripod.slab(0, 1.629, 0, 0.34, 0.389, 0.23, '#D0A047', 'metal', 0.052);
  tripod.rod([0, 1.68, 0.105], [0, 1.68, 0.211], 0.103, '#232833', 'metal', 0.091, 12);
  tripod.ring(0, 1.68, 0.209, 0.088, 0.012, '#909F97');
  fitCollider(ctx, tripod, 'tripod');
  for (const [east, south, size] of [[2.6, 4.2, 1], [-3.9, 2.65, 0.75], [3.54, 4.46, 0.52]]) {
    const crate = camp.at(east, 0, south);
    crate.scale.setScalar(size);
    crate.slab(0, 0.375, 0, 1.1, 0.754, 0.9, '#776853', 'metal', 0.054);
    crate.slab(0, 0.72, 0, 1.121, 0.16, 0.93, '#978365', 'metal', 0.027);
    for (const sign of [-1, 1]) {
      crate.slab(sign * 0.37, 0.446, 0, 0.076, 0.734, 0.952, '#45484B', 'metal');
      crate.slab(sign * 0.37, 0.626, 0.495, 0.116, 0.172, 0.05, '#BEA584', 'metal', 0.02);
    }
    crate.cord([[-0.16, 0.526, 0.46], [-0.14, 0.414, 0.54], [0.14, 0.414, 0.54], [0.16, 0.526, 0.46]], 0.021, '#363840');
    fitCollider(ctx, crate, 'camp_crate');
  }
  for (let loop = 0; loop < 5; loop++) camp.ring(2.41, 0.032 + loop * 0.021, 3.28, 0.31, 0.019, '#393739', 'plain').rotation.x = Math.PI / 2;
}

function snowRidge(camp: Scenery, ctx: LevelContext, globals: GlobalShaderUniforms) {
  const rim = (angle: number) => 1.58 + 0.36 * Math.cos(angle * 2) + 0.14 * Math.sin(7 * angle)
    + 0.27 * fbm(Math.cos(angle) * 7, 0, Math.sin(angle) * 7);
  const snow = (east: number, south: number) => {
    const drift = Math.max(0, Math.abs(east) - 4.42);
    return drift === 0 ? 0 : Math.min(0.66, 0.033 * drift ** 2) * Math.max(0, fbm(east * 0.32, 0, south * 0.49) + 0.17);
  };
  ctx.addElevationZone({ minX: -8, maxX: 8, minZ: -12, maxZ: 12, getFloorY: snow });
  paving(camp, 0, 0, 27, 31, '#D4D4DA', {
    opening: { center: -8.5, radius: 1.64, edge: rim }, snow,
    contacts: [[-2.5, 1.5, 3.95, 3.91], [2.6, 4.2, 1.1, 0.91], [3.54, 4.46, 0.59, 0.48]],
  });
  const pit = camp.at(0, 0, -8.5);
  pit.part(surface(128, 27, (across, up) => {
    const angle = across * tau, drop = (1 - up) * 11;
    const radius = rim(angle) + Math.min(drop, 1) * (0.59 + 0.58 * fbm(Math.cos(angle) * 4, drop, Math.sin(angle) * 4));
    return [Math.cos(angle) * radius, 0.012 - drop, Math.sin(angle) * radius];
  }), '#554C44', 'rock');
  pit.part(new THREE.CircleGeometry(3.6, 24), '#15141C', 'plain', 0, -10, 0).rotation.x = -Math.PI / 2;
  for (let index = 0; index < 29; index++) {
    const angle = tau * index / 29, radius = rim(angle) + 0.15;
    const size = Math.sin(angle) > 0.82 || index === 1 ? 0.16 : 0.15 + 0.34 * randomAt(index);
    const stone = pit.rock(radius * Math.cos(angle), 0.01, radius * Math.sin(angle), size, size * 0.6, size * 0.72, index, '#8E8275');
    if (size > 0.29) fitCollider(ctx, stone, 'rim_stone');
  }
  fitCollider(ctx, pit.rod([2.05, 0, 0.73], [2.21, 1.08, 0.82], 0.103, timber), 'pit_anchor');
  collider(ctx, 1.84, 0.54, -7.8, 0.65, 0.92, 0.4);
  pit.cord([[2.2, 0.81, 0.82], [1.62, 0.28, 0.54], [1.26, 0.073, 0.45], [0.99, -2.3, 0.34], [0.74, -9, 0.18]], 0.036, '#BD7F39');
  for (const sign of [-1, 1]) {
    buildCanyon(camp, sign * 12.95, 0, 38, -4, 19, -sign, sign + 9, 1.91, '#91837B');
    for (let index = 0; index < 7; index++) {
      mesa(camp, (index - 3) * 5, -5, sign * (20.5 + randomAt(index) * 7), 6.1 + randomAt(index + 5) * 3,
        10 + randomAt(index + sign * 5) * 14, index);
    }
    for (let index = 0; index < 10; index++) {
      const south = index * 2.66 - 12;
      camp.rock(sign * 10.96, 0.023, south, 2.11, 1.54 + randomAt(index), 2.39, index, '#958C89', 1);
      camp.orb(sign * 9.86, 0, south, 2.2, 0.46 + randomAt(index) * 0.5, 2.42, '#E3E4E9', 'snow');
      rubble(camp, sign * 8.68, 0, south, 7, index, 1, ctx);
    }
  }
  for (const [start, end, count] of [
    [[-4, 3.4, -5.5], [4, 3.31, -5.5], 13], [[-3, 3.18, -9], [3.5, 3.49, -7.2], 11],
    [[-6.52, 4.98, 1.64], [3.84, 4.22, 0.6], 17],
  ] as [Point, Point, number][]) {
    for (const top of [start, end]) {
      fitCollider(ctx, camp.rod([top[0] - 0.27, 0, top[2]], top, 0.069, timber, 'wood', 0.046), 'flag_pole');
    }
    buildPrayerFlagString(camp, globals, start, end, count, 2.32);
  }
  pit.bake(globals);
  return pit;
}

/**
 * 序幕：《暴雪无人营》(海拔 4200m 扎达土林黄昏暴雪)
 * 流程：拾取录音笔 01 → 进帐篷拾取便携氧气瓶与录音笔 04 → 走向风马旗后方垂直盗洞裂隙 → 夯土崩塌坠入第一幕！
 */
export function createAct0Prologue(globals: GlobalShaderUniforms): ActModule {
  let root = new Scenery();
  let ctx!: LevelContext;
  let snowPoints: THREE.Points | null = null;
  let lastSnowTick = 0;
  let gotTape1 = false;
  let gotOxyAndTape4 = false;
  let falling = false;
  let fallTimer = 0;
  const fallFrom = new THREE.Vector3();

  return {
    id: 0,
    name: '序幕 · 暴雪无人营',
    subtitle: '海拔四千二百米 · 象萨遗址外围科考营地',

    build(context: LevelContext) {
      ctx = context;
      root = new Scenery();
      ctx.scene.add(root);
      gotTape1 = false;
      gotOxyAndTape4 = false;
      falling = false;
      fallTimer = 0;
      lastSnowTick = -1;

      // Low-saturation cold twilight snowcamp lighting + Panoramic Twilight Sky Dome!
      lightRig(root, globals, [0, 0, 0], 19);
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
      buildSkyDome(root, globals, 'sky_twilight', 0.002).material.uniforms.uTint.value.set('#8AADC7');

      ctx.setEnvironmentAudio('SnowCamp');
      ctx.setPlayerPosition(0, 0, 10, 0);
      const pit = snowRidge(root, ctx, globals);
      campShelter(root, ctx);

      for (const sign of [-1, 1]) {
        collider(ctx, sign * 8.1, 3, 0, 0.92, 6, 24.6);
        collider(ctx, 0, 3, sign * 11.91, 17, 6, 0.82);
      }
      const pitRim = collider(ctx, 0, 0.33, -8.5, 4.42, 0.86, 3.08, 'fissure');

      const tape1 = fieldRecorder(root, globals, 2.6, 0.86, 4.2);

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
      const oxyMesh = new THREE.Mesh(
        new THREE.CylinderGeometry(0.12, 0.12, 0.52, 10),
        createCelMaterial(globals, { color: '#9BA8B4', emissiveColor: PALETTE.glowTurquoise, emissiveIntensity: 0.4, specularBlob: 0.8, preserveColorInThangka: 1.0 })
      );
      oxyMesh.position.set(-2.5, 1.06, 0.8);
      const fittings = new Scenery();
      fittings.turned(0, 0.214, 0, [[0.12, 0], [0.114, 0.053], [0.063, 0.093], [0.052, 0.157]], '#909EA7', 'metal');
      fittings.rod([-0.11, 0.374, 0], [0.11, 0.374, 0], 0.039, gold, 'metal');
      fittings.ring(0, 0.393, 0.068, 0.049, 0.016);
      oxyMesh.add(fittings.bake(globals));
      root.add(oxyMesh);

      const tape4 = fieldRecorder(root, globals, -3, 0.86, 0.9);

      ctx.addInteractable({
        id: 'pro_tent_gear',
        mesh: oxyMesh,
        label: '拾取【便携氧气瓶】并播放【录音笔 04】',
        range: 3.4,
        enabled: true,
        onInteract: () => {
          if (gotOxyAndTape4) return;
          gotOxyAndTape4 = true;
          pitRim.enabled = false;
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

      ctx.addInteractable({
        id: 'pro_fissure',
        mesh: pit,
        getWorldPos: () => new THREE.Vector3(0, 0.04, -8.5),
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
      const count = 1120;
      const posArr = new Float32Array(count * 3);
      for (let i = 0; i < count; i++) {
        posArr[i * 3] = (Math.random() - 0.5) * 28;
        posArr[i * 3 + 1] = Math.random() * 8;
        posArr[i * 3 + 2] = (Math.random() - 0.5) * 28;
      }
      const snowGeo = new THREE.BufferGeometry();
      snowGeo.setAttribute('position', new THREE.BufferAttribute(posArr, 3));
      snowPoints = driftingParticles(snowGeo, '#F1EBE3', 38, 0.92);
      root.add(snowPoints);

      ctx.sayLine('VO_LIN_PRO_01', 0.4);
      ctx.setObjective('暴雪封山：调查右侧装备箱的【录音笔 01】与主帐篷内的【便携氧气瓶】');
      root.bake(globals);
    },

    update(dt: number, _elapsed: number, steppedTime12: number) {
      if (snowPoints && steppedTime12 !== lastSnowTick) {
        const tick = Math.min(0.2, steppedTime12 - lastSnowTick);
        lastSnowTick = steppedTime12;
        const pos = snowPoints.geometry.attributes.position as THREE.BufferAttribute;
        for (let i = 0; i < pos.count; i++) {
          let x = pos.getX(i) + tick * (5.2 + Math.sin(steppedTime12 * 2 + pos.getZ(i)));
          let y = pos.getY(i) - tick * (2.8 + Math.sin(i));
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
        if (fallTimer === 0) fallFrom.copy(ctx.getPlayerPosition());
        fallTimer += dt;
        const pull = THREE.MathUtils.smoothstep(fallTimer, 0, 0.36);
        const drop = Math.max(0, fallTimer - 0.24);
        ctx.setPlayerPosition(fallFrom.x * (1 - pull), Math.max(-7, -drop * drop * 5.2),
          THREE.MathUtils.lerp(fallFrom.z, -8.5, pull));
        ctx.addScreenShake(0.18);
        if (fallTimer > 2.2) {
          ctx.transitionToAct(1, false);
        }
      }
    },

    dispose() {
      releaseLevel(root);
    },
  };
}
