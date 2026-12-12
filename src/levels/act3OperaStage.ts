import * as THREE from 'three';
import { ActModule, AABBCollider, LevelContext, OperaBeatPhase } from '../data/types';
import { GlobalShaderUniforms, createCelMaterial, lightRig, setShrineLights } from '../shaders/celMaterial';
import { createIllustratedSpriteMaterial, createTalismanMaterial } from '../shaders/talismanShaders';
import { ArtAssetKey, loadArtTexture } from '../textures/assetLibrary';
import { PALETTE } from '../data/palette';
import { ElevationZone } from '../engine/playerController';
import {
  buildCarvedTibetanColumn, buildCofferedCeiling, buildGuHuaianNPC, buildOperaTroupeMummy,
  buildPrayerFlagString, buildSkyDome, buildStandingRolangs, buildTibetanLowDoor, buildWorldButterLamp,
  collectSolids, createPursuit, movingBody,
} from './levelUtils';
import {
  Scenery, blue, cabinet, collider, drum, fitCollider, fortress, gold, ivory, liftGate, mesa, ochre, paintedRail, paving, plasterWall,
  portal, red, releaseLevel, rubble, stone, surface, tau, tieBeam, timber, vessel, walnut,
} from './sceneArchitecture';

function brocade(parent: Scenery, east: number, up: number, south: number, tint: string, sleeveAngle = 0.354) {
  const robe = parent.at(east, up, south);
  const { cos, sin } = Math;
  const fold = (angle: number, rise: number) => 0.028 * sin(11 * angle + rise * 1.76) + 0.013 * cos(5 * angle - rise);
  robe.part(surface(44, 13, (around, rise) => {
    const angle = around * tau;
    const width = 0.458 - 0.263 * rise + 0.163 * rise ** 5;
    const pleat = fold(angle, rise);
    return [cos(angle) * (width + pleat), -0.92 + 1.742 * rise + pleat * 1.53 * (1 - rise),
      sin(angle) * (0.49 * width + pleat)];
  }), tint, 'cloth');
  robe.part(surface(36, 3, (around, rise) => {
    const angle = around * tau;
    return [cos(angle) * 0.348, 0.059 + rise * 0.167, sin(angle) * 0.184];
  }), '#FBDDB2', 'paint');
  for (const row of [0.04, 0.125]) {
    robe.part(surface(44, 3, (around, across) => {
      const angle = around * tau, rise = row + across * 0.055;
      const pleat = fold(angle, rise), width = 0.458 - 0.263 * rise;
      return [cos(angle) * (width + pleat + 0.009), -0.92 + 1.742 * rise + pleat * 1.53 * (1 - rise),
        sin(angle) * (0.49 * width + pleat + 0.009)];
    }), row < 0.1 ? '#EDC38D' : gold, row < 0.1 ? 'paint' : 'cloth');
  }
  for (const sign of [-1, 1]) {
    const arm = robe.at(0.316 * sign, 0.751, 0);
    arm.rotation.z = sign * sleeveAngle;
    arm.part(surface(18, 7, (around, rise) => {
      const angle = tau * around;
      const width = 0.126 + rise * 0.061 + 0.019 * sin(angle * 5 + rise * 4);
      return [cos(angle) * width, -0.934 * rise, sin(angle) * width];
    }), tint, 'cloth');
    arm.turned(0, -0.94, 0, [[0.19, 0], [0.2, 0.047], [0.184, 0.116]], gold, 'gilt', 12);
    arm.turned(0, -0.811, 0, [[0.19, 0], [0.183, 0.074]], blue, 'cloth', 12);
    robe.rod([0.075 * sign, 0.849, 0.02], [sign * 0.35, 0.715, 0.015], 0.124, tint, 'cloth');
    robe.cord([[0.116 * sign, 0.842, 0.118], [sign * 0.146, 0.74, 0.173], [-sign * 0.126, 0.22, 0.19]], 0.038, gold, 'gilt');
  }
  robe.part(surface(7, 12, (across, rise) => [(across - 0.5) * 0.27 + 0.083 * rise,
    -0.748 + 0.85 * rise + 0.1 * Math.abs(across - 0.5), 0.251 - 0.051 * rise + sin(across * 8) * 0.019]), '#FADBBA', 'paint');
  robe.ring(0, 0.824, 0, 0.144, 0.042, blue, 'cloth').rotation.x = Math.PI / 2;
  return robe;
}

