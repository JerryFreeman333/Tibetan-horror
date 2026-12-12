import * as THREE from 'three'; import { ActModule, LevelContext } from '../data/types'; import { GlobalShaderUniforms } from '../shaders/celMaterial'; import { PALETTE } from '../data/palette';
import { buildPrayerFlagString, buildSkyDome, configureAct, interact } from './levelUtils'; import { Point, Scenery, buildCanyon, collider, driftingParticles, fbm, fieldRecorder, fitCollider, gold, mesa, paving,
  randomAt, releaseLevel, rubble, surface, tau, timber, walnut, place } from './sceneArchitecture';
function campShelter(camp: Scenery, ctx: LevelContext) {
  place(collider, ctx, [-4.6,.92,1.5,.32,1.84,4.03], [-2.5,1.53,-.49,4.2,3.06,.12], [-.38,1.79,1.5,.36,.32,4.52], [-2.8,.4,.8,1.5,.8,.9, 'camp_table']);
  const tent = camp.at(-2.5,0,1.5), cloth = '#7C8583', piping = '#444849';
  for (const s of [-1,1]) {
    collider(ctx,-2.5 + s * 1.56,.93,3.51,1.16,1.86,.21, 'tent_flap');
    tent.part(surface(8,5, (a, u) => { const w = Math.sin(a * 24 + u * 6) * Math.sin(u * Math.PI); return [s * (2.26 * a + .026 * w),3.06 - 1.37 * a - .16 * Math.sin(a * Math.PI) + .042 * w, (u - .5) * 4.52];
    }), cloth, 'cloth');
    if (s < 0) {
      tent.part(surface(6,4, (a, u) => [-2.08 + .04 * u + Math.sin(19 * a + u) * .045,1.82 * u, a * 3.98 - 1.99]), PALETTE.modernSlate, 'cloth');
    } else { tent.rod([2.059,1.78,-1.98], [2.059,1.78,1.98],.122, cloth, 'cloth'); for (const z of [-1.85,-.54,.54,1.85]) tent.ring(2.059,1.78, z,.125,.022, piping, 'cloth'); }
    tent.part(surface(5,5, (a, u) => { const side = 2.06 - (.88 + u * .84 - .38 * Math.sin(Math.PI * u)) * a; return [s * side, u * (1.775 + 1.08 * a),2.006 + Math.sin(a * 16 + u * 3) * .073];
    }), '#90938A', 'cloth'); tent.rod([s * 2.26,1.69,2.26], [0,3.06,2.26],.041, piping); tent.rod([s * 2.08,0,1.98], [s * 2.08,1.81,1.98],.04, piping);
    for (const z of [-1.94,0,1.94]) {
      if (s > 0 && z === 0) continue; const peg: Point = [3.46 * s,.075, z * 1.33]; place(collider, ctx, [-2.5 + s * 2.46,.94,1.5 + z * 1.08,.7,1.87, Math.abs(z) * .17 + .06],
        [-2.5 + s * 3.14,.45,1.5 + z * 1.245,.83,.91, Math.abs(z) * .17 + .07]);
      tent.cord([[s * 2.14,1.737, z], [s * 2.72,.9, z * 1.16], peg],.015, '#D9B87B'); tent.rod([peg[0],0, peg[2]], [peg[0] + s * .046,.28, peg[2]],.031, walnut);
      tent.cord([[0,3.082, z], [1.12 * s,2.23, z], [2.25 * s,1.72, z]],.022, piping); }
  }
  tent.part(surface(6,4, (a, u) => [(a - .5) * 4.16, u * (3.055 - 2.54 * Math.abs(a - .5)),-1.99]), '#525C63', 'cloth'); tent.rod([0,3.04,-2.34], [0,3.04,2.34],.051, piping); tent.slab(-.3,.753,-.7,1.5,.09,.9, timber, 'wood',.024);
  for (const s of [-1,1]) for (const d of [-1,1]) tent.rod([-.3 + s * .59,0,-.7 + d * .39], [-.3 - s * .59,.74,-.7 + d * .39],.027, '#77726C', 'metal');
  const tripod = camp.at(3.63,0,3.26,-.38);
  for (let i = 0; i < 3; i++) {
    const leg = tripod.at(0,0,0, i * tau / 3); leg.rod([0,0,.689], [0,1.5,.1],.026, '#423A34', 'metal'); leg.rod([0,.46,.504], [0,1.45,.113],.044, gold, 'metal'); leg.ring(0,.46,.504,.049,.014, '#363233').rotation.x = 1.16; }
  const enamel = '#C99433', iron = '#323538', handleTop = 1.629 + Math.fround(.389/2); tripod.turned(0,1.44,0,[[.16,0],[.16,.038],[.112,.055],[.138,.08],[.138,.11],[0,.11]],iron,'metal',8);
  for (const side of [-1,1]) { tripod.slabs([side*.124,1.64,0,.061,.213,.128, enamel, 'metal'], [side*.124,1.77,0,.028,.079,.047, iron, 'metal']); tripod.rod([side*.068,1.655,0],[side*.176,1.655,0],.042,gold,'metal'); }
  tripod.slab(0,handleTop-Math.fround(.015),0,.284,.03,.048,enamel,'metal'); tripod.rod([0,1.655,-.151],[0,1.655,.137],.057,iron,'metal',.081,8); tripod.rod([0,1.655,-.07],[0,1.655,.057],.081,enamel,'metal',.081,8);
  tripod.part(new THREE.CircleGeometry(.069,10),'#294957','metal',0,1.655,.138); tripod.ring(0,1.655,.146,.073,.008,'#ADB2B0'); fitCollider(ctx, tripod, 'tripod');
  for (const [x, z, sz] of [[2.6,4.2,1], [-3.9,2.65,.75], [3.54,4.46,.52]]) {
    const c = camp.at(x,0, z); c.scale.setScalar(sz); c.slabs([0,.375,0,1.1,.754,.9, '#776853', 'metal',.054], [0,.72,0,1.121,.16,.93, '#978365', 'metal',.027]);
    for (const s of [-1,1]) { c.slabs([s * .37,.446,0,.076,.734,.952, '#45484B', 'metal'], [s * .37,.626,.495,.116,.172,.05, '#BEA584', 'metal',.02]); }
    c.cord([[-.16,.526,.46], [-.14,.414,.54], [.14,.414,.54], [.16,.526,.46]],.021, '#363840'); fitCollider(ctx, c, 'camp_crate'); }
  for (let i = 0; i < 4; i++) camp.ring(2.41,.032 + i * .021,3.28,.31,.019, '#393739', 'plain').rotation.x = Math.PI / 2; }
