import * as THREE from 'three';
import { ActModule, LevelContext } from '../data/types';
import { GlobalShaderUniforms, createCelMaterial, setShrineLights } from '../shaders/celMaterial';
import { createUnlitThangkaEntityMaterial } from '../shaders/talismanShaders';
import { loadArtTexture } from '../textures/assetLibrary';
import { PALETTE } from '../data/palette';
import {
  addSolidBox,
  buildCarvedTibetanColumn,
  buildGuHuaianNPC,
  buildPrayerFlagString,
  buildSkyDome,
} from './levelUtils';

/**
 * 第五幕：《第四十九日正午》—— 山顶崩塌王宫坛城与双结局演出
 * 对应概念图 06_山顶_崩塌王宫与无明巨影终局.png：
 * - 无顶棚崩塌王宫石砌坛城、悬停正午惨白毒日 + 翻滚 2D 朱砂烈焰红云
 * - 顾怀安跪在倒插巨型金刚橛前滴血入嘎巴拉碗 → 全剧泪点对峙 → 扣面具召唤【黑金朱砂多臂无明巨影】
 * - 零菜单按钮，纯玩法动作决定双结局：
 *   * 结局 A《赤土守夜人》：躲藏并按 E 将金刚橛/符咒再次刺入坛城阵眼强行镇压 → 顾怀安化干尸，林川脊柱僵直成新守夜人
 *   * 结局 B《无明尽处》：按 G 放下全部金刚橛与符咒，毫不退缩迎面迈向坛城中央直视巨影双眼，平稳三击【达玛鲁】→
 *     巨影化作漫天温暖金砂消散，顾怀安面具碎裂痛哭，小满剪影挥手告别，画面褪为扎达白描素白长卷，枯井响起清澈水滴声！
 */
