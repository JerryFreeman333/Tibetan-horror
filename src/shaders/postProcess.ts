import * as THREE from 'three';
import type { GlobalShaderUniforms } from './celMaterial';

/**
 * 《赤土无明》升级版四层 3D 渲 2D 重彩绘本后处理管线 (Museum-Grade Custom GLSL Pipeline)
 * 1) 精细铁线描边（0.8px–1.3px 手绘抖动） + 临界缺氧 45%–25% 24K 发光金线黑唐卡轮廓
 * 2) 屏幕空间缝隙暗化 (Crevice Ink AO) 强化建筑转角立体绘本感
 * 3) 暖金微光泛光 (Warm Butter-Lamp & Gold-Line Bloom)
 * 4) 球面映射藏纸纤维与古画龟裂（消除转镜眩晕）
 * 5) 重度无明 (<25%) 分层 2D 藏式深靛朱砂描金卷云暗角（还原概念图 Panel 3）
 * 6) 温巴蓝面具双木孔 + 松瓦自燃黑烟 + 第四幕 2s 骨白过曝致盲 + 真结局白描素白长卷
 */
export class ChituPostProcessor {
  private renderer: THREE.WebGLRenderer;
  private colorTarget: THREE.WebGLRenderTarget;
  private normalTarget: THREE.WebGLRenderTarget;
  private normalMaterial: THREE.MeshNormalMaterial;
  private postScene: THREE.Scene;
  private postCamera: THREE.OrthographicCamera;
  private postMaterial: THREE.ShaderMaterial;
  private shadowRoot?: THREE.Object3D;
  private sunTarget = new THREE.WebGLRenderTarget(1536, 1536, {
    depthTexture: new THREE.DepthTexture(1536, 1536, THREE.UnsignedIntType),
  });
  private depthMaterial = new THREE.MeshDepthMaterial({ side: THREE.DoubleSide });
  private normalClear = new THREE.Color(0.5, 0.5, 1);
  private excluded: THREE.Object3D[] = [];

