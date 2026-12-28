import * as THREE from 'three';
import { SPINE_MANIFEST, type SpinePartKey, type SpinePartSpec } from './spineManifest';

/** Shared damping helper for silky frame-rate-independent bone transitions. */
export function damp(current: number, target: number, lambda: number, dt: number): number {
  return current + (target - current) * (1 - Math.exp(-lambda * Math.max(0, dt)));
}

export function loadSpineTextureMap(
  loader: THREE.TextureLoader,
  baseUrl: string,
  keys: SpinePartKey[]
): Record<SpinePartKey, THREE.Texture> {
  const out = {} as Record<SpinePartKey, THREE.Texture>;
  for (const key of keys) {
    const tex = loader.load(`${baseUrl}assets/v4/spine/${key}.png`);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.minFilter = THREE.LinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.generateMipmaps = true;
    out[key] = tex;
  }
  return out;
}

/**
 * Live2D-style deformable painted sprite mesh.
 * Shifts geometry origin directly to (pivotU, pivotV) so bone rotation
 * pivots naturally around shoulders, hips, neck, wrists, and tail roots.
 */
export class DeformableSpriteMesh {
  public readonly pivot: THREE.Group;
  public readonly mesh: THREE.Mesh;
  public readonly material: THREE.MeshBasicMaterial;
  public readonly geometry: THREE.PlaneGeometry;
  public readonly spec: SpinePartSpec;
  public readonly worldW: number;
  public readonly worldH: number;

  private readonly basePositions: Float32Array;
  private readonly segX: number;
  private readonly segY: number;

  constructor(
    spec: SpinePartSpec,
    texture: THREE.Texture,
    pxToWorld: number,
    renderOrder: number,
    segX = 2,
    segY = 2,
    baseTint = 0xffffff
  ) {
    this.spec = spec;
    this.segX = segX;
    this.segY = segY;
    this.worldW = spec.width * pxToWorld;
    this.worldH = spec.height * pxToWorld;

    this.pivot = new THREE.Group();
    this.geometry = new THREE.PlaneGeometry(this.worldW, this.worldH, segX, segY);

    // Offset vertices so (0, 0) in local pivot space corresponds to (pivotU, pivotV)
    const offsetX = (0.5 - spec.pivotU) * this.worldW;
    const offsetY = (0.5 - spec.pivotV) * this.worldH;
    this.geometry.translate(offsetX, offsetY, 0);

    const posAttr = this.geometry.getAttribute('position') as THREE.BufferAttribute;
    this.basePositions = new Float32Array(posAttr.array);

    this.material = new THREE.MeshBasicMaterial({
      map: texture,
      color: baseTint,
      transparent: true,
      alphaTest: 0.015,
      depthWrite: false,
      side: THREE.DoubleSide
    });

    this.mesh = new THREE.Mesh(this.geometry, this.material);
    this.mesh.renderOrder = renderOrder;
    this.pivot.add(this.mesh);
  }

  /**
   * Compute anchor position inside parent coordinate frame so all sliced parts
   * reassemble pixel-perfectly to their original painting in the rest pose.
   */
  public attachAtSrcCoords(
    parentPivotSrcX: number,
    parentPivotSrcY: number,
    pxToWorld: number,
    zOffset = 0,
    flippedSrc = false
  ): void {
    const px = flippedSrc ? this.spec.srcW - this.spec.pivotSrcX : this.spec.pivotSrcX;
    const py = this.spec.pivotSrcY;
    this.pivot.position.set(
      (px - parentPivotSrcX) * pxToWorld,
      (parentPivotSrcY - py) * pxToWorld,
      zOffset
    );
  }

  /** Live2D-style horizontal ribbon deformation for tails & Fox scarf. */
  public applyHorizontalWave(
    rootAtRight: boolean,
    ampY: number,
    freq: number,
    phase: number,
    bendY: number,
    lagX = 0
  ): void {
    const attr = this.geometry.getAttribute('position') as THREE.BufferAttribute;
    const arr = attr.array as Float32Array;
    const invW = 1 / Math.max(0.001, this.worldW);
    const pivotLocalX = 0;

    for (let i = 0; i < arr.length; i += 3) {
      const bx = this.basePositions[i];
      const by = this.basePositions[i + 1];
      // t = 0 at root, t = 1 at tip
      const rawDist = rootAtRight ? (pivotLocalX - bx) * invW : (bx - pivotLocalX) * invW;
      const t = Math.max(0, Math.min(1.2, rawDist));
      const flex = t * t;
      const wave = Math.sin(phase - t * freq) * ampY * flex;
      arr[i] = bx + lagX * flex;
      arr[i + 1] = by + wave + bendY * flex;
    }
    attr.needsUpdate = true;
  }