function courtWalls(court: Scenery, ctx: LevelContext, globals: GlobalShaderUniforms) {
  paving(court, 0, -1, 30, 31, '#C1A380', {
    contacts: [[0, -1, 8.4, 6.4], [0, 3.06, 3.21, 1.86], [-6.52, 10.65, 10.7, 3.7], [6.52, 10.65, 10.7, 3.7],
      [-13.12, 0, 1.11, 6.2], [10.46, 5.1, 4.7, 3.99]],
  });
  collider(ctx, 0, 3, 13.34, 28, 6, 0.64);
  collider(ctx, -14.04, 3, 0, 0.62, 6, 28);
  collider(ctx, 13.39, 3, 0, 0.66, 6, 28);
  for (const sign of [-1, 1]) collider(ctx, sign * 8.2, 3, -11.35, 12.2, 6, 0.64);
  fortress(court, 0, 0, 13.19, Math.PI, 28.5, 5.63, 1, true, '#C4A680');
  fortress(court, -8.2, 0, -11.21, 0, 11.22, 5.59, 2, true, '#BF9A73', 3.8, ctx);
  fortress(court, 8.2, 0, -11.21, 0, 11.22, 6.84, 3, true, ivory, 3.8, ctx);
  fortress(court, -13.91, 0, 0, Math.PI / 2, 27.9, 6.49, 5, true, '#B49271');
  fortress(court, 13.23, 0, 0, -Math.PI / 2, 27.9, 7.63, 6, true, '#CDB393');
  fortress(court, -13.84, -0.11, -16.84, 0.32, 7.89, 14.45, 4, false, ivory, 6.15);
  fortress(court, -14.17, 14.14, -18.13, 0.32, 6.56, 2.49, 2, false, '#B66044', 4.72);
  for (let index = -4; index <= 4; index++) {
    mesa(court, index * 8, -6, -29 - 4 * Math.sin(index), 8.1, 15 + 5.7 * Math.sin(index * 7.3), index);
  }
  for (const sign of [-1, 1]) {
    const stand = court.at(0, 0, 0);
    for (let tier = 0; tier < 3; tier++) {
      const rise = 0.32 * (tier + 1);
      for (let section = 0; section < 7; section++) {
        const side = sign * (1.95 + 1.57 * section), along = 9.34 + tier * 1.31 + Math.sin(section * 0.58) * 0.19;
        fitCollider(ctx, stand.slab(side, rise / 2, along, 1.564, rise, 1.307, tier === 1 ? ochre : stone, 'rock', 0.044), 'south_stand');
        if ((section + tier) % 3 === 0) {
          const seated = buildOperaTroupeMummy(globals, (tier + section) % 2 ? 'wenba' : 'skull', true);
          seated.group.position.set(side, rise, along - 0.43);
          const turn = Math.atan2(side, along);
          seated.group.rotation.y = Math.PI + turn * 0.3;
          seated.headPivot.rotation.y = turn * 0.7;
          stand.add(seated.group);
          fitCollider(ctx, seated.group, 'seated_mummy');
        }
      }
    }
    for (let tier = 0; tier < 3; tier++) {
      const east = sign * (6.69 + tier * 0.94);
      for (const south of sign === 1 ? [-8.8, -7.29, -5.78] : [6.28, 7.67, -6.35, -7.86, -9.37]) {
        const rise = 0.35 * (tier + 1);
        fitCollider(ctx, stand.slab(east, rise / 2, south, 0.938, rise, south > 0 ? 1.37 : 1.493, ochre, 'rock', 0.036), 'side_stand');
        if (tier === 0 || (tier === 2 && south < -6)) {
          const seated = buildOperaTroupeMummy(globals, south < -6 ? 'skull' : 'wenba', true);
          seated.group.position.set(east - sign * 0.15, rise, south);
          const turn = -sign * Math.atan2(south, Math.abs(east));
          seated.group.rotation.y = -sign * Math.PI / 2 + turn * 0.16;
          seated.headPivot.rotation.y = turn * 0.84;
          stand.add(seated.group);
          fitCollider(ctx, seated.group, 'seated_mummy');
        }
      }
    }
    rubble(court, sign * 12.47, 0, -9.76, 18, sign, 1.58, ctx);
    buildPrayerFlagString(court, globals, [sign * 11.43, 6.069, 9.62], [sign * 3.81, 4.97, 1.8], 18, 0.98);
    buildPrayerFlagString(court, globals, [sign * 3.81, 4.97, -3.84], [sign * 12.57, 5.041, -11.23], 16, 0.93);
    plasterWall(court, sign * 2.59, -13.84, -sign * Math.PI / 2, 4.9, 4.67);
    collider(ctx, sign * 2.59, 2.34, -13.84, 0.4, 4.68, 4.9, 'opera_corridor');
  }
  buildPrayerFlagString(court, globals, [-12.61, 5.11, -9.96], [12.56, 5.86, -10.49], 35, 1.17);
  buildCofferedCeiling(court, 0, 4.53, -13.65, 5.74, 4.03, 3);
  portal(court, ctx, globals, 0, 0, -15.26, 2.84, 3.48);
  collider(ctx, 0, 1.74, -15.47, 5.2, 3.48, 0.58, 'opera_exit');
  collider(ctx, 1.5, 0.79, -13.2, 1.05, 1.58, 0.66, 'winch');
  for (const side of [-1, 1]) {
    court.slab(1.5 + side * 0.42, 0.54, -13.2, 0.19, 1.11, 0.29, timber);
    court.ring(1.5, 1.1, -13.2 + side * 0.157, 0.47, 0.047, gold);
  }
  const posts = [-9, -5.5, -0.22, 3.79, 7.48];
  for (const [index, south] of posts.entries()) {
    buildCarvedTibetanColumn(court, ctx, -11.52, 0, south, 4.12, 0.255);
    if (index === 0) continue;
    tieBeam(court, [-11.52, 4.07, posts[index - 1]], [-11.52, 4.07, south], 0.72);
    for (let beam = 0; beam < 8; beam++) {
      if (index === 1 && beam > 3) continue;
      court.slab(-12.61, 4.31, south - beam * 0.555, 3.62, 0.19, 0.155, timber).rotation.z = 0.055 * Math.sin(beam);
    }
  }
}

