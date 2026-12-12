import * as THREE from 'three';
import { GlobalShaderUniforms } from './celMaterial';

/**
 * 博物馆级手绘透明 RGBA Sprite 专用 Shader:
 * 用于第一人称手模（酥油灯/达玛鲁/金刚橛/氧气瓶/咒条）、起尸、顾怀安、五款藏戏面具、降维神像、赞影骑士、无明巨影
 * - 完整响应暖金酥油灯照亮、黑唐卡临界描金边、重度无明朱砂血光、真结局金砂向上消散！
 */
export function createIllustratedSpriteMaterial(
  globals: GlobalShaderUniforms,
  spriteTex: THREE.Texture,
  opts: {
    unlit?: boolean;
    wobble?: number;
    warmBoost?: number;
    goldRim?: number;
    depthWrite?: boolean;
  } = {}
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    side: THREE.DoubleSide,
    depthWrite: opts.depthWrite ?? true,
    uniforms: {
      uTime: globals.uTime,
      uSteppedTime12: globals.uSteppedTime12,
      uBloodOxygen: globals.uBloodOxygen,
      uLampIntensity: globals.uLampIntensity,
      uDaylightMode: globals.uDaylightMode,
      uMap: { value: spriteTex },
      uTint: { value: new THREE.Color('#FFFFFF') },
      uOpacity: { value: 1.0 },
      uDissolve: { value: 0.0 },
      uUnlit: { value: opts.unlit ? 1.0 : 0.0 },
      uWobble: { value: opts.wobble ?? 0.0 },
      uWarmBoost: { value: opts.warmBoost ?? 0.35 },
      uGoldRim: { value: opts.goldRim ?? 0.5 },
      uBuffaloEffect: { value: 0.0 }, // 0=normal, 1=true turquoise ripple, -1=fake bleeding cracks
    },
    vertexShader: /* glsl */ `
      uniform float uSteppedTime12;
      uniform float uWobble;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vec3 pos = position;
        if (uWobble > 0.001) {
          float t = uSteppedTime12;
          pos.x += sin(t * 8.0 + uv.y * 5.0) * 0.035 * uWobble;
          pos.y += cos(t * 6.0 + uv.x * 4.0) * 0.025 * uWobble;
        }
        gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uSteppedTime12;
      uniform float uBloodOxygen;
      uniform float uLampIntensity;
      uniform float uDaylightMode;
      uniform sampler2D uMap;
      uniform vec3 uTint;
      uniform float uOpacity;
      uniform float uDissolve;
      uniform float uUnlit;
      uniform float uWarmBoost;
      uniform float uGoldRim;
      uniform float uBuffaloEffect;
      varying vec2 vUv;

      float hash21(vec2 p) {
        p = fract(p * vec2(234.34, 435.345));
        p += dot(p, p + 34.23);
        return fract(p.x * p.y);
      }

      void main() {
        vec4 tex = texture2D(uMap, vUv);
        if (tex.a < 0.22) discard;

        // Ending B Golden Sand Dissolution
        if (uDissolve > 0.001) {
          float n = hash21(floor(vUv * 96.0)) * 0.55 + vUv.y * 0.45;
          if (n < uDissolve) discard;
          float rim = smoothstep(uDissolve, uDissolve + 0.14, n);
          vec3 goldSand = vec3(1.0, 0.82, 0.36);
          vec3 col = mix(goldSand * 1.75, tex.rgb * uTint, rim);
          gl_FragColor = vec4(col, tex.a * uOpacity);
          return;
        }

        vec3 col = tex.rgb * uTint;

        if (uUnlit < 0.5) {
          // React smoothly to butter lamp warmth + daylight brightness
          float lampGlow = clamp(uLampIntensity * 0.52 + uDaylightMode * 0.65, 0.45, 1.25);
          vec3 warmTint = mix(vec3(0.86, 0.82, 0.88), vec3(1.08, 0.96, 0.82), clamp(uLampIntensity * 0.7, 0.0, 1.0));
          col *= mix(vec3(1.0), warmTint * lampGlow, uWarmBoost);
        }

        // Black-Thangka gold silhouette shimmer under Critical Hypoxia (<45%)
        float crit = smoothstep(46.0, 26.0, uBloodOxygen);
        float severe = smoothstep(25.0, 12.0, uBloodOxygen);
        if (crit > 0.01 && uGoldRim > 0.01) {
          float aL = texture2D(uMap, vUv + vec2(-0.006, 0.0)).a;
          float aR = texture2D(uMap, vUv + vec2( 0.006, 0.0)).a;
          float aU = texture2D(uMap, vUv + vec2(0.0,  0.006)).a;
          float aD = texture2D(uMap, vUv + vec2(0.0, -0.006)).a;
          float edge = clamp(1.0 - min(min(aL, aR), min(aU, aD)), 0.0, 1.0);
          vec3 rimCol = mix(vec3(0.96, 0.77, 0.32), vec3(0.92, 0.24, 0.16), severe);
          col += rimCol * edge * crit * uGoldRim * 1.4;
        }

        // Act 3 Buffalo Mask Damaru Truth/Fake Visual Overlay!
        if (uBuffaloEffect > 0.5) {
          float r = length((vUv - vec2(0.5, 0.48)) * 2.2);
          float ring = smoothstep(0.08, 0.0, abs(fract(r * 2.5 - uTime * 0.8) - 0.5));
          col += vec3(0.22, 0.88, 0.80) * ring * 0.85;
        } else if (uBuffaloEffect < -0.5) {
          float crack = smoothstep(0.88, 0.96, sin(vUv.x * 38.0 + sin(vUv.y * 22.0) * 2.5));
          col = mix(col, vec3(0.88, 0.12, 0.08), crack * 0.85);
        }

        gl_FragColor = vec4(col, tex.a * uOpacity);
      }
    `,
  });
}