  /** Live2D-style vertical drape deformation for Knight leaf cloak & legs. */
  public applyVerticalWave(
    ampX: number,
    freq: number,
    phase: number,
    shearX: number,
    squashX = 0
  ): void {
    const attr = this.geometry.getAttribute('position') as THREE.BufferAttribute;
    const arr = attr.array as Float32Array;
    const invH = 1 / Math.max(0.001, this.worldH);

    for (let i = 0; i < arr.length; i += 3) {
      const bx = this.basePositions[i];
      const by = this.basePositions[i + 1];
      // t = 0 at top pivot (shoulder/hip), t = 1 at hem/foot
      const t = Math.max(0, Math.min(1.2, -by * invH));
      const flex = t * t;
      arr[i] = bx * (1 + squashX * t) + shearX * flex + Math.sin(phase - t * freq) * ampX * flex;
      arr[i + 1] = by;
    }
    attr.needsUpdate = true;
  }

  /** Subtle organic curve bend for swinging arms/legs. */
  public applyLimbFlex(bendX: number): void {
    const attr = this.geometry.getAttribute('position') as THREE.BufferAttribute;
    const arr = attr.array as Float32Array;
    const invH = 1 / Math.max(0.001, this.worldH);

    for (let i = 0; i < arr.length; i += 3) {
      const bx = this.basePositions[i];
      const by = this.basePositions[i + 1];
      const t = Math.max(0, Math.min(1, -by * invH));
      // Parabolic belly bend peaking around knee/elbow (t = 0.5)
      const curve = Math.sin(t * Math.PI) * bendX;
      arr[i] = bx + curve;
      arr[i + 1] = by;
    }
    attr.needsUpdate = true;
  }

  public setTintAndOpacity(hex: number, opacity = 1): void {
    this.material.color.setHex(hex);
    this.material.opacity = opacity;
  }

  public dispose(): void {
    this.geometry.dispose();
    this.material.dispose();
    void this.segX;
    void this.segY;
  }
}

export function getSpineSpec(key: SpinePartKey): SpinePartSpec {
  return SPINE_MANIFEST[key];
}

/**
 * Dynamic 3D world-space swept weapon ribbon trail.
 * Samples real hilt & tip world positions from the swinging weapon bone every frame,
 * forming a silky tapered luminous crescent arc identical to high-end Spine/Ori slashes.
 */
export class DynamicBladeRibbon {
  public readonly mesh: THREE.Mesh;
  private readonly geometry: THREE.BufferGeometry;
  private readonly material: THREE.ShaderMaterial;
  private readonly maxSlices: number;
  private readonly renderSlices: number;
  private readonly hiltHist: THREE.Vector3[] = [];
  private readonly tipHist: THREE.Vector3[] = [];
  private readonly baseColor = new THREE.Color(0x67e8f9);
  private activeAlpha = 0;
  private readonly tmpHilt = new THREE.Vector3();
  private readonly tmpTip = new THREE.Vector3();