const deckY = 1.16;

function operaStage(court: Scenery, ctx: LevelContext, globals: GlobalShaderUniforms) {
  const stage = court.at(0, 0, 0);
  const deck: AABBCollider = collider(ctx, 0, deckY - 0.04, -1, 8.49, 0.08, 6.48, 'cellar_ceiling');
  deck.isLowDoorHeader = true;
  collider(ctx, 0, 0.58, -4.21, 8.59, deckY, 0.27, 'stage_north');
  collider(ctx, 4.16, 0.58, -1, 0.24, deckY, 6.45, 'stage_east');
  collider(ctx, -4.16, 0.58, -3.125, 0.24, deckY, 2.15, 'stage_west');
  collider(ctx, -4.16, 0.58, 1.57, 0.24, deckY, 1.26, 'stage_west');
  collider(ctx, 0, 0.51, 2.17, 3.3, 1.02, 0.22, 'stair_back');
  for (let index = 0; index < 24; index++) {
    const east = -4.025 + index * 0.35;
    stage.slab(east, deckY - 0.024, -1, 0.342, 0.048, 6.4, ['#936445', '#85573F', '#A57751'][index % 3], 'wood', 0.008);
    for (const south of [2.17, -4.17]) stage.slab(east, 0.55, south, 0.339, 1.1, 0.103, index % 3 ? timber : walnut);
  }
  for (const south of [2.21, -4.21]) {
    stage.slab(0, deckY - 0.094, south, 8.59, 0.187, 0.23, walnut);
    stage.slab(0, 0.117, south, 8.54, 0.23, 0.202, timber);
    for (let side = -4; side <= 4; side++) stage.slab(side, 0.53, south, 0.144, 0.953, 0.26, walnut);
  }
  for (const south of [-3.94, 1.68]) {
    fitCollider(ctx, stage.slab(0, 1.016, south, 8.39, 0.191, 0.186, walnut));
    for (const east of [-3.85, 0, 3.85]) {
      const support = stage.at(east, 0, south);
      support.slab(0, 0.47, 0, 0.18, 0.94, 0.18, walnut);
      support.slab(-Math.sign(east || 1) * 0.231, 0.65, 0, 0.121, 0.77, 0.124, timber).rotation.z = Math.sign(east || 1) * 0.78;
      fitCollider(ctx, support, 'cellar_post');
    }
  }
  for (let index = 0; index < 8; index++) {
    const east = index * 0.56 - 2.02;
    stage.slab(east, 1.101, -1, 0.073, 0.022, 5.24, '#362223');
  }
  for (const east of [-4.16, 4.16]) {
    for (let index = 0; index < 12; index++) {
      const south = 1.93 - index * 0.537;
      if (east < 0 && south < 0.94 && south > -2.05) continue;
      stage.slab(east, 0.56, south, 0.13, 1.12, 0.521, timber);
    }
    for (const south of [-3.87, -2.16, 1.18, 2.07]) stage.slab(east, 0.485, south, 0.23, 0.94, 0.21, walnut);
  }
  for (let step = 0; step < 4; step++) {
    stage.slab(0, 0.228 + step * 0.29, 3.82 - step * 0.45, 3.23, 0.124, 0.45, timber, 'wood', 0.018);
    stage.slab(0, 0.12 + step * 0.29, 4.01 - step * 0.45, 3.14, 0.23, 0.079, walnut);
  }
  const platform = stage.at(0, deckY - 1.025, 0);
  collider(ctx, 0, deckY + 1.85, -3.7, 7.65, 3.7, 0.43, 'stage_curtain');
  for (const sign of [-1, 1]) {
    collider(ctx, sign * 2.975, 0.58, 2.21, 2.65, deckY, 0.27, 'stage_south');
    stage.slab(sign * 1.61, 0.56, 3.11, 0.167, 0.23, 2.28, timber, 'wood', 0.017).rotation.x = 0.55;
    collider(ctx, sign * 1.61, 0.58, 3.25, 0.17, 1.16, 1.92, 'stage_stringer');
    for (const south of [-3.8, 1.8]) {
      buildCarvedTibetanColumn(stage, ctx, 3.8 * sign, deckY, south, 4.8 - deckY, 0.24);
    }
    tieBeam(stage, [3.8 * sign, 4.81, -3.8], [3.8 * sign, 4.81, 1.8], 0.77);
    const curtain = stage.at(3.47 * sign, deckY, -3.697, sign === 1 ? Math.PI : 0);
    for (const [bottom, top, tint] of [[0, 0.095, red], [0.095, 0.138, gold], [0.138, 0.87, blue], [0.87, 1, '#AF7135']] as const) {
      curtain.part(surface(38, 9, (across, fraction) => {
        const rise = bottom + (top - bottom) * fraction;
        return [across * (2.44 + rise * 0.986), rise * 3.7 + (1 - rise) * 0.062 * Math.sin(across * 29),
          0.151 * Math.sin(across * 39 + rise * 2) + 0.055 * Math.cos(across * 17)];
      }), tint, 'cloth');
    }
    fitCollider(ctx, drum(platform, sign * 2.92, 1.438, 1.219, 0.378, sign * 0.608), 'stage_drum');
    for (const offset of [-0.19, 0.19]) {
      platform.rod([sign * 2.54, 1.051, 0.54 + offset], [sign * 3.34, 1.051, 0.81 + offset], 0.026, walnut);
      platform.orb(sign * 3.34, 1.099, 0.81 + offset, 0.071, 0.073, 0.071, red, 'cloth');
    }
    const cymbal = platform.at(sign * 2.06, 1.048, 1.656);
    cymbal.turned(0, 0, 0, [[0.37, 0], [0.35, 0.022], [0.119, 0.039], [0.063, 0.114], [0.011, 0.124]], '#CD9949', 'metal', 24);
    cymbal.ring(0, 0.117, 0, 0.051, 0.014);
    fitCollider(ctx, cymbal, 'cymbal');
  }
  for (const south of [-3.8, -1.6, 1.8]) tieBeam(stage, [-3.8, 4.66, south], [3.8, 4.66, south], 0.86);
  for (let index = 0; index < 15; index++) {
    stage.slab(-4.34 + 0.62 * index, 5.038, -0.86, 0.206, 0.201, 7.69 + 0.203 * Math.sin(index), timber);
  }
  for (let index = 0; index < 6; index++) stage.slab(0, 5.189, -4.24 + index * 0.281, 8.66, 0.107, 0.269, walnut);
  paintedRail(stage, 0, 4.876, 2.1, 8.81, 0.19, 0.283);
  platform.slab(0, 1.39, 0.38, 0.66, 0.083, 0.54, timber);
  platform.slab(0, 1.66, 0.126, 0.671, 0.46, 0.09, '#F0CA9F', 'paint');
  for (const sign of [-1, 1]) for (const side of [-1, 1]) platform.slab(sign * 0.274, 1.208, 0.382 + side * 0.208, 0.074, 0.41, 0.072, timber);
  collider(ctx, 0, deckY + 0.44, 0.38, 0.68, 0.88, 0.61, 'stage_chair');
  for (const sign of [-1, 1]) fitCollider(ctx, stage.cord([[2.11, 0.67 + sign * 0.14, -3.38], [2.468, 0.313, -3.14], [3.31, 0.41 - sign * 0.26, -3.54]], 0.018, red));
  fitCollider(ctx, vessel(stage, 3.55, 0, -2.74, 0.75));
  fitCollider(ctx, vessel(stage, -3.34, 0, -3.51, 0.97));
  rubble(stage, -2.82, 0, -3.34, 7, 14, 0.55, ctx);
  fitCollider(ctx, stage.slab(2.46, 0.417, -3.49, 0.84, 0.78, 0.103, timber));
  collider(ctx, 2, 0.22, -3.2, 0.41, 0.44, 0.41);
  stage.bake(globals);
}

