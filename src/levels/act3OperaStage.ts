import * as THREE from 'three';
import { ActModule, AABBCollider, LevelContext, OperaBeatPhase } from '../data/types';
import { GlobalShaderUniforms, createCelMaterial, lightRig, setShrineLights } from '../shaders/celMaterial';
import { createIllustratedSpriteMaterial, createTalismanMaterial } from '../shaders/talismanShaders';
import { ArtAssetKey, loadArtTexture } from '../textures/assetLibrary';
import { PALETTE } from '../data/palette';
import { ElevationZone } from '../engine/playerController';
import {
  buildCarvedTibetanColumn, buildCofferedCeiling, buildGuHuaianNPC, buildOperaTroupeMummy, buildPrayerFlagString,
  buildSkyDome, buildStandingRolangs, buildTibetanLowDoor, buildWorldButterLamp, collectSolids, createPursuit, movingBody,
} from './levelUtils';
import {
  Scenery, blue, cabinet, collider, drum, fitCollider, fortress, gold, ivory, liftGate, mesa, ochre, paintedRail,
  paving, plasterWall, portal, red, releaseLevel, rubble, stone, surface, tau, tieBeam, timber, vessel, walnut,
} from './sceneArchitecture';

const deckY = 1.16;
export const patrolRoutes = [0, 1, 2].map(start => {
  const c = [[-5.25, 5.38], [5.25, 5.38], [5.25, -5.65], [-5.25, -5.65]];
  return c.map((_, i) => new THREE.Vector3(c[(start + i) % 4][0], 0, c[(start + i) % 4][1]));
});

function brocade(parent: Scenery, x: number, y: number, z: number, tint: string, sleeveAngle = 0.354) {
  const robe = parent.at(x, y, z), { cos, sin } = Math;
  const fold = (a: number, r: number) => 0.028 * sin(11 * a + r * 1.76) + 0.013 * cos(5 * a - r);
  robe.part(surface(16, 6, (ar, r) => {
    const a = ar * tau, w = 0.458 - 0.263 * r + 0.163 * r ** 5, p = fold(a, r);
    return [cos(a) * (w + p), -0.92 + 1.742 * r + p * 1.53 * (1 - r), sin(a) * (0.49 * w + p)];
  }), tint, 'cloth');
  robe.part(surface(14, 2, (ar, r) => [cos(ar * tau) * 0.348, 0.059 + r * 0.167, sin(ar * tau) * 0.184]), '#FBDDB2', 'paint');
  for (const row of [0.04, 0.125]) {
    robe.part(surface(16, 1, (ar, ac) => {
      const a = ar * tau, r = row + ac * 0.055, p = fold(a, r), w = 0.458 - 0.263 * r;
      return [cos(a) * (w + p + 0.009), -0.92 + 1.742 * r + p * 1.53 * (1 - r), sin(a) * (0.49 * w + p + 0.009)];
    }), row < 0.1 ? '#EDC38D' : gold, row < 0.1 ? 'paint' : 'cloth');
  }
  for (const s of [-1, 1]) {
    const arm = robe.at(0.316 * s, 0.751, 0); arm.rotation.z = s * sleeveAngle;
    arm.part(surface(8, 3, (ar, r) => {
      const a = tau * ar, w = 0.126 + r * 0.061 + 0.019 * sin(a * 5 + r * 4);
      return [cos(a) * w, -0.934 * r, sin(a) * w];
    }), tint, 'cloth');
    arm.turned(0, -0.94, 0, [[0.19, 0], [0.2, 0.047], [0.184, 0.116]], gold, 'gilt', 8);
    arm.turned(0, -0.811, 0, [[0.19, 0], [0.183, 0.074]], blue, 'cloth', 8);
    robe.rod([0.075 * s, 0.849, 0.02], [s * 0.35, 0.715, 0.015], 0.124, tint, 'cloth');
    robe.cord([[0.116 * s, 0.842, 0.118], [s * 0.146, 0.74, 0.173], [-s * 0.126, 0.22, 0.19]], 0.038, gold, 'gilt');
  }
  robe.part(surface(4, 5, (ac, r) => [(ac - 0.5) * 0.27 + 0.083 * r, -0.748 + 0.85 * r + 0.1 * Math.abs(ac - 0.5),
    0.251 - 0.051 * r + sin(ac * 8) * 0.019]), '#FADBBA', 'paint');
  robe.ring(0, 0.824, 0, 0.144, 0.042, blue, 'cloth').rotation.x = Math.PI / 2;
  return robe;
}

