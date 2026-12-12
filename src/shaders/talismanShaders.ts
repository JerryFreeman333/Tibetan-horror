import * as THREE from 'three';
import { GlobalShaderUniforms } from './celMaterial';

const UV_VERT = 'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}';
const WORLD_VERT = 'varying vec2 vUv;varying vec3 vWorldPos;void main(){vUv=uv;vec4 wp=modelMatrix*vec4(position,1.);vWorldPos=wp.xyz;gl_Position=projectionMatrix*viewMatrix*wp;}';
const HASH21 = 'float hash21(vec2 p){p=fract(p*vec2(234.34,435.345));p+=dot(p,p+34.23);return fract(p.x*p.y);}';

/** 手绘透明 RGBA Sprite 专用 Shader（第一人称手模、面具、鬼魅、无明巨影等） */
export function createIllustratedSpriteMaterial(
  globals: GlobalShaderUniforms, spriteTex: THREE.Texture,
  opts: { unlit?: boolean; wobble?: number; warmBoost?: number; goldRim?: number; depthWrite?: boolean } = {}
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true, side: THREE.DoubleSide, depthWrite: opts.depthWrite ?? true,
    uniforms: {
      uTime: globals.uTime, uSteppedTime12: globals.uSteppedTime12, uBloodOxygen: globals.uBloodOxygen,
      uLampIntensity: globals.uLampIntensity, uDaylightMode: globals.uDaylightMode,
      uMap: { value: spriteTex }, uTint: { value: new THREE.Color('#FFFFFF') }, uOpacity: { value: 1 },
      uDissolve: { value: 0 }, uUnlit: { value: opts.unlit ? 1 : 0 }, uWobble: { value: opts.wobble ?? 0 },
      uWarmBoost: { value: opts.warmBoost ?? 0.35 }, uGoldRim: { value: opts.goldRim ?? 0.5 }, uBuffaloEffect: { value: 0 },
      uWorldGamma: { value: (opts.depthWrite ?? true) ? 1 : 0 },
    },
    vertexShader: `uniform float uSteppedTime12,uWobble;varying vec2 vUv;void main(){vUv=uv;vec3 p=position;if(uWobble>0.001){p.x+=sin(uSteppedTime12*8.+uv.y*5.)*0.035*uWobble;p.y+=cos(uSteppedTime12*6.+uv.x*4.)*0.025*uWobble;}gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,
    fragmentShader: /* glsl */ `
      uniform float uTime, uBloodOxygen, uLampIntensity, uDaylightMode, uOpacity, uDissolve, uUnlit, uWarmBoost, uGoldRim, uBuffaloEffect, uWorldGamma;
      uniform sampler2D uMap; uniform vec3 uTint; varying vec2 vUv;
      ${HASH21}
      void main() {
        vec4 tex = texture2D(uMap, vUv);
        if (tex.a < 0.22) discard;
        if (uDissolve > 0.001) {
          float n = hash21(floor(vUv * 96.0)) * 0.55 + vUv.y * 0.45;
          if (n < uDissolve) discard;
          gl_FragColor = vec4(mix(vec3(1.75, 1.43, 0.63), tex.rgb * uTint, smoothstep(uDissolve, uDissolve + 0.14, n)), tex.a * uOpacity);
          return;
        }
        vec3 col = tex.rgb * uTint;
        if (uUnlit < 0.5) {
          float glow = clamp(uLampIntensity * 0.52 + uDaylightMode * 0.65, 0.45, 1.25);
          col *= mix(vec3(1.0), mix(vec3(0.86, 0.82, 0.88), vec3(1.08, 0.96, 0.82), clamp(uLampIntensity * 0.7, 0.0, 1.0)) * glow, uWarmBoost);
        }
        float crit = smoothstep(46.0, 26.0, uBloodOxygen);
        if (crit > 0.01 && uGoldRim > 0.01) {
          float mA = min(min(texture2D(uMap, vUv + vec2(-0.006, 0.0)).a, texture2D(uMap, vUv + vec2(0.006, 0.0)).a),
                         min(texture2D(uMap, vUv + vec2(0.0, 0.006)).a, texture2D(uMap, vUv + vec2(0.0, -0.006)).a));
          col += mix(vec3(0.96, 0.77, 0.32), vec3(0.92, 0.24, 0.16), smoothstep(25.0, 12.0, uBloodOxygen)) * clamp(1.0 - mA, 0.0, 1.0) * crit * uGoldRim * 1.4;
        }
        if (uBuffaloEffect > 0.5) col += vec3(0.22, 0.88, 0.80) * smoothstep(0.08, 0.0, abs(fract(length((vUv - vec2(0.5, 0.48)) * 2.2) * 2.5 - uTime * 0.8) - 0.5)) * 0.85;
        else if (uBuffaloEffect < -0.5) col = mix(col, vec3(0.88, 0.12, 0.08), smoothstep(0.88, 0.96, sin(vUv.x * 38.0 + sin(vUv.y * 22.0) * 2.5)) * 0.85);
        gl_FragColor = vec4(uWorldGamma > 0.5 ? sRGBTransferOETF(vec4(max(col, 0.0), 1.0)).rgb : col, tex.a * uOpacity);
      }`,
  });
}

/** 12 FPS 手绘黄铜酥油灯动态火苗 + 柔光晕 */
export function createLiveFlameMaterial(globals: GlobalShaderUniforms): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    uniforms: { uSteppedTime12: globals.uSteppedTime12, uIntensity: { value: 1 } },
    vertexShader: UV_VERT,
    fragmentShader: /* glsl */ `
      uniform float uSteppedTime12, uIntensity; varying vec2 vUv;
      void main() {
        if (uIntensity < 0.01) discard;
        vec2 p = (vUv - vec2(0.5, 0.22)) * vec2(2.4, 1.55);
        p.x -= (sin(uSteppedTime12 * 14.0) * 0.08 + cos(uSteppedTime12 * 9.5) * 0.05) * max(0.0, p.y) * 1.4;
        float w = mix(0.26, 0.02, clamp(p.y / 0.85, 0.0, 1.0)) * smoothstep(-0.18, 0.15, p.y);
        float d = abs(p.x) / max(0.001, w);
        float core = (1.0 - smoothstep(0.12, 0.49, d)) * smoothstep(-0.08, 0.08, p.y) * (1.0 - smoothstep(0.25, 0.75, p.y));
        float body = (1.0 - smoothstep(0.42, 0.81, d)) * smoothstep(-0.14, 0.05, p.y) * (1.0 - smoothstep(0.32, 0.94, p.y));
        vec2 q = p - vec2(0.0, 0.26);
        float aura = exp(-dot(q, q) * 4.4) * 0.79 * (1.0 - smoothstep(0.28, 0.49, length(vUv - 0.5)));
        vec3 col = vec3(1.0, 0.96, 0.82) * core * 1.6 + vec3(0.98, 0.68, 0.18) * body * 1.15 + vec3(0.92, 0.48, 0.12) * aura;
        gl_FragColor = vec4(col * uIntensity, clamp((core + body * 0.9 + aura * 0.7) * uIntensity, 0.0, 1.0));
      }`,
  });
}

/** 无缝全景手绘天空穹顶 Shader */
export function createSkyDomeMaterial(globals: GlobalShaderUniforms, skyTex: THREE.Texture): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false,
    uniforms: {
      uMap: { value: skyTex }, uTime: globals.uTime, uBloodOxygen: globals.uBloodOxygen,
      uTint: { value: new THREE.Color('#FFFFFF') }, uSpinSpeed: { value: 0 },
      uApocalypse: { value: 0 }, uFlameFade: { value: 0 }, uHaze: globals.uFogColor,
    },
    vertexShader: UV_VERT,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap; uniform vec3 uTint, uHaze;
      uniform float uTime, uBloodOxygen, uSpinSpeed, uApocalypse, uFlameFade; varying vec2 vUv;
      void main() {
        float drift = sin(uTime * 0.14) * uSpinSpeed * 2.5;
        vec2 suv = vec2(abs(fract(vUv.x + drift * (1.0 - uApocalypse)) * 2.0 - 1.0), clamp((vUv.y - 0.5) * 1.83 + mix(0.285, 0.382, uApocalypse), 0.003, 0.997));
        suv.x = clamp(suv.x + drift * uApocalypse * smoothstep(0.12, 0.38, distance(suv, vec2(0.5, 0.7))), 0.002, 0.998);
        vec3 col = texture2D(uMap, suv).rgb * uTint;
        col = mix(col, vec3(0.97, 0.83, 0.58) * (0.76 + col.r * 0.24), uFlameFade);
        col = mix(uHaze, col, smoothstep(0.32, 0.48, vUv.y));
        col = mix(col, col * vec3(1.2, 0.72, 0.65), (1.0 - smoothstep(12.0, 26.0, uBloodOxygen)) * 0.45);
        gl_FragColor = vec4(sRGBTransferOETF(vec4(max(col, 0.0), 1.0)).rgb, 1.0);
      }`,
  });
}