function loft(court: Scenery, ctx: LevelContext, globals: GlobalShaderUniforms) {
  collider(ctx, 10.4, 2.53, -0.5, 4.8, 0.14, 7.2, 'loft_deck');
  fitCollider(ctx, court.slab(10.42, 1.12, 3.08, 3.7, 2.24, 0.15, walnut), 'loft_stair_back');
  for (const east of [8.12, 12.73]) {
    collider(ctx, east, 1.38, 5.15, 0.19, 2.76, 4.26, 'loft_stringer');
    collider(ctx, east, 3.02, -0.48, 0.13, 0.86, 7.26, 'loft_rail');
    court.rod([east, 3.39, -4], [east, 3.39, 3.07], 0.056, timber);
    for (const south of [-4, -0.52, 3.07]) court.rod([east, 2.6, south], [east, 3.42, south], 0.061, walnut);
  }
  collider(ctx, 10.4, 3, -4.03, 4.8, 0.85, 0.16, 'loft_rail');
  court.rod([8.12, 3.39, -4], [12.73, 3.39, -4], 0.056, timber);
  collider(ctx, 10.6, 1.57, -4.37, 1.5, 3.14, 0.76, 'loft_ladder');
  for (let plank = 0; plank < 12; plank++) court.slab(8.2 + plank * 0.4, 2.532, -0.5, 0.39, 0.136, 7.21, timber);
  for (const south of [-3.78, -0.52, 2.91]) {
    court.slab(10.44, 2.35, south, 5.47, 0.24, 0.31, walnut);
    for (const east of [8.32, 12.53]) buildCarvedTibetanColumn(court, ctx, east, 0, south, 2.32, 0.196);
  }
  paintedRail(court, 10.47, 2.32, 3.1, 5.08, 0.285, 0.251);
  for (let index = 0; index < 10; index++) {
    court.slab(10.44, 0.196 + index * 0.26, 6.995 - index * 0.41, 4.532, 0.128, 0.406, '#976B49', 'wood', 0.017);
  }
  for (const east of [8.12, 10.43, 12.73]) court.slab(east, 1.177, 5.18, 0.174, 0.232, 4.956, walnut).rotation.x = 0.565;
  for (const east of [9.94, 11.26]) {
    court.rod([east, 0.015, -4.66], [east, 3.11, -4.05], 0.066, timber);
    for (const rise of [2.55, 2.62, 2.69]) court.ring(east, rise, -4.15, 0.079, 0.022, gold, 'cloth').rotation.x = Math.PI / 2;
  }
  for (let rung = 1; rung < 9; rung++) {
    court.slab(10.6, 0.32 * rung, -4.66 + 0.063 * rung, 1.42, 0.104, 0.196, '#A77C54', 'wood', 0.016);
  }
  buildWorldButterLamp(court, globals, 9.54, 2.607, -3.64, 1.18);
  collider(ctx, 9.54, 2.85, -3.64, 0.48, 0.5, 0.48);
  for (const east of [10.48, 11.49]) {
    court.slab(east, 3.046, -1.8, 0.176, 0.954, 0.309, walnut);
    court.slab(east, 2.663, -1.8, 0.36, 0.128, 1.16, timber);
  }
  buildWorldButterLamp(court, globals, 11.91, 2.62, -1.75);
  collider(ctx, 11.91, 2.83, -1.75, 0.41, 0.45, 0.41);
  collider(ctx, 11, 3.33, -1.8, 1.41, 1.46, 1.2, 'loft_drum');
  return drum(court, 11, 3.45, -1.8, 0.541, 0).bake(globals);
}