/**
 * 12 FPS 手绘黄铜酥油灯动态火苗 + 柔光晕 + 袅袅香烟 Shader (无任何多边形硬框!)
 */
export function createLiveFlameMaterial(globals: GlobalShaderUniforms): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uSteppedTime12: globals.uSteppedTime12,
      uIntensity: { value: 1.0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uSteppedTime12;
      uniform float uIntensity;
      varying vec2 vUv;

      void main() {
        if (uIntensity < 0.01) discard;
        float t = uSteppedTime12;
        vec2 p = (vUv - vec2(0.5, 0.22)) * vec2(2.4, 1.55);

        // Swaying flame tip at 12 FPS
        float sway = sin(t * 14.0) * 0.08 + cos(t * 9.5) * 0.05;
        p.x -= sway * max(0.0, p.y) * 1.4;

        // Teardrop SDF
        float widthAtY = mix(0.26, 0.02, clamp(p.y / 0.85, 0.0, 1.0)) * smoothstep(-0.18, 0.15, p.y);
        float distanceToWick = abs(p.x) / max(0.001, widthAtY);
        float flameCore = (1. - smoothstep(0.12, 0.49, distanceToWick)) * smoothstep(-0.08, 0.08, p.y) * (1. - smoothstep(0.25, 0.75, p.y));
        float flameBody = (1. - smoothstep(0.42, 0.81, distanceToWick)) * smoothstep(-0.14, 0.05, p.y) * (1. - smoothstep(0.32, 0.94, p.y));

        // Warm soft circular halo aura
        float aura = exp(-dot(p - vec2(0.0, 0.26), p - vec2(0.0, 0.26)) * 4.4) * 0.79
                   * (1. - smoothstep(0.28, 0.49, length(vUv - 0.5)));

        vec3 col = vec3(1.0, 0.96, 0.82) * flameCore * 1.6
                 + vec3(0.98, 0.68, 0.18) * flameBody * 1.15
                 + vec3(0.92, 0.48, 0.12) * aura;

        float alpha = clamp((flameCore + flameBody * 0.9 + aura * 0.7) * uIntensity, 0.0, 1.0);
        gl_FragColor = vec4(col * uIntensity, alpha);
      }
    `,
  });
}

/**
 * 无缝全景手绘天空穹顶 Shader (Act 3 暮色宗堡 / Act 4 刺眼正午扎达土林 / Act 5 第四十九日烈焰正午)
 */
export function createSkyDomeMaterial(
  globals: GlobalShaderUniforms,
  skyTex: THREE.Texture
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uMap: { value: skyTex },
      uTime: globals.uTime,
      uBloodOxygen: globals.uBloodOxygen,
      uTint: { value: new THREE.Color('#FFFFFF') },
      uSpinSpeed: { value: 0.0 },
      uApocalypse: { value: 0.0 },
      uFlameFade: { value: 0.0 },
      uHaze: globals.uFogColor,
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap;
      uniform float uTime;
      uniform float uBloodOxygen;
      uniform vec3 uTint;
      uniform float uSpinSpeed;
      uniform float uApocalypse;
      uniform float uFlameFade;
      uniform vec3 uHaze;
      varying vec2 vUv;

      void main() {
        float drift = sin(uTime * 0.14) * uSpinSpeed * 2.5;
        float mirrorU = abs(fract(vUv.x + drift * (1. - uApocalypse)) * 2.0 - 1.0);
        float horizon = mix(0.285, 0.382, uApocalypse);
        vec2 suv = vec2(mirrorU, clamp((vUv.y - 0.5) * 1.83 + horizon, 0.003, 0.997));
        suv.x += drift * uApocalypse * smoothstep(0.12, 0.38, distance(suv, vec2(0.5, 0.7)));
        suv.x = clamp(suv.x, 0.002, 0.998);
        vec3 col = texture2D(uMap, suv).rgb * uTint;
        col = mix(col, vec3(0.97, 0.83, 0.58) * (0.76 + col.r * 0.24), uFlameFade);
        col = mix(uHaze, col, smoothstep(0.32, 0.48, vUv.y));
        float severe = 1. - smoothstep(12.0, 26.0, uBloodOxygen);
        col = mix(col, col * vec3(1.2, 0.72, 0.65), severe * 0.45);
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
}

/**
 * TAL-01 Shader_MantraReveal:
 * 绑定全局 RTPC_BloodOxygen：高血氧几乎不可见；血氧跌破 45% 临界态浮现暗红/金线自发光伏藏咒轮
 */
export function createMantraRevealMaterial(
  globals: GlobalShaderUniforms,
  mantraTex: THREE.Texture
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: globals.uTime,
      uBloodOxygen: globals.uBloodOxygen,
      uMap: { value: mantraTex },
      uActivated: { value: 0.0 },
      uWaveOrigin: globals.uWaveOrigin,
      uWaveRadius: globals.uWaveRadius,
      uWaveIntensity: globals.uWaveIntensity,
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vWorldPos;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uBloodOxygen;
      uniform sampler2D uMap;
      uniform float uActivated;
      uniform vec3 uWaveOrigin;
      uniform float uWaveRadius;
      uniform float uWaveIntensity;
      varying vec2 vUv;
      varying vec3 vWorldPos;

      void main() {
        float corrupt = smoothstep(22.0, 12.0, uBloodOxygen);
        vec2 uv = vUv;
        if (corrupt > 0.01) {
          uv.x += sin(uv.y * 28.0 + uTime * 9.0) * 0.018 * corrupt;
          uv.y += cos(uv.x * 24.0 - uTime * 7.5) * 0.018 * corrupt;
        }
        vec4 tex = texture2D(uMap, uv);
        if (tex.a < 0.05) discard;

        float critReveal = smoothstep(50.0, 34.0, uBloodOxygen);
        float waveDist = length(vWorldPos - uWaveOrigin);
        float waveBoost = (1.0 - smoothstep(uWaveRadius - 1.0, uWaveRadius, waveDist)) * uWaveIntensity;
        float vis = max(max(critReveal, waveBoost), uActivated);

        float alpha = tex.a * (0.12 + 0.88 * vis);

        vec3 cinnabar = vec3(0.88, 0.24, 0.16);
        vec3 gold = vec3(0.98, 0.80, 0.34);
        vec3 bloodDark = vec3(0.46, 0.04, 0.04);

        float pulse = 0.82 + 0.18 * sin(uTime * 3.4 + length(vUv - 0.5) * 12.0);
        vec3 col = mix(cinnabar, gold, tex.g * 0.78 + uActivated * 0.65) * pulse;
        col = mix(col, bloodDark * (1.2 + 0.6 * sin(uTime * 15.0)), corrupt * 0.85);

        gl_FragColor = vec4(col * (1.15 + uActivated * 0.6), alpha);
      }
    `,
  });
}