function courtWalls(court: Scenery, ctx: LevelContext, globals: GlobalShaderUniforms) {
  paving(court, 0, -1, 30, 31, '#C1A380', {
    contacts: [[0, -1, 8.4, 6.4], [0, 3.06, 3.21, 1.86], [-6.52, 10.65, 10.7, 3.7], [6.52, 10.65, 10.7, 3.7],
      [-13.12, 0, 1.11, 6.2], [10.46, 5.1, 4.7, 3.99]],
  });
  collider(ctx, 0, 3, 13.34, 28, 6, 0.64); collider(ctx, -14.04, 3, 0, 0.62, 6, 28); collider(ctx, 13.39, 3, 0, 0.66, 6, 28);
  for (const s of [-1, 1]) collider(ctx, s * 8.2, 3, -11.35, 12.2, 6, 0.64);
  fortress(court, 0, 0, 13.19, Math.PI, 28.5, 5.63, 1, true, '#C4A680');
  fortress(court, -8.2, 0, -11.21, 0, 11.22, 5.59, 2, true, '#BF9A73', 3.8, ctx);
  fortress(court, 8.2, 0, -11.21, 0, 11.22, 6.84, 3, true, ivory, 3.8, ctx);
  fortress(court, -13.91, 0, 0, Math.PI / 2, 27.9, 6.49, 5, true, '#B49271');
  fortress(court, 13.23, 0, 0, -Math.PI / 2, 27.9, 7.63, 6, true, '#CDB393');
  fortress(court, -13.84, -0.11, -16.84, 0.32, 7.89, 14.45, 4, false, ivory, 6.15);
  fortress(court, -14.17, 14.14, -18.13, 0.32, 6.56, 2.49, 2, false, '#B66044', 4.72);
  for (let i = -4; i <= 4; i++) mesa(court, i * 8, -6, -29 - 4 * Math.sin(i), 8.1, 15 + 5.7 * Math.sin(i * 7.3), i);

  for (const s of [-1, 1]) {
    const st = court.at(0, 0, 0);
    for (let t = 0; t < 3; t++) {
      const r = 0.32 * (t + 1);
      for (let sec = 0; sec < 7; sec++) {
        const x = s * (1.95 + 1.57 * sec), z = 9.34 + t * 1.31 + Math.sin(sec * 0.58) * 0.19;
        fitCollider(ctx, st.slab(x, r / 2, z, 1.564, r, 1.307, t === 1 ? ochre : stone, 'rock', 0.044), 'south_stand');
        if ((sec + t) % 3 === 0) {
          const m = buildOperaTroupeMummy(globals, (t + sec) % 2 ? 'wenba' : 'skull', true, court);
          m.group.position.set(x, r, z - 0.43); const tn = Math.atan2(x, z);
          m.group.rotation.y = Math.PI + tn * 0.3; m.headPivot.rotation.y = tn * 0.7;
          st.add(m.group); fitCollider(ctx, m.group, 'seated_mummy');
        }
      }
      const ex = s * (6.69 + t * 0.94);
      for (const z of s === 1 ? [-8.8, -7.29, -5.78] : [6.28, 7.67, -6.35, -7.86, -9.37]) {
        const r2 = 0.35 * (t + 1);
        fitCollider(ctx, st.slab(ex, r2 / 2, z, 0.938, r2, z > 0 ? 1.37 : 1.493, ochre, 'rock', 0.036), 'side_stand');
        if (t === 0 || (t === 2 && z < -6)) {
          const m = buildOperaTroupeMummy(globals, z < -6 ? 'skull' : 'wenba', true, court);
          m.group.position.set(ex - s * 0.15, r2, z); const tn = -s * Math.atan2(z, Math.abs(ex));
          m.group.rotation.y = -s * Math.PI / 2 + tn * 0.16; m.headPivot.rotation.y = tn * 0.84;
          st.add(m.group); fitCollider(ctx, m.group, 'seated_mummy');
        }
      }
    }
    rubble(court, s * 12.47, 0, -9.76, 12, s, 1.58, ctx);
    buildPrayerFlagString(court, globals, [s * 11.43, 6.069, 9.62], [s * 3.81, 4.97, 1.8], 16, 0.98);
    buildPrayerFlagString(court, globals, [s * 3.81, 4.97, -3.84], [s * 12.57, 5.041, -11.23], 14, 0.93);
    plasterWall(court, s * 2.59, -13.84, -s * Math.PI / 2, 4.9, 4.67);
    collider(ctx, s * 2.59, 2.34, -13.84, 0.4, 4.68, 4.9, 'opera_corridor');
  }
  buildPrayerFlagString(court, globals, [-12.61, 5.11, -9.96], [12.56, 5.86, -10.49], 26, 1.17);
  buildCofferedCeiling(court, 0, 4.53, -13.65, 5.74, 4.03, 3);
  portal(court, ctx, globals, 0, 0, -15.26, 2.84, 3.48);
  collider(ctx, 0, 1.74, -15.47, 5.2, 3.48, 0.58, 'opera_exit');
  collider(ctx, 1.5, 0.79, -13.2, 1.05, 1.58, 0.66, 'winch');
  for (const d of [-1, 1]) {
    court.slab(1.5 + d * 0.42, 0.54, -13.2, 0.19, 1.11, 0.29, timber);
    court.ring(1.5, 1.1, -13.2 + d * 0.157, 0.47, 0.047, gold);
  }
  const posts = [-9, -5.5, -0.22, 3.79, 7.48];
  for (const [i, z] of posts.entries()) {
    buildCarvedTibetanColumn(court, ctx, -11.52, 0, z, 4.12, 0.255);
    if (!i) continue;
    tieBeam(court, [-11.52, 4.07, posts[i - 1]], [-11.52, 4.07, z], 0.72);
    for (let b = 0; b < 8; b++) if (!(i === 1 && b > 3))
      court.slab(-12.61, 4.31, z - b * 0.555, 3.62, 0.19, 0.155, timber).rotation.z = 0.055 * Math.sin(b);
  }
}