function snowRidge(camp: Scenery, ctx: LevelContext, globals: GlobalShaderUniforms) {
  const rim = (a: number) => 1.58 + .36 * Math.cos(a * 2) + .14 * Math.sin(7 * a) + .27 * fbm(Math.cos(a) * 7,0, Math.sin(a) * 7);
  const snow = (x: number, z: number) => { const d = Math.max(0, Math.abs(x) - 4.42); return d === 0 ? 0 : Math.min(.66,.033 * d * d) * Math.max(0, fbm(x * .32,0, z * .49) + .17); };
  ctx.addElevationZone({ minX: -8, maxX: 8, minZ: -12, maxZ: 12, getFloorY: snow });
  paving(camp,0,0,27,31, '#D4D4DA', { opening: { center: -8.5, radius: 1.64, edge: rim }, snow, contacts: [[-2.5,1.5,3.95,3.91], [2.6,4.2,1.1,.91], [3.54,4.46,.59,.48]], }); const pit = camp.at(0,0,-8.5);
  pit.part(surface(48,8, (a, u) => { const ang = a * tau, drop = (1 - u) * 11; const r = rim(ang) + Math.min(drop,1) * (.59 + .58 * fbm(Math.cos(ang) * 4, drop, Math.sin(ang) * 4));
    return [Math.cos(ang) * r,.012 - drop, Math.sin(ang) * r];
  }), '#554C44', 'rock'); pit.part(new THREE.CircleGeometry(3.6,16), '#15141C', 'plain',0,-10,0).rotation.x = -Math.PI / 2;
  for (let i = 0; i < 24; i++) {
    const ang = tau * i / 24, r = rim(ang) + .15; const sz = Math.sin(ang) > .82 || i === 1 ? .16 : .15 + .34 * randomAt(i); const st = pit.rock(r * Math.cos(ang),.01, r * Math.sin(ang), sz, sz * .6, sz * .72, i, '#8E8275');
    if (sz > .29) fitCollider(ctx, st, 'rim_stone'); }
  fitCollider(ctx, pit.rod([2.05,0,.73], [2.21,1.08,.82],.103, timber), 'pit_anchor'); collider(ctx,1.84,.54,-7.8,.65,.92,.4); pit.cord([[2.2,.81,.82], [1.62,.28,.54], [1.26,.073,.45], [.99,-2.3,.34], [.74,-9,.18]],.036, '#BD7F39');
  for (const s of [-1,1]) {
    buildCanyon(camp, s * 12.95,0,38,-4,19, -s, s + 9,1.91, '#91837B'); for (let i = 0; i < 6; i++) mesa(camp, (i - 2.5) * 5.8,-5, s * (20.5 + randomAt(i) * 7),6.2 + randomAt(i + 5) * 3,10 + randomAt(i + s * 5) * 14, i);
    for (let i = 0; i < 9; i++) {
      const z = i * 2.95 - 12; camp.rock(s * 10.96,.023, z,2.11,1.54 + randomAt(i),2.39, i, '#958C89',1); camp.orb(s * 9.86,0, z,2.2,.46 + randomAt(i) * .5,2.42, '#E3E4E9', 'snow'); rubble(camp, s * 8.68,0, z,6, i,1, ctx); }
  }
  for (const [st, en, n] of [ [[-4,3.4,-5.5], [4,3.31,-5.5],13], [[-3,3.18,-9], [3.5,3.49,-7.2],11], [[-6.52,4.98,1.64], [3.84,4.22,.6],17],
  ] as [Point, Point, number][]) { for (const top of [st, en]) fitCollider(ctx, camp.rod([top[0] - .27,0, top[2]], top,.069, timber, 'wood',.046), 'flag_pole'); buildPrayerFlagString(camp, globals, st, en, n,2.32); }
  return pit.bake(globals); }
