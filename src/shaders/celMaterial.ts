import * as THREE from 'three';
import { COLORS } from '../data/palette';

/**
 * 升级版电影级明暗对比 GLSL Uniform 控制器：
 * 彻底告别 1998 平光方块房间——支持真实方向受光衰减、天花板纵深压暗、地面接触 AO、
 * 4 盏聚焦神龛/光束暖金点光、以及克制古朴的古格矿彩明度阶梯！
 */
export interface GlobalShaderUniforms {
  uTime: { value: number };
  uSteppedTime12: { value: number };
  uSteppedTime10: { value: number };
  uBloodOxygen: { value: number };        // 0..100
  uAvidyaThreat: { value: number };       // 0..100
  uKeyLightDir: { value: THREE.Vector3 };
  uKeyLightColor: { value: THREE.Color };
  uKeyLightIntensity: { value: number };
  uAmbientColor: { value: THREE.Color };
  uShadowTint: { value: THREE.Color };
  uLampPos: { value: THREE.Vector3 };
  uLampIntensity: { value: number };
  uLampColor: { value: THREE.Color };
  uShrineLightPos: { value: THREE.Vector3[] };
  uShrineLightCol: { value: THREE.Color[] };
  uShrineLightInt: { value: number[] };
  uShrineLightRadius: { value: number[] };
  uFogColor: { value: THREE.Color };
  uFogDensity: { value: number };
  uWaveOrigin: { value: THREE.Vector3 };
  uWaveRadius: { value: number };
  uWaveIntensity: { value: number };
  uDaylightMode: { value: number };
  uCeilingShadowY: { value: number };     // Height above which interior rafters melt into velvety chiaroscuro shadow
  uCeilingShadowStrength: { value: number };
}

export function createGlobalUniforms(): GlobalShaderUniforms {
  return {
    uTime: { value: 0 },
    uSteppedTime12: { value: 0 },
    uSteppedTime10: { value: 0 },
    uBloodOxygen: { value: 92 },
    uAvidyaThreat: { value: 0 },
    uKeyLightDir: { value: new THREE.Vector3(0.4, 0.85, 0.35).normalize() },
    uKeyLightColor: { value: new THREE.Color('#F2D9AE') },
    uKeyLightIntensity: { value: 0.55 },
    uAmbientColor: { value: new THREE.Color('#201D24') },
    uShadowTint: { value: COLORS.oxidizedIndigo.clone() },
    uLampPos: { value: new THREE.Vector3(0, 1.5, 0) },
    uLampIntensity: { value: 1.3 },
    uLampColor: { value: new THREE.Color('#FFBE5C') },
    uShrineLightPos: {
      value: [
        new THREE.Vector3(0, 2, 0),
        new THREE.Vector3(0, 2, 0),
        new THREE.Vector3(0, 2, 0),
        new THREE.Vector3(0, 2, 0),
      ],
    },
    uShrineLightCol: {
      value: [
        new THREE.Color('#FFBE58'),
        new THREE.Color('#FFBE58'),
        new THREE.Color('#FFBE58'),
        new THREE.Color('#FFBE58'),
      ],
    },
    uShrineLightInt: { value: [0, 0, 0, 0] },
    uShrineLightRadius: { value: [8, 8, 8, 8] },
    uFogColor: { value: new THREE.Color('#131216') },
    uFogDensity: { value: 0.032 },
    uWaveOrigin: { value: new THREE.Vector3(0, 0, 0) },
    uWaveRadius: { value: 0 },
    uWaveIntensity: { value: 0 },
    uDaylightMode: { value: 0 },
    uCeilingShadowY: { value: 6.5 },
    uCeilingShadowStrength: { value: 0.65 },
  };
}

export function setShrineLights(
  globals: GlobalShaderUniforms,
  lights: Array<{ pos: [number, number, number]; color?: string; intensity: number; radius?: number }>
): void {
  for (let i = 0; i < 4; i++) {
    const l = lights[i];
    if (l) {
      globals.uShrineLightPos.value[i].set(l.pos[0], l.pos[1], l.pos[2]);
      globals.uShrineLightCol.value[i].set(l.color ?? '#FFC25E');
      globals.uShrineLightInt.value[i] = l.intensity;
      globals.uShrineLightRadius.value[i] = l.radius ?? 8.5;
    } else {
      globals.uShrineLightInt.value[i] = 0;
    }
  }
}

