import * as THREE from 'three'; import { PALETTE } from '../data/palette';
export type GlobalShaderUniforms = ReturnType<typeof createGlobalUniforms>;
export const pigments = { plain:0, rock:1, sand:2, plaster:3, paving:4, wood:5, snow:6, paint:7, metal:8, cloth:9, gilt:10, amber:11, rec:12 };
export const hashGLSL = (scale: string, bias: string) => `float hash21(vec2 p){p=fract(p*vec2(${scale}));p+=dot(p,p+${bias});return fract(p.x*p.y);}`;
export function createGlobalUniforms() {
  return {
    uSunDepth: { value: null as THREE.Texture | null }, uSunMatrix: { value: new THREE.Matrix4() }, uShaftStart: { value: new THREE.Vector3() }, uShaftEnd: { value: new THREE.Vector3() },
    uTime: { value: 0 }, uSteppedTime12: { value: 0 }, uSteppedTime10: { value: 0 }, uBloodOxygen: { value: 92 }, uAvidyaThreat: { value: 0 }, uKeyLightDir: { value: new THREE.Vector3(0.4, 0.85, 0.35).normalize() },
    uKeyLightColor: { value: new THREE.Color('#F2D9AE') }, uKeyLightIntensity: { value: 0.55 }, uAmbientColor: { value: new THREE.Color('#201D24') }, uShadowTint: { value: new THREE.Color(PALETTE.oxidizedIndigo) },
    uLampPos: { value: new THREE.Vector3(0, 1.5, 0) }, uLampIntensity: { value: 1.3 }, uLampColor: { value: new THREE.Color('#FFBE5C') }, uShrineLightPos: { value: Array.from({ length: 4 }, () => new THREE.Vector3(0, 2, 0)) },
    uShrineLightCol: { value: Array.from({ length: 4 }, () => new THREE.Color('#FFBE58')) }, uShrineLightInt: { value: [0, 0, 0, 0] }, uShrineLightRadius: { value: [8, 8, 8, 8] },
    uFogColor: { value: new THREE.Color('#131216') }, uFogDensity: { value: 0.032 }, uWaveOrigin: { value: new THREE.Vector3() }, uWaveRadius: { value: 0 }, uWaveIntensity: { value: 0 },
    uDaylightMode: { value: 0 }, uCeilingShadowY: { value: 6.5 }, uCeilingShadowStrength: { value: 0.65 }, };
}
export function lightRig(
  root: THREE.Group, globals: GlobalShaderUniforms, center: [number, number, number], extent: number, source?: [number, number, number], target?: [number, number, number]
) {
  globals.uSunDepth.value = null; globals.uSunMatrix.value.makeScale(0, 0, 0).setPosition(3, 3, 3); globals.uShaftStart.value.set(...(source ?? [0, 0, 0] as const)); globals.uShaftEnd.value.set(...(target ?? [0, 0, 0] as const));
  globals.uCeilingShadowStrength.value = 0; if (extent > 0) root.userData.sunRig = { globals, center, extent }; }
export function setShrineLights(
  globals: GlobalShaderUniforms, lights: Array<{ pos: [number, number, number]; color?: string; intensity: number; radius?: number }>
): void {
  for (let i = 0; i < 4; i++) {
    const l = lights[i];
    if (l) {
      globals.uShrineLightPos.value[i].set(...l.pos); globals.uShrineLightCol.value[i].set(l.color ?? '#FFC25E'); globals.uShrineLightInt.value[i] = l.intensity; globals.uShrineLightRadius.value[i] = l.radius ?? 8.5;
    } else globals.uShrineLightInt.value[i] = 0; }
}
export interface CelMaterialOptions { baked?: boolean; weathering?: number; color?: THREE.Color | string; map?: THREE.Texture | null;
  muralMap?: THREE.Texture | null; muralPersistentReveal?: number; specularBlob?: number; emissiveColor?: THREE.Color | string; emissiveIntensity?: number; windStrength?: number;
  preserveColorInThangka?: number; doubleSided?: boolean; brushScale?: number; uvScale?: [number, number]; alphaTest?: number; transparent?: boolean; opacity?: number; groundAO?: number; }