export function createAct0Prologue(globals: GlobalShaderUniforms): ActModule {
  let root = new Scenery(), ctx!: LevelContext, snowPoints: THREE.Points | null = null; let lastSnowTick = 0, gotTape1 = false, gotOxyAndTape4 = false, falling = false, fallTimer = 0;
  const fallFrom = new THREE.Vector3(), pitPos = new THREE.Vector3(0,.04,-8.5);
  return {
    id: 0, name: '序幕 · 暴雪无人营', subtitle: '海拔四千二百米 · 象萨遗址外围科考营地',
    build(context: LevelContext) {
      ctx = context; gotTape1 = gotOxyAndTape4 = falling = false; fallTimer = 0; lastSnowTick = -1; root = configureAct(ctx,globals,'SnowCamp',10,[[0,0,0],19,[.35,.65,-.7],'#E2E8F0',1.05],
        ['#5C6675','#444C59',.032,.45,'#3A424E'],[{ pos: [-2.5,1.8,1.2], color: '#FFCA70', intensity: 1.4 }]);
      buildSkyDome(root, globals, 'sky_twilight',.002).material.uniforms.uTint.value.set('#8AADC7'); const pit = snowRidge(root, ctx, globals); campShelter(root, ctx);
      for (const s of [-1,1]) { place(collider, ctx, [s * 8.1,3,0,.92,6,24.6], [0,3, s * 11.91,17,6,.82]); }
      const pitRim = collider(ctx,0,.33,-8.5,4.42,.86,3.08, 'fissure'); const tape1 = fieldRecorder(root, globals,2.6,.86,4.2);
      interact(ctx, 'pro_tape1', tape1, '拾取【科考录音笔 01】',3.0, {
        onInteract: () => { if (gotTape1) return;
          gotTape1 = true; tape1.visible = false; ctx.removeInteractable('pro_tape1'); ctx.playSound('pickup'); ctx.unlockNote('NOTE_TAPE_01'); ctx.saySequence(['VO_LIN_PRO_02', 'VO_GHA_TAPE_01'],.4);
          ctx.setObjective('检查半埋在雪中的主帐篷，寻找便携氧气瓶与顾怀安留下的线索'); },
      });
      const oxyMesh = root.at(-2.5,1.06,.8,.28); oxyMesh.turned(0,0,0,[[0,-.26],[.11,-.26],[.12,-.237],[.12,.2],[.113,.24],[.087,.276],[.045,.301],[.045,.328]],'#626F60','metal',12);
      for (const band of [-.15,.13]) { oxyMesh.turned(0,band,0,[[.124,-.025],[.124,.025]],'#292E2D','cloth',12); oxyMesh.slab(.024,band,.122,.052,.037,.012,'#817968','metal'); }
      oxyMesh.turned(0,.301,0,[[.062,0],[.062,.031],[.034,.044],[.034,.12]],gold); oxyMesh.rod([-.094,.364,0],[.127,.364,0],.034,gold,'metal'); const dial = oxyMesh.at(-.06,.386,.044); dial.rotation.x = -.4;
      dial.part(new THREE.CircleGeometry(.057,12),'#F9ECD3','plain'); dial.ring(0,0,.004,.059,.007); dial.slab(.013,.015,.003,.005,.05,.004,'#291C19','plain').rotation.z = -.7;
      oxyMesh.ring(.127,.364,0,.063,.012,'#78352B').rotation.y = Math.PI/2;
      for (let index=0; index<8; index++) {
        const valve = oxyMesh.at(.127,.364,0); valve.rotation.x = index*tau/8; valve.slab(0,.065,0,.022,.013,.023,'#873D30','metal'); if (index%2 === 0) valve.slab(0,.031,0,.012,.062,.012,gold,'metal'); }
      oxyMesh.bake(globals,false); const tape4 = fieldRecorder(root, globals,-3,.86,.9);
      interact(ctx, 'pro_tent_gear', oxyMesh, '拾取【便携氧气瓶】并播放【录音笔 04】',3.4, {
        onInteract: () => { if (gotOxyAndTape4) return;
          gotOxyAndTape4 = true; pitRim.enabled = false; oxyMesh.visible = tape4.visible = false; ctx.removeInteractable('pro_tent_gear'); ctx.inventory.oxygenPressure = 100; ctx.inventory.oxygenCharges = 6;
          ctx.playSound('pickup'); ctx.playSound('kangling',.45); ctx.unlockNote('NOTE_TAPE_04'); ctx.saySequence(['VO_LIN_PRO_03', 'VO_GHA_TAPE_04', 'VO_LIN_PRO_04'],.4); ctx.setObjective('穿过帐篷后方狂风抽打的风马旗，探查地面的垂直暗道裂隙'); },
      });
      interact(ctx, 'pro_fissure', pit, '靠近查探垂直暗道裂隙',3.6, {
        getWorldPos: () => pitPos, getPrompt: () => (gotOxyAndTape4 ? '查探垂直暗道裂隙（进入象萨底层）' : '先检查帐篷内的氧气瓶与录音笔'),
        onInteract: () => { if (!gotOxyAndTape4) { ctx.sayLine('VO_LIN_PRO_02'); return; }
          if (falling) return; falling = true; ctx.removeInteractable('pro_fissure'); ctx.playSound('collapse',1.0); ctx.addScreenShake(.4); ctx.sayLine('VO_LIN_PRO_05'); },
      });
      const count = 420, posArr = new Float32Array(count * 3); for (let i = 0; i < count; i++) { posArr[i * 3] = (Math.random() - .5) * 28; posArr[i * 3 + 1] = Math.random() * 8; posArr[i * 3 + 2] = (Math.random() - .5) * 28; }
      const snowGeo = new THREE.BufferGeometry(); snowGeo.setAttribute('position', new THREE.BufferAttribute(posArr,3)); snowPoints = driftingParticles(snowGeo, '#F1EBE3',42,.92); root.add(snowPoints); ctx.sayLine('VO_LIN_PRO_01',.4);
      ctx.setObjective('暴雪封山：调查右侧装备箱的【录音笔 01】与主帐篷内的【便携氧气瓶】'); root.bake(globals); },
    update(dt: number, _e: number, stepped12: number) {
      if (snowPoints && stepped12 !== lastSnowTick) {
        const tick = Math.min(.2, stepped12 - lastSnowTick); lastSnowTick = stepped12; const pos = snowPoints.geometry.attributes.position as THREE.BufferAttribute;
        for (let i = 0; i < pos.count; i++) { let x = pos.getX(i) + tick * (5.2 + Math.sin(stepped12 * 2 + pos.getZ(i))), y = pos.getY(i) - tick * (2.8 + Math.sin(i)); pos.setXYZ(i, x > 14 ? -14 : x, y < 0 ? 8 : y, pos.getZ(i)); }
        pos.needsUpdate = true; }
      if (gotOxyAndTape4 && !falling) { const p = ctx.getPlayerPosition(); if (Math.hypot(p.x, p.z + 8.5) < 2.2) { falling = true; ctx.playSound('collapse',1.0); ctx.addScreenShake(.4); ctx.sayLine('VO_LIN_PRO_05'); } }
      if (falling) {
        if (fallTimer === 0) fallFrom.copy(ctx.getPlayerPosition()); fallTimer += dt; const pull = THREE.MathUtils.smoothstep(fallTimer,0,.36), drop = Math.max(0, fallTimer - .24);
        ctx.setPlayerPosition(fallFrom.x * (1 - pull), Math.max(-7, -drop * drop * 5.2), THREE.MathUtils.lerp(fallFrom.z,-8.5, pull)); ctx.addScreenShake(.18); if (fallTimer > 2.2) ctx.transitionToAct(1, false); }
    },
    dispose() { releaseLevel(root); }, };
}