export interface CelMaterialOptions {
  color?: THREE.Color | string;
  map?: THREE.Texture | null;
  muralMap?: THREE.Texture | null;
  muralPersistentReveal?: number;
  specularBlob?: number;
  emissiveColor?: THREE.Color | string;
  emissiveIntensity?: number;
  windStrength?: number;
  preserveColorInThangka?: number;
  doubleSided?: boolean;
  brushScale?: number;
  uvScale?: [number, number];
  alphaTest?: number;
  transparent?: boolean;
  opacity?: number;
  groundAO?: number; // Subtle darkening near y=0 floor seam so walls/props sit grounded
}

const CEL_VERTEX = /* glsl */ `
  uniform float uSteppedTime12;
  uniform float uWindStrength;
  uniform vec2 uUvScale;
  varying vec3 vWorldPos;
  varying vec3 vNormalWorld;
  varying vec2 vUv;

  void main() {
    vUv = uv * uUvScale;
    vec3 pos = position;

    if (uWindStrength > 0.001) {
      float pinFactor = clamp(1.0 - uv.y, 0.0, 1.0);
      float t = uSteppedTime12;
      float wave1 = sin(t * 7.5 + pos.x * 2.8 + pos.z * 2.1) * 0.14;
      float wave2 = cos(t * 11.3 + pos.y * 4.5 + pos.x * 1.9) * 0.07;
      pos.z += (wave1 + wave2) * uWindStrength * pinFactor;
      pos.x += sin(t * 5.2 + pos.y * 3.1) * 0.05 * uWindStrength * pinFactor;
    }

    vec4 worldPosition = modelMatrix * vec4(pos, 1.0);
    vWorldPos = worldPosition.xyz;
    vNormalWorld = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * worldPosition;
  }
`;

