import * as THREE from 'three';
import type { GlobalShaderUniforms } from './celMaterial';

/**
 * 《赤土无明》单几何通道超轻量绘本后处理管线：
 * 彻底移除 Pass 2 全场景法线重绘——仅凭 Pass 1 硬件深度缓冲的 5 点采样，
 * 同步重建铁线剪影轮廓、透视深度拉普拉斯折角描边与缝隙 AO，GPU 几何与像素开销骤降！
 */
export class ChituPostProcessor {
  private colorTarget: THREE.WebGLRenderTarget;
  private postScene = new THREE.Scene();
  private postCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private postMaterial: THREE.ShaderMaterial;
  private shadowRoot?: THREE.Object3D;
  private sunTarget = new THREE.WebGLRenderTarget(1024, 1024, {
    depthTexture: new THREE.DepthTexture(1024, 1024, THREE.UnsignedIntType),
  });
  private depthMaterial = new THREE.MeshDepthMaterial({ side: THREE.DoubleSide });
  private excluded: THREE.Object3D[] = [];

  constructor(private renderer: THREE.WebGLRenderer, width: number, height: number) {
    const depthTex = new THREE.DepthTexture(width, height, THREE.UnsignedIntType);
    this.colorTarget = new THREE.WebGLRenderTarget(width, height, {
      minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter,
      format: THREE.RGBAFormat, type: THREE.UnsignedByteType, depthTexture: depthTex, depthBuffer: true,
    });

    this.postMaterial = new THREE.ShaderMaterial({
      uniforms: {
        tDiffuse: { value: this.colorTarget.texture }, tDepth: { value: depthTex },
        uResolution: { value: new THREE.Vector2(width, height) },
        uNear: { value: 0.08 }, uFar: { value: 220 }, uTime: { value: 0 }, uSteppedTime12: { value: 0 },
        uBloodOxygen: { value: 92 }, uAvidyaThreat: { value: 0 }, uMaskFactor: { value: 0 },
        uOperaWarn: { value: 0 }, uOverexposure: { value: 0 }, uSungwaSmoke: { value: 0 },
        uPaleScroll: { value: 0 }, uCamQuat: { value: new THREE.Vector4(0, 0, 0, 1) },
        uAspect: { value: width / Math.max(1, height) },
      },
      vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader: /* glsl */ `
        #include <packing>
        uniform sampler2D tDiffuse, tDepth;
        uniform vec2 uResolution;
        uniform vec4 uCamQuat;
        uniform float uNear, uFar, uTime, uSteppedTime12, uBloodOxygen, uAvidyaThreat;
        uniform float uMaskFactor, uOperaWarn, uOverexposure, uSungwaSmoke, uPaleScroll, uAspect;
        varying vec2 vUv;

        float linD(float d) { return viewZToOrthographicDepth(perspectiveDepthToViewZ(d, uNear, uFar), uNear, uFar); }
        float hash21(vec2 p) { p = fract(p * vec2(127.1, 311.7)); p += dot(p, p + 34.53); return fract(p.x * p.y); }
        float noise2D(vec2 p) {
          vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
          return mix(mix(hash21(i), hash21(i + vec2(1.0, 0.0)), f.x),
                     mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), f.x), f.y);
        }
        vec3 rotQ(vec3 v, vec4 q) { vec3 t = 2.0 * cross(q.xyz, v); return v + q.w * t + cross(q.xyz, t); }
        float cloudScroll(vec2 p, float t) {
          vec2 q = p + vec2(sin(p.y * 5.8 + t * 1.1), cos(p.x * 5.2 - t * 0.9)) * 0.14;
          vec2 curl = fract(q * vec2(2.9, 3.8) + vec2(0.042, -0.033) * t) - 0.5;
          float r = length(curl);
          return noise2D(q * 4.0 + t * 0.08) * 0.54 + 0.21 + 0.25 * (1.0 - smoothstep(0.24, 0.5, r)) * sin(atan(curl.y, curl.x) + r * 14.0 + t * 0.6);
        }

        void main() {
          vec2 tx = 1.0 / uResolution;
          vec3 sceneCol = texture2D(tDiffuse, vUv).rgb;
          // 4-tap warm bloom (butter lamps, sunlit windows & gold highlights)
          vec3 bloom = max(vec3(0.0), texture2D(tDiffuse, vUv + tx * vec2( 3.0,  3.0)).rgb - 0.78)
                     + max(vec3(0.0), texture2D(tDiffuse, vUv + tx * vec2(-3.0,  3.0)).rgb - 0.78)
                     + max(vec3(0.0), texture2D(tDiffuse, vUv + tx * vec2( 3.0, -3.0)).rgb - 0.78)
                     + max(vec3(0.0), texture2D(tDiffuse, vUv + tx * vec2(-3.0, -3.0)).rgb - 0.78);
          sceneCol = min(vec3(1.0), sceneCol + bloom * vec3(0.11, 0.075, 0.042));

          // 5-tap depth silhouette + scale-invariant perspective-depth Laplacian crease + Crevice AO (0 normal pass!)
          vec2 sUv = vUv + tx * ((noise2D(vUv * 97.0) - 0.5) * 0.42);
          float rC = texture2D(tDepth, sUv).r;
          float rL = texture2D(tDepth, sUv + vec2(-tx.x, 0.0)).r;
          float rR = texture2D(tDepth, sUv + vec2( tx.x, 0.0)).r;
          float rT = texture2D(tDepth, sUv + vec2(0.0,  tx.y)).r;
          float rB = texture2D(tDepth, sUv + vec2(0.0, -tx.y)).r;
          float dC = linD(rC), dL = linD(rL), dR = linD(rR), dT = linD(rT), dB = linD(rB);
          float notSky = 1.0 - smoothstep(0.92, 0.985, dC);

          float edgeSil = (abs(dL - dC) + abs(dR - dC) + abs(dT - dC) + abs(dB - dC)) / max(dC + uNear / uFar, 0.003);
          float crease = (abs(rL + rR - 2.0 * rC) + abs(rT + rB - 2.0 * rC)) / max(1.0 - rC, 0.0005);
          vec4 recess = clamp((dC - vec4(dT, dB, dL, dR)) * uFar, -0.22, 0.22);
          sceneCol *= 1.0 - smoothstep(0.006, 0.23, dot(recess, vec4(1.0))) * notSky * 0.21;

          float edgeRaw = max(smoothstep(0.09, 0.34, edgeSil), smoothstep(0.0024, 0.0085, crease) * 0.85) * notSky;
          edgeRaw *= 1.0 - 0.65 * smoothstep(12.0, 51.0, dC * uFar);

          float luma = dot(sceneCol, vec3(0.299, 0.587, 0.114));
          float criticalPhase = 1.0 - smoothstep(29.0, 46.0, uBloodOxygen);
          float severePhase = 1.0 - smoothstep(12.0, 25.0, uBloodOxygen);
          vec3 inkCharcoal = vec3(0.09, 0.08, 0.085), gold24k = vec3(0.98, 0.79, 0.30), avidyaRed = vec3(0.88, 0.21, 0.15);

          float geomMask = edgeRaw * (0.64 + 0.2 * smoothstep(0.2, 0.82, noise2D(vUv * 140.0))) * (1.0 - 0.45 * smoothstep(0.74, 1.0, luma));
          vec3 col = mix(sceneCol, min(sceneCol * 0.42, inkCharcoal), geomMask * (1.0 - criticalPhase * 0.85));

          // 24K Gold Black-Thangka lines (4 texture taps ONLY evaluated when hypoxiaCritical > 0.01!)
          if (criticalPhase > 0.01) {
            float lL = dot(texture2D(tDiffuse, sUv + vec2(-tx.x, 0.0)).rgb, vec3(0.3, 0.59, 0.11));
            float lR = dot(texture2D(tDiffuse, sUv + vec2( tx.x, 0.0)).rgb, vec3(0.3, 0.59, 0.11));
            float lU = dot(texture2D(tDiffuse, sUv + vec2(0.0,  tx.y)).rgb, vec3(0.3, 0.59, 0.11));
            float lD = dot(texture2D(tDiffuse, sUv + vec2(0.0, -tx.y)).rgb, vec3(0.3, 0.59, 0.11));
            float texInk = smoothstep(0.08, 0.22, abs(lL - lR) + abs(lU - lD)) * notSky;
            float gMask = clamp(pow(edgeRaw, 1.4) * 1.12 + texInk * 0.44 * (1.0 - luma * 0.7), 0.0, 1.0);
            col = mix(col, mix(gold24k, mix(avidyaRed, gold24k, 0.45), severePhase * 0.72) * 1.15, gMask * criticalPhase * 0.92);
          }

          // Spherical Tibetan paper fiber
          vec3 wRay = rotQ(normalize(vec3((vUv * 2.0 - 1.0) * vec2(uAspect * 0.72, 0.72), -1.0)), uCamQuat);
          float fiber = noise2D(vec2(atan(wRay.x, wRay.z) * 67.0, asin(clamp(wRay.y, -1.0, 1.0)) * 100.0));
          col += vec3((fiber - 0.5) * 0.036 + (hash21(gl_FragCoord.xy) - 0.5) * 0.025) * vec3(1.05, 0.96, 0.82);

          // Layered 2D Tibetan Scrolling Cloud Vignette
          vec2 ctr = (vUv - 0.5) * vec2(uAspect, 1.0);
          float distC = length(ctr);
          float threatNorm = clamp(uAvidyaThreat * 0.01, 0.0, 1.0);
          float vigStr = clamp(criticalPhase * 0.25 + severePhase * 0.78 + threatNorm * 0.55, 0.0, 1.0);
          if (vigStr > 0.01) {
            float cVal = cloudScroll(ctr * 1.55, uSteppedTime12);
            float cShape = smoothstep(0.38, 0.68, cVal);
            float reach = smoothstep(0.36, 0.88, distC + cShape * 0.24 * vigStr);
            vec3 cFill = mix(vec3(0.095, 0.145, 0.22), vec3(0.78, 0.19, 0.14), clamp(severePhase * 0.82 + threatNorm * 0.6, 0.0, 1.0) * cShape);
            cFill += gold24k * smoothstep(0.46, 0.50, cVal) * (1.0 - smoothstep(0.50, 0.56, cVal)) * reach * 1.45;
            col = mix(col, cFill, clamp(reach * vigStr * 0.92, 0.0, 0.94));
          }

          if (uMaskFactor > 0.01) {
            float dL2 = length(vec2((vUv.x - 0.34) * uAspect, (vUv.y - 0.52) * 1.25) * vec2(0.84, 1.15));
            float dR2 = length(vec2((vUv.x - 0.66) * uAspect, (vUv.y - 0.52) * 1.25) * vec2(0.84, 1.15));
            float holes = clamp((1.0 - smoothstep(0.15, 0.24, dL2)) + (1.0 - smoothstep(0.15, 0.24, dR2)), 0.0, 1.0);
            float rim = clamp((1.0 - smoothstep(0.0, 0.032, abs(dL2 - 0.21))) + (1.0 - smoothstep(0.0, 0.032, abs(dR2 - 0.21))), 0.0, 1.0);
            vec3 wood = mix(vec3(0.07, 0.12, 0.20), vec3(0.14, 0.24, 0.38), noise2D(vUv * vec2(44.0, 9.0)));
            vec3 rimC = mix(gold24k * 0.8, avidyaRed * 1.6, uOperaWarn * (0.5 + 0.5 * sin(uTime * 22.0)));
            col = mix(col, mix(wood, col, holes) + rimC * rim * (0.45 + 0.9 * uOperaWarn), uMaskFactor);
          }
          if (uSungwaSmoke > 0.01) {
            float sn = smoothstep(0.3, 0.82, cloudScroll(vUv * 2.5 + vec2(0.0, -uSteppedTime12 * 0.55), uSteppedTime12 * 1.4));
            col = mix(col, mix(vec3(0.07, 0.06, 0.07), vec3(0.88, 0.30, 0.12), smoothstep(0.75, 0.95, sn) * uSungwaSmoke), clamp((sn * 0.85 + 0.35) * uSungwaSmoke, 0.0, 0.94));
          }
          if (uOverexposure > 0.005) col = mix(col, vec3(0.95, 0.92, 0.85), clamp(uOverexposure, 0.0, 1.0));
          if (uPaleScroll > 0.005) {
            float g = dot(col, vec3(0.299, 0.587, 0.114));
            vec3 sk = mix(vec3(0.20, 0.17, 0.15), vec3(0.92, 0.88, 0.80), smoothstep(0.12, 0.80, g + 0.20));
            col = mix(col, mix(sk, vec3(0.20, 0.17, 0.15), edgeRaw * 0.65), clamp(uPaleScroll, 0.0, 1.0));
          }
          gl_FragColor = vec4(col * (1.0 - smoothstep(0.55, 1.25, distC) * 0.22), 1.0);
        }
      `,
    });
    this.postScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.postMaterial));
  }

  public resize(width: number, height: number): void {
    const w = Math.max(1, width), h = Math.max(1, height);
    this.colorTarget.setSize(w, h);
    this.postMaterial.uniforms.uResolution.value.set(w, h);
    this.postMaterial.uniforms.uAspect.value = w / h;
  }

  public updateUniforms(p: {
    time: number; steppedTime12: number; bloodOxygen: number; avidyaThreat: number; maskFactor: number;
    operaWarn: number; overexposure: number; sungwaSmoke: number; paleScroll: number; camera: THREE.PerspectiveCamera;
  }): void {
    const u = this.postMaterial.uniforms;
    u.uTime.value = p.time; u.uSteppedTime12.value = p.steppedTime12; u.uBloodOxygen.value = p.bloodOxygen;
    u.uAvidyaThreat.value = p.avidyaThreat; u.uMaskFactor.value = p.maskFactor; u.uOperaWarn.value = p.operaWarn;
    u.uOverexposure.value = p.overexposure; u.uSungwaSmoke.value = p.sungwaSmoke; u.uPaleScroll.value = p.paleScroll;
    u.uNear.value = p.camera.near; u.uFar.value = p.camera.far;
    u.uCamQuat.value.set(p.camera.quaternion.x, p.camera.quaternion.y, p.camera.quaternion.z, p.camera.quaternion.w);
  }

  private cacheSun(scene: THREE.Scene): void {
    const root = scene.children.find((c) => c.userData.sunRig);
    if (root === this.shadowRoot) return;
    this.shadowRoot = root;
    if (!root) return;
    const { globals, center, extent } = root.userData.sunRig as { globals: GlobalShaderUniforms; center: [number, number, number]; extent: number };
    const sun = new THREE.OrthographicCamera(-extent, extent, extent, -extent, 0.1, 140);
    sun.position.set(...center).addScaledVector(globals.uKeyLightDir.value, 68);
    sun.lookAt(...center);
    const prev = scene.overrideMaterial;
    scene.traverseVisible((c) => {
      if ((c instanceof THREE.Mesh || c instanceof THREE.Points || c instanceof THREE.Line) && (!c.userData.castsSun || c.userData.wind)) {
        this.excluded.push(c); c.visible = false;
      }
    });
    scene.overrideMaterial = this.depthMaterial;
    this.renderer.setRenderTarget(this.sunTarget);
    this.renderer.autoClear = true;
    this.renderer.render(scene, sun);
    scene.overrideMaterial = prev;
    for (const c of this.excluded) c.visible = true;
    this.excluded.length = 0;
    globals.uSunDepth.value = this.sunTarget.depthTexture;
    globals.uSunMatrix.value.multiplyMatrices(sun.projectionMatrix, sun.matrixWorldInverse);
  }

  public render(scene: THREE.Scene, camera: THREE.PerspectiveCamera, vmScene?: THREE.Scene, vmCamera?: THREE.PerspectiveCamera): void {
    this.cacheSun(scene);
    this.renderer.setRenderTarget(this.colorTarget);
    this.renderer.autoClear = true;
    this.renderer.render(scene, camera);

    this.renderer.setRenderTarget(null);
    this.renderer.autoClear = true;
    this.renderer.render(this.postScene, this.postCamera);

    if (vmScene && vmCamera) {
      this.renderer.autoClear = false;
      this.renderer.clearDepth();
      this.renderer.render(vmScene, vmCamera);
    }
  }
}
