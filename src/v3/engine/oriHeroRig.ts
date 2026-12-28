import * as THREE from 'three';
import { V3_FORMS } from '../domain/sliceSim';
import type { V3FormId, V3SliceState } from '../domain/sliceTypes';
import { createRibbonGradientTexture, createSoftShadowTexture, createWispTexture } from './vfxTextures';

interface Afterimage {
  mesh: THREE.Mesh;
  age: number;
  maxAge: number;
}

interface VerletNode {
  x: number;
  y: number;
  ox: number;
  oy: number;
}

interface FormTextures {
  idle: THREE.Texture;
  action: THREE.Texture;
  idleAspect: number;
  actionAspect: number;
}

function loadTextureWithAspect(
  loader: THREE.TextureLoader,
  url: string,
  onReady: (aspect: number) => void
): THREE.Texture {
  const tex = loader.load(url, (loaded) => {
    const img = loaded.image as { width?: number; height?: number };
    if (img.width && img.height) onReady(img.width / img.height);
  });
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  return tex;
}

function createFlutterMaterial(texture: THREE.Texture): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uMap: { value: texture },
      uTime: { value: 0 },
      uFlutter: { value: 0.025 },
      uOpacity: { value: 1 },
      uTint: { value: new THREE.Color(1, 1, 1) },
      uFlash: { value: 0 }
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform float uFlutter;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vec3 pos = position;
        // Soft organic breathing / ear & cloak tip breeze flutter (anchored at feet y=0)
        float heightWeight = clamp(uv.y, 0.0, 1.0);
        float sway = sin(uTime * 2.8 + uv.y * 3.4) * uFlutter * heightWeight * heightWeight;
        float breath = sin(uTime * 3.1) * 0.018 * (1.0 - abs(uv.x - 0.5) * 1.4) * heightWeight;
        pos.x += sway + breath * (uv.x - 0.5);
        pos.y += sin(uTime * 3.1) * 0.024 * heightWeight;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap;
      uniform float uOpacity;
      uniform vec3 uTint;
      uniform float uFlash;
      varying vec2 vUv;
      void main() {
        vec4 tex = texture2D(uMap, vUv);
        if (tex.a < 0.03) discard;
        vec3 col = tex.rgb * uTint;
        col = mix(col, vec3(1.0, 1.0, 1.0), uFlash);
        gl_FragColor = vec4(col, tex.a * uOpacity);
      }
    `
  });
}

export class OriHeroRig {
  public readonly group = new THREE.Group();
  private spritePivot = new THREE.Group();
  private idleMesh: THREE.Mesh;
  private actionMesh: THREE.Mesh;
  private idleMat: THREE.ShaderMaterial;
  private actionMat: THREE.ShaderMaterial;
  private shadowMesh: THREE.Mesh;
  private heroLight: THREE.PointLight;
  private slashLight: THREE.PointLight;

  private wispMesh: THREE.Mesh;
  private wispLight: THREE.PointLight;
  private wispPos = new THREE.Vector2(-3.2, 2.5);

  private ribbonMesh: THREE.Mesh;
  private ribbonNodes: VerletNode[] = [];
  private afterimages: Afterimage[] = [];
  private afterimageTimer = 0;

  private formTex: Record<V3FormId, FormTextures>;
  private fxParent: THREE.Group;

  constructor(baseUrl: string, fxParent: THREE.Group) {
    this.fxParent = fxParent;
    const loader = new THREE.TextureLoader();

    const makePair = (prefix: string): FormTextures => {
      const entry: FormTextures = {
        idle: null as unknown as THREE.Texture,
        action: null as unknown as THREE.Texture,
        idleAspect: 0.92,
        actionAspect: 1.48
      };
      entry.idle = loadTextureWithAspect(loader, `${baseUrl}assets/v3/${prefix}_idle.png`, (a) => {
        entry.idleAspect = a;
      });
      entry.action = loadTextureWithAspect(loader, `${baseUrl}assets/v3/${prefix}_action.png`, (a) => {
        entry.actionAspect = a;
      });
      return entry;
    };

    this.formTex = {
      moonlit: makePair('hero_a'),
      fox: makePair('hero_b'),
      knight: makePair('hero_c')
    };

    // Soft grounded shadow
    const shadowGeo = new THREE.PlaneGeometry(3.2, 1.0);
    shadowGeo.rotateX(-Math.PI / 2);
    this.shadowMesh = new THREE.Mesh(
      shadowGeo,
      new THREE.MeshBasicMaterial({ map: createSoftShadowTexture(), transparent: true, depthWrite: false })
    );
    this.shadowMesh.position.y = 0.04;
    this.group.add(this.shadowMesh);

    // Pivot sits right at center torso for crisp somersaults & squash-stretch
    this.spritePivot.position.y = 1.55;
    this.group.add(this.spritePivot);

    const idleGeo = new THREE.PlaneGeometry(1, 1);
    this.idleMat = createFlutterMaterial(this.formTex.moonlit.idle);
    this.idleMesh = new THREE.Mesh(idleGeo, this.idleMat);
    this.spritePivot.add(this.idleMesh);

    const actionGeo = new THREE.PlaneGeometry(1, 1);
    this.actionMat = createFlutterMaterial(this.formTex.moonlit.action);
    this.actionMat.uniforms.uOpacity.value = 0;
    this.actionMesh = new THREE.Mesh(actionGeo, this.actionMat);
    this.actionMesh.position.z = 0.04;
    this.spritePivot.add(this.actionMesh);

    // Warm spirit halo light illuminating nearby moss/trees softly (NOT blowing out sprite!)
    this.heroLight = new THREE.PointLight(0x7ef9ff, 3.2, 11, 1.6);
    this.heroLight.position.set(0, 1.6, 2.2);
    this.group.add(this.heroLight);

    this.slashLight = new THREE.PointLight(0x67e8f9, 0, 14, 1.4);
    this.slashLight.position.set(1.5, 1.6, 2.4);
    this.group.add(this.slashLight);

    // Floating Wisp Companion (Form A)
    const wispTex = createWispTexture();
    this.wispMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(0.95, 0.95),
      new THREE.MeshBasicMaterial({
        map: wispTex,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      })
    );
    this.fxParent.add(this.wispMesh);

    this.wispLight = new THREE.PointLight(0xfde68a, 2.4, 7.5, 1.6);
    this.fxParent.add(this.wispLight);

    // Verlet-simulated glowing ethereal trail ribbon (8 nodes)
    for (let i = 0; i < 8; i += 1) {
      this.ribbonNodes.push({ x: -2 - i * 0.25, y: 1.4, ox: -2 - i * 0.25, oy: 1.4 });
    }
    const rGeo = new THREE.PlaneGeometry(1, 1, 7, 1);
    const rMat = new THREE.MeshBasicMaterial({
      map: createRibbonGradientTexture(),
      color: 0x7ef9ff,
      transparent: true,
      opacity: 0.36,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false
    });
    this.ribbonMesh = new THREE.Mesh(rGeo, rMat);
    this.ribbonMesh.frustumCulled = false;
    this.fxParent.add(this.ribbonMesh);
  }

  public update(state: V3SliceState, dt: number): void {
    const h = state.hero;
    const t = state.time;
    const spec = V3_FORMS[h.form];
    const texPair = this.formTex[h.form];

    this.idleMat.uniforms.uMap.value = texPair.idle;
    this.actionMat.uniforms.uMap.value = texPair.action;
    this.idleMat.uniforms.uTime.value = t;
    this.actionMat.uniforms.uTime.value = t;

    const movingFast = Math.abs(h.vx) > 2.0 || h.action === 'dash';
    this.idleMat.uniforms.uFlutter.value = movingFast ? 0.055 : 0.025;
    this.actionMat.uniforms.uFlutter.value = 0.045;

    // Crossfade smoothly between idle & approved action art!
    const useAction =
      h.action === 'dash' ||
      h.action === 'attack1' ||
      h.action === 'attack2' ||
      h.action === 'attack3' ||
      h.action === 'skill1';

    let actionWeight = 0;
    let rotZ = 0;
    let stretchX = 1;
    let stretchY = 1;
    let offsetY = 0;
    let offsetX = 0;

    if (h.action === 'idle') {
      offsetY = Math.sin(t * 2.8) * 0.08;
      stretchY = 1 + Math.sin(t * 2.8) * 0.022;
      stretchX = 1 / stretchY;
    } else if (h.action === 'run') {
      const cycle = t * 14.5;
      offsetY = Math.abs(Math.sin(cycle)) * 0.24;
      rotZ = -0.18 * h.facing;
      stretchX = 1.07;
      stretchY = 0.94;
      actionWeight = 0.35; // subtle blend towards athletic stride
    } else if (h.action === 'jump') {
      rotZ = -0.12 * h.facing;
      stretchX = 0.92;
      stretchY = 1.1;
    } else if (h.action === 'double_jump') {
      rotZ = h.doubleJumpSpin * h.facing;
      actionWeight = 0.9;
    } else if (h.action === 'fall') {
      rotZ = 0.12 * h.facing;
      stretchX = 0.94;
      stretchY = 1.06;
    } else if (h.action === 'land') {
      stretchX = 1.18;
      stretchY = 0.82;
      offsetY = -0.16;
    } else if (h.action === 'dash') {
      actionWeight = 1.0;
      rotZ = -0.22 * h.facing;
      stretchX = 1.18;
      stretchY = 0.88;
    } else if (useAction) {
      const p = h.attackProgress;
      if (h.attackPhase === 'anticipation') {
        // Coil back powerfully!
        actionWeight = Math.min(1, p * 2.2);
        offsetX = -0.28 * h.facing;
        rotZ = 0.26 * h.facing;
        stretchX = 0.92;
        stretchY = 0.9;
      } else if (h.attackPhase === 'swing') {
        // Whip-fast forward lunge snap into full approved Ori action pose!
        actionWeight = 1.0;
        offsetX = 0.48 * h.facing;
        if (h.action === 'attack1') rotZ = -0.24 * h.facing;
        else if (h.action === 'attack2') rotZ = 0.18 * h.facing;
        else if (h.action === 'attack3') rotZ = -0.34 * h.facing;
        else if (h.action === 'skill1' && h.form === 'moonlit') rotZ = p * Math.PI * 2 * h.facing;
        else rotZ = -0.28 * h.facing;
        stretchX = 1.2;
        stretchY = 1.06;
      } else {
        // Graceful follow-through settle back toward idle
        const settle = Math.max(0, 1 - (p - 0.55) / 0.45);
        actionWeight = settle;
        offsetX = 0.25 * settle * h.facing;
        rotZ = -0.1 * settle * h.facing;
        stretchX = 1 + 0.08 * settle;
        stretchY = 1 - 0.04 * settle;
      }
    }

    // Smooth opacity interpolation so morph feels painterly and liquid
    const curActionOp = this.actionMat.uniforms.uOpacity.value as number;
    const nextActionOp = curActionOp + (actionWeight - curActionOp) * Math.min(1, dt * 22);
    this.actionMat.uniforms.uOpacity.value = nextActionOp;
    this.idleMat.uniforms.uOpacity.value = 1 - nextActionOp * 0.95;

    const flash = h.hitFlashTimer > 0 ? 0.32 : h.formFlashTimer > 0 ? 0.16 : 0;
    this.idleMat.uniforms.uFlash.value = flash;
    this.actionMat.uniforms.uFlash.value = flash;

    // Position hero on ground
    this.group.position.set(h.x, h.y, 0.2);
    this.spritePivot.position.set(offsetX, 1.55 + offsetY, 0);
    this.spritePivot.rotation.z = rotZ;

    // Preserve exact aspect ratios of extracted art
    const idleH = 3.25;
    const actionH = 3.05;
    this.idleMesh.scale.set(idleH * texPair.idleAspect * h.facing * stretchX, idleH * stretchY, 1);
    this.actionMesh.scale.set(actionH * texPair.actionAspect * h.facing * stretchX, actionH * stretchY, 1);

    // Shadow shrinks softly with jump height
    const shadowScale = Math.max(0.32, 1 - h.y * 0.09);
    this.shadowMesh.position.set(0, -h.y + 0.04, 0);
    this.shadowMesh.scale.setScalar(shadowScale);

    // Dynamic lights reacting to form & slash swing
    this.heroLight.color.set(spec.glow);
    this.heroLight.intensity = h.formFlashTimer > 0 ? 7.5 : 3.2;

    const isSwinging = h.attackPhase === 'swing';
    this.slashLight.color.set(spec.glow);
    this.slashLight.position.set(h.facing * 2.0, 1.6, 2.2);
    this.slashLight.intensity = isSwinging ? (h.action === 'skill1' ? 11 : 7.2) : Math.max(0, this.slashLight.intensity - dt * 28);

    // Wisp Companion spring follow (Form A)
    const showWisp = h.form === 'moonlit';
    this.wispMesh.visible = showWisp;
    this.wispLight.visible = showWisp;
    if (showWisp) {
      const targetX = h.x - h.facing * 1.45 + Math.cos(t * 2.2) * 0.35;
      const targetY = h.y + 2.65 + Math.sin(t * 3.1) * 0.25;
      this.wispPos.x += (targetX - this.wispPos.x) * Math.min(1, dt * 6.5);
      this.wispPos.y += (targetY - this.wispPos.y) * Math.min(1, dt * 6.5);
      this.wispMesh.position.set(this.wispPos.x, this.wispPos.y, 0.45);
      this.wispMesh.scale.setScalar(0.95 + Math.sin(t * 5.0) * 0.12);
      this.wispLight.position.set(this.wispPos.x, this.wispPos.y, 1.6);
    }

    // Update Verlet flowing spirit ribbon trail (anchored low at waist/back)
    this.updateVerletRibbon(h.x - h.facing * 0.45, h.y + 1.15, h.facing, spec.glow, t, dt);

    // Dash / Skill glowing afterimage ghosts
    this.afterimageTimer -= dt;
    const spawnGhost = (h.action === 'dash' || (h.action === 'skill1' && h.attackPhase === 'swing')) && this.afterimageTimer <= 0;
    if (spawnGhost) {
      this.afterimageTimer = 0.036;
      const gMat = new THREE.MeshBasicMaterial({
        map: texPair.action,
        color: spec.glow,
        transparent: true,
        opacity: 0.46,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide
      });
      const gm = new THREE.Mesh(new THREE.PlaneGeometry(actionH * texPair.actionAspect, actionH), gMat);
      gm.position.set(h.x, h.y + 1.55, 0.08);
      gm.scale.x = h.facing;
      gm.rotation.z = rotZ * 0.7;
      this.fxParent.add(gm);
      this.afterimages.push({ mesh: gm, age: 0, maxAge: 0.28 });
    }

    this.afterimages = this.afterimages.filter((a) => {
      a.age += dt;
      if (a.age >= a.maxAge) {
        this.fxParent.remove(a.mesh);
        a.mesh.geometry.dispose();
        (a.mesh.material as THREE.Material).dispose();
        return false;
      }
      const prog = a.age / a.maxAge;
      (a.mesh.material as THREE.MeshBasicMaterial).opacity = (1 - prog) * 0.44;
      return true;
    });
  }

  private updateVerletRibbon(anchorX: number, anchorY: number, facing: 1 | -1, color: string, t: number, dt: number): void {
    const nodes = this.ribbonNodes;
    nodes[0].x = anchorX;
    nodes[0].y = anchorY;

    const windX = -facing * 1.4 + Math.sin(t * 2.1) * 0.5;
    for (let i = 1; i < nodes.length; i += 1) {
      const n = nodes[i];
      const vx = (n.x - n.ox) * 0.86;
      const vy = (n.y - n.oy) * 0.86;
      n.ox = n.x;
      n.oy = n.y;
      n.x += vx + windX * dt * 2.4;
      n.y += vy + Math.sin(t * 5.2 + i * 0.8) * dt * 1.2;
    }

    // Distance constraints
    const segLen = 0.26;
    for (let iter = 0; iter < 4; iter += 1) {
      nodes[0].x = anchorX;
      nodes[0].y = anchorY;
      for (let i = 1; i < nodes.length; i += 1) {
        const a = nodes[i - 1];
        const b = nodes[i];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const dist = Math.hypot(dx, dy) || 0.0001;
        const diff = (dist - segLen) / dist;
        b.x -= dx * diff;
        b.y -= dy * diff;
      }
    }

    const posAttr = this.ribbonMesh.geometry.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < nodes.length; i += 1) {
      const n = nodes[i];
      const taper = 1 - i / (nodes.length - 1);
      const halfThick = 0.18 * taper + 0.015;
      // Top & bottom vertex pair per segment column
      posAttr.setXYZ(i, n.x, n.y + halfThick, -0.05);
      posAttr.setXYZ(nodes.length + i, n.x, n.y - halfThick, -0.05);
    }
    posAttr.needsUpdate = true;
    (this.ribbonMesh.material as THREE.MeshBasicMaterial).color.set(color);
  }

  public dispose(): void {
    const disposeTexPair = (ft: FormTextures) => {
      ft.idle.dispose();
      ft.action.dispose();
    };
    disposeTexPair(this.formTex.moonlit);
    disposeTexPair(this.formTex.fox);
    disposeTexPair(this.formTex.knight);

    this.idleMesh.geometry.dispose();
    this.idleMat.dispose();
    this.actionMesh.geometry.dispose();
    this.actionMat.dispose();
    this.shadowMesh.geometry.dispose();
    (this.shadowMesh.material as THREE.MeshBasicMaterial).map?.dispose();
    (this.shadowMesh.material as THREE.Material).dispose();
    this.wispMesh.geometry.dispose();
    (this.wispMesh.material as THREE.MeshBasicMaterial).map?.dispose();
    (this.wispMesh.material as THREE.Material).dispose();
    this.ribbonMesh.geometry.dispose();
    (this.ribbonMesh.material as THREE.MeshBasicMaterial).map?.dispose();
    (this.ribbonMesh.material as THREE.Material).dispose();
    for (const a of this.afterimages) {
      a.mesh.geometry.dispose();
      (a.mesh.material as THREE.Material).dispose();
    }
    this.afterimages = [];
  }
}