/** TAL-01 Shader_MantraReveal */
export function createMantraRevealMaterial(globals: GlobalShaderUniforms, mantraTex: THREE.Texture): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    uniforms: {
      uTime: globals.uTime, uBloodOxygen: globals.uBloodOxygen, uMap: { value: mantraTex }, uActivated: { value: 0 },
      uWaveOrigin: globals.uWaveOrigin, uWaveRadius: globals.uWaveRadius, uWaveIntensity: globals.uWaveIntensity,
    },
    vertexShader: WORLD_VERT,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap; uniform vec3 uWaveOrigin;
      uniform float uTime, uBloodOxygen, uActivated, uWaveRadius, uWaveIntensity;
      varying vec2 vUv; varying vec3 vWorldPos;
      void main() {
        float corrupt = smoothstep(22.0, 12.0, uBloodOxygen);
        vec2 uv = vUv + (corrupt > 0.01 ? vec2(sin(vUv.y * 28.0 + uTime * 9.0), cos(vUv.x * 24.0 - uTime * 7.5)) * 0.018 * corrupt : vec2(0.0));
        vec4 tex = texture2D(uMap, uv);
        if (tex.a < 0.05) discard;
        float wBoost = uWaveIntensity > 0.01 ? (1.0 - smoothstep(uWaveRadius - 1.0, uWaveRadius, length(vWorldPos - uWaveOrigin))) * uWaveIntensity : 0.0;
        float vis = max(max(smoothstep(50.0, 34.0, uBloodOxygen), wBoost), uActivated);
        vec3 col = mix(vec3(0.88, 0.24, 0.16), vec3(0.98, 0.80, 0.34), tex.g * 0.78 + uActivated * 0.65) * (0.82 + 0.18 * sin(uTime * 3.4 + length(vUv - 0.5) * 12.0));
        col = mix(col, vec3(0.46, 0.04, 0.04) * (1.2 + 0.6 * sin(uTime * 15.0)), corrupt * 0.85);
        gl_FragColor = vec4(col * (1.15 + uActivated * 0.6), tex.a * (0.12 + 0.88 * vis));
      }`,
  });
}

/** TAL-02 / TAL-03 / TAL-07 Shader_TalismanCorrupt */
export function createTalismanMaterial(globals: GlobalShaderUniforms, talismanTex: THREE.Texture): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true, side: THREE.DoubleSide,
    uniforms: {
      uTime: globals.uTime, uSteppedTime12: globals.uSteppedTime12, uBloodOxygen: globals.uBloodOxygen,
      uMap: { value: talismanTex }, uWardFlash: { value: 0 }, uFlutter: { value: 0.14 },
    },
    vertexShader: `uniform float uSteppedTime12,uFlutter;varying vec2 vUv;void main(){vUv=uv;vec3 p=position;p.z+=sin(uSteppedTime12*8.+p.x*4.)*0.03*uFlutter*clamp(1.-uv.y,0.,1.);gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap; uniform float uTime, uBloodOxygen, uWardFlash; varying vec2 vUv;
      ${HASH21}
      void main() {
        float corrupt = smoothstep(22.0, 10.0, uBloodOxygen);
        vec2 uv = vUv;
        if (corrupt > 0.01) uv += vec2(sin(uv.y * 42.0 + uTime * 11.0) * cos(uv.x * 30.0 - uTime * 8.0), sin(uv.x * 35.0 + uTime * 9.0)) * 0.026 * corrupt;
        vec4 tex = texture2D(uMap, uv);
        if (tex.a < 0.12) discard;
        vec3 col = tex.rgb;
        if (uWardFlash > 0.01) col += vec3(0.98, 0.78, 0.30) * (0.45 + smoothstep(0.32, 0.5, max(abs(vUv.x - 0.5), abs(vUv.y - 0.5))) * 1.5) * uWardFlash;
        if (corrupt > 0.01) {
          float bleed = smoothstep(0.3, 0.8, sin(vUv.y * 18.0 - uTime * 2.5 + hash21(floor(vUv * 24.0)) * 6.28));
          vec3 charred = mix(mix(vec3(0.09, 0.07, 0.08), vec3(0.60, 0.06, 0.05), bleed * 0.75), vec3(0.02, 0.01, 0.02), 1.0 - smoothstep(0.25, 0.65, (tex.r + tex.g + tex.b) / 3.0));
          col = mix(col, charred, corrupt * 0.92);
        }
        gl_FragColor = vec4(sRGBTransferOETF(vec4(max(col, 0.0), 1.0)).rgb, tex.a);
      }`,
  });
}

/** 地底镇水暗河：深靛黑漆水面 + 螺旋水纹 + 鲁神眼纹 */
export function createLuWaterMaterial(globals: GlobalShaderUniforms): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: globals.uTime, uSteppedTime12: globals.uSteppedTime12, uEyeOpen: { value: 0 },
      uSealed: { value: 0 }, uLamp: globals.uLampPos, uStrength: globals.uLampIntensity,
    },
    vertexShader: WORLD_VERT,
    fragmentShader: /* glsl */ `
      uniform float uSteppedTime12, uEyeOpen, uSealed, uStrength; uniform vec3 uLamp; varying vec3 vWorldPos;
      float luEye(vec2 p, float open) {
        float x = p.x * 1.15, up = mix(0.04, 0.44, open) * (1.0 - x * x * 1.1);
        float inside = step(abs(p.y), max(0.0, up)) * step(abs(x), 0.95);
        float rim = (1.0 - smoothstep(0.006, 0.044, abs(abs(p.y) - max(0.0, up)))) * step(abs(x), 0.96);
        float pd = length(vec2(p.x * 1.35, p.y * 1.1));
        return clamp(rim * 0.95 + (1.0 - smoothstep(0.25, 0.32, pd)) * inside * open * 0.85 - (1.0 - smoothstep(0.10, 0.14, pd)) * inside * open * 0.55, 0.0, 1.0);
      }
      void main() {
        vec2 wp = vWorldPos.xz; float t = uSteppedTime12;
        vec2 wave = vec2(sin(wp.y * 16.0 + t * 1.7 + sin(wp.x * 4.0)), cos(wp.x * 7.0 + t + sin(wp.y * 6.0)));
        vec3 ray = reflect(normalize(vWorldPos - cameraPosition), normalize(vec3(wave.x * 0.064, 1.0, wave.y * 0.042)));
        vec3 ref = vWorldPos + ray * (1.48 / max(ray.y, 0.07));
        float streak = length((abs(ref.xz - vec2(0.0, -26.35)) - vec2(5.0, 5.85)) * vec2(1.3, 0.58));
        vec3 col = vec3(0.009, 0.021, 0.028) + vec3(0.047, 0.06, 0.066) * pow(1.0 - abs(ray.y), 3.0)
                 + vec3(0.74, 0.39, 0.094) * (exp(-streak * 1.74) + 0.19 * uStrength * exp(-length(ref.xz - uLamp.xz)));
        wp += 0.027 * wave + 0.19 * sin(wp.yx * 1.38 + 0.4 * t);
        vec2 cell = fract(wp * 0.24) - 0.5; float r = length(cell);
        col += vec3(0.023, 0.066, 0.071) * pow(smoothstep(0.74, 0.94, sin(atan(cell.y, cell.x) * 2.0 + r * 26.0 - t * 2.2)), 3.0) * (1.0 - smoothstep(0.25, 0.48, r));
        float eye = luEye((fract(wp * vec2(0.16, 0.19) + vec2(0.0, 0.47)) - 0.5) * vec2(3.4, 3.1), uEyeOpen * (1.0 - uSealed));
        col += mix(vec3(0.18, 0.55, 0.52), vec3(0.38, 0.95, 0.88), uEyeOpen) * eye * (0.16 + 0.87 * uEyeOpen) * (1.0 - uSealed);
        if (uSealed > 0.5) col += vec3(0.95, 0.74, 0.28) * (1.0 - smoothstep(0.001, 0.012, abs(r - 0.34))) * 0.28;
        col += vec3(0.14, 0.224, 0.232) * step(0.95, sin(wp.x * 3.1 + t * 1.4) * cos(wp.y * 2.7 - t * 1.1));
        gl_FragColor = vec4(sRGBTransferOETF(vec4(col, 1.0)).rgb, 1.0);
      }`,
  });
}

/** 红庙丁达尔尘埃光束 Shader */
export function createTyndallBeamMaterial(globals: GlobalShaderUniforms, colorHex = '#F8DC98'): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    uniforms: { uSteppedTime12: globals.uSteppedTime12, uColor: { value: new THREE.Color(colorHex) }, uOpacity: { value: 0.22 } },
    vertexShader: `varying vec2 vUv;varying vec3 vN,vV;void main(){vUv=uv;vec4 mv=modelViewMatrix*vec4(position,1.);vN=normalize(normalMatrix*normal);vV=normalize(-mv.xyz);gl_Position=projectionMatrix*mv;}`,
    fragmentShader: `uniform vec3 uColor;uniform float uOpacity;varying vec2 vUv;varying vec3 vN,vV;void main(){float ch=abs(dot(normalize(vN),normalize(vV)));float vf=smoothstep(0.,0.24,vUv.y)*(0.39+vUv.y*0.61);float bars=smoothstep(0.12,0.39,abs(sin(19.*cos(vUv.x*6.28318))));gl_FragColor=vec4(uColor,ch*smoothstep(0.045,0.52,ch)*vf*uOpacity*mix(0.39,0.85,bars));}`,
  });
}

/** TAL-06 金刚橛缠咒结界阵：方圆 5 米黑唐卡金线辐射结界光环 */
export function createGoldArrayMaterial(globals: GlobalShaderUniforms): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    uniforms: { uTime: globals.uTime, uBloodOxygen: globals.uBloodOxygen, uActive: { value: 0 } },
    vertexShader: UV_VERT,
    fragmentShader: /* glsl */ `
      uniform float uTime, uBloodOxygen, uActive; varying vec2 vUv;
      void main() {
        if (uActive < 0.01) discard;
        vec2 p = (vUv - 0.5) * 2.0; float r = length(p); if (r > 1.0) discard;
        float a = atan(p.y, p.x) + uTime * 0.35;
        float ln = clamp(smoothstep(0.04, 0.0, abs(r - 0.94)) + smoothstep(0.03, 0.0, abs(r - 0.62))
          + smoothstep(0.06, 0.0, abs(sin(a * 4.0))) * step(0.25, r) * step(r, 0.94) * 0.7
          + step(0.5, sin(a * 24.0)) * smoothstep(0.05, 0.0, abs(r - 0.78)) * 0.8, 0.0, 1.0);
        vec3 col = mix(vec3(0.96, 0.78, 0.30), vec3(0.86, 0.14, 0.12), smoothstep(20.0, 12.0, uBloodOxygen));
        gl_FragColor = vec4(col * 1.45, ln * uActive * 0.85);
      }`,
  });
}

export function createUnlitThangkaEntityMaterial(
  globals: GlobalShaderUniforms, spriteTex: THREE.Texture, tintHex = '#FFFFFF', flamePulse = 0.25
): THREE.ShaderMaterial {
  const mat = createIllustratedSpriteMaterial(globals, spriteTex, { unlit: true, wobble: flamePulse, goldRim: 0.75 });
  mat.uniforms.uTint.value.set(tintHex);
  return mat;
}