function operaStage(court: Scenery, ctx: LevelContext, globals: GlobalShaderUniforms) {
  const st = court.at(0, 0, 0);
  const deck = collider(ctx, 0, deckY - 0.04, -1, 8.49, 0.08, 6.48, 'cellar_ceiling');
  deck.isLowDoorHeader = true;
  collider(ctx, 0, 0.58, -4.21, 8.59, deckY, 0.27, 'stage_north');
  collider(ctx, 4.16, 0.58, -1, 0.24, deckY, 6.45, 'stage_east');
  collider(ctx, -4.16, 0.58, -3.125, 0.24, deckY, 2.15, 'stage_west');
  collider(ctx, -4.16, 0.58, 1.57, 0.24, deckY, 1.26, 'stage_west');
  collider(ctx, 0, 0.51, 2.17, 3.3, 1.02, 0.22, 'stair_back');
  for (let i = 0; i < 24; i++) {
    const x = -4.025 + i * 0.35;
    st.slab(x, deckY - 0.024, -1, 0.342, 0.048, 6.4, ['#936445', '#85573F', '#A57751'][i % 3], 'wood', 0.008);
    for (const z of [2.17, -4.17]) st.slab(x, 0.55, z, 0.339, 1.1, 0.103, i % 3 ? timber : walnut);
  }
  for (const z of [2.21, -4.21]) {
    st.slab(0, deckY - 0.094, z, 8.59, 0.187, 0.23, walnut); st.slab(0, 0.117, z, 8.54, 0.23, 0.202, timber);
    for (let x = -4; x <= 4; x++) st.slab(x, 0.53, z, 0.144, 0.953, 0.26, walnut);
  }
  for (const z of [-3.94, 1.68]) {
    fitCollider(ctx, st.slab(0, 1.016, z, 8.39, 0.191, 0.186, walnut));
    for (const x of [-3.85, 0, 3.85]) {
      const sup = st.at(x, 0, z);
      sup.slab(0, 0.47, 0, 0.18, 0.94, 0.18, walnut);
      sup.slab(-Math.sign(x || 1) * 0.231, 0.65, 0, 0.121, 0.77, 0.124, timber).rotation.z = Math.sign(x || 1) * 0.78;
      fitCollider(ctx, sup, 'cellar_post');
    }
  }
  for (let i = 0; i < 8; i++) st.slab(i * 0.56 - 2.02, 1.101, -1, 0.073, 0.022, 5.24, '#362223');
  for (const x of [-4.16, 4.16]) {
    for (let i = 0; i < 12; i++) {
      const z = 1.93 - i * 0.537;
      if (!(x < 0 && z < 0.94 && z > -2.05)) st.slab(x, 0.56, z, 0.13, 1.12, 0.521, timber);
    }
    for (const z of [-3.87, -2.16, 1.18, 2.07]) st.slab(x, 0.485, z, 0.23, 0.94, 0.21, walnut);
  }
  for (let s = 0; s < 4; s++) {
    st.slab(0, 0.228 + s * 0.29, 3.82 - s * 0.45, 3.23, 0.124, 0.45, timber, 'wood', 0.018);
    st.slab(0, 0.12 + s * 0.29, 4.01 - s * 0.45, 3.14, 0.23, 0.079, walnut);
  }
  const pf = st.at(0, deckY - 1.025, 0);
  collider(ctx, 0, deckY + 1.85, -3.7, 7.65, 3.7, 0.43, 'stage_curtain');
  for (const s of [-1, 1]) {
    collider(ctx, s * 2.975, 0.58, 2.21, 2.65, deckY, 0.27, 'stage_south');
    st.slab(s * 1.61, 0.56, 3.11, 0.167, 0.23, 2.28, timber, 'wood', 0.017).rotation.x = 0.55;
    collider(ctx, s * 1.61, 0.58, 3.25, 0.17, 1.16, 1.92, 'stage_stringer');
    for (const z of [-3.8, 1.8]) buildCarvedTibetanColumn(st, ctx, 3.8 * s, deckY, z, 4.8 - deckY, 0.24);
    tieBeam(st, [3.8 * s, 4.81, -3.8], [3.8 * s, 4.81, 1.8], 0.77);
    const cur = st.at(3.47 * s, deckY, -3.697, s === 1 ? Math.PI : 0);
    for (const [b, t, tint] of [[0, 0.095, red], [0.095, 0.138, gold], [0.138, 0.87, blue], [0.87, 1, '#AF7135']] as const) {
      cur.part(surface(14, 3, (ac, f) => {
        const r = b + (t - b) * f;
        return [ac * (2.44 + r * 0.986), r * 3.7 + (1 - r) * 0.062 * Math.sin(ac * 29),
          0.151 * Math.sin(ac * 39 + r * 2) + 0.055 * Math.cos(ac * 17)];
      }), tint, 'cloth');
    }
    fitCollider(ctx, drum(pf, s * 2.92, 1.438, 1.219, 0.378, s * 0.608), 'stage_drum');
    for (const off of [-0.19, 0.19]) {
      pf.rod([s * 2.54, 1.051, 0.54 + off], [s * 3.34, 1.051, 0.81 + off], 0.026, walnut);
      pf.orb(s * 3.34, 1.099, 0.81 + off, 0.071, 0.073, 0.071, red, 'cloth');
    }
    const cym = pf.at(s * 2.06, 1.048, 1.656);
    cym.turned(0, 0, 0, [[0.37, 0], [0.35, 0.022], [0.119, 0.039], [0.063, 0.114], [0.011, 0.124]], '#CD9949', 'metal', 12);
    cym.ring(0, 0.117, 0, 0.051, 0.014); fitCollider(ctx, cym, 'cymbal');
  }
  for (const z of [-3.8, -1.6, 1.8]) tieBeam(st, [-3.8, 4.66, z], [3.8, 4.66, z], 0.86);
  for (let i = 0; i < 15; i++) st.slab(-4.34 + 0.62 * i, 5.038, -0.86, 0.206, 0.201, 7.69 + 0.203 * Math.sin(i), timber);
  for (let i = 0; i < 6; i++) st.slab(0, 5.189, -4.24 + i * 0.281, 8.66, 0.107, 0.269, walnut);
  paintedRail(st, 0, 4.876, 2.1, 8.81, 0.19, 0.283);
  pf.slab(0, 1.39, 0.38, 0.66, 0.083, 0.54, timber); pf.slab(0, 1.66, 0.126, 0.671, 0.46, 0.09, '#F0CA9F', 'paint');
  for (const s of [-1, 1]) for (const d of [-1, 1]) pf.slab(s * 0.274, 1.208, 0.382 + d * 0.208, 0.074, 0.41, 0.072, timber);
  collider(ctx, 0, deckY + 0.44, 0.38, 0.68, 0.88, 0.61, 'stage_chair');
  for (const s of [-1, 1]) fitCollider(ctx, st.cord([[2.11, 0.67 + s * 0.14, -3.38], [2.468, 0.313, -3.14], [3.31, 0.41 - s * 0.26, -3.54]], 0.018, red));
  fitCollider(ctx, vessel(st, 3.55, 0, -2.74, 0.75)); fitCollider(ctx, vessel(st, -3.34, 0, -3.51, 0.97));
  rubble(st, -2.82, 0, -3.34, 6, 14, 0.55, ctx);
  fitCollider(ctx, st.slab(2.46, 0.417, -3.49, 0.84, 0.78, 0.103, timber));
  collider(ctx, 2, 0.22, -3.2, 0.41, 0.44, 0.41);
  st.bake(globals);
}

function loft(court: Scenery, ctx: LevelContext, globals: GlobalShaderUniforms) {
  collider(ctx, 10.4, 2.53, -0.5, 4.8, 0.14, 7.2, 'loft_deck');
  fitCollider(ctx, court.slab(10.42, 1.12, 3.08, 3.7, 2.24, 0.15, walnut), 'loft_stair_back');
  for (const x of [8.12, 12.73]) {
    collider(ctx, x, 1.38, 5.15, 0.19, 2.76, 4.26, 'loft_stringer');
    collider(ctx, x, 3.02, -0.48, 0.13, 0.86, 7.26, 'loft_rail');
    court.rod([x, 3.39, -4], [x, 3.39, 3.07], 0.056, timber);
    for (const z of [-4, -0.52, 3.07]) court.rod([x, 2.6, z], [x, 3.42, z], 0.061, walnut);
  }
  collider(ctx, 10.4, 3, -4.03, 4.8, 0.85, 0.16, 'loft_rail');
  court.rod([8.12, 3.39, -4], [12.73, 3.39, -4], 0.056, timber);
  collider(ctx, 10.6, 1.57, -4.37, 1.5, 3.14, 0.76, 'loft_ladder');
  for (let p = 0; p < 12; p++) court.slab(8.2 + p * 0.4, 2.532, -0.5, 0.39, 0.136, 7.21, timber);
  for (const z of [-3.78, -0.52, 2.91]) {
    court.slab(10.44, 2.35, z, 5.47, 0.24, 0.31, walnut);
    for (const x of [8.32, 12.53]) buildCarvedTibetanColumn(court, ctx, x, 0, z, 2.32, 0.196);
  }
  paintedRail(court, 10.47, 2.32, 3.1, 5.08, 0.285, 0.251);
  for (let i = 0; i < 10; i++) court.slab(10.44, 0.196 + i * 0.26, 6.995 - i * 0.41, 4.532, 0.128, 0.406, '#976B49', 'wood', 0.017);
  for (const x of [8.12, 10.43, 12.73]) court.slab(x, 1.177, 5.18, 0.174, 0.232, 4.956, walnut).rotation.x = 0.565;
  for (const x of [9.94, 11.26]) {
    court.rod([x, 0.015, -4.66], [x, 3.11, -4.05], 0.066, timber);
    for (const r of [2.55, 2.62, 2.69]) court.ring(x, r, -4.15, 0.079, 0.022, gold, 'cloth').rotation.x = Math.PI / 2;
  }
  for (let r = 1; r < 9; r++) court.slab(10.6, 0.32 * r, -4.66 + 0.063 * r, 1.42, 0.104, 0.196, '#A77C54', 'wood', 0.016);
  buildWorldButterLamp(court, globals, 9.54, 2.607, -3.64, 1.18); collider(ctx, 9.54, 2.85, -3.64, 0.48, 0.5, 0.48);
  for (const x of [10.48, 11.49]) {
    court.slab(x, 3.046, -1.8, 0.176, 0.954, 0.309, walnut); court.slab(x, 2.663, -1.8, 0.36, 0.128, 1.16, timber);
  }
  buildWorldButterLamp(court, globals, 11.91, 2.62, -1.75); collider(ctx, 11.91, 2.83, -1.75, 0.41, 0.45, 0.41);
  collider(ctx, 11, 3.33, -1.8, 1.41, 1.46, 1.2, 'loft_drum');
  return drum(court, 11, 3.45, -1.8, 0.541, 0).bake(globals);
}