/**
 * TAL-02 / TAL-03 / TAL-07 Shader_TalismanCorrupt (支持真实概念图符咒 PNG + 无明异化焦黑渗血蠕动!)
 */
export function createTalismanMaterial(
  globals: GlobalShaderUniforms,
  talismanTex: THREE.Texture
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: globals.uTime,
      uSteppedTime12: globals.uSteppedTime12,
      uBloodOxygen: globals.uBloodOxygen,
      uMap: { value: talismanTex },
      uWardFlash: { value: 0.0 },
      uFlutter: { value: 0.14 },
    },
    vertexShader: /* glsl */ `
      uniform float uSteppedTime12;
      uniform float uFlutter;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vec3 pos = position;
        float bottom = clamp(1.0 - uv.y, 0.0, 1.0);
        pos.z += sin(uSteppedTime12 * 8.0 + pos.x * 4.0) * 0.03 * uFlutter * bottom;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uBloodOxygen;
      uniform sampler2D uMap;
      uniform float uWardFlash;
      varying vec2 vUv;

      float hash21(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }

      void main() {
        float corrupt = smoothstep(22.0, 10.0, uBloodOxygen);
        vec2 uv = vUv;
        if (corrupt > 0.01) {
          float wriggle = sin(uv.y * 42.0 + uTime * 11.0) * cos(uv.x * 30.0 - uTime * 8.0);
          uv += vec2(wriggle, sin(uv.x * 35.0 + uTime * 9.0)) * 0.026 * corrupt;
        }

        vec4 tex = texture2D(uMap, uv);
        if (tex.a < 0.12) discard;

        vec3 col = tex.rgb;
        if (uWardFlash > 0.01) {
          float edge = smoothstep(0.32, 0.5, max(abs(vUv.x - 0.5), abs(vUv.y - 0.5)));
          col += vec3(0.98, 0.78, 0.30) * (0.45 + edge * 1.5) * uWardFlash;
        }

        if (corrupt > 0.01) {
          float inkMask = 1.0 - smoothstep(0.25, 0.65, (tex.r + tex.g + tex.b) / 3.0);
          float bleed = smoothstep(0.3, 0.8, sin(vUv.y * 18.0 - uTime * 2.5 + hash21(floor(vUv * 24.0)) * 6.28));
          vec3 charred = mix(vec3(0.09, 0.07, 0.08), vec3(0.60, 0.06, 0.05), bleed * 0.75);
          charred = mix(charred, vec3(0.02, 0.01, 0.02), inkMask);
          col = mix(col, charred, corrupt * 0.92);
        }

        gl_FragColor = vec4(col, tex.a);
      }
    `,
  });
}

