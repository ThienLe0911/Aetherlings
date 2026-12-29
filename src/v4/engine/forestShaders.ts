import * as THREE from 'three';

/**
 * Shared world-space Chiaroscuro forest lighting pools (sunlit & moonlit clearings
 * alternating with deep shaded jungle hollows!).
 * xyz = world center, w = radius.
 */
export const FOREST_LIGHT_POOLS: THREE.Vector4[] = [
  new THREE.Vector4(-38.0, 10.5, 0, 14.5), // West Moonlit Crown clearing
  new THREE.Vector4(-27.0, 2.5, 0, 12.0),  // Brook starting glade
  new THREE.Vector4(-6.5, 5.5, 0, 11.5),   // Mid-forest dappled shaft
  new THREE.Vector4(11.3, -2.5, 0, 9.0),   // Bioluminescent East Sunken Hollow
  new THREE.Vector4(28.5, 4.0, 0, 12.5),   // Sealed Gate courtyard glow
  new THREE.Vector4(41.8, 6.2, 0, 16.5)    // Golden Memory Sanctuary clearing
];

export interface ForestUniformBundle {
  uTime: { value: number };
  uHeroPos: { value: THREE.Vector2 };
  uHeroVel: { value: THREE.Vector2 };
  uHeroColor: { value: THREE.Color };
  uHeroRadius: { value: number };
}

export function createForestUniformBundle(): ForestUniformBundle {
  return {
    uTime: { value: 0 },
    uHeroPos: { value: new THREE.Vector2(-28, 0) },
    uHeroVel: { value: new THREE.Vector2(0, 0) },
    uHeroColor: { value: new THREE.Color(0x67e8f9) },
    uHeroRadius: { value: 13.5 }
  };
}

export interface ForestLitOptions {
  tint?: THREE.Color;
  ambient?: number;
  poolStrength?: number;
  swayAmp?: number;
  swaySpeed?: number;
  swayPhase?: number;
  depthWrite?: boolean;
  fogStrength?: number;
  fogColor?: THREE.Color;
  useRepeat?: boolean;
  heroGlowGain?: number;
}

/**
 * World-space Chiaroscuro Forest ShaderMaterial:
 *  - Dark deep-forest shaded ambient (`ambient = 0.24..0.44`)
 *  - Alternating sunlit/moonlit clearing pools (`uLightPools[6]`)
 *  - Drifting overhead canopy leaf-dapple shadows
 *  - Dynamic real-time hero spirit aura lighting nearby bark, moss, and dark caves!
 */