const CEL_VERTEX = /* glsl */ ` uniform float uSteppedTime12, uWindStrength;
#ifdef BAKED
  attribute float pigment; flat out float vPigment;
#endif
uniform vec2 uUvScale; varying vec3 vWorldPos, vNormalWorld, vTint; varying vec2 vUv;
void main() {
  vUv = uv * uUvScale; vec3 pos = position, n = normal; vTint = vec3(1.0);
  #ifdef USE_COLOR
    vTint = color.rgb;
  #endif
  #ifdef USE_INSTANCING
    pos = (instanceMatrix * vec4(pos, 1.0)).xyz; n = mat3(instanceMatrix) * n;
  #endif
  float wind = uWindStrength;
  #ifdef BAKED
    vPigment = pigment; wind = max(0.0, -pigment);
  #endif
  if (wind > 0.001) {
    float pin = clamp(1.0 - uv.y, 0.0, 1.0), t = uSteppedTime12; pos.z += (sin(t * 7.5 + pos.x * 2.8 + pos.z * 2.1) * 0.14 + cos(t * 11.3 + pos.y * 4.5 + pos.x * 1.9) * 0.07) * wind * pin;
    pos.x += sin(t * 5.2 + pos.y * 3.1) * 0.05 * wind * pin; }
  vec4 wp = modelMatrix * vec4(pos, 1.0); vWorldPos = wp.xyz; vNormalWorld = normalize((vec4(normalMatrix * n, 0.0) * viewMatrix).xyz); gl_Position = projectionMatrix * viewMatrix * wp;
}`; const CEL_FRAGMENT = /* glsl */ ` uniform sampler2D uSunDepth, uMap, uMuralMap;
#ifdef BAKED
  flat in float vPigment; uniform sampler2D uRock, uSand, uPaving, uPaint;
#endif
uniform mat4 uSunMatrix; uniform vec3 uShaftStart, uShaftEnd, uKeyLightDir, uKeyLightColor, uAmbientColor, uShadowTint; uniform vec3 uLampPos, uLampColor, uFogColor, uWaveOrigin, uBaseColor, uEmissiveColor;
uniform vec3 uShrineLightPos[4], uShrineLightCol[4]; uniform float uShrineLightInt[4], uShrineLightRadius[4]; uniform float uWeathering, uWindStrength, uBloodOxygen, uKeyLightIntensity, uLampIntensity, uFogDensity;
uniform float uWaveRadius, uWaveIntensity, uDaylightMode, uCeilingShadowY, uCeilingShadowStrength; uniform float uHasMap, uHasMuralMap, uMuralReveal, uSpecularBlob, uEmissiveIntensity;
uniform float uPreservePop, uBrushScale, uOpacity, uAlphaTest, uGroundAO; varying vec3 vWorldPos, vNormalWorld, vTint; varying vec2 vUv;
float fastNoise(vec3 p) { vec3 s = sin(p * vec3(1.13, 1.47, 1.31) + cos(p.yzx * vec3(1.73, 1.29, 1.61))); return dot(s, vec3(0.18, 0.17, 0.15)) + 0.5; }
float sunlight(vec3 n) {
  vec3 clip = (uSunMatrix * vec4(vWorldPos + n * 0.024, 1.0)).xyz; if (max(max(abs(clip.x), abs(clip.y)), abs(clip.z)) > 0.998) return 1.0; vec3 c = clip * 0.5 + 0.5; float o = 0.00055;
  return 0.5 * (step(c.z - 0.00042, texture2D(uSunDepth, c.xy + vec2(-o, o)).r) + step(c.z - 0.00042, texture2D(uSunDepth, c.xy + vec2(o, -o)).r)); }
float pigmentBand(float e) { float p = 0.018 + min(fwidth(e), 0.05); return 0.37 * e + 0.29 * smoothstep(0.12 - p, 0.12 + p, e) + 0.34 * smoothstep(0.53 - p, 0.53 + p, e); }
float pool(vec3 d, vec3 n, float rad) {
  float dist2 = dot(d, d), r2 = rad * rad; if (dist2 >= r2) return 0.0; float invD = inversesqrt(max(0.0001, dist2)); float reach = 1.0 - dist2 / r2;
  return (0.09 + 0.91 * max(0.0, dot(n, d * invD))) * reach * reach / (1.0 + 0.29 * dist2); }
void main() {
  #ifdef BAKED
    float finish = vPigment < 0.0 ? CLOTH : vPigment; float uWindStrength = -vPigment, uWeathering = finish; float uBrushScale = finish == CLOTH ? 14.0 : finish == SNOW ? 2.2 : 1.5;
    float uSpecularBlob = finish == METAL ? 0.85 : finish == GILT ? 0.6 : 0.0; float uPreservePop = finish >= GILT ? 1.0 : finish == METAL ? 0.7 : finish == CLOTH ? 0.58 : finish == PAINT ? 0.68 : 0.0;
    vec3 uEmissiveColor = finish == REC ? vec3(1.,.055,.015) : vec3(.67,.375,.087); float uEmissiveIntensity = finish == GILT ? .08 : finish == AMBER ? .55 : finish == REC ? 1.15 : 0.;
  #endif
  vec3 normalDir = normalize(vNormalWorld) * (gl_FrontFacing ? 1.0 : -1.0); float grime = fastNoise(vWorldPos * 0.85) * 0.68 + fastNoise(vWorldPos * 3.1) * 0.32; float brush = fastNoise(vWorldPos * uBrushScale * vec3(3.6, 9.5, 2.8));
  vec3 N = normalize(normalDir + (brush - 0.5) * vec3(0.075, 0.04, -0.09)); vec4 tex = vec4(1.0);
  if (uWeathering > 0.5 && uWeathering < 4.5) {
    vec3 a = abs(normalDir), c = (vWorldPos + (grime - 0.5) * vec3(0.36, 0.12, 0.34)) / (uWeathering == 2.0 ? 12.0 : 5.9); vec2 puv = a.y > max(a.x, a.z) ? c.xz : (a.x > a.z ? c.zy : c.xy);
    #ifdef BAKED
      vec3 pig = uWeathering == SAND ? texture2D(uSand, puv).rgb : uWeathering == PAVING ? texture2D(uPaving, puv).rgb : texture2D(uRock, puv).rgb;
    #else
      vec3 pig = texture2D(uMap, puv).rgb;
    #endif
    float val = dot(pig, vec3(0.24, 0.62, 0.14)); float op = uWeathering == 3.0 ? 0.21 + 0.59 * smoothstep(0.51, 0.66, grime) : (uWeathering == 1.0 ? 0.46 : 0.78); tex.rgb = mix(vec3(1.0), vec3(val * 1.96) + pig * 0.23, op);
    if (uWeathering == 3.0 || uWeathering == 1.0) {
      float er = grime + 0.16 * (brush - 0.5) + 0.1 * (val - 0.5); float fl = smoothstep(0.61, 0.65, er); tex.rgb *= mix(vec3(1.0), vec3(0.79, 0.69, 0.59), fl) * (1.0 - fl * (1.0 - smoothstep(0.65, 0.686, er)) * 0.18); }
  }
  #ifdef BAKED
  else if (finish == PAINT) tex = texture2D(uPaint, vUv);
  #endif
  else if (uHasMap > 0.5) {
    tex = texture2D(uMap, vUv);
  } else if (uWeathering == 5.0) {
    tex.rgb *= 0.88 + 0.12 * sin(dot(vWorldPos, vec3(29.0, 92.0, 17.0)) + 16.0 * grime);
  } else if (uWeathering == 6.0) { tex.rgb = mix(vec3(0.58, 0.61, 0.71), vec3(1.14), smoothstep(0.24, 0.68, 0.58 * grime + 0.42 * fastNoise(vWorldPos * vec3(0.69, 1.0, 5.7) + grime * 3.0))); }
  if (uAlphaTest > 0.0 && tex.a < uAlphaTest) discard; vec3 albedo = uBaseColor * vTint * tex.rgb;
  if (uWindStrength > 0.0) {
    vec2 ctr = (vUv - vec2(0.5, 0.52)) * vec2(1.0, 1.32); float rad = length(ctr), ft = max(0.009, fwidth(rad)); float ln = min(min(abs(rad - 0.23), abs(rad - 0.17)),
      min(max(rad - 0.165, abs(sin(atan(ctr.y, ctr.x) * 4.0)) * rad), abs(max(abs(ctr.x), abs(ctr.y) * 0.79) - 0.426)));
    albedo *= 1.0 - (1.0 - smoothstep(0.0, ft, ln)) * (1.0 - smoothstep(0.024, 0.071, ft)) * (0.48 + 0.4 * brush); }
  albedo *= mix(vec3(0.58, 0.57, 0.62), vec3(1.11, 1.09, 1.04), smoothstep(0.25, 0.68, grime + brush * 0.16)) * (0.94 + 0.12 * brush); float dissolveRim = 0.0, muralBlend = uMuralReveal;
  float hypoxiaCritical = 1.0 - smoothstep(29.0, 46.0, uBloodOxygen);
  if (uWaveIntensity > 0.01) {
    float nd = length(vWorldPos - uWaveOrigin) + (brush - 0.5) * 1.4; dissolveRim = exp(-pow(abs(nd - uWaveRadius) * 2.2, 2.0)) * uWaveIntensity;
    if (uHasMuralMap > 0.5) muralBlend = clamp(max(muralBlend, (1.0 - smoothstep(uWaveRadius - 0.9, uWaveRadius, nd)) * uWaveIntensity * (0.45 + 0.55 * hypoxiaCritical)), 0.0, 1.0); }
  if (uHasMuralMap > 0.5 && muralBlend > 0.01) {
    float peel = smoothstep(0.31, 0.39, muralBlend + 0.81 * (grime - 0.41) + 0.09 * (brush - 0.5)); albedo = mix(albedo, texture2D(uMuralMap, vUv).rgb, peel);
    dissolveRim = max(dissolveRim, smoothstep(0.04, 0.28, muralBlend) * (1.0 - smoothstep(0.72, 0.98, muralBlend)) * uWaveIntensity * 1.15); }
  float ceiling = smoothstep(uCeilingShadowY - 2.2, uCeilingShadowY + 0.75, vWorldPos.y) * uCeilingShadowStrength; float contact = (1.0 - smoothstep(0.0, 0.45, vWorldPos.y)) * (1.0 - abs(N.y)) * uGroundAO;
  vec3 viewDir = normalize(cameraPosition - vWorldPos); float ndl = max(0.0, dot(N, uKeyLightDir)); float directional = pigmentBand(ndl); float visibility = (ndl > 0.001 && uKeyLightIntensity > 0.01) ? sunlight(N) : 1.0;
  float key = uKeyLightIntensity * directional * mix(0.09, 1.0, visibility); vec3 light = (uAmbientColor + vec3(0.049, 0.051, 0.064) + key * uKeyLightColor) * (1.0 - ceiling * 0.89); vec3 hand = uLampPos - vWorldPos;
  float lamp = uLampIntensity > 0.01 ? pool(hand, N, 6.7) * uLampIntensity : 0.0; if (lamp > 0.001) light += mix(uLampColor, vec3(1.0, 0.75, 0.49), 0.57) * (lamp * 0.91 + 0.22 * pigmentBand(lamp));
  float spec = uSpecularBlob > 0.0 ? max(pow(max(dot(N, normalize(uKeyLightDir + viewDir)), 0.0), 40.0) * key, pow(max(dot(N, normalize(normalize(hand) + viewDir)), 0.0), 24.0) * lamp) : 0.0;
  for (int i = 0; i < 4; i++) {
    if (uShrineLightInt[i] < 0.01) continue; vec3 delta = uShrineLightPos[i] - vWorldPos; float lit = pool(delta, N, uShrineLightRadius[i]) * uShrineLightInt[i]; if (lit <= 0.0) continue;
    light += uShrineLightCol[i] * (1.18 * lit + 0.33 * pigmentBand(lit)); if (uSpecularBlob > 0.0) spec = max(spec, pow(max(0.0, dot(N, normalize(normalize(delta) + viewDir))), 24.0) * lit); }
  if (uShaftStart.y > 0.0 && ndl > 0.001) {
    vec3 axis = uShaftEnd - uShaftStart; float along = dot(vWorldPos - uShaftStart, axis) / dot(axis, axis); vec3 off = vWorldPos - (uShaftStart + axis * along);
    float cut = 1.0 - smoothstep(0.8, 1.04, length(off) / mix(0.74, 1.62, clamp(along, 0.0, 1.0)));
    if (cut > 0.001) { float bars = smoothstep(0.07, 0.18, abs(fract(dot(off, vec3(0.9, 0.0, -0.46)) * 3.4) - 0.5)); light += vec3(2.21, 1.87, 1.28) * cut * (0.45 + 0.55 * bars) * directional * visibility; } }
  float energy = dot(light, vec3(0.29, 0.58, 0.13)), shade = 1.0 - smoothstep(0.04, 0.39, energy); vec3 col = albedo * light + uShadowTint * shade * 0.19; float hatch = dot(vWorldPos, vec3(47.0, 61.0, -38.0)) + brush * 3.0;
  col *= (1.0 - contact * 0.53) * (1.0 - smoothstep(0.82, 0.98, sin(hatch)) * (1.0 - smoothstep(1.0, 3.0, fwidth(hatch))) * shade * 0.23);
  if (uSpecularBlob > 0.0) col += vec3(1.0, 0.78, 0.42) * (smoothstep(0.086, 0.21, spec) + pow(1.0 - clamp(dot(N, viewDir), 0.0, 1.0), 3.0) * min(energy, 1.0) * 0.51) * uSpecularBlob;
  if (uHasMuralMap > 0.5) col += albedo * (0.24 + 0.21 * muralBlend);
  if (hypoxiaCritical > 0.005) {
    float pop = clamp(uPreservePop + muralBlend * 1.15, 0.0, 1.0); col = mix(col, mix(vec3(0.006, 0.005, 0.008) + col * 0.033, col * vec3(1.22, 1.08, 1.12), pop), hypoxiaCritical * (1.0 - uDaylightMode * 0.72) * 0.94); }
  if (dissolveRim > 0.01) col += mix(vec3(0.96, 0.76, 0.28), vec3(0.86, 0.22, 0.16), brush) * dissolveRim * 1.55; col += uEmissiveColor * uEmissiveIntensity;
  float fog = 1.0 - exp(-pow(length(cameraPosition - vWorldPos) * uFogDensity, 1.45)); col = mix(col, uFogColor, clamp(fog, 0.0, 0.9)); col = col / (1.0 + max(vec3(0.0), col - 0.57) * 0.82);
  gl_FragColor = vec4(sRGBTransferOETF(vec4(max(col, vec3(0.0)), 1.0)).rgb, uOpacity * tex.a);
}`; let whiteTex: THREE.DataTexture | null = null;
export function getWhiteTexture(): THREE.DataTexture { if (!whiteTex) { whiteTex = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); whiteTex.needsUpdate = true; } return whiteTex; }
export function createCelMaterial(globals: GlobalShaderUniforms, opts: CelMaterialOptions = {}): THREE.ShaderMaterial {
  const dummy = getWhiteTexture(); const baseColor = opts.color instanceof THREE.Color ? opts.color.clone() : new THREE.Color(opts.color ?? '#FFFFFF');
  const emissiveColor = opts.emissiveColor instanceof THREE.Color ? opts.emissiveColor.clone() : new THREE.Color(opts.emissiveColor ?? '#000000');
  return new THREE.ShaderMaterial({
    vertexColors: !!opts.baked, defines: opts.baked ? { BAKED:1, ...Object.fromEntries(Object.entries(pigments).map(([name, id]) => [name.toUpperCase(), `${id}.0`])) } : {}, vertexShader: CEL_VERTEX, fragmentShader: CEL_FRAGMENT,
    side: opts.doubleSided ? THREE.DoubleSide : THREE.FrontSide, transparent: opts.transparent ?? false,
    uniforms: { ...globals, uRock:{value:dummy}, uSand:{value:dummy}, uPaving:{value:dummy}, uPaint:{value:dummy}, uWeathering: { value: opts.weathering ?? 0 }, uBaseColor: { value: baseColor },
      uMap: { value: opts.map ?? dummy }, uHasMap: { value: opts.map ? 1 : 0 }, uMuralMap: { value: opts.muralMap ?? dummy }, uHasMuralMap: { value: opts.muralMap ? 1 : 0 },
      uMuralReveal: { value: opts.muralPersistentReveal ?? 0 }, uSpecularBlob: { value: opts.specularBlob ?? 0 }, uEmissiveColor: { value: emissiveColor }, uEmissiveIntensity: { value: opts.emissiveIntensity ?? 0 },
      uWindStrength: { value: opts.windStrength ?? 0 }, uPreservePop: { value: opts.preserveColorInThangka ?? 0 }, uBrushScale: { value: opts.brushScale ?? 1.5 }, uUvScale: { value: new THREE.Vector2(...(opts.uvScale ?? [1, 1])) },
      uOpacity: { value: opts.opacity ?? 1 }, uAlphaTest: { value: opts.alphaTest ?? 0 }, uGroundAO: { value: opts.groundAO ?? 0.85 }, },
  });
}