  constructor(renderer: THREE.WebGLRenderer, width: number, height: number) {
    this.renderer = renderer;

    const depthTex = new THREE.DepthTexture(width, height);
    depthTex.type = THREE.UnsignedIntType;

    this.colorTarget = new THREE.WebGLRenderTarget(width, height, {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      format: THREE.RGBAFormat,
      type: renderer.extensions.has('EXT_color_buffer_float') ? THREE.HalfFloatType : THREE.UnsignedByteType,
      depthTexture: depthTex,
      depthBuffer: true,
    });

    this.normalTarget = new THREE.WebGLRenderTarget(width, height, {
      minFilter: THREE.NearestFilter,
      magFilter: THREE.NearestFilter,
      format: THREE.RGBAFormat,
      depthBuffer: true,
    });

    this.normalMaterial = new THREE.MeshNormalMaterial({ side: THREE.DoubleSide });

    this.postScene = new THREE.Scene();
    this.postCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

    this.postMaterial = new THREE.ShaderMaterial({
      uniforms: {
        tDiffuse: { value: this.colorTarget.texture },
        tDepth: { value: depthTex },
        tNormal: { value: this.normalTarget.texture },
        uResolution: { value: new THREE.Vector2(width, height) },
        uNear: { value: 0.08 },
        uFar: { value: 220.0 },
        uTime: { value: 0 },
        uSteppedTime12: { value: 0 },
        uBloodOxygen: { value: 92 },
        uAvidyaThreat: { value: 0 },
        uMaskFactor: { value: 0 },
        uOperaWarn: { value: 0 },
        uOverexposure: { value: 0 },
        uSungwaSmoke: { value: 0 },
        uPaleScroll: { value: 0 },
        uCamQuat: { value: new THREE.Vector4(0, 0, 0, 1) },
        uAspect: { value: width / Math.max(1, height) },
      },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = vec4(position.xy, 0.0, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        #include <packing>
        uniform sampler2D tDiffuse;
        uniform sampler2D tDepth;
        uniform sampler2D tNormal;
        uniform vec2 uResolution;
        uniform float uNear;
        uniform float uFar;
        uniform float uTime;
        uniform float uSteppedTime12;
        uniform float uBloodOxygen;
        uniform float uAvidyaThreat;
        uniform float uMaskFactor;
        uniform float uOperaWarn;
        uniform float uOverexposure;
        uniform float uSungwaSmoke;
        uniform float uPaleScroll;
        uniform vec4 uCamQuat;
        uniform float uAspect;
        varying vec2 vUv;

        float linearizeDepth(float depth) {
          float viewZ = perspectiveDepthToViewZ(depth, uNear, uFar);
          return viewZToOrthographicDepth(viewZ, uNear, uFar);
        }

        float hash21(vec2 p) {
          p = fract(p * vec2(127.1, 311.7));
          p += dot(p, p + 34.53);
          return fract(p.x * p.y);
        }

        float noise2D(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(hash21(i), hash21(i + vec2(1.0, 0.0)), f.x),
            mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), f.x),
            f.y
          );
        }

        vec3 rotateByQuat(vec3 v, vec4 q) {
          vec3 t = 2.0 * cross(q.xyz, v);
          return v + q.w * t + cross(q.xyz, t);
        }

        // Stylized layered 2D Tibetan Cloud Scroll (祥云/卷云暗角)
        float tibetanCloudScroll(vec2 p, float t) {
          vec2 q = p;
          q.x += sin(p.y * 5.8 + t * 1.1) * 0.14;
          q.y += cos(p.x * 5.2 - t * 0.9) * 0.14;
          vec2 curl = fract(q * vec2(2.9, 3.8) + vec2(0.042, -0.033) * t) - 0.5;
          float radius = length(curl);
          float path = atan(curl.y, curl.x) + radius * 14. + t * 0.6;
          float swirl = (1. - smoothstep(0.24, 0.5, radius)) * sin(path);
          return noise2D(q * 4. + t * 0.08) * 0.54 + 0.21 + 0.25 * swirl;
        }

        void main() {
          vec2 texel = 1.0 / uResolution;
          vec3 sceneCol = texture2D(tDiffuse, vUv).rgb;

          // Subtle warm bloom around butter lamp flames, gold filigree, and sunlit windows
          vec3 bloom = vec3(0.0);
          bloom += max(vec3(0.0), texture2D(tDiffuse, vUv + texel * vec2( 3.0,  0.0)).rgb - 0.72);
          bloom += max(vec3(0.0), texture2D(tDiffuse, vUv + texel * vec2(-3.0,  0.0)).rgb - 0.72);
          bloom += max(vec3(0.0), texture2D(tDiffuse, vUv + texel * vec2( 0.0,  3.0)).rgb - 0.72);
          bloom += max(vec3(0.0), texture2D(tDiffuse, vUv + texel * vec2( 0.0, -3.0)).rgb - 0.72);
          bloom += max(vec3(0.0), texture2D(tDiffuse, vUv + texel * vec2( 6.0,  6.0)).rgb - 0.78);
          bloom += max(vec3(0.0), texture2D(tDiffuse, vUv + texel * vec2(-6.0, -6.0)).rgb - 0.78);
          sceneCol += min(bloom, vec3(1.6)) * vec3(0.092, 0.064, 0.036);
          sceneCol = sceneCol / (1. + max(vec3(0.), sceneCol - 0.57) * 0.82);
          sceneCol = sRGBTransferOETF(vec4(max(sceneCol, vec3(0.)), 1.)).rgb;

          // --- 1. Refined Depth + Normal Sobel Iron-Wire Outline Pass ---
          float inkJitter = (noise2D(vUv * 97.) - 0.5) * 0.46;
          vec2 sUv = vUv + texel * inkJitter;

          float dC  = linearizeDepth(texture2D(tDepth, sUv).r);
          float dTL = linearizeDepth(texture2D(tDepth, sUv + texel * vec2(-1.0,  1.0)).r);
          float dT  = linearizeDepth(texture2D(tDepth, sUv + texel * vec2( 0.0,  1.0)).r);
          float dTR = linearizeDepth(texture2D(tDepth, sUv + texel * vec2( 1.0,  1.0)).r);
          float dL  = linearizeDepth(texture2D(tDepth, sUv + texel * vec2(-1.0,  0.0)).r);
          float dR  = linearizeDepth(texture2D(tDepth, sUv + texel * vec2( 1.0,  0.0)).r);
          float dBL = linearizeDepth(texture2D(tDepth, sUv + texel * vec2(-1.0, -1.0)).r);
          float dB  = linearizeDepth(texture2D(tDepth, sUv + texel * vec2( 0.0, -1.0)).r);
          float dBR = linearizeDepth(texture2D(tDepth, sUv + texel * vec2( 1.0, -1.0)).r);

          float gxD = -dTL - 2.0 * dL - dBL + dTR + 2.0 * dR + dBR;
          float gyD = -dTL - 2.0 * dT - dTR + dBL + 2.0 * dB + dBR;
          float edgeDepth = length(vec2(gxD, gyD)) / max(dC + uNear / uFar, 0.003);

          // Sky guard: don't outline distant sky dome (dC > 0.96)
          float notSky = 1.0 - smoothstep(0.92, 0.985, dC);

          vec3 nTL = texture2D(tNormal, sUv + texel * vec2(-1.0,  1.0)).rgb;
          vec3 nT  = texture2D(tNormal, sUv + texel * vec2( 0.0,  1.0)).rgb;
          vec3 nTR = texture2D(tNormal, sUv + texel * vec2( 1.0,  1.0)).rgb;
          vec3 nL  = texture2D(tNormal, sUv + texel * vec2(-1.0,  0.0)).rgb;
          vec3 nR  = texture2D(tNormal, sUv + texel * vec2( 1.0,  0.0)).rgb;
          vec3 nBL = texture2D(tNormal, sUv + texel * vec2(-1.0, -1.0)).rgb;
          vec3 nB  = texture2D(tNormal, sUv + texel * vec2( 0.0, -1.0)).rgb;
          vec3 nBR = texture2D(tNormal, sUv + texel * vec2( 1.0, -1.0)).rgb;

          vec3 gxN = -nTL - 2.0 * nL - nBL + nTR + 2.0 * nR + nBR;
          vec3 gyN = -nTL - 2.0 * nT - nTR + nBL + 2.0 * nB + nBR;
          float edgeNormal = length(gxN) + length(gyN);

          // Subtle crevice contact darkening (depth concavity)
          vec4 nearDepth = vec4(dT, dB, dL, dR);
          vec4 recess = clamp((dC - nearDepth) * uFar, -0.22, 0.22);
          float crevice = smoothstep(0.006, 0.23, dot(recess, vec4(1.))) * notSky;
          sceneCol *= 1. - crevice * 0.21;

          float luma = dot(sceneCol, vec3(0.299, 0.587, 0.114));
          float dryBreak = smoothstep(0.20, 0.82, noise2D(vUv * 140.0));
          float edgeRaw = max(smoothstep(0.11, 0.39, edgeDepth), smoothstep(1.03, 2.44, edgeNormal) * 0.8) * notSky;
          edgeRaw *= 1. - 0.66 * smoothstep(12., 51., dC * uFar);

          // Also extract inner mural/stone ink lines for Black Thangka 24K Gold filigree!
          float lumaL = dot(texture2D(tDiffuse, sUv + texel * vec2(-1.0, 0.0)).rgb, vec3(0.3, 0.59, 0.11));
          float lumaR = dot(texture2D(tDiffuse, sUv + texel * vec2( 1.0, 0.0)).rgb, vec3(0.3, 0.59, 0.11));
          float lumaU = dot(texture2D(tDiffuse, sUv + texel * vec2( 0.0, 1.0)).rgb, vec3(0.3, 0.59, 0.11));
          float lumaD = dot(texture2D(tDiffuse, sUv + texel * vec2( 0.0,-1.0)).rgb, vec3(0.3, 0.59, 0.11));
          float texInkEdge = smoothstep(0.08, 0.22, abs(lumaL - lumaR) + abs(lumaU - lumaD)) * notSky;

          float criticalPhase = 1. - smoothstep(29., 46., uBloodOxygen);
          float severePhase = 1. - smoothstep(12., 25., uBloodOxygen);

          vec3 inkCharcoal = vec3(0.09, 0.08, 0.085);   // #171416
          vec3 gold24k     = vec3(0.98, 0.79, 0.30);    // #FAC94D luminous 24K gold contour
          vec3 avidyaRed   = vec3(0.88, 0.21, 0.15);    // #E03526 cinnabar edge

          // In Normal O2: clean charcoal iron-wire outlines on geometry edges
          float geomMask = edgeRaw * (0.62 + 0.21 * dryBreak) * (1. - 0.45 * smoothstep(0.74, 1., luma));
          vec3 col = mix(sceneCol, min(sceneCol * 0.42, inkCharcoal), geomMask * (1. - criticalPhase * 0.85));

          // In Black Thangka Critical Hypoxia: BOTH geometry edges AND hand-inked stone seams GLEAM IN 24K GOLD!
          if (criticalPhase > 0.01) {
            float goldLineMask = clamp(pow(edgeRaw, 1.45) * 1.12 + texInkEdge * 0.44 * (1.0 - luma * 0.7), 0.0, 1.0);
            vec3 thangkaLine = mix(gold24k, mix(avidyaRed, gold24k, 0.45), severePhase * 0.72);
            col = mix(col, thangkaLine * 1.15, goldLineMask * criticalPhase * 0.92);
          }

          // --- 2. Spherical-Mapped Tibetan Paper Fiber Overlay (No Camera-Turn Swim) ---
          vec2 ndc = vUv * 2.0 - 1.0;
          vec3 viewRay = normalize(vec3(ndc.x * uAspect * 0.72, ndc.y * 0.72, -1.0));
          vec3 worldRay = rotateByQuat(viewRay, uCamQuat);
          vec2 sphereUv = vec2(atan(worldRay.x, worldRay.z) * 1.6, asin(clamp(worldRay.y, -1.0, 1.0)) * 2.4);

          float paperFiber = noise2D(sphereUv * 42.0) * 0.6 + noise2D(sphereUv * 105.0) * 0.4;
          col += vec3((paperFiber - 0.5) * 0.041 + (hash21(gl_FragCoord.xy) - 0.5) * 0.029) * vec3(1.05, 0.96, 0.82);

          // --- 3. Layered 2D Tibetan Scrolling Cloud Vignette (卷云暗角 — Panel 3) ---
          vec2 centered = (vUv - 0.5) * vec2(uAspect, 1.0);
          float distCenter = length(centered);
          float threatNorm = clamp(uAvidyaThreat / 100.0, 0.0, 1.0);
          float vigStrength = clamp(criticalPhase * 0.25 + severePhase * 0.78 + threatNorm * 0.55, 0.0, 1.0);

          if (vigStrength > 0.01) {
            float cVal = tibetanCloudScroll(centered * 1.55, uSteppedTime12);
            float cloudShape = smoothstep(0.38, 0.68, cVal);
            float borderReach = smoothstep(0.36, 0.88, distCenter + cloudShape * 0.24 * vigStrength);

            // Deep indigo + cinnabar flame fill with razor-sharp gold-wire scroll rims!
            vec3 cloudIndigo = vec3(0.095, 0.145, 0.22);
            vec3 cloudCinnabar = vec3(0.78, 0.19, 0.14);
            vec3 cloudFill = mix(cloudIndigo, cloudCinnabar, clamp(severePhase * 0.82 + threatNorm * 0.6, 0.0, 1.0) * cloudShape);
            float goldScrollRim = smoothstep(0.46, 0.50, cVal) * (1.0 - smoothstep(0.50, 0.56, cVal)) * borderReach;
            cloudFill += gold24k * goldScrollRim * 1.45;

            col = mix(col, cloudFill, clamp(borderReach * vigStrength * 0.92, 0.0, 0.94));
          }

          // --- 4. Wenba Blue Mask Dual-Eyehole Masking (Act 3) ---
          if (uMaskFactor > 0.01) {
            vec2 leftEye  = vec2((vUv.x - 0.34) * uAspect, (vUv.y - 0.52) * 1.25);
            vec2 rightEye = vec2((vUv.x - 0.66) * uAspect, (vUv.y - 0.52) * 1.25);
            float holeL = 1. - smoothstep(0.15, 0.24, length(leftEye * vec2(0.84, 1.15)));
            float holeR = 1. - smoothstep(0.15, 0.24, length(rightEye * vec2(0.84, 1.15)));
            float holes = clamp(holeL + holeR, 0.0, 1.0);
            float rimL = 1. - smoothstep(0.0, 0.032, abs(length(leftEye * vec2(0.84, 1.15)) - 0.21));
            float rimR = 1. - smoothstep(0.0, 0.032, abs(length(rightEye * vec2(0.84, 1.15)) - 0.21));
            float maskRim = clamp(rimL + rimR, 0.0, 1.0);

            float woodGrain = noise2D(vUv * vec2(44.0, 9.0));
            vec3 woodCol = mix(vec3(0.07, 0.12, 0.20), vec3(0.14, 0.24, 0.38), woodGrain);
            vec3 rimCol = mix(gold24k * 0.8, avidyaRed * 1.6, uOperaWarn * (0.5 + 0.5 * sin(uTime * 22.0)));

            vec3 maskedView = mix(woodCol, col, holes) + rimCol * maskRim * (0.45 + 0.9 * uOperaWarn);
            col = mix(col, maskedView, uMaskFactor);
          }

          // --- 5. Sungwa Auto-Burn 2D Hand-Drawn Black Smoke (TAL-05) ---
          if (uSungwaSmoke > 0.01) {
            float smokeN = smoothstep(0.3, 0.82, tibetanCloudScroll(vUv * 2.5 + vec2(0.0, -uSteppedTime12 * 0.55), uSteppedTime12 * 1.4));
            float smokeCov = clamp((smokeN * 0.85 + 0.35) * uSungwaSmoke, 0.0, 0.94);
            vec3 smokeInk = mix(vec3(0.07, 0.06, 0.07), vec3(0.88, 0.30, 0.12), smoothstep(0.75, 0.95, smokeN) * uSungwaSmoke);
            col = mix(col, smokeInk, smokeCov);
          }

          // --- 6. Extreme Auto-Exposure Bone-White Flash (Act 4 Noon Emergence) ---
          if (uOverexposure > 0.005) {
            col = mix(col, vec3(0.95, 0.92, 0.85), clamp(uOverexposure, 0.0, 1.0));
          }

          // --- 7. True Ending B: Serene Zada Ink-Wash Pale Scroll Fade ---
          if (uPaleScroll > 0.005) {
            float g = dot(col, vec3(0.299, 0.587, 0.114));
            vec3 scrollPaper = vec3(0.92, 0.88, 0.80);
            vec3 scrollInk   = vec3(0.20, 0.17, 0.15);
            vec3 paleSketch  = mix(scrollInk, scrollPaper, smoothstep(0.12, 0.80, g + 0.20));
            paleSketch = mix(paleSketch, scrollInk, edgeRaw * 0.65);
            col = mix(col, paleSketch, clamp(uPaleScroll, 0.0, 1.0));
          }

          // Gentle warm picture-book contrast & subtle corner vignette
          float gentleVig = 1.0 - smoothstep(0.55, 1.25, distCenter) * 0.22;
          col *= gentleVig;

          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });

    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.postMaterial);
    this.postScene.add(quad);
  }

  public resize(width: number, height: number): void {
    const w = Math.max(1, width);
    const h = Math.max(1, height);
    this.colorTarget.setSize(w, h);
    this.normalTarget.setSize(w, h);
    this.postMaterial.uniforms.uResolution.value.set(w, h);
    this.postMaterial.uniforms.uAspect.value = w / h;
  }

  public updateUniforms(params: {
    time: number;
    steppedTime12: number;
    bloodOxygen: number;
    avidyaThreat: number;
    maskFactor: number;
    operaWarn: number;
    overexposure: number;
    sungwaSmoke: number;
    paleScroll: number;
    camera: THREE.PerspectiveCamera;
  }): void {
    const u = this.postMaterial.uniforms;
    u.uTime.value = params.time;
    u.uSteppedTime12.value = params.steppedTime12;
    u.uBloodOxygen.value = params.bloodOxygen;
    u.uAvidyaThreat.value = params.avidyaThreat;
    u.uMaskFactor.value = params.maskFactor;
    u.uOperaWarn.value = params.operaWarn;
    u.uOverexposure.value = params.overexposure;
    u.uSungwaSmoke.value = params.sungwaSmoke;
    u.uPaleScroll.value = params.paleScroll;
    u.uNear.value = params.camera.near;
    u.uFar.value = params.camera.far;
    u.uCamQuat.value.set(
      params.camera.quaternion.x,
      params.camera.quaternion.y,
      params.camera.quaternion.z,
      params.camera.quaternion.w
    );
  }

  private cacheSun(scene: THREE.Scene) {
    const root = scene.children.find(child => child.userData.sunRig);
    if (root === this.shadowRoot) return;
    this.shadowRoot = root;
    if (!root) return;
    const { globals, center, extent } = root.userData.sunRig as {
      globals: GlobalShaderUniforms; center: [number, number, number]; extent: number;
    };
    const sun = new THREE.OrthographicCamera(-extent, extent, extent, -extent, 0.1, 140);
    sun.position.set(...center).addScaledVector(globals.uKeyLightDir.value, 68);
    sun.lookAt(...center);
    const override = scene.overrideMaterial;
    scene.traverseVisible(child => {
      if ((child instanceof THREE.Mesh || child instanceof THREE.Points || child instanceof THREE.Line)
        && (!child.userData.castsSun || child.userData.wind)) {
        this.excluded.push(child);
        child.visible = false;
      }
    });
    scene.overrideMaterial = this.depthMaterial;
    this.renderer.setRenderTarget(this.sunTarget);
    this.renderer.autoClear = true;
    this.renderer.render(scene, sun);
    scene.overrideMaterial = override;
    for (const child of this.excluded) child.visible = true;
    this.excluded.length = 0;
    globals.uSunDepth.value = this.sunTarget.depthTexture;
    globals.uSunMatrix.value.multiplyMatrices(sun.projectionMatrix, sun.matrixWorldInverse);
  }

  public render(
    scene: THREE.Scene,
    camera: THREE.PerspectiveCamera,
    viewmodelScene?: THREE.Scene,
    viewmodelCamera?: THREE.PerspectiveCamera
  ): void {
    this.cacheSun(scene);
    this.renderer.setRenderTarget(this.colorTarget);
    this.renderer.autoClear = true;
    this.renderer.render(scene, camera);

    // Pass 2: World Normals (skip volumetric beams, flame halos, and sky domes!)
    scene.traverseVisible((obj) => {
      if (obj.userData.skipNormalPass || obj.userData.wind || (obj instanceof THREE.Mesh && obj.material.transparent)) {
        obj.visible = false;
        this.excluded.push(obj);
      }
    });

    const prevOverride = scene.overrideMaterial;
    const prevBg = scene.background;
    scene.overrideMaterial = this.normalMaterial;
    scene.background = this.normalClear;
    this.renderer.setRenderTarget(this.normalTarget);
    this.renderer.autoClear = true;
    this.renderer.render(scene, camera);

    scene.overrideMaterial = prevOverride;
    scene.background = prevBg;
    for (const obj of this.excluded) obj.visible = true;
    this.excluded.length = 0;

    // Pass 3: Composite World with Sobel Ink / Black-Thangka Gold-Line / Paper / Clouds to Screen
    this.renderer.setRenderTarget(null);
    this.renderer.autoClear = true;
    this.renderer.render(this.postScene, this.postCamera);

    // Pass 4: Render Museum-Grade Illustrated First-Person Hands & Ritual Tools cleanly over final frame
    // (Already hand-inked by Nano Banana with studio iron-wire lines + dynamic GLSL butter-lamp & Black-Thangka gold rim!)
    if (viewmodelScene && viewmodelCamera) {
      this.renderer.autoClear = false;
      this.renderer.clearDepth();
      this.renderer.render(viewmodelScene, viewmodelCamera);
    }
  }
}