/**
 * 地底镇水暗河：深靛黑漆水面 + 手绘 2D 螺旋水纹 + 周期睁合的发光氧化松石青「鲁神眼纹」
 */
export function createLuWaterMaterial(globals: GlobalShaderUniforms): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: globals.uTime,
      uSteppedTime12: globals.uSteppedTime12,
      uEyeOpen: { value: 0.0 },
      uSealed: { value: 0.0 },
      uLamp: globals.uLampPos,
      uStrength: globals.uLampIntensity,
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vWorldPos;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uSteppedTime12;
      uniform float uEyeOpen;
      uniform float uSealed;
      uniform vec3 uLamp;
      uniform float uStrength;
      varying vec2 vUv;
      varying vec3 vWorldPos;

      float luEyePattern(vec2 p, float openAmount) {
        float x = p.x * 1.15;
        float lidHeight = mix(0.04, 0.44, openAmount);
        float upper = lidHeight * (1.0 - x * x * 1.1);
        float inside = step(abs(p.y), max(0.0, upper)) * step(abs(x), 0.95);
        float rim = (1. - smoothstep(0.006, 0.044, abs(abs(p.y) - max(0.0, upper)))) * step(abs(x), 0.96);
        float pupilDist = length(vec2(p.x * 1.35, p.y * 1.1));
        float iris = (1. - smoothstep(0.25, 0.32, pupilDist)) * inside * openAmount;
        float core = (1. - smoothstep(0.10, 0.14, pupilDist)) * inside * openAmount;
        return clamp(rim * 0.95 + iris * 0.85 - core * 0.55, 0.0, 1.0);
      }

      void main() {
        vec2 wp = vWorldPos.xz;
        float t = uSteppedTime12;
        vec2 wave = vec2(sin(wp.y * 16. + t * 1.7 + sin(wp.x * 4.)), cos(wp.x * 7. + t + sin(wp.y * 6.)));
        vec3 surfaceNormal = normalize(vec3(wave.x * 0.064, 1., wave.y * 0.042));
        vec3 ray = reflect(normalize(vWorldPos - cameraPosition), surfaceNormal);
        float sheen = pow(1. - abs(ray.y), 3.);
        vec3 baseCol = vec3(0.009, 0.021, 0.028) + vec3(0.047, 0.06, 0.066) * sheen;
        vec3 reflected = vWorldPos + ray * (1.48 / max(ray.y, 0.07));
        float streak = length((abs(reflected.xz - vec2(0., -26.35)) - vec2(5., 5.85)) * vec2(1.3, 0.58));
        float sparks = exp(-streak * 1.74) + 0.19 * uStrength * exp(-length(reflected.xz - uLamp.xz));
        baseCol += vec3(0.74, 0.39, 0.094) * sparks;
        wp += 0.027 * wave + 0.19 * sin(wp.yx * 1.38 + 0.4 * t);

        vec2 cell = fract(wp * 0.24) - 0.5;
        float r = length(cell);
        float a = atan(cell.y, cell.x);
        float spiral = smoothstep(0.74, 0.94, sin(a * 2.0 + r * 26.0 - t * 2.2));
        baseCol += vec3(0.023, 0.066, 0.071) * pow(spiral, 3.) * (1.0 - smoothstep(0.25, 0.48, r));

        vec2 eyeGrid = fract(wp * vec2(0.16, 0.19) + vec2(0., 0.47)) - 0.5;
        float eyeVal = luEyePattern(eyeGrid * vec2(3.4, 3.1), uEyeOpen * (1.0 - uSealed));

        vec3 turqDim = vec3(0.18, 0.55, 0.52);
        vec3 turqBright = vec3(0.38, 0.95, 0.88);
        vec3 sealGold = vec3(0.95, 0.74, 0.28);

        vec3 col = baseCol + mix(turqDim, turqBright, uEyeOpen) * eyeVal * (0.16 + 0.87 * uEyeOpen) * (1. - uSealed);

        if (uSealed > 0.5) {
          float ring = 1. - smoothstep(0.001, 0.012, abs(r - 0.34));
          col += sealGold * ring * 0.28;
        }

        float glint = step(0.95, sin(wp.x * 3.1 + t * 1.4) * cos(wp.y * 2.7 - t * 1.1));
        col += vec3(0.35, 0.56, 0.58) * glint * 0.4;

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
}