function wardrobe(court: Scenery, ctx: LevelContext, globals: GlobalShaderUniforms) {
  buildTibetanLowDoor(court, ctx, globals, -7, 0, 0, 'Z', 9, 4.2);
  buildCofferedCeiling(court, -10.46, 4.15, 0, 7.2, 9.8, 4);
  const panelMat = createCelMaterial(globals, { map: loadArtTexture('mural_weathered'), color: '#CFA47C' });
  const panelGeo = new THREE.PlaneGeometry(2.44, 2.62);
  for (const s of [-1, 1]) {
    collider(ctx, -10.5, 2.1, s * 4.6, 7.2, 4.2, 0.8);
    plasterWall(court, -10.5, s * 4.4, s === 1 ? Math.PI : 0, 7.2, 4.26, '#BA946F');
    plasterWall(court, -10.5, s * 4.8, s === -1 ? Math.PI : 0, 7.2, 4.26, '#C9A884');
    tieBeam(court, [-7, 3.92, s * 4.42], [-13.8, 3.92, s * 4.42], 0.68);
    const gal = court.at(-10.51, 0, s * 4.84, s < 0 ? Math.PI : 0);
    paintedRail(gal, 0, 3.94, 0, 7.43, 0.32, 0.43); gal.slab(0, 4.19, 0, 7.58, 0.21, 0.61, walnut);
    for (const x of [-2.92, 0.02, 2.92]) {
      buildCarvedTibetanColumn(gal, ctx, x, 0, 0.44, 3.79, 0.216);
      if (x > 0) tieBeam(gal, [x - 2.94, 3.81, 0.44], [x, 3.81, 0.44], 0.61);
    }
    for (const x of [-1.48, 1.48]) { const pm = new THREE.Mesh(panelGeo, panelMat); pm.position.set(x, 1.93, 0.052); gal.add(pm); }
  }
  tieBeam(court, [-6.89, 3.95, -4.36], [-6.89, 3.95, 4.36], 0.84);
  buildPrayerFlagString(court, globals, [-6.58, 4.04, 4.45], [-6.56, 3.74, -4.18], 14, 0.72);
  for (const [x, z] of [[-9.02, -1.6], [-10.66, 1.5]]) {
    collider(ctx, x, 1.85, z, 0.58, 2.56, 2.5, 'costume_rack');
    court.rod([x, 3.06, z - 1.36], [x, 3.06, z + 1.36], 0.055, timber);
    for (const s of [-1, 1]) {
      court.rod([x, 3.06, z + s * 1.13], [x, 4.18, z + s * 1.13], 0.024, walnut);
      court.rod([x, 2.43, z + s * 0.62], [x, 3.06, z + s * 0.62], 0.024, red);
      brocade(court, x, 1.62, z + 0.62 * s, s > 0 ? red : blue, 0.08).rotation.y = Math.PI / 2;
    }
  }
  fitCollider(ctx, cabinet(court, -8.6, 0, 3.58, Math.PI, 1.87, 0.91, 0.92), 'wardrobe_cabinet');
  buildWorldButterLamp(court, globals, -9.19, 0.927, 3.55);
  fitCollider(ctx, vessel(court, -7.93, 0, -3.27, 1.35), 'wardrobe_jar');
}

interface PatrollingSkeleton {
  actor: ReturnType<typeof buildOperaTroupeMummy>; move: ReturnType<typeof movingBody>;
  pos: THREE.Vector3; waypoints: THREE.Vector3[]; wpIdx: number; kneeling: boolean;
}