const CEL_FRAGMENT = /* glsl */ `
  uniform float uTime;
  uniform float uBloodOxygen;
  uniform float uAvidyaThreat;
  uniform vec3 uKeyLightDir;
  uniform vec3 uKeyLightColor;
  uniform float uKeyLightIntensity;
  uniform vec3 uAmbientColor;
  uniform vec3 uShadowTint;
  uniform vec3 uLampPos;
  uniform float uLampIntensity;
  uniform vec3 uLampColor;
  uniform vec3 uShrineLightPos[4];
  uniform vec3 uShrineLightCol[4];
  uniform float uShrineLightInt[4];
  uniform float uShrineLightRadius[4];
  uniform vec3 uFogColor;
  uniform float uFogDensity;
  uniform vec3 uWaveOrigin;
  uniform float uWaveRadius;
  uniform float uWaveIntensity;
  uniform float uDaylightMode;
  uniform float uCeilingShadowY;
  uniform float uCeilingShadowStrength;

  uniform vec3 uBaseColor;
  uniform sampler2D uMap;
  uniform float uHasMap;
  uniform sampler2D uMuralMap;
  uniform float uHasMuralMap;
  uniform float uMuralReveal;
  uniform float uSpecularBlob;
  uniform vec3 uEmissiveColor;
  uniform float uEmissiveIntensity;
  uniform float uPreservePop;
  uniform float uBrushScale;
  uniform float uOpacity;
  uniform float uAlphaTest;
  uniform float uGroundAO;

  varying vec3 vWorldPos;
  varying vec3 vNormalWorld;
  varying vec2 vUv;

  float hash31(vec3 p) {
    p = fract(p * 0.1031);
    p += dot(p, p.yzx + 33.33);
    return fract((p.x + p.y) * p.z);
  }

  float noise3D(vec3 p) {
    vec3 i = floor(p);
    vec3 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float n000 = hash31(i + vec3(0,0,0));
    float n100 = hash31(i + vec3(1,0,0));
    float n010 = hash31(i + vec3(0,1,0));
    float n110 = hash31(i + vec3(1,1,0));
    float n001 = hash31(i + vec3(0,0,1));
    float n101 = hash31(i + vec3(1,0,1));
    float n011 = hash31(i + vec3(0,1,1));
    float n111 = hash31(i + vec3(1,1,1));
    return mix(
      mix(mix(n000, n100, f.x), mix(n010, n110, f.x), f.y),
      mix(mix(n001, n101, f.x), mix(n011, n111, f.x), f.y),
      f.z
    );
  }

  void main() {
    vec4 texSample = uHasMap > 0.5 ? texture2D(uMap, vUv) : vec4(1.0);
    if (uAlphaTest > 0.0 && texSample.a < uAlphaTest) discard;

    vec3 albedo = uBaseColor * texSample.rgb;

    // Large-scale plaster weathering & grime variation so tiled walls NEVER look repetitive!
    float macroGrime = noise3D(vWorldPos * 0.34) * 0.65 + noise3D(vWorldPos * 0.92) * 0.35;
    albedo *= mix(0.76, 1.08, macroGrime);

    float brush = noise3D(vWorldPos * uBrushScale) * 0.6 + noise3D(vWorldPos * uBrushScale * 2.8) * 0.4;
    vec3 N = normalize(vNormalWorld + vec3(brush - 0.5, (brush - 0.5) * 0.4, 0.5 - brush) * 0.09);

    // Damaru world-space spherical mural dissolve
    float dissolveRim = 0.0;
    float muralBlend = uMuralReveal;
    float hypoxiaCritical = smoothstep(46.0, 29.0, uBloodOxygen);

    if (uWaveIntensity > 0.01) {
      float dist = length(vWorldPos - uWaveOrigin);
      float noisyDist = dist + (brush - 0.5) * 1.4;
      float insideWave = 1.0 - smoothstep(uWaveRadius - 0.9, uWaveRadius, noisyDist);
      float ringEdge = exp(-pow((noisyDist - uWaveRadius) * 2.2, 2.0)) * uWaveIntensity;
      dissolveRim = ringEdge;
      if (uHasMuralMap > 0.5) {
        muralBlend = clamp(max(muralBlend, insideWave * uWaveIntensity * (0.45 + 0.55 * hypoxiaCritical)), 0.0, 1.0);
      }
    }

    if (uHasMuralMap > 0.5 && muralBlend > 0.01) {
      vec3 muralCol = texture2D(uMuralMap, vUv).rgb;
      float edgeGlow = smoothstep(0.04, 0.28, muralBlend) * (1.0 - smoothstep(0.72, 0.98, muralBlend)) * uWaveIntensity;
      albedo = mix(albedo, muralCol, muralBlend);
      dissolveRim = max(dissolveRim, edgeGlow * 1.15);
    }

    // === DRAMATIC CHIAROSCURO 3-STEP LIGHTING (Real N·L, NEVER flat full-bright box room!) ===
    float rawNdl = max(dot(N, normalize(uKeyLightDir)), 0.0);
    float keyBand = smoothstep(0.08, 0.16, rawNdl) * 0.52 + smoothstep(0.52, 0.62, rawNdl) * 0.48;

    // Player Handheld Butter Lamp (Focused warm pool — falls off dramatically into shadow beyond 6.5m!)
    vec3 toLamp = uLampPos - vWorldPos;
    float lampDist = length(toLamp);
    vec3 Llamp = toLamp / max(lampDist, 0.001);
    float lampRange = clamp(1.0 - lampDist / 9.5, 0.0, 1.0);
    float lampAtten = uLampIntensity * lampRange * lampRange / (1.0 + 0.22 * lampDist);
    float lampFacing = max(dot(N, Llamp), 0.12);
    float lampLit = lampFacing * lampAtten;
    float lampBand = smoothstep(0.03, 0.12, lampLit) * 0.45 + smoothstep(0.20, 0.42, lampLit) * 0.65;

    // 4 Focused World Shrine / Altar / Sunbeam Pools (with genuine radius falloff!)
    vec3 shrineLightAccum = vec3(0.0);
    for (int i = 0; i < 4; i++) {
      float sint = uShrineLightInt[i];
      if (sint > 0.005) {
        vec3 toS = uShrineLightPos[i] - vWorldPos;
        float sd = length(toS);
        float sr = clamp(1.0 - sd / max(1.0, uShrineLightRadius[i]), 0.0, 1.0);
        float sa = sint * sr * sr / (1.0 + 0.14 * sd);
        float sf = max(dot(N, toS / max(sd, 0.001)), 0.16) * sa;
        float sb = smoothstep(0.03, 0.14, sf) * 0.48 + smoothstep(0.22, 0.48, sf) * 0.62;
        shrineLightAccum += uShrineLightCol[i] * sb;
      }
    }

    // Dramatic vertical shadow falloff (Indoors: rafters & upper recesses sink into deep mysterious gloom!)
    float ceilDark = smoothstep(uCeilingShadowY - 2.6, uCeilingShadowY + 0.4, vWorldPos.y) * uCeilingShadowStrength * (1.0 - uDaylightMode);
    // Subtle grounding contact shadow along floor junction (y < 0.45) on vertical surfaces
    float wallMask = 1.0 - abs(vNormalWorld.y);
    float floorContactAO = (1.0 - smoothstep(0.0, 0.55, vWorldPos.y)) * wallMask * uGroundAO;

    vec3 litDiffuse = uAmbientColor * (1.0 - ceilDark * 0.55)
                    + uKeyLightColor * uKeyLightIntensity * keyBand * (1.0 - ceilDark * 0.6)
                    + uLampColor * lampBand * 0.92
                    + shrineLightAccum * 0.95;

    float lightEnergy = dot(litDiffuse, vec3(0.3, 0.59, 0.11));

    // Velvety hue-shifted shadow tone (Deep oxidized indigo / smoked charcoal — NEVER muddy flat brown!)
    vec3 deepShadow = mix(albedo * 0.14, uShadowTint * 0.24, 0.55);
    vec3 col = mix(deepShadow, albedo * litDiffuse, smoothstep(0.06, 0.48, lightEnergy));
    col *= (1.0 - floorContactAO * 0.42);
    col *= (1.0 - ceilDark * 0.48);

    // Subtle hand-inked cross-hatching in mid-to-deep shadows
    float shadowMask = 1.0 - smoothstep(0.14, 0.48, lightEnergy);
    vec2 hatchCoord = (vWorldPos.xz + vWorldPos.xy) * 16.0;
    float hatchLine = smoothstep(0.70, 0.86, sin(hatchCoord.x + hatchCoord.y));
    col *= (1.0 - hatchLine * shadowMask * 0.22);

    // Sharp hand-painted Specular Blob (Brass / Bronze / Gold only)
    if (uSpecularBlob > 0.01) {
      vec3 V = normalize(cameraPosition - vWorldPos);
      vec3 H1 = normalize(normalize(uKeyLightDir) + V);
      vec3 H2 = normalize(Llamp + V);
      float spec = max(pow(max(dot(N, H1), 0.0), 32.0) * uKeyLightIntensity,
                       pow(max(dot(N, H2), 0.0), 24.0) * lampAtten);
      col += vec3(1.0, 0.86, 0.48) * step(0.48, spec) * uSpecularBlob;
    }

    // Black Thangka Collapse (Critical Hypoxia 45%-25% — Panel 2!)
    float mineralPop = clamp(uPreservePop + muralBlend * 1.15, 0.0, 1.0);
    vec3 thangkaCharcoal = mix(vec3(0.055, 0.048, 0.054), col * vec3(1.22, 1.08, 1.12), mineralPop);
    col = mix(col, thangkaCharcoal, hypoxiaCritical * (1.0 - uDaylightMode * 0.72) * 0.94);

    // Damaru golden-cinnabar ripple frontier
    if (dissolveRim > 0.01) {
      vec3 rimCol = mix(vec3(0.96, 0.76, 0.28), vec3(0.86, 0.22, 0.16), brush);
      col += rimCol * dissolveRim * 1.55;
    }

    col += uEmissiveColor * uEmissiveIntensity;

    // Atmospheric distance depth mist
    float viewDist = length(cameraPosition - vWorldPos);
    float fogFactor = 1.0 - exp(-pow(viewDist * uFogDensity, 1.45));
    col = mix(col, uFogColor, clamp(fogFactor, 0.0, 0.90));

    gl_FragColor = vec4(col, uOpacity * texSample.a);
  }
`;