export function createForestLitMaterial(
  tex: THREE.Texture,
  shared: ForestUniformBundle,
  opts: ForestLitOptions = {}
): THREE.ShaderMaterial {
  const {
    tint = new THREE.Color(1, 1, 1),
    ambient = 0.3,
    poolStrength = 0.92,
    swayAmp = 0.0,
    swaySpeed = 0.85,
    swayPhase = 0.0,
    depthWrite = false,
    fogStrength = 0.0,
    fogColor = new THREE.Color(0x040d14),
    heroGlowGain = 0.88
  } = opts;

  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite,
    side: THREE.DoubleSide,
    uniforms: {
      uMap: { value: tex },
      uTime: shared.uTime,
      uHeroPos: shared.uHeroPos,
      uHeroColor: shared.uHeroColor,
      uHeroRadius: shared.uHeroRadius,
      uLightPools: { value: FOREST_LIGHT_POOLS },
      uTint: { value: tint },
      uAmbient: { value: ambient },
      uPoolStrength: { value: poolStrength },
      uSwayAmp: { value: swayAmp },
      uSwaySpeed: { value: swaySpeed },
      uSwayPhase: { value: swayPhase },
      uFogStrength: { value: fogStrength },
      uFogColor: { value: fogColor },
      uHeroGlowGain: { value: heroGlowGain }
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform float uSwayAmp;
      uniform float uSwaySpeed;
      uniform float uSwayPhase;
      varying vec2 vUv;
      varying vec2 vWorldXY;
      void main() {
        vUv = uv;
        vec3 p = position;
        if (uSwayAmp > 0.001) {
          float h = clamp(uv.y, 0.0, 1.0);
          float sway = sin(uTime * uSwaySpeed + uSwayPhase + p.x * 0.12) * uSwayAmp * h * h;
          float rustle = sin(uTime * (uSwaySpeed * 2.15) + uv.x * 5.8 + uv.y * 4.1 + uSwayPhase) * uSwayAmp * 0.22 * h;
          p.x += sway + rustle;
        }
        vec4 wp = modelMatrix * vec4(p, 1.0);
        vWorldXY = wp.xy;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap;
      uniform float uTime;
      uniform vec2 uHeroPos;
      uniform vec3 uHeroColor;
      uniform float uHeroRadius;
      uniform vec4 uLightPools[6];
      uniform vec3 uTint;
      uniform float uAmbient;
      uniform float uPoolStrength;
      uniform float uFogStrength;
      uniform vec3 uFogColor;
      uniform float uHeroGlowGain;
      varying vec2 vUv;
      varying vec2 vWorldXY;
      void main() {
        vec4 c = texture2D(uMap, vUv);
        if (c.a < 0.04) discard;

        // Animated drifting canopy leaf-dapple shadow pattern (mảng sáng tối lay động!)
        float dapple = 0.72 + 0.28 * sin(vWorldXY.x * 0.24 + uTime * 0.34 + sin(vWorldXY.y * 0.31 - uTime * 0.22));
        float dapple2 = 0.8 + 0.2 * cos(vWorldXY.x * 0.48 - vWorldXY.y * 0.22 + uTime * 0.27);
        float shade = uAmbient * dapple * dapple2;

        // Sunlit/moonlit clearing pools
        vec3 poolCol = vec3(0.0);
        for (int i = 0; i < 6; i++) {
          vec4 lp = uLightPools[i];
          float d = length((vWorldXY - lp.xy) / vec2(lp.w, lp.w * 0.88));
          float fall = smoothstep(1.18, 0.12, d);
          vec3 pc = (i == 5) ? vec3(1.0, 0.90, 0.62) : (i == 3) ? vec3(0.45, 0.92, 0.82) : vec3(0.66, 0.94, 0.98);
          poolCol += pc * fall * fall * uPoolStrength * (0.76 + 0.24 * dapple);
        }

        // Dynamic hero spirit lantern light illuminating dark hollows & Sunken Root Cavern!
        float hd = length(vWorldXY - (uHeroPos + vec2(0.0, 0.9)));
        float hFall = smoothstep(uHeroRadius, 0.4, hd);
        vec3 heroLight = uHeroColor * hFall * hFall * uHeroGlowGain;

        // Deep underground cavern subtle ambient darkening unless near hero or biolum pool
        float underDark = smoothstep(0.1, -3.2, vWorldXY.y);
        float baseLight = mix(shade, shade * 0.46, underDark);

        vec3 lit = c.rgb * uTint * (vec3(baseLight) + poolCol + heroLight);
        if (uFogStrength > 0.001) {
          lit = mix(lit, uFogColor, clamp(uFogStrength, 0.0, 0.92));
        }
        gl_FragColor = vec4(lit, c.a);
      }
    `
  });
}

export interface GrassOptions {
  tint?: THREE.Color;
  ambient?: number;
  swayAmp?: number;
  swaySpeed?: number;
  swayPhase?: number;
  bendSensitivity?: number;
}

/**
 * Interactive swaying bush & wild grass shader:
 *  - Natural gentle breeze + leaf ripple
 *  - Physically PARTS and rustles away from the Spirit Fox as she walks/runs/dashes through!
 *  - Uses the exact same Chiaroscuro light pools + dynamic hero spirit aura.
 */
export function createInteractiveGrassMaterial(
  tex: THREE.Texture,
  shared: ForestUniformBundle,
  opts: GrassOptions = {}
): THREE.ShaderMaterial {
  const {
    tint = new THREE.Color(1, 1, 1),
    ambient = 0.34,
    swayAmp = 0.18,
    swaySpeed = 1.6,
    swayPhase = 0.0,
    bendSensitivity = 1.0
  } = opts;

  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uMap: { value: tex },
      uTime: shared.uTime,
      uHeroPos: shared.uHeroPos,
      uHeroVel: shared.uHeroVel,
      uHeroColor: shared.uHeroColor,
      uHeroRadius: shared.uHeroRadius,
      uLightPools: { value: FOREST_LIGHT_POOLS },
      uTint: { value: tint },
      uAmbient: { value: ambient },
      uSwayAmp: { value: swayAmp },
      uSwaySpeed: { value: swaySpeed },
      uSwayPhase: { value: swayPhase },
      uBendSens: { value: bendSensitivity }
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform vec2 uHeroPos;
      uniform vec2 uHeroVel;
      uniform float uSwayAmp;
      uniform float uSwaySpeed;
      uniform float uSwayPhase;
      uniform float uBendSens;
      varying vec2 vUv;
      varying vec2 vWorldXY;
      void main() {
        vUv = uv;
        float h = clamp(uv.y, 0.0, 1.0);
        float flex = h * h;

        vec4 baseWorld = modelMatrix * vec4(0.0, 0.0, 0.0, 1.0);
        float dx = baseWorld.x - uHeroPos.x;
        float dy = baseWorld.y - (uHeroPos.y + 0.3);
        float dist = length(vec2(dx * 0.85, dy * 1.15));

        // Part grass gracefully away from the fox's body + velocity wake!
        float push = smoothstep(2.15, 0.18, dist) * uBendSens;
        float dir = dx >= 0.0 ? 1.0 : -1.0;
        float velBias = clamp(uHeroVel.x * 0.08, -0.45, 0.45);
        float partX = (dir * 0.72 + velBias) * push * flex;
        float partY = -0.14 * push * flex;

        // Ambient forest breeze
        float breeze = sin(uTime * uSwaySpeed + uSwayPhase + baseWorld.x * 0.37) * uSwayAmp * flex;
        float flutter = sin(uTime * uSwaySpeed * 2.4 + uv.x * 5.0 + uSwayPhase) * uSwayAmp * 0.25 * h;

        vec3 p = position;
        p.x += breeze + flutter + partX;
        p.y += partY;

        vec4 wp = modelMatrix * vec4(p, 1.0);
        vWorldXY = wp.xy;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap;
      uniform float uTime;
      uniform vec2 uHeroPos;
      uniform vec3 uHeroColor;
      uniform float uHeroRadius;
      uniform vec4 uLightPools[6];
      uniform vec3 uTint;
      uniform float uAmbient;
      varying vec2 vUv;
      varying vec2 vWorldXY;
      void main() {
        vec4 c = texture2D(uMap, vUv);
        if (c.a < 0.05) discard;

        float dapple = 0.72 + 0.28 * sin(vWorldXY.x * 0.26 + uTime * 0.38);
        vec3 poolCol = vec3(0.0);
        for (int i = 0; i < 6; i++) {
          vec4 lp = uLightPools[i];
          float d = length((vWorldXY - lp.xy) / vec2(lp.w, lp.w * 0.9));
          float fall = smoothstep(1.15, 0.14, d);
          vec3 pc = (i == 5) ? vec3(1.0, 0.90, 0.62) : (i == 3) ? vec3(0.45, 0.94, 0.84) : vec3(0.65, 0.94, 0.98);
          poolCol += pc * fall * fall * 0.85 * dapple;
        }
        float hd = length(vWorldXY - (uHeroPos + vec2(0.0, 0.8)));
        float hFall = smoothstep(uHeroRadius * 0.82, 0.35, hd);
        vec3 heroLight = uHeroColor * hFall * hFall * 0.92;

        float underDark = smoothstep(0.1, -3.2, vWorldXY.y);
        float baseLight = mix(uAmbient * dapple, uAmbient * 0.42, underDark);

        gl_FragColor = vec4(c.rgb * uTint * (vec3(baseLight) + poolCol + heroLight), c.a);
      }
    `
  });
}