export function createAct3OperaStage(globals: GlobalShaderUniforms, registerElevation?: (z: ElevationZone) => void): ActModule {
  let root = new Scenery(), ctx!: LevelContext;
  let encounterStarted = false, ritualComplete = false, beatClock = 0, currentPhase: OperaBeatPhase = 'DrumMove';
  let lastSlowDrumBeat = -1, lastWarnTick = -1, cymbalTriggered = false, drumMutedTimer = 0;
  let guNpc!: ReturnType<typeof buildGuHuaianNPC>, guBody!: AABBCollider;
  const solids: AABBCollider[] = [], pursue = createPursuit(solids, 0.39, -12, -7.86, -3.8, 3.8);
  const propPos = new THREE.Vector3(-11.2, 0, -2.5), _dir = new THREE.Vector3(), wenbaPos = new THREE.Vector3(0, deckY + 0.8, 0.5);
  let moveProp!: ReturnType<typeof movingBody>, skeletons: PatrollingSkeleton[] = [];
  let propRolangs!: ReturnType<typeof buildStandingRolangs>, propActive = false;
  let fakeBufMat!: THREE.ShaderMaterial, trueBufMat!: THREE.ShaderMaterial, buffaloRevealed = false;
  const placedMasks: Record<'left' | 'center' | 'right', string | null> = { left: null, center: null, right: null };
  let hookDisplays: Record<'left' | 'center' | 'right', THREE.Mesh> = {} as never;
  let hangingRobes: Scenery[] = [], tashiSeals: THREE.Mesh[] = [];
  const robeBoxes: AABBCollider[] = [];
  let tashiCount = 0, masksCorrect = false, zhaxiBeats = 0, lastHudKey = '';
  let northGateMesh!: THREE.Group, northGateCol: AABBCollider | undefined, cellarPeekGlow!: THREE.Mesh;
  const beatGlyphEl = document.getElementById('opera-beat-glyph')!, beatLabelEl = document.getElementById('opera-beat-label')!;

  const setBeatHud = (cls: string, txt: string) => {
    const k = cls + txt;
    if (k === lastHudKey) return;
    lastHudKey = k; beatGlyphEl.className = cls; beatLabelEl.textContent = txt;
  };

  return {
    id: 3, name: '第三幕 · 空台傀儡戏', subtitle: '中上层宗堡中庭 · 废弃露天藏戏台',
    build(context: LevelContext) {
      ctx = collectSolids(context, solids); const elevation = registerElevation ?? ctx.addElevationZone;
      root = new Scenery(); ctx.scene.add(root);
      encounterStarted = ritualComplete = cymbalTriggered = propActive = buffaloRevealed = masksCorrect = false;
      beatClock = drumMutedTimer = tashiCount = zhaxiBeats = 0; currentPhase = 'DrumMove';
      lastSlowDrumBeat = lastWarnTick = -1; lastHudKey = ''; skeletons = []; hangingRobes = []; tashiSeals = []; robeBoxes.length = 0;
      propPos.set(-11.2, 0, -2.5); placedMasks.left = placedMasks.center = placedMasks.right = null;

      lightRig(root, globals, [0, 2, 0], 21);
      globals.uKeyLightDir.value.set(-0.69, 0.58, -0.42).normalize();
      globals.uKeyLightColor.value.set('#FFD5A8'); globals.uKeyLightIntensity.value = 0.96;
      globals.uAmbientColor.value.set('#584440'); globals.uShadowTint.value.set(PALETTE.oxidizedIndigo);
      globals.uFogColor.value.set('#44302D'); globals.uFogDensity.value = 0.015; globals.uDaylightMode.value = 0.35;
      setShrineLights(globals, [
        { pos: [0, 2.6, 0.2], color: '#FFCE89', intensity: 1.92 }, { pos: [10.6, 3.8, -1.5], color: '#FFB454', intensity: 1.6 },
        { pos: [-11.5, 2.0, 0], color: '#E8A85A', intensity: 1.7 }, { pos: [2.0, 0.4, -3.2], color: '#FFAE65', intensity: 1.1, radius: 3.7 },
      ]);
      ctx.scene.background = new THREE.Color('#342529');
      buildSkyDome(root, globals, 'sky_twilight', 0.0015);
      ctx.setEnvironmentAudio('OperaCourt'); ctx.setPlayerPosition(0, 0, 11.2, 0);
      ctx.inventory.hasLamp = ctx.inventory.hasDamaru = true;
      if (ctx.inventory.phurbaOwned < 1) ctx.inventory.phurbaOwned = ctx.inventory.phurbaHeld = 2;

      courtWalls(root, ctx, globals);
      northGateMesh = portal(root, ctx, globals, 0, 0, -11.36, 4.2, 3.6, 0, true);
      northGateCol = fitCollider(ctx, northGateMesh, 'opera_north_gate');
      operaStage(root, ctx, globals);
      elevation({ minX: -4.24, maxX: 4.24, minZ: -4.24, maxZ: 2.24, minEntryY: 0.7, getFloorY: () => deckY });
      elevation({ minX: -1.61, maxX: 1.61, minZ: 2.2, maxZ: 4.53, getFloorY: (_x, z) => Math.min(deckY, (4.53 - z) * deckY / 1.8) });

      const robeColors = ['#C4512C', '#2B4E6E', '#9C2420'];
      const slots: { key: 'left' | 'center' | 'right'; x: number; label: string }[] = [
        { key: 'left', x: -2.1, label: '左悬梁挂钩' }, { key: 'center', x: 0, label: '中悬梁挂钩' }, { key: 'right', x: 2.1, label: '右悬梁挂钩' },
      ];
      slots.forEach((slot, idx) => {
        const robe = brocade(root, slot.x, 2.75, -1.6, robeColors[idx]).bake(globals, false);
        root.rod([slot.x, 3.53, -1.6], [slot.x, 4.72, -1.6], 0.024, '#AA875A');
        root.ring(slot.x, 3.77, -1.58, 0.14, 0.022, gold);
        hangingRobes.push(robe); robeBoxes.push(collider(ctx, slot.x, 2.7, -1.6, 1.69, 2.2, 1.06, 'hanging_robe'));
        const disp = new THREE.Mesh(new THREE.PlaneGeometry(0.82, 0.92),
          createIllustratedSpriteMaterial(globals, loadArtTexture('mask_deer'), { warmBoost: 0.4, goldRim: 0.85 }));
        disp.position.set(0, 1.13, 0.18); disp.visible = false; robe.add(disp); hookDisplays[slot.key] = disp;
        const tm = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.78), createTalismanMaterial(globals, loadArtTexture('tal_strip')));
        tm.position.set(0, 0, 0.314); tm.visible = false; robe.add(tm); tashiSeals.push(tm);
        ctx.addInteractable({
          id: `act3_hook_${slot.key}`, mesh: robe, label: slot.label, range: 3.4, enabled: true,
          getPrompt: () => {
            if (masksCorrect) return (!tm.visible && ctx.inventory.tashiSeals > 0) ? `按 E 为戏服拍附《扎西》送灵麻布符 (${tashiCount}/3)` : null;
            if (placedMasks[slot.key]) return `${slot.label}（已挂：${placedMasks[slot.key]}）· 按 E 取下重排`;
            const vals = Object.values(placedMasks);
            const next = ctx.inventory.hasDeerMask && !vals.includes('神鹿面具') ? '神鹿面具'
              : ctx.inventory.hasBuffaloMask && !vals.includes('水牛面具') ? '水牛面具'
              : ctx.inventory.hasRedMask && !vals.includes('红面护法') ? '红面护法' : null;
            return next ? `按 E 悬梁挂上【${next}】至${slot.label}` : `${slot.label}（尚无可用正戏面具——前往东阁楼/西衣库/戏台地窖寻回）`;
          },
          onInteract: () => {
            if (masksCorrect) {
              if (!tm.visible && ctx.inventory.tashiSeals > 0) {
                ctx.inventory.tashiSeals--; tm.visible = true; tashiCount++; ctx.playSound('talisman_ward_hit', 1.0);
              }
              return;
            }
            if (placedMasks[slot.key]) { placedMasks[slot.key] = null; disp.visible = false; ctx.playSound('pickup'); return; }
            const vals = Object.values(placedMasks);
            const next: [string, ArtAssetKey] | null =
              ctx.inventory.hasDeerMask && !vals.includes('神鹿面具') ? ['神鹿面具', 'mask_deer'] :
              ctx.inventory.hasBuffaloMask && !vals.includes('水牛面具') ? ['水牛面具', 'mask_buffalo'] :
              ctx.inventory.hasRedMask && !vals.includes('红面护法') ? ['红面护法', 'mask_red'] : null;
            if (!next) return;
            placedMasks[slot.key] = next[0]; (disp.material as THREE.ShaderMaterial).uniforms.uMap.value = loadArtTexture(next[1]);
            disp.visible = true; ctx.playSound('pickup');
            if (!tm.visible && ctx.inventory.tashiSeals > 0) {
              ctx.inventory.tashiSeals--; tm.visible = true; tashiCount++; ctx.playSound('talisman_ward_hit', 0.8);
            }
            if (placedMasks.left && placedMasks.center && placedMasks.right) {
              if (placedMasks.left === '神鹿面具' && placedMasks.center === '水牛面具' && placedMasks.right === '红面护法') {
                masksCorrect = true; ctx.playSound('mantra_activate', 1.0);
                for (const sk of skeletons) sk.kneeling = true;
                ctx.setObjective('三面具按「左白鹿、中青牛、右赤面」归位！站定戏台中央、按 M 戴上【温巴蓝面具】，按 R / 右键 平稳三击【达玛鲁】煞戏送灵！');
              } else {
                ctx.playSound('wrong_screech', 1.0); ctx.physiology.bloodOxygen = Math.max(12, ctx.physiology.bloodOxygen - 20);
                ctx.addScreenShake(0.26); ctx.sayLine('VO_LIN_ENV_WRONG_ORDER');
                (['left', 'center', 'right'] as const).forEach(k => { placedMasks[k] = null; hookDisplays[k].visible = false; });
              }
            }
          },
        });
      });

      guNpc = buildGuHuaianNPC(globals, false); guNpc.group.position.set(0, deckY, 0.72);
      guBody = collider(ctx, 0, deckY + 0.975, 0.72, 0.85, 1.95, 0.75, 'opera_gu'); root.add(guNpc.group);

      for (const wps of patrolRoutes) {
        const actor = buildOperaTroupeMummy(globals, 'skull', false, root);
        actor.group.position.copy(wps[0]);
        skeletons.push({ actor, move: movingBody(context, actor.group, 0.46, 1.91, 'patrol'), pos: wps[0].clone(), waypoints: wps, wpIdx: 1, kneeling: false });
      }

      const loftDrum = loft(root, ctx, globals);
      elevation({ minX: 8, maxX: 12.8, minZ: -4.1, maxZ: 3.1, minEntryY: 2, getFloorY: () => 2.6 });
      elevation({ minX: 8.12, maxX: 12.73, minZ: 3.1, maxZ: 7.66, getFloorY: (_x, z) => Math.min(2.6, (7.66 - z) * 2.6 / 4.1) });

      const deerMask = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.68),
        createIllustratedSpriteMaterial(globals, loadArtTexture('mask_deer'), { warmBoost: 0.4, goldRim: 0.9 }));
      deerMask.position.set(10.65, 3.15, -1.1); deerMask.rotation.y = -Math.PI / 5; root.add(deerMask);
      ctx.addInteractable({
        id: 'act3_east_drum', mesh: loftDrum, label: '东阁楼断臂藏戏鼓', range: 3.2, enabled: true,
        getPrompt: () => ctx.inventory.hasDeerMask ? (drumMutedTimer > 0 ? '断臂鼓已被金刚橛钉停静默中' : null)
          : drumMutedTimer <= 0 ? '按 E 用【青铜金刚橛】钉停断臂鼓（全场静默 15 秒并解锁神鹿面具！）'
          : '按 E 取走卡在鼓架木榫内的【神鹿面具】！',
        onInteract: () => {
          if (ctx.inventory.hasDeerMask) return;
          if (drumMutedTimer <= 0) { drumMutedTimer = 15.0; ctx.playSound('phurba_pin', 1.0); ctx.sayLine('VO_LIN_ACT3_05'); }
          else { ctx.inventory.hasDeerMask = true; deerMask.visible = false; ctx.removeInteractable('act3_east_drum'); ctx.playSound('pickup'); ctx.sayLine('VO_GHA_ACT3_07'); }
        },
      });

      wardrobe(root, ctx, globals);
      const tashiBundle = new THREE.Mesh(new THREE.PlaneGeometry(0.58, 0.78), createTalismanMaterial(globals, loadArtTexture('tal_strip')));
      tashiBundle.position.set(-8.6, 1.1, 3.6); tashiBundle.rotation.x = -Math.PI / 3; root.add(tashiBundle);
      ctx.addInteractable({
        id: 'act3_tashi_seals', mesh: tashiBundle, label: '收集【《扎西》送灵麻布符 ×3】（贴附戏服煞戏）', range: 3.0, enabled: true,
        onInteract: () => { ctx.inventory.tashiSeals = 3; tashiBundle.visible = false; ctx.removeInteractable('act3_tashi_seals'); ctx.playSound('pickup'); },
      });

      fitCollider(ctx, cabinet(root, -13.12, 0, 0, Math.PI / 2, 6.2, 1.1, 1), 'mask_cabinet');
      collider(ctx, -12.46, 1.45, 0, 0.36, 0.94, 6.2, 'mask_rail');
      root.rod([-12.44, 1.86, -3.1], [-12.44, 1.86, 3.1], 0.047, timber);
      for (const z of [-3, 3]) root.rod([-12.44, 0, z], [-12.44, 1.91, z], 0.077, walnut);
      fakeBufMat = createIllustratedSpriteMaterial(globals, loadArtTexture('mask_buffalo'), { warmBoost: 0.42, goldRim: 0.9 });
      trueBufMat = createIllustratedSpriteMaterial(globals, loadArtTexture('mask_buffalo'), { warmBoost: 0.42, goldRim: 0.9 });
      const bufGeo = new THREE.PlaneGeometry(0.68, 0.72);
      const wakeProp = () => {
        if (propActive) return;
        const pl = ctx.getPlayerPosition();
        if (pl.distanceTo(propPos) < 1.1) propPos.set(-8.2, 0, 1.5);
        propActive = propRolangs.group.visible = true; moveProp(propPos); pursue.face(propRolangs.group, pl, 1.55, 2.12);
      };
      for (let i = 0; i < 5; i++) {
        const mm = new THREE.Mesh(bufGeo, i === 3 ? trueBufMat : fakeBufMat);
        mm.position.set(-12.3, 1.38, -2.2 + i * 1.1); mm.rotation.y = Math.PI / 2; root.add(mm);
        ctx.addInteractable({
          id: `act3_buffalo_${i}`, mesh: mm, label: `水牛面具（左数第 ${i + 1} 张）`, range: 2.8, enabled: true,
          getPrompt: () => ctx.inventory.hasBuffaloMask ? null
            : buffaloRevealed ? `按 E 拿起水牛面具 #${i + 1}${i === 3 ? '（松石镇水波纹真品！）' : '（渗血朱砂赝品）'}`
            : `水牛面具 #${i + 1}（五张完全一致——压低血氧至临界并按 R 敲达玛鲁辨真！）`,
          onInteract: () => {
            if (ctx.inventory.hasBuffaloMask) return;
            if (i === 3) {
              ctx.inventory.hasBuffaloMask = true; mm.visible = false;
              for (let k = 0; k < 5; k++) ctx.removeInteractable(`act3_buffalo_${k}`);
              ctx.playSound('pickup'); ctx.playSound('rolangs_rise', 1.0); wakeProp();
              ctx.saySequence(['VO_GHA_ACT3_08', 'VO_LIN_ACT3_07'], 0.6);
              ctx.setObjective('真品【水牛面具】到手！戏服起尸苏醒，立刻按 C 弯腰冲回 1.15m 矮门！');
            } else {
              ctx.physiology.bloodOxygen = Math.max(12, ctx.physiology.bloodOxygen - 16);
              ctx.playSound('talisman_corrupt_whisper', 1.0); ctx.addScreenShake(0.2); ctx.sayLine('VO_LIN_ENV_FAKE_MASK');
            }
          },
        });
      }
      propRolangs = buildStandingRolangs(globals); propRolangs.group.position.copy(propPos); propRolangs.group.visible = false;
      root.add(propRolangs.group); moveProp = movingBody(context, propRolangs.group, 0.35, 2.05, 'wardrobe_rolangs');

      cellarPeekGlow = new THREE.Mesh(new THREE.PlaneGeometry(4.5, 0.35),
        new THREE.MeshBasicMaterial({ color: 0xc83226, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false }));
      cellarPeekGlow.rotation.x = Math.PI / 2; cellarPeekGlow.position.set(0, 0.85, -1.0); root.add(cellarPeekGlow);

      const redMask = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.66),
        createIllustratedSpriteMaterial(globals, loadArtTexture('mask_red'), { warmBoost: 0.4, goldRim: 0.9 }));
      redMask.position.set(2.5, 0.35, -3.2); root.add(redMask);
      buildWorldButterLamp(root, globals, 2.0, 0.02, -3.2);
      ctx.addInteractable({
        id: 'act3_red_mask', mesh: redMask, label: '小心解开戏台地窖红绳，取走【红面护法面具】', range: 3.0, enabled: true,
        onInteract: () => {
          if (ctx.inventory.hasRedMask) return;
          ctx.inventory.hasRedMask = true; redMask.visible = false; ctx.removeInteractable('act3_red_mask');
          ctx.playSound('pickup'); ctx.sayLine('VO_LIN_ACT3_08');
        },
      });

      ctx.registerDamaruListener((origin) => {
        if (origin.x < -7.0 && ctx.physiology.bloodOxygen <= 48 && !buffaloRevealed) {
          buffaloRevealed = true; trueBufMat.uniforms.uBuffaloEffect.value = 1.0; fakeBufMat.uniforms.uBuffaloEffect.value = -1.0;
          wakeProp(); ctx.playSound('rolangs_rise', 0.9); ctx.sayLine('VO_LIN_ACT3_06'); return;
        }
        if (masksCorrect && !ritualComplete && Math.hypot(origin.x, origin.z + 0.5) < 4.5) {
          if (!ctx.inventory.wearingMask) { ctx.setObjective('必须先按 M 戴上【温巴蓝面具】，再敲响三声【达玛鲁】完成《扎西》煞戏送灵！'); return; }
          const idx = zhaxiBeats++;
          if (hangingRobes[idx]) hangingRobes[idx].visible = false;
          if (robeBoxes[idx]) robeBoxes[idx].enabled = false;
          if (tashiSeals[idx]) tashiSeals[idx].visible = false;
          ctx.playSound('mantra_activate', 0.9);
          if (zhaxiBeats === 1) { ctx.sayLine('VO_LIN_ACT3_09'); ctx.setObjective('第一鼓：白鹿引魂（继续按 R 敲响第二鼓！）'); }
          else if (zhaxiBeats === 2) ctx.setObjective('第二鼓：青牛渡厄（继续按 R 敲响第三鼓终局煞戏！）');
          else {
            ritualComplete = true; beatGlyphEl.classList.add('hidden');
            ctx.playSound('kangling', 1.0); ctx.sayLine('VO_GHA_ACT3_09');
            ctx.setObjective('三鼓煞戏礼成，北侧铁栅已升起！前往北门拉动吊桥绞盘并推门迈向【第四幕·白昼红影】');
          }
        }
      });

      const winch = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 1.1, 10),
        createCelMaterial(globals, { color: PALETTE.butterGold, emissiveColor: PALETTE.gugeCinnabar, emissiveIntensity: 0.45, preserveColorInThangka: 1.0 }));
      winch.position.set(1.5, 1.0, -13.2); root.add(winch);
      ctx.addInteractable({
        id: 'act3_north_exit', mesh: winch, label: '拉下吊桥绞盘，推开厚木门迈入第四幕【白昼绝壁】', range: 3.6, enabled: true,
        onInteract: () => { if (!ritualComplete) return; ctx.playSound('collapse', 0.7); ctx.transitionToAct(4, true); },
      });
      ctx.saySequence(['VO_GHA_ACT3_01', 'VO_LIN_ACT3_01', 'VO_GHA_ACT3_02', 'VO_LIN_ACT3_02', 'VO_GHA_ACT3_04'], 0.35);
      ctx.setObjective('走近暮色戏台与顾怀安对峙……');
      root.bake(globals);
    },

    update(dt: number, _e: number, stepped12: number, stepped10: number) {
      const p = ctx.getPlayerPosition();
      if (!encounterStarted && p.z < 7.8) {
        encounterStarted = true; ctx.playSound('opera_cymbal', 1.0); ctx.addScreenShake(0.28);
        guNpc.group.visible = guBody.enabled = false;
        const glowMask = new THREE.Mesh(new THREE.PlaneGeometry(0.72, 0.8),
          createIllustratedSpriteMaterial(globals, loadArtTexture('mask_wenba'), { unlit: true, goldRim: 1.0 }));
        glowMask.position.copy(wenbaPos); root.add(glowMask);
        ctx.addInteractable({
          id: 'act3_wenba_pickup_live', mesh: glowMask, getWorldPos: () => wenbaPos,
          label: '拾取戏台木椅上的【温巴蓝面具】与《藏戏班主遗书》', range: 3.4, enabled: true,
          onInteract: () => {
            ctx.inventory.hasWenbaMask = true; glowMask.visible = false; ctx.removeInteractable('act3_wenba_pickup_live');
            ctx.playSound('pickup'); ctx.unlockNote('NOTE_OPERA_WILL'); ctx.showNote('NOTE_OPERA_WILL');
            ctx.saySequence(['VO_LIN_ACT3_04', 'VO_GHA_ACT3_06'], 0.5);
            ctx.setObjective('按 M 佩戴【温巴蓝面具】，听鼓潜行、听钹立定！集齐三面具：东阁楼神鹿、西道具库水牛(左4)、戏台下地窖红面');
          },
        });
        beatGlyphEl.classList.remove('hidden'); ctx.sayLine('VO_LIN_ACT3_03');
      }
      if (ritualComplete && northGateCol && northGateCol.minY < 3.6)
        liftGate(northGateMesh, northGateCol, Math.min(3.6, northGateCol.minY + dt * 1.8));
      if (masksCorrect && !ritualComplete) {
        hangingRobes.forEach((r, i) => {
          r.rotation.y = Math.sin(stepped12 * 5 + i) * 0.45;
          r.position.y = 2.75 + Math.sin(stepped12 * 6 + i * 2) * 0.18;
        });
      }
      if (encounterStarted && !ritualComplete && !masksCorrect) {
        if (drumMutedTimer > 0) {
          drumMutedTimer = Math.max(0, drumMutedTimer - dt); currentPhase = 'Muted';
          setBeatHud('opera-beat-glyph muted', `鼓停静默 · ${Math.ceil(drumMutedTimer)}s`);
          ctx.setOperaBeatAudio('Muted');
        } else {
          beatClock = (beatClock + dt) % 12.0;
          if (beatClock < 8.0) {
            currentPhase = 'DrumMove'; cymbalTriggered = false; setBeatHud('opera-beat-glyph', '鼓动 · 戴面具行步');
            const s = Math.floor(beatClock / 1.5); if (s !== lastSlowDrumBeat) { lastSlowDrumBeat = s; ctx.playSound('opera_drum', 0.85); }
          } else if (beatClock < 9.5) {
            currentPhase = 'Warn'; setBeatHud('opera-beat-glyph warn', '急鼓预警 · 准备定格！');
            const w = Math.floor((beatClock - 8.0) / 0.25); if (w !== lastWarnTick) { lastWarnTick = w; ctx.playSound('opera_drum_fast', 0.9); }
          } else {
            currentPhase = 'CymbalFreeze'; setBeatHud('opera-beat-glyph freeze', '哐——！绝对静止定格！');
            if (!cymbalTriggered) { cymbalTriggered = true; ctx.playSound('opera_cymbal', 1.0); ctx.addScreenShake(0.14); }
          }
          ctx.setOperaBeatAudio(currentPhase);
        }
        const inCellar = p.y < 0.2 && Math.abs(p.x) < 4.0 && p.z > -4.2 && p.z < 1.8;
        const inOpen = !inCellar && p.x >= -7.2 && p.y < 2.2;
        (cellarPeekGlow.material as THREE.MeshBasicMaterial).opacity = currentPhase === 'CymbalFreeze' && inCellar ? 0.72 : 0;
        if (currentPhase === 'CymbalFreeze') {
          if (inCellar && (ctx.isPlayerMoving() || ctx.inventory.lampLit))
            ctx.physiology.avidyaThreat = Math.min(100, ctx.physiology.avidyaThreat + dt * 48);
          else if (inOpen) {
            if (ctx.inventory.wearingMask && (ctx.isPlayerMoving() || ctx.getPlayerTurnSpeed() > 1.8)) {
              ctx.physiology.avidyaThreat = Math.min(100, ctx.physiology.avidyaThreat + dt * 65);
              if (ctx.physiology.avidyaThreat > 95) ctx.triggerSungwaOrDie('铜钹炸响瞬间移动或转镜，被戏班干尸识破活人身份！——钹响 2.5 秒内务必彻底静止。');
            } else if (!ctx.inventory.wearingMask) {
              ctx.physiology.avidyaThreat = Math.min(100, ctx.physiology.avidyaThreat + dt * 52);
              if (ctx.physiology.avidyaThreat > 96) ctx.triggerSungwaOrDie('未戴【温巴蓝面具】暴露在铜钹凝视之下！——请按 M 戴上面具伪装，或在盲区摘面换气。');
            }
          }
        }
        for (const sk of skeletons) {
          if (sk.kneeling) { sk.actor.group.scale.y = 0.65; sk.actor.group.lookAt(0, sk.actor.group.position.y, -1); continue; }
          if (currentPhase === 'CymbalFreeze') { sk.actor.headPivot.lookAt(p.x, p.y + 1.5, p.z); continue; }
          _dir.subVectors(sk.waypoints[sk.wpIdx], sk.pos);
          const dist = _dir.length();
          if (dist < 0.001) sk.wpIdx = (sk.wpIdx + 1) % sk.waypoints.length;
          else {
            _dir.divideScalar(dist);
            sk.pos.addScaledVector(_dir, Math.min(dist, (currentPhase === 'Muted' ? 0.6 : 1.55) * dt));
            sk.move(sk.pos);
            sk.actor.group.position.y = Math.abs(Math.sin(stepped10 * 5.0)) * 0.06;
            sk.actor.group.rotation.y = Math.atan2(_dir.x, _dir.z);
          }
          const dp = Math.hypot(p.x - sk.pos.x, p.z - sk.pos.z);
          if (inOpen && dp < (ctx.inventory.wearingMask ? 1.45 : 3.6) && currentPhase !== 'Muted') {
            ctx.physiology.avidyaThreat = Math.min(100, ctx.physiology.avidyaThreat + dt * 42);
            if (dp < 1.05 && !ctx.inventory.wearingMask) ctx.triggerSungwaOrDie('赤面直撞巡逻骷髅干尸！——在庭院请按 M 戴上温巴蓝面具保持距离。');
          }
        }
      }
      if (propActive && p.x < -7.1) {
        const d = Math.hypot(p.x - propPos.x, p.z - propPos.z);
        if (d > 0.5) {
          pursue.advance(propPos, p, 1.9 * dt); moveProp(propPos);
          propRolangs.group.position.y = Math.abs(Math.sin(stepped10 * 6)) * 0.07;
          pursue.face(propRolangs.group, p, 1.55, 2.12);
          if (d < 1.05 && ctx.triggerSungwaOrDie('被道具库戏服起尸抓住！——拿到左数第4张真水牛面具后立刻按 C 弯腰冲出 1.15m 矮门！')) {
            propPos.set(-11.2, 0, -3.5); moveProp(propPos); pursue.face(propRolangs.group, p, 1.55, 2.12);
          }
        }
      }
    },
    dispose() { beatGlyphEl.classList.add('hidden'); releaseLevel(root); },
  };
}