function wardrobe(court: Scenery, ctx: LevelContext, globals: GlobalShaderUniforms) {
  buildTibetanLowDoor(court, ctx, globals, -7, 0, 0, 'Z', 9, 4.2);
  buildCofferedCeiling(court, -10.46, 4.15, 0, 7.2, 9.8, 4);
  for (const sign of [-1, 1]) {
    collider(ctx, -10.5, 2.1, sign * 4.6, 7.2, 4.2, 0.8);
    plasterWall(court, -10.5, sign * 4.4, sign === 1 ? Math.PI : 0, 7.2, 4.26, '#BA946F');
    plasterWall(court, -10.5, sign * 4.8, sign === -1 ? Math.PI : 0, 7.2, 4.26, '#C9A884');
    tieBeam(court, [-7, 3.92, sign * 4.42], [-13.8, 3.92, sign * 4.42], 0.68);
    const gallery = court.at(-10.51, 0, sign * 4.84, sign < 0 ? Math.PI : 0);
    paintedRail(gallery, 0, 3.94, 0, 7.43, 0.32, 0.43);
    gallery.slab(0, 4.19, 0, 7.58, 0.21, 0.61, walnut);
    for (const east of [-2.92, 0.02, 2.92]) {
      buildCarvedTibetanColumn(gallery, ctx, east, 0, 0.44, 3.79, 0.216);
      if (east > 0) tieBeam(gallery, [east - 2.94, 3.81, 0.44], [east, 3.81, 0.44], 0.61);
    }
    for (const east of [-1.48, 1.48]) {
      const panel = new THREE.Mesh(new THREE.PlaneGeometry(2.44, 2.62), createCelMaterial(globals, {
        map: loadArtTexture('mural_weathered'), color: '#CFA47C',
      }));
      panel.position.set(east, 1.93, 0.052);
      gallery.add(panel);
    }
  }
  tieBeam(court, [-6.89, 3.95, -4.36], [-6.89, 3.95, 4.36], 0.84);
  buildPrayerFlagString(court, globals, [-6.58, 4.04, 4.45], [-6.56, 3.74, -4.18], 16, 0.72);
  for (const [east, south] of [[-9.02, -1.6], [-10.66, 1.5]]) {
    collider(ctx, east, 1.85, south, 0.58, 2.56, 2.5, 'costume_rack');
    court.rod([east, 3.06, south - 1.36], [east, 3.06, south + 1.36], 0.055, timber);
    for (const sign of [-1, 1]) {
      court.rod([east, 3.06, south + sign * 1.13], [east, 4.18, south + sign * 1.13], 0.024, walnut);
      court.rod([east, 2.43, south + sign * 0.62], [east, 3.06, south + sign * 0.62], 0.024, red);
      brocade(court, east, 1.62, south + 0.62 * sign, sign > 0 ? red : blue, 0.08).rotation.y = Math.PI / 2;
    }
  }
  fitCollider(ctx, cabinet(court, -8.6, 0, 3.58, Math.PI, 1.87, 0.91, 0.92), 'wardrobe_cabinet');
  buildWorldButterLamp(court, globals, -9.19, 0.927, 3.55);
  fitCollider(ctx, vessel(court, -7.93, 0, -3.27, 1.35), 'wardrobe_jar');
}