/**
 * 刀刻般锐利的红庙丁达尔尘埃光束 Shader
 */
export function createTyndallBeamMaterial(globals: GlobalShaderUniforms, colorHex = '#F8DC98'): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uSteppedTime12: globals.uSteppedTime12,
      uColor: { value: new THREE.Color(colorHex) },
      uOpacity: { value: 0.22 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewDir;
      void main() {
        vUv = uv;
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vNormalView = normalize(normalMatrix * normal);
        vViewDir = normalize(-mvPos.xyz);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uSteppedTime12;
      uniform vec3 uColor;
      uniform float uOpacity;
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewDir;

      void main() {
        float chord = abs(dot(normalize(vNormalView), normalize(vViewDir)));
        float verticalFade = smoothstep(0.0, 0.24, vUv.y) * (0.39 + vUv.y * 0.61);
        float bars = smoothstep(0.12, 0.39, abs(sin(19. * cos(vUv.x * 6.28318))));
        float penumbra = smoothstep(0.045, 0.52, chord);
        float alpha = chord * penumbra * verticalFade * uOpacity * mix(0.39, 0.85, bars);
        gl_FragColor = vec4(uColor, alpha);
      }
    `,
  });
}

/**
 * TAL-06 金刚橛缠咒结界阵：方圆 5 米黑唐卡金线辐射结界光环
 */
export function createGoldArrayMaterial(globals: GlobalShaderUniforms): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: globals.uTime,
      uBloodOxygen: globals.uBloodOxygen,
      uActive: { value: 0.0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uBloodOxygen;
      uniform float uActive;
      varying vec2 vUv;

      void main() {
        if (uActive < 0.01) discard;
        vec2 p = (vUv - 0.5) * 2.0;
        float r = length(p);
        if (r > 1.0) discard;

        float a = atan(p.y, p.x) + uTime * 0.35;
        float outerRing = smoothstep(0.04, 0.0, abs(r - 0.94));
        float midRing = smoothstep(0.03, 0.0, abs(r - 0.62));
        float spokes = smoothstep(0.06, 0.0, abs(sin(a * 4.0))) * step(0.25, r) * step(r, 0.94);
        float ticks = step(0.5, sin(a * 24.0)) * smoothstep(0.05, 0.0, abs(r - 0.78));

        float line = clamp(outerRing + midRing + spokes * 0.7 + ticks * 0.8, 0.0, 1.0);
        float corrupt = smoothstep(20.0, 12.0, uBloodOxygen);
        vec3 col = mix(vec3(0.96, 0.78, 0.30), vec3(0.86, 0.14, 0.12), corrupt);

        gl_FragColor = vec4(col * 1.45, line * uActive * 0.85);
      }
    `,
  });
}

// Keep alias for compatibility
export const createUnlitThangkaEntityMaterial = (
  globals: GlobalShaderUniforms,
  spriteTex: THREE.Texture,
  tintHex = '#FFFFFF',
  flamePulse = 0.25
): THREE.ShaderMaterial => {
  const mat = createIllustratedSpriteMaterial(globals, spriteTex, {
    unlit: true,
    wobble: flamePulse,
    goldRim: 0.75,
  });
  mat.uniforms.uTint.value.set(tintHex);
  return mat;
};