export function createAct5SummitPalace(globals: GlobalShaderUniforms): ActModule {
  let root = new THREE.Group();
  let ctx!: LevelContext;

  let guNpc!: ReturnType<typeof buildGuHuaianNPC>;
  let colossusMesh!: THREE.Mesh;
  let colossusMat!: THREE.ShaderMaterial;
  let flameCloudsGroup = new THREE.Group();
  let goldenSandPoints: THREE.Points | null = null;
  let xiaomanSilhouette!: THREE.Mesh;
  let blackGoldChains: THREE.Mesh[] = [];

  let stage: 'approach' | 'confront' | 'trial' | 'endingA' | 'endingB' = 'approach';
  let stageTimer = 0;
  let trueEndingDamaruBeats = 0;
  let endingTriggered = false;

  return {
    id: 5,
    name: '第五幕 · 第四十九日正午',
    subtitle: '山顶 · 崩塌王宫坛城',

    build(context: LevelContext) {
      ctx = context;
      root = new THREE.Group();
      ctx.scene.add(root);

      stage = 'approach';
      stageTimer = 0;
      trueEndingDamaruBeats = 0;
      endingTriggered = false;
      blackGoldChains = [];
      flameCloudsGroup = new THREE.Group();
      goldenSandPoints = null;

      // Ensure player has Damaru & Phurbas so BOTH Ending A and Ending B are always reachable!
      ctx.inventory.hasDamaru = true;
      ctx.inventory.hasLamp = true;
      ctx.inventory.phurbaOwned = Math.max(ctx.inventory.phurbaOwned, 2);
      ctx.inventory.phurbaHeld = Math.max(ctx.inventory.phurbaHeld, 1);
      ctx.inventory.droppedRelicsForTrueEnding = false;
      ctx.setRightHandItem('damaru');

      // Blinding 49th-Day Noon + Panoramic Apocalyptic Flame-Cloud Thangka Sky Dome! (06_山顶_崩塌王宫与无明巨影终局.png)
      globals.uKeyLightDir.value.set(0.0, 0.96, -0.25).normalize();
      globals.uKeyLightColor.value.set('#FFF2CE');
      globals.uKeyLightIntensity.value = 1.38;
      globals.uAmbientColor.value.set('#7C5A46');
      globals.uShadowTint.value.set(PALETTE.smokedCharcoal);
      globals.uFogColor.value.set('#6E3324');
      globals.uFogDensity.value = 0.011;
      globals.uDaylightMode.value = 0.85;
      setShrineLights(globals, [
        { pos: [0, 3.0, -5.0], color: '#FF9E44', intensity: 2.4 },
        { pos: [0, 2.2, 0.5], color: '#FFD27A', intensity: 1.8 },
      ]);
      ctx.scene.background = new THREE.Color('#2B1412');
      buildSkyDome(root, globals, 'sky_apocalypse', 0.004);

      ctx.setEnvironmentAudio('SummitPalace');
      ctx.setPlayerPosition(0, 0, 11.5, 0);

      // Roofless Collapsed Royal Palace Flagstone Courtyard (26m x 26m)
      const floor = new THREE.Mesh(
        new THREE.PlaneGeometry(26, 26),
        createCelMaterial(globals, {
          map: loadArtTexture('floor_flagstone'),
          color: '#E5CFA9',
          uvScale: [8, 8],
        })
      );
      floor.rotation.x = -Math.PI / 2;
      root.add(floor);

      // Cracked Circular Stone Mandala at Center (0, 0.06, 0)
      const mandalaOuter = new THREE.Mesh(
        new THREE.RingGeometry(4.5, 5.2, 32),
        createCelMaterial(globals, { color: PALETTE.gugeCinnabar, preserveColorInThangka: 1.0, doubleSided: true })
      );
      mandalaOuter.rotation.x = -Math.PI / 2;
      mandalaOuter.position.y = 0.04;
      root.add(mandalaOuter);

      const mandalaInner = new THREE.Mesh(
        new THREE.RingGeometry(2.2, 2.55, 24),
        createCelMaterial(globals, { color: PALETTE.butterGold, preserveColorInThangka: 1.0, doubleSided: true })
      );
      mandalaInner.rotation.x = -Math.PI / 2;
      mandalaInner.position.y = 0.05;
      root.add(mandalaInner);

      // Ruined White/Ochre Palace Side Walls & Broken Stone Pillars (for Ending A hiding)
      addSolidBox(root, ctx, globals, -11.5, 3.0, 0, 1.2, 6.0, 24, PALETTE.boneWhite);
      addSolidBox(root, ctx, globals, 11.5, 3.0, 0, 1.2, 6.0, 24, PALETTE.boneWhite);
      addSolidBox(root, ctx, globals, 0, 2.0, 13.0, 24, 4.0, 1.2, PALETTE.boneWhite);
      addSolidBox(root, ctx, globals, -8.5, 2.0, -11.5, 7, 4.0, 1.2, PALETTE.boneWhite);
      addSolidBox(root, ctx, globals, 8.5, 2.0, -11.5, 7, 4.0, 1.2, PALETTE.boneWhite);

      // Broken carved Tibetan palace columns (hiding spots for Ending A)
      for (const [cx, cz] of [[-5.8, 3.5], [5.8, 3.5], [-6.2, -3.5], [6.2, -3.5]]) {
        buildCarvedTibetanColumn(root, ctx, globals, cx, 0, cz, 3.4, 0.42);
      }

      // Prayer flags lining collapsed walls
      buildPrayerFlagString(root, globals, new THREE.Vector3(-10, 4.2, 6), new THREE.Vector3(-6, 3.2, -6), 10, 2.0);
      buildPrayerFlagString(root, globals, new THREE.Vector3(10, 4.2, 6), new THREE.Vector3(6, 3.2, -6), 10, 2.0);

      // Remove crude primitive flame cones & extra sun disc — let the museum-grade panoramic sky_apocalypse dome shine unobstructed!
      root.add(flameCloudsGroup);

      // Central Altar: Giant Inverted Bronze Phurba + Kapala Skull Bowl
      addSolidBox(root, ctx, globals, 0, 0.5, -5.2, 3.6, 1.0, 1.8, '#8E795E');
      const giantInvertedPhurba = new THREE.Mesh(
        new THREE.ConeGeometry(0.32, 2.4, 3),
        createCelMaterial(globals, { color: PALETTE.oxidizedTurquoise, emissiveColor: PALETTE.gugeCinnabar, emissiveIntensity: 0.5, specularBlob: 0.9, preserveColorInThangka: 1.0 })
      );
      // Pointing UPWARD (inverted blood rite!)
      giantInvertedPhurba.position.set(0, 2.1, -5.2);
      root.add(giantInvertedPhurba);

      // Gu Huaian kneeling in front of the inverted giant Phurba
      guNpc = buildGuHuaianNPC(globals, false);
      guNpc.group.position.set(0, 0, -3.4);
      guNpc.group.rotation.y = Math.PI; // Initially facing altar away from player
      root.add(guNpc.group);

      // === COLOSSAL MULTI-ARMED BLACK-GOLD AVIDYA SHADOW (Nano Banana 1000/1000 Museum Cutout!) ===
      colossusMat = createUnlitThangkaEntityMaterial(globals, loadArtTexture('sprite_avidya_colossus'), '#FFFFFF', 0.85);
      colossusMesh = new THREE.Mesh(new THREE.PlaneGeometry(16.0, 16.0), colossusMat);
      colossusMesh.position.set(0, 8.2, -12.5);
      colossusMesh.visible = false;
      root.add(colossusMesh);

      // Ending B: Luminous Silhouette of Xiao Man waving gently goodbye by the prayer flags!
      xiaomanSilhouette = new THREE.Mesh(
        new THREE.PlaneGeometry(1.1, 2.1),
        new THREE.MeshBasicMaterial({ color: 0xfff5d6, transparent: true, opacity: 0.0, side: THREE.DoubleSide, depthWrite: false })
      );
      xiaomanSilhouette.position.set(3.2, 1.25, -8.5);
      xiaomanSilhouette.visible = false;
      xiaomanSilhouette.userData.skipNormalPass = true;
      root.add(xiaomanSilhouette);

      // Ending B Golden Sand Dissolution Particles (Hidden until Ending B & skipNormalPass so zero dark squares!)
      const sandCount = 650;
      const sandArr = new Float32Array(sandCount * 3);
      for (let i = 0; i < sandCount; i++) {
        sandArr[i * 3] = (Math.random() - 0.5) * 14;
        sandArr[i * 3 + 1] = Math.random() * 12;
        sandArr[i * 3 + 2] = -12 + (Math.random() - 0.5) * 14;
      }
      const sandGeo = new THREE.BufferGeometry();
      sandGeo.setAttribute('position', new THREE.BufferAttribute(sandArr, 3));
      goldenSandPoints = new THREE.Points(
        sandGeo,
        new THREE.PointsMaterial({ color: 0xf4ce6a, size: 0.16, transparent: true, opacity: 0.0, depthWrite: false })
      );
      goldenSandPoints.visible = false;
      goldenSandPoints.userData.skipNormalPass = true;
      root.add(goldenSandPoints);

      // === ENDING A TRIGGER: Physical Suppression via Phurba / Talisman on Mandala Altar ===
      const sealAltar = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.32, 0),
        createCelMaterial(globals, { color: PALETTE.gugeCinnabar, emissiveColor: PALETTE.butterGold, emissiveIntensity: 0.8, preserveColorInThangka: 1.0 })
      );
      sealAltar.position.set(0, 0.9, -1.6);
      root.add(sealAltar);

      ctx.addInteractable({
        id: 'act5_seal_ending_a',
        mesh: sealAltar,
        label: '坛城镇魔阵眼',
        range: 3.4,
        enabled: true,
        getPrompt: () => {
          if (stage !== 'trial') return null;
          if (ctx.inventory.droppedRelicsForTrueEnding) {
            return '已放下一切金刚橛与符咒——迎面迈入坛城中央直视巨影，按 R / 右键 敲响三声【达玛鲁】破妄！';
          }
          return '【抉择】按 E 刺入金刚橛/符咒强行镇压（结局A）｜或按 G 放下全部法器直视巨影并敲响达玛鲁（真结局B）';
        },
        onInteract: () => {
          if (stage !== 'trial' || ctx.inventory.droppedRelicsForTrueEnding) return;
          triggerEndingA();
        },
      });

      // Listen for T/K talismans during Trial -> also counts as physical suppression (Ending A)!
      ctx.registerTalismanActionListener(() => {
        if (stage === 'trial' && !ctx.inventory.droppedRelicsForTrueEnding) {
          triggerEndingA();
          return true;
        }
        return false;
      });

      // === ENDING B TRIGGER: Press G to Drop ALL Phurbas & Talismans, Walk Directly Toward Shadow & Strike Damaru 3x! ===
      ctx.registerDropRelicsListener(() => {
        if (stage !== 'trial' || ctx.inventory.droppedRelicsForTrueEnding) return;
        ctx.inventory.droppedRelicsForTrueEnding = true;
        ctx.inventory.phurbaHeld = 0;
        ctx.inventory.dharaniStrips = 0;
        ctx.inventory.khorloSeals = 0;
        ctx.setRightHandItem('damaru');
        ctx.playSound('pickup', 0.8);
        ctx.saySequence(['VO_LIN_END_B_01', 'VO_GHA_END_B_01'], 0.35);
        ctx.setObjective('已放下全部金刚橛与符咒！迎面走向坛城中央直视【无明巨影】双眼，按 R / 右键 平稳敲响三声【达玛鲁】！(0/3)');
      });

      ctx.registerDamaruListener(() => {
        if (stage !== 'trial' || !ctx.inventory.droppedRelicsForTrueEnding) return;
        const p = ctx.getPlayerPosition();
        const fwd = ctx.getPlayerForward();
        const lookingAtShadow = fwd.z < -0.35;
        if (!lookingAtShadow || p.z > 6.0) {
          ctx.setObjective('请向北迈入坛城中央、抬头直视无明巨影双眼，再平稳按 R / 右键 敲响【达玛鲁】！');
          return;
        }

        trueEndingDamaruBeats++;
        ctx.playSound('mantra_activate', 1.0);
        // Each calm beat strips back fear & lifts oxygen!
        ctx.physiology.bloodOxygen = Math.min(95, ctx.physiology.bloodOxygen + 24);
        ctx.physiology.avidyaThreat = Math.max(0, ctx.physiology.avidyaThreat - 35);

        if (trueEndingDamaruBeats === 1) {
          ctx.setObjective('第一声达玛鲁落下：血云退潮，巨影动摇！继续迎面直视并敲响第二声！(1/3)');
        } else if (trueEndingDamaruBeats === 2) {
          ctx.setObjective('第二声达玛鲁落下：烈焰化作温暖金砂！敲响第三声彻底破妄！(2/3)');
        } else if (trueEndingDamaruBeats >= 3) {
          triggerEndingB();
        }
      });

      ctx.setObjective('走近崩塌王宫中央坛城，直面跪在巨型金刚橛前的导师顾怀安');
    },

    update(dt: number, elapsed: number, stepped12: number) {
      const p = ctx.getPlayerPosition();

      // Rotate 2D cinnabar flame clouds around frozen noon sun
      flameCloudsGroup.rotation.z = stepped12 * 0.22;

      if (stage === 'approach' && p.z < 5.5) {
        stage = 'confront';
        stageTimer = 0;
        ctx.saySequence(['VO_GHA_ACT5_01', 'VO_LIN_ACT5_01', 'VO_GHA_ACT5_02', 'VO_LIN_ACT5_02'], 0.35);
      }

      if (stage === 'confront') {
        stageTimer += dt;
        // Turn Gu Huaian around at emotional outburst
        if (stageTimer > 6.5) {
          guNpc.group.rotation.y = 0;
        }
        if (stageTimer > 15.5) {
          // Summon Colossal Multi-Armed Black-Gold Avidya Shadow!
          stage = 'trial';
          stageTimer = 0;
          guNpc.maskMesh.visible = true; // Slams mask onto face!
          colossusMesh.visible = true;
          ctx.playSound('dungchen', 1.0);
          ctx.playSound('kangling', 1.0);
          ctx.addScreenShake(0.38);
          ctx.sayLine('VO_GHA_ACT5_03');
          ctx.setObjective(
            '【终局哲学抉择】按 E 在坛城刺入金刚橛镇压（执念结局 A）｜或按 G 放下一切法器，迎面直视巨影敲三声达玛鲁（破妄真结局 B）'
          );
        }
      }

      if (stage === 'trial') {
        colossusMesh.position.y = 7.6 + Math.sin(stepped12 * 3.5) * 0.35;
        colossusMesh.lookAt(p.x, colossusMesh.position.y, p.z);

        // Partial dissolve as player strikes Damaru in True Ending path
        const targetDissolve = trueEndingDamaruBeats * 0.28;
        colossusMat.uniforms.uDissolve.value += (targetDissolve - colossusMat.uniforms.uDissolve.value) * Math.min(1, dt * 3);

        if (!ctx.inventory.droppedRelicsForTrueEnding) {
          ctx.physiology.avidyaThreat = Math.min(92, ctx.physiology.avidyaThreat + dt * 12);
        }
      }

      if (stage === 'endingA') {
        stageTimer += dt;
        // Spine stiffens gradually (cannot turn camera!) + blizzard closes in
        ctx.physiology.stiffFreezeFactor = Math.min(1, stageTimer / 5.5);
        ctx.setPlayerStiff(ctx.physiology.stiffFreezeFactor);
        colossusMesh.position.y = Math.max(-5, 7.6 - stageTimer * 2.2);
        globals.uFogColor.value.lerp(new THREE.Color('#1A1718'), dt * 0.4);
        globals.uFogDensity.value = Math.min(0.08, globals.uFogDensity.value + dt * 0.01);

        if (stageTimer > 8.2 && !endingTriggered) {
          endingTriggered = true;
          ctx.triggerEnding('A');
        }
      }

      if (stage === 'endingB') {
        stageTimer += dt;
        // Dissolve colossal shadow upward into warm golden sand!
        colossusMat.uniforms.uDissolve.value = Math.min(1.05, stageTimer * 0.38);
        flameCloudsGroup.scale.setScalar(Math.max(0.001, 1 - stageTimer * 0.25));

        // Golden sand motes drift skyward!
        if (goldenSandPoints) {
          goldenSandPoints.visible = true;
          (goldenSandPoints.material as THREE.PointsMaterial).opacity = Math.min(0.9, stageTimer * 0.45);
          const pos = goldenSandPoints.geometry.attributes.position as THREE.BufferAttribute;
          for (let i = 0; i < pos.count; i++) {
            pos.setY(i, (pos.getY(i) + dt * 1.45) % 14);
          }
          pos.needsUpdate = true;
        }

        // Xiao Man's luminous silhouette appears & gently fades out
        xiaomanSilhouette.visible = true;
        (xiaomanSilhouette.material as THREE.MeshBasicMaterial).opacity =
          Math.sin(Math.min(1, stageTimer / 7.5) * Math.PI) * 0.85;

        // Gu Huaian kneels in tears, cracked mask drops to ground
        guNpc.group.position.y = Math.max(-0.45, guNpc.group.position.y - dt * 0.16);
        guNpc.maskMesh.position.set(0.45, 0.1, 0.65);
        guNpc.maskMesh.rotation.x = Math.PI / 2;

        // Transition whole world into Serene Zada Ink-Wash Pale Scroll Shader!
        ctx.physiology.paleScrollFactor = Math.min(1.0, Math.max(0, (stageTimer - 2.2) / 5.5));
        globals.uFogColor.value.lerp(new THREE.Color(PALETTE.boneWhite), dt * 0.5);

        if (stageTimer > 7.8 && stageTimer < 8.1) {
          ctx.playSound('pure_water_drop', 1.0);
        }

        if (stageTimer > 10.5 && !endingTriggered) {
          endingTriggered = true;
          ctx.triggerEnding('B');
        }
      }
      void elapsed;
    },

    dispose() {
      ctx.scene.remove(root);
    },
  };

  function triggerEndingA(): void {
    stage = 'endingA';
    stageTimer = 0;
    ctx.playSound('phurba_pin', 1.0);
    ctx.playSound('dungchen', 0.9);
    ctx.addScreenShake(0.32);

    // Spawn black-gold chains dragging Colossal Shadow downward
    const chainMat = createCelMaterial(globals, {
      color: PALETTE.smokedCharcoal,
      emissiveColor: PALETTE.butterGold,
      emissiveIntensity: 0.75,
      preserveColorInThangka: 1.0,
    });
    for (let i = 0; i < 4; i++) {
      const c = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 12, 6), chainMat);
      c.position.set((i - 1.5) * 2.5, 4.0, -9.0);
      c.rotation.z = (i - 1.5) * 0.28;
      root.add(c);
      blackGoldChains.push(c);
    }

    ctx.saySequence(['VO_LIN_END_A', 'VO_GHA_END_A'], 0.8);
    ctx.setObjective('执念成障……脊柱正在逐渐冰冷僵直……');
  }

  function triggerEndingB(): void {
    stage = 'endingB';
    stageTimer = 0;
    ctx.physiology.avidyaThreat = 0;
    ctx.physiology.bloodOxygen = 96;
    ctx.saySequence(['VO_LIN_END_B_02', 'VO_GHA_END_B_02'], 0.8);
    ctx.setObjective('凡所有相，皆是心造。既见净光，各归其途。');
  }
}