export const patrolRoutes = [0, 1, 2].map(start => {
  const corners = [[-5.25, 5.38], [5.25, 5.38], [5.25, -5.65], [-5.25, -5.65]];
  return corners.map((_, index) => {
    const [east, south] = corners[(start + index) % corners.length];
    return new THREE.Vector3(east, 0, south);
  });
});

interface PatrollingSkeleton {
  actor: ReturnType<typeof buildOperaTroupeMummy>;
  move: ReturnType<typeof movingBody>;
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
  registerElevation?: (z: ElevationZone) => void
): ActModule {
  let root = new Scenery();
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
  let guBody: AABBCollider;
  const solids: AABBCollider[] = [];
  const pursue = createPursuit(solids, 0.39, -12, -7.86, -3.8, 3.8);
  let moveProp!: ReturnType<typeof movingBody>;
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
  let hangingRobes: Scenery[] = [];
  const robeBoxes: AABBCollider[] = [];
  let tashiAppliedCount = 0;
  let tashiSealMeshes: THREE.Mesh[] = [];
  let masksCorrectlyPlaced = false;
  let zhaxiDrumBeats = 0;

  // North Iron Gate & Drawbridge
  let northGateMesh!: THREE.Group;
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
      ctx = collectSolids(context, solids);
      const elevation = registerElevation ?? ctx.addElevationZone;
      root = new Scenery();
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
      robeBoxes.length = 0;
      tashiAppliedCount = 0;
      tashiSealMeshes = [];
      masksCorrectlyPlaced = false;
      zhaxiDrumBeats = 0;
      winchPulled = false;

      // Twilight ochre & theatrical warm sunset lighting + Panoramic Twilight Sky Dome! (05_废弃露天藏戏台)
      lightRig(root, globals, [0, 2, 0], 21);
      globals.uKeyLightDir.value.set(-0.69, 0.58, -0.42).normalize();
      globals.uKeyLightColor.value.set('#FFD5A8');
      globals.uKeyLightIntensity.value = 0.96;
      globals.uAmbientColor.value.set('#584440');
      globals.uShadowTint.value.set(PALETTE.oxidizedIndigo);
      globals.uFogColor.value.set('#44302D');
      globals.uFogDensity.value = 0.015;
      globals.uDaylightMode.value = 0.35;
      setShrineLights(globals, [
        { pos: [0, 2.6, 0.2], color: '#FFCE89', intensity: 1.92 },     // Central Opera Stage spotlight
        { pos: [10.6, 3.8, -1.5], color: '#FFB454', intensity: 1.6 }, // East Musician Loft
        { pos: [-11.5, 2.0, 0], color: '#E8A85A', intensity: 1.7 },   // West Prop Warehouse altar
        { pos: [2.0, 0.4, -3.2], color: '#FFAE65', intensity: 1.1, radius: 3.7 },  // Understage Cellar lamp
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

      courtWalls(root, ctx, globals);
      northGateMesh = portal(root, ctx, globals, 0, 0, -11.36, 4.2, 3.6, 0, true);
      northGateCol = fitCollider(ctx, northGateMesh, 'opera_north_gate');
      operaStage(root, ctx, globals);
      elevation({
        minX: -4.24, maxX: 4.24, minZ: -4.24, maxZ: 2.24, minEntryY: 0.7,
        getFloorY: () => deckY,
      });
      elevation({
        minX: -1.61, maxX: 1.61, minZ: 2.2, maxZ: 4.53,
        getFloorY: (_east, south) => Math.min(deckY, (4.53 - south) * deckY / 1.8),
      });

      // 3 Hanging Empty Opera Costumes + 3 Mask Hook Slots (Left / Center / Right) + TAL-07 Tashi Linen Seal mounts
      const robeColors = ['#C4512C', '#2B4E6E', '#9C2420'];
      const hookSlots: Array<{ key: 'left' | 'center' | 'right'; x: number; label: string }> = [
        { key: 'left', x: -2.1, label: '左悬梁挂钩' },
        { key: 'center', x: 0, label: '中悬梁挂钩' },
        { key: 'right', x: 2.1, label: '右悬梁挂钩' },
      ];

      hookSlots.forEach((slot, idx) => {
        const robe = brocade(root, slot.x, 2.75, -1.6, robeColors[idx]).bake(globals, false);
        root.rod([slot.x, 3.53, -1.6], [slot.x, 4.72, -1.6], 0.024, '#AA875A');
        root.ring(slot.x, 3.77, -1.58, 0.14, 0.022, gold);
        hangingRobes.push(robe);
        robeBoxes.push(collider(ctx, slot.x, 2.7, -1.6, 1.69, 2.2, 1.06, 'hanging_robe'));

        // Real Concept Art Mask display above costume
        const maskDisp = new THREE.Mesh(
          new THREE.PlaneGeometry(0.82, 0.92),
          createIllustratedSpriteMaterial(globals, loadArtTexture('mask_deer'), { warmBoost: 0.4, goldRim: 0.85 })
        );
        maskDisp.position.set(0, 1.13, 0.18);
        maskDisp.visible = false;
        robe.add(maskDisp);
        hookDisplays[slot.key] = maskDisp;

        // TAL-07 Real Concept Art Tashi Linen Seal visual on costume
        const tashiMesh = new THREE.Mesh(
          new THREE.PlaneGeometry(0.42, 0.78),
          createTalismanMaterial(globals, loadArtTexture('tal_strip'))
        );
        tashiMesh.position.set(0, 0, 0.314);
        tashiMesh.visible = false;
        robe.add(tashiMesh);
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
      guNpc.group.position.set(0, deckY, 0.72);
      guBody = collider(ctx, 0, deckY + 0.975, 0.72, 0.85, 1.95, 0.75, 'opera_gu');
      root.add(guNpc.group);

      const wenbaProp = new THREE.Mesh(
        new THREE.PlaneGeometry(0.55, 0.62),
        createIllustratedSpriteMaterial(globals, loadArtTexture('mask_wenba'), { warmBoost: 0.4, goldRim: 0.9 })
      );
      wenbaProp.position.set(0, deckY + 0.74, 0.6);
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

      patrolRoutes.forEach((wps) => {
        const actor = buildOperaTroupeMummy(globals, 'skull', false);
        actor.group.position.copy(wps[0]);
        root.add(actor.group);
        const move = movingBody(context, actor.group, 0.46, 1.91, 'patrol');
        skeletons.push({ actor, move, pos: wps[0].clone(), waypoints: wps, wpIdx: 1, kneeling: false });
      });

      const loftDrum = loft(root, ctx, globals);
      elevation({
        minX: 8, maxX: 12.8, minZ: -4.1, maxZ: 3.1, minEntryY: 2,
        getFloorY: () => 2.6,
      });
      elevation({
        minX: 8.12, maxX: 12.73, minZ: 3.1, maxZ: 7.66,
        getFloorY: (_east, south) => Math.min(2.6, (7.66 - south) * 2.6 / 4.1),
      });

      const deerMaskProp = new THREE.Mesh(
        new THREE.PlaneGeometry(0.62, 0.68),
        createIllustratedSpriteMaterial(globals, loadArtTexture('mask_deer'), { warmBoost: 0.4, goldRim: 0.9 })
      );
      deerMaskProp.position.set(10.65, 3.15, -1.1);
      deerMaskProp.rotation.y = -Math.PI / 5;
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

      wardrobe(root, ctx, globals);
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
      fitCollider(ctx, cabinet(root, -13.12, 0, 0, Math.PI / 2, 6.2, 1.1, 1), 'mask_cabinet');
      collider(ctx, -12.46, 1.45, 0, 0.36, 0.94, 6.2, 'mask_rail');
      root.rod([-12.44, 1.86, -3.1], [-12.44, 1.86, 3.1], 0.047, timber);
      for (const south of [-3, 3]) root.rod([-12.44, 0, south], [-12.44, 1.91, south], 0.077, walnut);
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
              wakeProp();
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
      moveProp = movingBody(context, propRolangs.group, 0.35, 2.05, 'wardrobe_rolangs');
      function wakeProp() {
        if (propRolangsActive) return;
        const player = ctx.getPlayerPosition();
        if (player.distanceTo(propRolangsPos) < 1.1) propRolangsPos.set(-8.2, 0, 1.5);
        propRolangsActive = true;
        propRolangs.group.visible = true;
        moveProp(propRolangsPos);
        pursue.face(propRolangs.group, player, 1.55, 2.12);
      }

      // === ROUTE C: UNDERSTAGE CELLAR (Beneath Stage: x: -3.5..+3.5, z: -3.5..+1.5, y: -0.35) ===
      // Low 1.4m crawlspace entered by crouching at stage-left opening (-4.4, 0, -1.0)
      cellarPeekGlow = new THREE.Mesh(
        new THREE.PlaneGeometry(4.5, 0.35),
        new THREE.MeshBasicMaterial({ color: 0xc83226, transparent: true, opacity: 0.0, side: THREE.DoubleSide, depthWrite: false })
      );
      cellarPeekGlow.rotation.x = Math.PI / 2;
      cellarPeekGlow.position.set(0, 0.85, -1.0);
      cellarPeekGlow.userData.skipNormalPass = true;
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
          wakeProp();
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
          if (robeBoxes[idx]) robeBoxes[idx].enabled = false;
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
      root.bake(globals);
    },

    update(dt: number, elapsed: number, stepped12: number, stepped10: number) {
      const p = ctx.getPlayerPosition();

      // Trigger explosive bronze cymbal & wake opera troupe once player approaches stage!
      if (!encounterStarted && p.z < 7.8) {
        encounterStarted = true;
        ctx.playSound('opera_cymbal', 1.0);
        ctx.addScreenShake(0.28);
        guNpc.group.visible = false;
        guBody.enabled = false;
        // Reveal Wenba Blue Mask on stage
        ctx.addInteractable({
          id: 'act3_wenba_pickup_live',
          mesh: new THREE.Object3D(),
          getWorldPos: () => new THREE.Vector3(0, deckY + 0.8, 0.5),
          label: '拾取戏台木椅上的【温巴蓝面具】与《藏戏班主遗书》',
          range: 3.4,
          enabled: true,
          onInteract: () => {
            ctx.inventory.hasWenbaMask = true;
            glowMask.visible = false;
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
        glowMask.position.set(0, deckY + 0.8, 0.5);
        root.add(glowMask);

        beatGlyphEl.classList.remove('hidden');
        ctx.sayLine('VO_LIN_ACT3_03');
      }

      // Lift North Gate smoothly after Zhaxi Finale
      if (ritualComplete && northGateCol && northGateCol.minY < 3.6) {
        liftGate(northGateMesh, northGateCol, Math.min(3.6, northGateCol.minY + dt * 1.8));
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
            sk.actor.group.lookAt(0, sk.actor.group.position.y, -1.0);
            continue;
          }
          if (currentPhase === 'CymbalFreeze') {
            // Snap-stare at player!
            sk.actor.headPivot.lookAt(p.x, p.y + 1.5, p.z);
          } else {
            const target = sk.waypoints[sk.wpIdx];
            const dir = new THREE.Vector3().subVectors(target, sk.pos);
            const distance = dir.length();
            if (distance < 0.001) {
              sk.wpIdx = (sk.wpIdx + 1) % sk.waypoints.length;
            } else {
              dir.normalize();
              const speed = currentPhase === 'Muted' ? 0.6 : 1.55;
              sk.pos.addScaledVector(dir, Math.min(distance, speed * dt));
              sk.move(sk.pos);
              sk.actor.group.position.y = Math.abs(Math.sin(stepped10 * 5.0)) * 0.06;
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
          pursue.advance(propRolangsPos, p, 1.9 * dt);
          moveProp(propRolangsPos);
          propRolangs.group.position.y = Math.abs(Math.sin(stepped10 * 6)) * 0.07;
          pursue.face(propRolangs.group, p, 1.55, 2.12);
          if (dist < 1.05) {
            const saved = ctx.triggerSungwaOrDie('被道具库戏服起尸抓住！——拿到左数第4张真水牛面具后立刻按 C 弯腰冲出 1.15m 矮门！');
            if (saved) {
              propRolangsPos.set(-11.2, 0, -3.5);
              moveProp(propRolangsPos);
              pursue.face(propRolangs.group, p, 1.55, 2.12);
            }
          }
        }
      }
      void elapsed;
      void winchPulled;
    },

    dispose() {
      beatGlyphEl.classList.add('hidden');
      releaseLevel(root);
    },
  };
}