export function createCelMaterial(
  globals: GlobalShaderUniforms,
  opts: CelMaterialOptions = {}
): THREE.ShaderMaterial {
  const baseColor = opts.color instanceof THREE.Color
    ? opts.color.clone()
    : new THREE.Color(opts.color ?? '#FFFFFF');
  const emissiveColor = opts.emissiveColor instanceof THREE.Color
    ? opts.emissiveColor.clone()
    : new THREE.Color(opts.emissiveColor ?? '#000000');

  const dummyTex = getWhiteTexture();

  return new THREE.ShaderMaterial({
    vertexShader: CEL_VERTEX,
    fragmentShader: CEL_FRAGMENT,
    side: opts.doubleSided ? THREE.DoubleSide : THREE.FrontSide,
    transparent: opts.transparent ?? false,
    uniforms: {
      uTime: globals.uTime,
      uSteppedTime12: globals.uSteppedTime12,
      uBloodOxygen: globals.uBloodOxygen,
      uAvidyaThreat: globals.uAvidyaThreat,
      uKeyLightDir: globals.uKeyLightDir,
      uKeyLightColor: globals.uKeyLightColor,
      uKeyLightIntensity: globals.uKeyLightIntensity,
      uAmbientColor: globals.uAmbientColor,
      uShadowTint: globals.uShadowTint,
      uLampPos: globals.uLampPos,
      uLampIntensity: globals.uLampIntensity,
      uLampColor: globals.uLampColor,
      uShrineLightPos: globals.uShrineLightPos,
      uShrineLightCol: globals.uShrineLightCol,
      uShrineLightInt: globals.uShrineLightInt,
      uShrineLightRadius: globals.uShrineLightRadius,
      uFogColor: globals.uFogColor,
      uFogDensity: globals.uFogDensity,
      uWaveOrigin: globals.uWaveOrigin,
      uWaveRadius: globals.uWaveRadius,
      uWaveIntensity: globals.uWaveIntensity,
      uDaylightMode: globals.uDaylightMode,
      uCeilingShadowY: globals.uCeilingShadowY,
      uCeilingShadowStrength: globals.uCeilingShadowStrength,

      uBaseColor: { value: baseColor },
      uMap: { value: opts.map ?? dummyTex },
      uHasMap: { value: opts.map ? 1.0 : 0.0 },
      uMuralMap: { value: opts.muralMap ?? dummyTex },
      uHasMuralMap: { value: opts.muralMap ? 1.0 : 0.0 },
      uMuralReveal: { value: opts.muralPersistentReveal ?? 0.0 },
      uSpecularBlob: { value: opts.specularBlob ?? 0.0 },
      uEmissiveColor: { value: emissiveColor },
      uEmissiveIntensity: { value: opts.emissiveIntensity ?? 0.0 },
      uWindStrength: { value: opts.windStrength ?? 0.0 },
      uPreservePop: { value: opts.preserveColorInThangka ?? 0.0 },
      uBrushScale: { value: opts.brushScale ?? 1.5 },
      uUvScale: { value: new THREE.Vector2(opts.uvScale?.[0] ?? 1, opts.uvScale?.[1] ?? 1) },
      uOpacity: { value: opts.opacity ?? 1.0 },
      uAlphaTest: { value: opts.alphaTest ?? 0.0 },
      uGroundAO: { value: opts.groundAO ?? 0.85 },
    },
  });
}

let cachedWhiteTex: THREE.DataTexture | null = null;
export function getWhiteTexture(): THREE.DataTexture {
  if (!cachedWhiteTex) {
    const data = new Uint8Array([255, 255, 255, 255]);
    cachedWhiteTex = new THREE.DataTexture(data, 1, 1);
    cachedWhiteTex.needsUpdate = true;
  }
  return cachedWhiteTex;
}
