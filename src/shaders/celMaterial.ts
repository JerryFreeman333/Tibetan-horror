import * as THREE from 'three';
import { COLORS } from '../data/palette';

export interface GlobalShaderUniforms {
  uSunDepth: { value: THREE.Texture | null };
  uSunMatrix: { value: THREE.Matrix4 };
  uShaftStart: { value: THREE.Vector3 };
  uShaftEnd: { value: THREE.Vector3 };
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
    uSunDepth: { value: null },
    uSunMatrix: { value: new THREE.Matrix4() },
    uShaftStart: { value: new THREE.Vector3() },
    uShaftEnd: { value: new THREE.Vector3() },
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

export function lightRig(root: THREE.Group, globals: GlobalShaderUniforms, center: [number, number, number], extent: number,
  source?: [number, number, number], target?: [number, number, number]) {
  globals.uSunDepth.value = null;
  globals.uSunMatrix.value.makeScale(0, 0, 0);
  globals.uSunMatrix.value.setPosition(3, 3, 3);
  globals.uShaftStart.value.set(...(source ?? [0, 0, 0] as const));
  globals.uShaftEnd.value.set(...(target ?? [0, 0, 0] as const));
  globals.uCeilingShadowStrength.value = 0;
  if (extent > 0) root.userData.sunRig = { globals, center, extent };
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
  vertexColors?: boolean;
  weathering?: number;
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
  varying vec3 vTint;

  void main() {
    vUv = uv * uUvScale;
    vec3 pos = position;
    vTint = vec3(1.0);
    #ifdef USE_COLOR
      vTint = color.rgb;
    #endif
    vec3 localNormal = normal;
    #ifdef USE_INSTANCING
      pos = (instanceMatrix * vec4(pos, 1.0)).xyz;
      localNormal = mat3(instanceMatrix) * localNormal;
    #endif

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
    vNormalWorld = normalize((vec4(normalMatrix * localNormal, 0.0) * viewMatrix).xyz);
    gl_Position = projectionMatrix * viewMatrix * worldPosition;
  }
`;

const CEL_FRAGMENT = /* glsl */ `
  uniform sampler2D uSunDepth;
  uniform mat4 uSunMatrix;
  uniform vec3 uShaftStart;
  uniform vec3 uShaftEnd;
  uniform float uWeathering;
  uniform float uWindStrength;
  varying vec3 vTint;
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

  float sunlight(vec3 normalDir) {
    vec3 clip = (uSunMatrix * vec4(vWorldPos + normalDir * 0.022, 1.0)).xyz;
    if (max(max(abs(clip.x), abs(clip.y)), abs(clip.z)) > 0.998) return 1.;
    vec3 coord = clip * 0.5 + 0.5;
    float visible = 0.;
    for (int corner = 0; corner < 4; corner++) {
      vec2 offset = (vec2(corner % 2, corner / 2) - 0.5) / 1536.;
      visible += step(coord.z - 0.00036, texture2D(uSunDepth, coord.xy + offset).r);
    }
    return 0.25 * visible;
  }

  float pigmentBand(float energy) {
    float penumbra = 0.016 + min(fwidth(energy), 0.05);
    return 0.37 * energy + 0.29 * smoothstep(0.12 - penumbra, 0.12 + penumbra, energy)
      + 0.34 * smoothstep(0.53 - penumbra, 0.53 + penumbra, energy);
  }

  float pool(vec3 delta, vec3 normalDir, float radius) {
    float dist = length(delta);
    float facing = max(0., dot(normalDir, delta / max(0.001, dist)));
    float reach = max(0., 1. - dist * dist / (radius * radius));
    return (0.09 + 0.91 * facing) * reach * reach / (1. + 0.29 * dist * dist);
  }

  void main() {
    vec3 normalDir = normalize(vNormalWorld) * (gl_FrontFacing ? 1. : -1.);
    float grime = noise3D(vWorldPos * 0.69) * 0.7 + noise3D(vWorldPos * 2.9) * 0.3;
    float brush = noise3D(vWorldPos * uBrushScale * vec3(4., 11., 3.));
    vec3 N = normalize(normalDir + (brush - 0.5) * vec3(0.077, 0.04, -0.093));
    vec4 texSample = vec4(1.);
    if (uWeathering > 0.5 && uWeathering < 4.5) {
      vec3 coords = (vWorldPos + (grime - 0.5) * vec3(0.39, 0.13, 0.36));
      vec3 weights = pow(abs(normalDir), vec3(5.));
      weights /= dot(weights, vec3(1.));
      float tile = uWeathering == 2. ? 12. : 5.9;
      coords /= tile;
      vec3 pigment = texture2D(uMap, coords.zy).rgb * weights.x + texture2D(uMap, coords.xz).rgb * weights.y
                   + texture2D(uMap, coords.xy).rgb * weights.z;
      float value = dot(pigment, vec3(0.24, 0.62, 0.14));
      float opacity = uWeathering == 3. ? 0.21 + 0.59 * smoothstep(0.51, 0.66, grime) : (uWeathering == 1. ? 0.46 : 0.78);
      texSample.rgb = mix(vec3(1.), vec3(value * 1.96) + pigment * 0.23, opacity);
      if (uWeathering == 3. || uWeathering == 1.) {
        float erosion = grime + 0.16 * (brush - 0.5) + 0.1 * (value - 0.5);
        float flake = smoothstep(0.61, 0.65, erosion);
        float lip = flake * (1. - smoothstep(0.65, 0.686, erosion));
        texSample.rgb *= mix(vec3(1.), vec3(0.79, 0.69, 0.59), flake) * (1. - lip * 0.18);
      }
    } else if (uHasMap > 0.5) {
      texSample = texture2D(uMap, vUv);
    } else if (uWeathering == 5.) {
      float grain = sin(dot(vWorldPos, vec3(29., 92., 17.)) + 18. * grime + 3. * brush);
      texSample.rgb *= 0.88 + 0.12 * grain;
    } else if (uWeathering == 6.) {
      float scour = noise3D(vWorldPos * vec3(0.69, 1., 5.7) + grime * 3.5);
      texSample.rgb = mix(vec3(0.58, 0.61, 0.71), vec3(1.14), smoothstep(0.24, 0.68, 0.58 * grime + 0.42 * scour));
    }
    if (uAlphaTest > 0.0 && texSample.a < uAlphaTest) discard;

    vec3 albedo = uBaseColor * vTint * texSample.rgb;
    if (uWindStrength > 0.) {
      vec2 center = (vUv - vec2(0.5, 0.52)) * vec2(1., 1.32);
      float radius = length(center);
      float angle = atan(center.y, center.x);
      float feather = max(0.009, fwidth(radius));
      float line = min(abs(radius - 0.23), abs(radius - 0.17));
      line = min(line, max(radius - 0.165, abs(sin(angle * 4.)) * radius));
      line = min(line, abs(max(abs(center.x), abs(center.y) * 0.79) - 0.426));
      float printMask = (1. - smoothstep(0., feather, line)) * (1. - smoothstep(0.024, 0.071, feather));
      albedo *= 1. - printMask * (0.48 + 0.4 * brush);
    }
    float wear = smoothstep(0.25, 0.68, grime + brush * 0.16);
    albedo *= mix(vec3(0.58, 0.57, 0.62), vec3(1.11, 1.09, 1.04), wear);
    albedo *= 0.94 + 0.12 * brush;

    // Damaru world-space spherical mural dissolve
    float dissolveRim = 0.0;
    float muralBlend = uMuralReveal;
    float hypoxiaCritical = 1. - smoothstep(29.0, 46.0, uBloodOxygen);

    if (uWaveIntensity > 0.01) {
      float dist = length(vWorldPos - uWaveOrigin);
      float noisyDist = dist + (brush - 0.5) * 1.4;
      float insideWave = 1.0 - smoothstep(uWaveRadius - 0.9, uWaveRadius, noisyDist);
      float ringEdge = exp(-pow(abs(noisyDist - uWaveRadius) * 2.2, 2.0)) * uWaveIntensity;
      dissolveRim = ringEdge;
      if (uHasMuralMap > 0.5) {
        muralBlend = clamp(max(muralBlend, insideWave * uWaveIntensity * (0.45 + 0.55 * hypoxiaCritical)), 0.0, 1.0);
      }
    }

    if (uHasMuralMap > 0.5 && muralBlend > 0.01) {
      vec3 muralCol = texture2D(uMuralMap, vUv).rgb;
      float edgeGlow = smoothstep(0.04, 0.28, muralBlend) * (1.0 - smoothstep(0.72, 0.98, muralBlend)) * uWaveIntensity;
      float peel = smoothstep(0.31, 0.39, muralBlend + 0.81 * (grime - 0.41) + 0.09 * (brush - 0.5));
      albedo = mix(albedo, muralCol, peel);
      dissolveRim = max(dissolveRim, edgeGlow * 1.15);
    }

    float ceiling = smoothstep(uCeilingShadowY - 2.2, uCeilingShadowY + 0.75, vWorldPos.y) * uCeilingShadowStrength;
    float contact = (1. - smoothstep(0., 0.45, vWorldPos.y)) * (1. - abs(N.y)) * uGroundAO;
    vec3 viewDir = normalize(cameraPosition - vWorldPos);
    float visibility = sunlight(N);
    float directional = pigmentBand(max(0., dot(N, uKeyLightDir)));
    float key = uKeyLightIntensity * directional * mix(0.09, 1., visibility);
    vec3 light = (uAmbientColor + vec3(0.049, 0.051, 0.064) + key * uKeyLightColor) * (1. - ceiling * 0.89);
    vec3 hand = uLampPos - vWorldPos;
    float lamp = pool(hand, N, 6.7) * uLampIntensity;
    light += mix(uLampColor, vec3(1., 0.75, 0.49), 0.57) * (lamp * 0.91 + 0.22 * pigmentBand(lamp));
    float spec = pow(max(dot(N, normalize(uKeyLightDir + viewDir)), 0.), 40.) * key;
    spec = max(spec, pow(max(dot(N, normalize(normalize(hand) + viewDir)), 0.), 24.) * lamp);
    for (int index = 0; index < 4; index++) {
      if (uShrineLightInt[index] < 0.01) continue;
      vec3 delta = uShrineLightPos[index] - vWorldPos;
      float lit = pool(delta, N, uShrineLightRadius[index]) * uShrineLightInt[index];
      light += uShrineLightCol[index] * (1.18 * lit + 0.33 * pigmentBand(lit));
      if (uSpecularBlob > 0.) spec = max(spec, pow(max(0., dot(N, normalize(normalize(delta) + viewDir))), 24.) * lit);
    }
    if (uShaftStart.y > 0.) {
      vec3 axis = uShaftEnd - uShaftStart;
      float along = dot(vWorldPos - uShaftStart, axis) / dot(axis, axis);
      vec3 offset = vWorldPos - (uShaftStart + axis * along);
      float width = mix(0.74, 1.62, clamp(along, 0., 1.));
      float cut = 1. - smoothstep(0.8, 1.04, length(offset) / width);
      float bars = smoothstep(0.07, 0.18, abs(fract(dot(offset, vec3(0.9, 0., -0.46)) * 3.4) - 0.5));
      light += vec3(2.21, 1.87, 1.28) * cut * (0.45 + 0.55 * bars) * directional * visibility;
    }
    float energy = dot(light, vec3(0.29, 0.58, 0.13));
    float shade = 1. - smoothstep(0.04, 0.39, energy);
    vec3 col = albedo * light + uShadowTint * shade * 0.19;
    float hatch = dot(vWorldPos, vec3(47., 61., -38.)) + brush * 3.;
    float stroke = smoothstep(0.82, 0.98, sin(hatch)) * (1. - smoothstep(1., 3., fwidth(hatch)));
    col *= (1. - contact * 0.53) * (1. - stroke * shade * 0.23);
    float rim = pow(1. - clamp(dot(N, viewDir), 0., 1.), 3.) * min(energy, 1.0);
    col += vec3(1., 0.78, 0.42) * (smoothstep(0.086, 0.21, spec) + rim * 0.51) * uSpecularBlob;
    if (uHasMuralMap > 0.5) col += albedo * (0.24 + 0.21 * muralBlend);

    float mineralPop = clamp(uPreservePop + muralBlend * 1.15, 0.0, 1.0);
    vec3 thangkaCharcoal = mix(vec3(0.006, 0.005, 0.008) + col * 0.033, col * vec3(1.22, 1.08, 1.12), mineralPop);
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
    vertexColors: opts.vertexColors ?? false,
    vertexShader: CEL_VERTEX,
    fragmentShader: CEL_FRAGMENT,
    side: opts.doubleSided ? THREE.DoubleSide : THREE.FrontSide,
    transparent: opts.transparent ?? false,
    uniforms: {
      uSunDepth: globals.uSunDepth,
      uSunMatrix: globals.uSunMatrix,
      uShaftStart: globals.uShaftStart,
      uShaftEnd: globals.uShaftEnd,
      uWeathering: { value: opts.weathering ?? 0 },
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