  constructor(maxSlices = 14, colorHex = 0x67e8f9) {
    this.maxSlices = maxSlices;
    // Double the geometric subdivisions via smooth midpoint interpolation for silky crescent curves!
    this.renderSlices = (maxSlices - 1) * 2 + 1;
    this.baseColor.setHex(colorHex);

    const vertCount = this.renderSlices * 2;
    const positions = new Float32Array(vertCount * 3);
    const uvs = new Float32Array(vertCount * 2);
    const indices: number[] = [];
    for (let i = 0; i < this.renderSlices - 1; i += 1) {
      const a = i * 2;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      indices.push(a, b, c, b, d, c);
    }
    for (let i = 0; i < this.renderSlices; i += 1) {
      const t = i / Math.max(1, this.renderSlices - 1);
      uvs[i * 4] = t;
      uvs[i * 4 + 1] = 0;
      uvs[i * 4 + 2] = t;
      uvs[i * 4 + 3] = 1;
    }

    this.geometry = new THREE.BufferGeometry();
    this.geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    this.geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    this.geometry.setIndex(indices);

    this.material = new THREE.ShaderMaterial({
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: {
        uColor: { value: this.baseColor.clone() },
        uAlpha: { value: 0 }
      },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uColor;
        uniform float uAlpha;
        varying vec2 vUv;
        void main() {
          float leadSoft = smoothstep(0.0, 0.12, vUv.x);
          float ageFade = pow(max(0.0, 1.0 - vUv.x), 1.55) * leadSoft;
          // Sleek tapered glowing Ori crescent with zero flat polygon cutoff!
          float widthSoft = smoothstep(0.0, 0.42, vUv.y) * smoothstep(1.0, 0.58, vUv.y);
          float coreEdge = pow(smoothstep(0.50, 0.92, vUv.y), 1.6) * smoothstep(1.0, 0.88, vUv.y) * ageFade;
          vec3 col = mix(uColor, vec3(1.0, 1.0, 1.0), coreEdge * 0.72);
          float a = clamp((widthSoft * 0.82 + coreEdge * 0.65) * ageFade * uAlpha, 0.0, 0.95);
          if (a < 0.01) discard;
          gl_FragColor = vec4(col, a);
        }
      `
    });

    this.mesh = new THREE.Mesh(this.geometry, this.material);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 32;
    this.mesh.visible = false;
  }

  public setColor(hex: number): void {
    this.baseColor.setHex(hex);
    this.material.uniforms.uColor.value.copy(this.baseColor);
  }

  public reset(): void {
    this.hiltHist.length = 0;
    this.tipHist.length = 0;
    this.activeAlpha = 0;
    const pos = this.geometry.getAttribute('position') as THREE.BufferAttribute;
    pos.array.fill(0);
    pos.needsUpdate = true;
    this.material.uniforms.uAlpha.value = 0;
    this.mesh.visible = false;
  }

  public update(
    hiltAnchor: THREE.Object3D,
    tipAnchor: THREE.Object3D,
    emitting: boolean,
    dt: number
  ): void {
    if (emitting) {
      hiltAnchor.getWorldPosition(this.tmpHilt);
      tipAnchor.getWorldPosition(this.tmpTip);
      this.hiltHist.unshift(this.tmpHilt.clone());
      this.tipHist.unshift(this.tmpTip.clone());
      if (this.hiltHist.length > this.maxSlices) this.hiltHist.pop();
      if (this.tipHist.length > this.maxSlices) this.tipHist.pop();
      this.activeAlpha = 1;
    } else {
      this.activeAlpha = Math.max(0, this.activeAlpha - dt * 4.8);
      if (this.activeAlpha <= 0.02) {
        this.reset();
        return;
      }
      if (this.hiltHist.length > 2) {
        this.hiltHist.pop();
        this.tipHist.pop();
      }
    }

    const n = this.hiltHist.length;
    if (n < 2) {
      this.mesh.visible = false;
      return;
    }

    this.mesh.visible = true;
    const posArr = (this.geometry.getAttribute('position') as THREE.BufferAttribute).array as Float32Array;
    const pH = new THREE.Vector3();
    const pT = new THREE.Vector3();
    const midH = new THREE.Vector3();

    for (let i = 0; i < this.renderSlices; i += 1) {
      const f = (i / Math.max(1, this.renderSlices - 1)) * (n - 1);
      const i0 = Math.floor(f);
      const i1 = Math.min(n - 1, i0 + 1);
      const u = f - i0;
      pH.lerpVectors(this.hiltHist[i0], this.hiltHist[i1], u);
      pT.lerpVectors(this.tipHist[i0], this.tipHist[i1], u);
      midH.lerpVectors(pH, pT, 0.05);
      // Slight graceful crescent tip projection without sharp fan blow-up
      pT.addScaledVector(pT.clone().sub(pH), 0.16);

      const base = i * 6;
      posArr[base] = midH.x;
      posArr[base + 1] = midH.y;
      posArr[base + 2] = 0.42;
      posArr[base + 3] = pT.x;
      posArr[base + 4] = pT.y;
      posArr[base + 5] = 0.46;
    }

    (this.geometry.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
    this.material.uniforms.uAlpha.value = 0.96 * this.activeAlpha;
  }

  public dispose(): void {
    this.geometry.dispose();
    this.material.dispose();
  }
}
