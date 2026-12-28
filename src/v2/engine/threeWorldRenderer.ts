import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ORI_FORMS } from '../domain/forms';
import type {
  BiomeId,
  BossId,
  CombatState,
  EnemyArchetypeId,
  EnemyEntity,
  HeroFormId
} from '../domain/types';
import {
  createFireflyTextureCanvas,
  createGroundTextureCanvas,
  createMoonbeamTextureCanvas,
  createPuddleTextureCanvas,
  drawBossSprite,
  drawEnemySprite,
  drawHeroFormSprite,
  drawWispSprite,
  type PaintedSpritePair
} from './paintedSprites';

interface BiomeVisualTheme {
  bg: number;
  fog: number;
  fogDensity: number;
  hemiSky: number;
  hemiGround: number;
  moonColor: number;
  accentColor: number;
  fireflyColor: number;
  treeFoliage: number;
}

const BIOME_THEMES: Record<BiomeId, BiomeVisualTheme> = {
  moonlit_grove: {
    bg: 0x08131d,
    fog: 0x0a1a26,
    fogDensity: 0.022,
    hemiSky: 0x7dd3fc,
    hemiGround: 0x16292a,
    moonColor: 0xcbeeff,
    accentColor: 0x38bdf8,
    fireflyColor: 0x7ef9ff,
    treeFoliage: 0x15353c
  },
  spore_marsh: {
    bg: 0x0c1610,
    fog: 0x102017,
    fogDensity: 0.025,
    hemiSky: 0xbef264,
    hemiGround: 0x1e2c1a,
    moonColor: 0xd9f99d,
    accentColor: 0xa3e635,
    fireflyColor: 0xd9f99d,
    treeFoliage: 0x223d23
  },
  runic_ruins: {
    bg: 0x12121a,
    fog: 0x181824,
    fogDensity: 0.021,
    hemiSky: 0xfde68a,
    hemiGround: 0x24222b,
    moonColor: 0xfef3c7,
    accentColor: 0xfbbf24,
    fireflyColor: 0xfcd34d,
    treeFoliage: 0x26352e
  },
  aetherion_sanctum: {
    bg: 0x10081c,
    fog: 0x170d28,
    fogDensity: 0.022,
    hemiSky: 0xd8b4fe,
    hemiGround: 0x211433,
    moonColor: 0xf3e8ff,
    accentColor: 0xc084fc,
    fireflyColor: 0xe879f9,
    treeFoliage: 0x2a1c42
  }
};

interface TexturePair {
  map: THREE.CanvasTexture;
  emissiveMap: THREE.CanvasTexture;
}

interface EnemyVisualNode {
  group: THREE.Group;
  spriteMesh: THREE.Mesh;
  material: THREE.MeshStandardMaterial;
  shadow: THREE.Mesh;
  shieldBubble: THREE.Mesh;
  telegraphMesh: THREE.Mesh;
  hpBarGroup: THREE.Group;
  hpFillMesh: THREE.Mesh;
  shieldFillMesh: THREE.Mesh;
}

interface AfterimageNode {
  mesh: THREE.Mesh;
  age: number;
  maxAge: number;
}

function makeTexturePair(pair: PaintedSpritePair): TexturePair {
  const map = new THREE.CanvasTexture(pair.colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.needsUpdate = true;

  const emissiveMap = new THREE.CanvasTexture(pair.emissiveCanvas);
  emissiveMap.colorSpace = THREE.SRGBColorSpace;
  emissiveMap.needsUpdate = true;

  return { map, emissiveMap };
}

function createFloatingTextTexture(text: string, color: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 96;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 256, 96);
  ctx.font = '900 46px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 10;
  ctx.strokeStyle = 'rgba(5, 10, 20, 0.85)';
  ctx.strokeText(text, 128, 48);
  ctx.fillStyle = color;
  ctx.fillText(text, 128, 48);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class ThreeWorldRenderer {
  private canvas: HTMLCanvasElement;
  private renderer: THREE.WebGLRenderer | null = null;
  private composer: EffectComposer | null = null;
  private bloomPass: UnrealBloomPass | null = null;
  private fallbackCtx: CanvasRenderingContext2D | null = null;
  private useFallback = false;
  private bloomEnabled = true;

  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private worldGroup = new THREE.Group();
  private envGroup = new THREE.Group();
  private entitiesGroup = new THREE.Group();
  private fxGroup = new THREE.Group();

  private currentBiome: BiomeId | null = null;
  private currentStageKey: string | null = null;

  private hemiLight: THREE.HemisphereLight;
  private moonLight: THREE.DirectionalLight;
  private heroLight: THREE.PointLight;
  private wispLight: THREE.PointLight;

  private heroGroup = new THREE.Group();
  private heroSpriteMesh: THREE.Mesh;
  private heroMaterial: THREE.MeshStandardMaterial;
  private heroShadow: THREE.Mesh;
  private heroAuraRing: THREE.Mesh;
  private wispMesh: THREE.Mesh;
  private formTextures: Record<HeroFormId, TexturePair>;
  private enemyTextures: Record<EnemyArchetypeId, TexturePair>;
  private bossTextures: Record<BossId, TexturePair>;
  private wispTextures: TexturePair;

  private enemyNodes = new Map<string, EnemyVisualNode>();
  private projectileMeshes = new Map<string, THREE.Mesh>();
  private pickupMeshes = new Map<string, THREE.Mesh>();
  private slashMeshes = new Map<string, THREE.Mesh>();
  private damageSprites = new Map<string, THREE.Sprite>();
  private afterimages: AfterimageNode[] = [];
  private afterimageTimer = 0;

  private portalGroup = new THREE.Group();
  private portalRingMesh: THREE.Mesh;
  private portalCoreMesh: THREE.Mesh;
  private portalLight: THREE.PointLight;

  private swayTrees: Array<{ group: THREE.Group; phase: number; speed: number; amp: number }> = [];
  private fireflies: THREE.Points | null = null;
  private fireflyBasePos: Float32Array | null = null;
  private flickerLights: Array<{ light: THREE.PointLight; base: number; phase: number }> = [];

  private width = 1280;
  private height = 720;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(44, 16 / 9, 0.5, 110);
    this.camera.position.set(0, 13.5, 15.5);

    this.scene.add(this.worldGroup);
    this.worldGroup.add(this.envGroup, this.entitiesGroup, this.fxGroup);

    // Pre-generate high-res painterly sprite textures once
    this.formTextures = {
      moonlit: makeTexturePair(drawHeroFormSprite('moonlit')),
      fox: makeTexturePair(drawHeroFormSprite('fox')),
      knight: makeTexturePair(drawHeroFormSprite('knight'))
    };
    this.enemyTextures = {
      stalker: makeTexturePair(drawEnemySprite('stalker')),
      spore: makeTexturePair(drawEnemySprite('spore')),
      golem: makeTexturePair(drawEnemySprite('golem')),
      weaver: makeTexturePair(drawEnemySprite('weaver'))
    };
    this.bossTextures = {
      stag_lord: makeTexturePair(drawBossSprite('stag_lord')),
      spore_sovereign: makeTexturePair(drawBossSprite('spore_sovereign')),
      runic_colossus: makeTexturePair(drawBossSprite('runic_colossus')),
      aetherion_reborn: makeTexturePair(drawBossSprite('aetherion_reborn'))
    };
    this.wispTextures = makeTexturePair(drawWispSprite());

    // Lights
    this.hemiLight = new THREE.HemisphereLight(0x7dd3fc, 0x16292a, 0.95);
    this.scene.add(this.hemiLight);

    this.moonLight = new THREE.DirectionalLight(0xcbeeff, 1.55);
    this.moonLight.position.set(10, 22, 12);
    this.moonLight.castShadow = true;
    this.moonLight.shadow.mapSize.set(1024, 1024);
    this.moonLight.shadow.camera.near = 2;
    this.moonLight.shadow.camera.far = 55;
    const sc = 18;
    this.moonLight.shadow.camera.left = -sc;
    this.moonLight.shadow.camera.right = sc;
    this.moonLight.shadow.camera.top = sc;
    this.moonLight.shadow.camera.bottom = -sc;
    this.scene.add(this.moonLight);

    this.heroLight = new THREE.PointLight(0x7ef9ff, 2.2, 9.5, 1.6);
    this.heroLight.position.set(0, 2.2, 0.8);
    this.heroGroup.add(this.heroLight);

    this.wispLight = new THREE.PointLight(0xfde68a, 1.8, 6.5, 1.6);
    this.entitiesGroup.add(this.wispLight);

    // Hero HD-2.5D layered rig (bold, crisp painterly detail — never blown out by bloom)
    const heroGeo = new THREE.PlaneGeometry(3.35, 3.35);
    this.heroMaterial = new THREE.MeshStandardMaterial({
      map: this.formTextures.moonlit.map,
      emissiveMap: this.formTextures.moonlit.emissiveMap,
      emissive: new THREE.Color(0xc8f3ff),
      emissiveIntensity: 0.24,
      transparent: true,
      alphaTest: 0.05,
      roughness: 0.72,
      metalness: 0.02,
      side: THREE.DoubleSide
    });
    this.heroSpriteMesh = new THREE.Mesh(heroGeo, this.heroMaterial);
    this.heroSpriteMesh.position.y = 1.62;
    this.heroGroup.add(this.heroSpriteMesh);

    const shadowGeo = new THREE.CircleGeometry(0.75, 24);
    shadowGeo.rotateX(-Math.PI / 2);
    this.heroShadow = new THREE.Mesh(
      shadowGeo,
      new THREE.MeshBasicMaterial({ color: 0x02060c, transparent: true, opacity: 0.55 })
    );
    this.heroShadow.position.y = 0.03;
    this.heroGroup.add(this.heroShadow);

    const auraGeo = new THREE.RingGeometry(0.72, 0.94, 36);
    auraGeo.rotateX(-Math.PI / 2);
    this.heroAuraRing = new THREE.Mesh(
      auraGeo,
      new THREE.MeshBasicMaterial({
        color: 0x67e8f9,
        transparent: true,
        opacity: 0.42,
        side: THREE.DoubleSide
      })
    );
    this.heroAuraRing.position.y = 0.05;
    this.heroGroup.add(this.heroAuraRing);

    this.entitiesGroup.add(this.heroGroup);

    // Wisp companion plane (visible in moonlit form)
    this.wispMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(0.85, 0.85),
      new THREE.MeshBasicMaterial({
        map: this.wispTextures.map,
        transparent: true,
        depthWrite: false
      })
    );
    this.entitiesGroup.add(this.wispMesh);

    // Portal gate at north arena edge
    const pRingGeo = new THREE.TorusGeometry(1.5, 0.16, 12, 48);
    this.portalRingMesh = new THREE.Mesh(
      pRingGeo,
      new THREE.MeshBasicMaterial({ color: 0x67e8f9, transparent: true, opacity: 0.95 })
    );
    this.portalRingMesh.position.y = 1.55;
    const pCoreGeo = new THREE.CircleGeometry(1.38, 32);
    this.portalCoreMesh = new THREE.Mesh(
      pCoreGeo,
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.48,
        side: THREE.DoubleSide
      })
    );
    this.portalCoreMesh.position.y = 1.55;
    this.portalLight = new THREE.PointLight(0x38bdf8, 8.5, 13, 1.3);
    this.portalLight.position.set(0, 1.9, 0.5);
    this.portalGroup.add(this.portalRingMesh, this.portalCoreMesh, this.portalLight);
    this.portalGroup.visible = false;
    this.entitiesGroup.add(this.portalGroup);

    this.initRenderer();
  }

  private initRenderer(): void {
    try {
      const renderer = new THREE.WebGLRenderer({
        canvas: this.canvas,
        antialias: true,
        alpha: false,
        powerPreference: 'high-performance'
      });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.02;
      this.renderer = renderer;

      try {
        const composer = new EffectComposer(renderer);
        composer.addPass(new RenderPass(this.scene, this.camera));
        const bloom = new UnrealBloomPass(
          new THREE.Vector2(this.width, this.height),
          0.22,
          0.36,
          0.86
        );
        composer.addPass(bloom);
        this.composer = composer;
        this.bloomPass = bloom;
      } catch {
        this.composer = null;
        this.bloomPass = null;
      }
    } catch {
      this.useFallback = true;
      this.fallbackCtx = this.canvas.getContext('2d');
    }
  }

  public isWebGLActive(): boolean {
    return !this.useFallback && this.renderer !== null;
  }

  public setBloomEnabled(enabled: boolean): void {
    this.bloomEnabled = enabled;
    if (this.bloomPass) {
      this.bloomPass.enabled = enabled;
    }
  }

  public resize(width: number, height: number): void {
    this.width = Math.max(1, width);
    this.height = Math.max(1, height);
    this.camera.aspect = this.width / this.height;
    this.camera.updateProjectionMatrix();

    if (this.renderer) {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.renderer.setPixelRatio(dpr);
      this.renderer.setSize(this.width, this.height, false);
      if (this.composer) {
        this.composer.setPixelRatio(dpr);
        this.composer.setSize(this.width, this.height);
      }
    } else {
      this.canvas.width = this.width;
      this.canvas.height = this.height;
    }
  }

  private disposeObjectTree(root: THREE.Object3D, disposeMaps = false): void {
    root.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (mesh.geometry) {
        mesh.geometry.dispose();
      }
      const mat = mesh.material as THREE.Material | THREE.Material[] | undefined;
      if (!mat) return;
      const mats = Array.isArray(mat) ? mat : [mat];
      for (const m of mats) {
        if (disposeMaps) {
          const sm = m as THREE.MeshStandardMaterial & THREE.MeshBasicMaterial & THREE.PointsMaterial;
          sm.map?.dispose();
          sm.emissiveMap?.dispose();
        }
        m.dispose();
      }
    });
  }

  private rebuildEnvironment(state: CombatState): void {
    // Clear previous environment and dispose GPU resources
    while (this.envGroup.children.length > 0) {
      const child = this.envGroup.children.pop()!;
      this.disposeObjectTree(child, true);
      this.envGroup.remove(child);
    }
    this.fireflies = null;
    this.fireflyBasePos = null;
    this.swayTrees = [];
    this.flickerLights = [];

    const theme = BIOME_THEMES[state.biome];
    this.scene.background = new THREE.Color(theme.bg);
    this.scene.fog = new THREE.FogExp2(theme.fog, theme.fogDensity);
    this.hemiLight.color.setHex(theme.hemiSky);
    this.hemiLight.groundColor.setHex(theme.hemiGround);
    this.moonLight.color.setHex(theme.moonColor);

    // Painterly circular arena ground
    const groundCanvas = createGroundTextureCanvas(state.biome);
    const groundTex = new THREE.CanvasTexture(groundCanvas);
    groundTex.colorSpace = THREE.SRGBColorSpace;
    const groundGeo = new THREE.CircleGeometry(state.arenaRadius + 1.8, 64);
    groundGeo.rotateX(-Math.PI / 2);
    const groundMat = new THREE.MeshStandardMaterial({
      map: groundTex,
      roughness: 0.9,
      metalness: 0.05
    });
    const ground = new THREE.Mesh(groundGeo, groundMat);
    ground.receiveShadow = true;
    this.envGroup.add(ground);

    // Outer dark forest floor skirt
    const outerGeo = new THREE.RingGeometry(state.arenaRadius + 1.2, state.arenaRadius + 28, 48);
    outerGeo.rotateX(-Math.PI / 2);
    const outerMat = new THREE.MeshBasicMaterial({ color: theme.bg });
    const outer = new THREE.Mesh(outerGeo, outerMat);
    outer.position.y = -0.05;
    this.envGroup.add(outer);

    // Glowing arena edge runes ring
    const borderGeo = new THREE.TorusGeometry(state.arenaRadius + 0.15, 0.08, 8, 72);
    borderGeo.rotateX(Math.PI / 2);
    const borderMat = new THREE.MeshBasicMaterial({
      color: theme.accentColor,
      transparent: true,
      opacity: 0.45
    });
    const border = new THREE.Mesh(borderGeo, borderMat);
    border.position.y = 0.06;
    this.envGroup.add(border);

    // Feathered reflective forest water puddles
    const accentHex = `#${theme.accentColor.toString(16).padStart(6, '0')}`;
    const puddleTex = new THREE.CanvasTexture(createPuddleTextureCanvas(accentHex));
    puddleTex.colorSpace = THREE.SRGBColorSpace;
    for (let i = 0; i < 3; i += 1) {
      const a = i * 2.1 + 0.7;
      const dist = state.arenaRadius * 0.48;
      const pudGeo = new THREE.PlaneGeometry(3.8 + (i % 2) * 0.9, 3.2 + (i % 2) * 0.7);
      pudGeo.rotateX(-Math.PI / 2);
      const pudMat = new THREE.MeshBasicMaterial({
        map: puddleTex,
        transparent: true,
        depthWrite: false,
        opacity: 0.85
      });
      const puddle = new THREE.Mesh(pudGeo, pudMat);
      puddle.position.set(Math.cos(a) * dist, 0.03, Math.sin(a) * dist);
      puddle.rotation.y = a * 0.5;
      this.envGroup.add(puddle);
    }

    // Pillars matching physics obstacles 1:1
    for (const p of state.pillars) {
      const group = new THREE.Group();
      group.position.set(p.x, 0, p.z);

      const colGeo = new THREE.CylinderGeometry(p.radius * 0.85, p.radius, 2.75, 10);
      const colMat = new THREE.MeshStandardMaterial({
        color: 0x394346,
        roughness: 0.86,
        metalness: 0.12
      });
      const col = new THREE.Mesh(colGeo, colMat);
      col.position.y = 1.375;
      col.castShadow = true;
      col.receiveShadow = true;
      group.add(col);

      const capGeo = new THREE.CylinderGeometry(p.radius * 1.05, p.radius * 0.9, 0.36, 10);
      const cap = new THREE.Mesh(capGeo, new THREE.MeshStandardMaterial({ color: 0x2f5443, roughness: 0.9 }));
      cap.position.y = 2.8;
      group.add(cap);

      const runeGeo = new THREE.TorusGeometry(p.radius * 0.89, 0.05, 8, 24);
      runeGeo.rotateX(Math.PI / 2);
      const rune = new THREE.Mesh(
        runeGeo,
        new THREE.MeshBasicMaterial({ color: theme.accentColor, transparent: true, opacity: 0.85 })
      );
      rune.position.y = 1.45;
      group.add(rune);

      this.envGroup.add(group);
    }

    // Swaying 3D ancient pines around arena perimeter
    const treeCount = 28;
    for (let i = 0; i < treeCount; i += 1) {
      const angle = (i / treeCount) * Math.PI * 2;
      const dist = state.arenaRadius + 2.4 + (i % 3) * 2.1;
      const tg = new THREE.Group();
      tg.position.set(Math.cos(angle) * dist, 0, Math.sin(angle) * dist);
      const scale = 0.9 + (i % 4) * 0.25;
      tg.scale.setScalar(scale);

      const trunk = new THREE.Mesh(
        new THREE.CylinderGeometry(0.24, 0.42, 4.4, 7),
        new THREE.MeshStandardMaterial({ color: 0x252026, roughness: 0.95 })
      );
      trunk.position.y = 2.2;
      tg.add(trunk);

      for (let tier = 0; tier < 3; tier += 1) {
        const cone = new THREE.Mesh(
          new THREE.ConeGeometry(2.15 - tier * 0.48, 3.2 - tier * 0.35, 7),
          new THREE.MeshStandardMaterial({
            color: theme.treeFoliage,
            roughness: 0.92,
            emissive: theme.accentColor,
            emissiveIntensity: 0.05
          })
        );
        cone.position.y = 3.8 + tier * 1.9;
        tg.add(cone);
      }

      this.envGroup.add(tg);
      this.swayTrees.push({ group: tg, phase: i * 0.7, speed: 0.85 + (i % 3) * 0.2, amp: 0.028 });
    }

    // Glowing forest lanterns / bioluminescent mushrooms at cardinal corners
    for (let i = 0; i < 4; i += 1) {
      const ang = i * (Math.PI / 2) + Math.PI / 4;
      const lx = Math.cos(ang) * (state.arenaRadius + 0.8);
      const lz = Math.sin(ang) * (state.arenaRadius + 0.8);
      const orbColor = i % 2 === 0 ? theme.accentColor : 0xfbbf24;

      const cap = new THREE.Mesh(
        new THREE.SphereGeometry(0.36, 12, 10),
        new THREE.MeshBasicMaterial({ color: orbColor })
      );
      cap.position.set(lx, 1.35, lz);
      this.envGroup.add(cap);

      const post = new THREE.Mesh(
        new THREE.CylinderGeometry(0.08, 0.14, 1.3, 6),
        new THREE.MeshStandardMaterial({ color: 0x262930, roughness: 0.9 })
      );
      post.position.set(lx, 0.65, lz);
      this.envGroup.add(post);

      const pl = new THREE.PointLight(orbColor, 4.2, 10, 1.5);
      pl.position.set(lx, 1.65, lz);
      this.envGroup.add(pl);
      this.flickerLights.push({ light: pl, base: 4.2, phase: i * 1.7 });
    }

    // Soft feathered volumetric moonbeam shafts fading cleanly at both ends
    const beamTex = new THREE.CanvasTexture(createMoonbeamTextureCanvas());
    beamTex.colorSpace = THREE.SRGBColorSpace;
    for (let i = 0; i < 3; i += 1) {
      const shaftGeo = new THREE.PlaneGeometry(5.8, 17);
      const shaftMat = new THREE.MeshBasicMaterial({
        map: beamTex,
        color: theme.moonColor,
        transparent: true,
        opacity: 0.22,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        depthWrite: false
      });
      const shaft = new THREE.Mesh(shaftGeo, shaftMat);
      shaft.position.set((i - 1) * 7.2, 7.5, -5.0 + i * 1.4);
      shaft.rotation.z = -0.24;
      this.envGroup.add(shaft);
    }

    // Soft glowing bioluminescent fireflies / spores
    const count = 88;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i += 1) {
      const r = Math.sqrt(Math.random()) * (state.arenaRadius + 2.5);
      const a = Math.random() * Math.PI * 2;
      positions[i * 3] = Math.cos(a) * r;
      positions[i * 3 + 1] = 0.6 + Math.random() * 5.2;
      positions[i * 3 + 2] = Math.sin(a) * r;
    }
    this.fireflyBasePos = positions.slice();
    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const fireflyTex = new THREE.CanvasTexture(createFireflyTextureCanvas());
    fireflyTex.colorSpace = THREE.SRGBColorSpace;
    const pMat = new THREE.PointsMaterial({
      map: fireflyTex,
      color: theme.fireflyColor,
      size: 0.56,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    this.fireflies = new THREE.Points(pGeo, pMat);
    this.envGroup.add(this.fireflies);

    this.currentBiome = state.biome;
    this.currentStageKey = state.stage.id;
  }

  private getOrCreateEnemyNode(enemy: EnemyEntity): EnemyVisualNode {
    const existing = this.enemyNodes.get(enemy.id);
    if (existing) return existing;

    const group = new THREE.Group();
    const texPair = enemy.isBoss && enemy.bossId
      ? this.bossTextures[enemy.bossId]
      : this.enemyTextures[enemy.archetype];

    const size = enemy.isBoss ? 4.35 : enemy.archetype === 'golem' ? 2.95 : 2.15;
    const material = new THREE.MeshStandardMaterial({
      map: texPair.map,
      emissiveMap: texPair.emissiveMap,
      emissive: new THREE.Color(0xffffff),
      emissiveIntensity: 0.62,
      transparent: true,
      alphaTest: 0.06,
      roughness: 0.65,
      side: THREE.DoubleSide
    });
    const spriteMesh = new THREE.Mesh(new THREE.PlaneGeometry(size, size), material);
    spriteMesh.position.y = size * 0.48;
    group.add(spriteMesh);

    const shadowGeo = new THREE.CircleGeometry(enemy.radius * 0.98, 20);
    shadowGeo.rotateX(-Math.PI / 2);
    const shadow = new THREE.Mesh(
      shadowGeo,
      new THREE.MeshBasicMaterial({ color: 0x02060c, transparent: true, opacity: 0.56 })
    );
    shadow.position.y = 0.03;
    group.add(shadow);

    // Translucent crystalline shield sphere
    const shieldBubble = new THREE.Mesh(
      new THREE.SphereGeometry(enemy.radius * 1.25, 16, 12),
      new THREE.MeshBasicMaterial({
        color: 0xfbbf24,
        transparent: true,
        opacity: 0.24,
        wireframe: true
      })
    );
    shieldBubble.position.y = size * 0.45;
    shieldBubble.visible = false;
    group.add(shieldBubble);

    // Ground telegraph warning ring
    const telGeo = new THREE.RingGeometry(0.75, 1.0, 32);
    telGeo.rotateX(-Math.PI / 2);
    const telegraphMesh = new THREE.Mesh(
      telGeo,
      new THREE.MeshBasicMaterial({
        color: 0xf43f5e,
        transparent: true,
        opacity: 0.68,
        side: THREE.DoubleSide
      })
    );
    telegraphMesh.position.y = 0.06;
    telegraphMesh.visible = false;
    this.fxGroup.add(telegraphMesh);

    // Floating compact HP & Shield bar above enemy (non-boss)
    const hpBarGroup = new THREE.Group();
    const barW = enemy.isBoss ? 2.6 : 1.45;
    hpBarGroup.position.y = size + 0.25;
    const bg = new THREE.Mesh(
      new THREE.PlaneGeometry(barW, 0.16),
      new THREE.MeshBasicMaterial({ color: 0x090d16, transparent: true, opacity: 0.85, side: THREE.DoubleSide })
    );
    const hpFillMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(barW - 0.08, 0.1),
      new THREE.MeshBasicMaterial({ color: enemy.isBoss ? 0xf43f5e : 0xef4444, side: THREE.DoubleSide })
    );
    hpFillMesh.position.z = 0.01;
    const shieldFillMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(barW - 0.08, 0.07),
      new THREE.MeshBasicMaterial({ color: 0xfbbf24, side: THREE.DoubleSide })
    );
    shieldFillMesh.position.set(0, 0.13, 0.01);
    hpBarGroup.add(bg, hpFillMesh, shieldFillMesh);
    hpBarGroup.visible = !enemy.isBoss;
    group.add(hpBarGroup);

    this.entitiesGroup.add(group);
    const node: EnemyVisualNode = {
      group,
      spriteMesh,
      material,
      shadow,
      shieldBubble,
      telegraphMesh,
      hpBarGroup,
      hpFillMesh,
      shieldFillMesh
    };
    this.enemyNodes.set(enemy.id, node);
    return node;
  }

  public render(state: CombatState, dt: number): void {
    if (this.useFallback) {
      this.renderCanvas2DFallback(state);
      return;
    }

    if (this.currentBiome !== state.biome || this.currentStageKey !== state.stage.id) {
      this.rebuildEnvironment(state);
    }

    const t = state.time;

    // Gentle tree sway & firefly drift
    for (const tr of this.swayTrees) {
      tr.group.rotation.z = Math.sin(t * tr.speed + tr.phase) * tr.amp;
      tr.group.rotation.x = Math.cos(t * tr.speed * 0.7 + tr.phase) * tr.amp * 0.5;
    }
    for (const fl of this.flickerLights) {
      fl.light.intensity = fl.base + Math.sin(t * 5.2 + fl.phase) * 0.75;
    }
    if (this.fireflies && this.fireflyBasePos) {
      const attr = this.fireflies.geometry.getAttribute('position') as THREE.BufferAttribute;
      const arr = attr.array as Float32Array;
      for (let i = 0; i < arr.length; i += 3) {
        arr[i] = this.fireflyBasePos[i] + Math.sin(t * 0.9 + i) * 0.35;
        arr[i + 1] = this.fireflyBasePos[i + 1] + Math.sin(t * 1.4 + i * 0.5) * 0.25;
      }
      attr.needsUpdate = true;
    }

    // Hero update
    const p = state.player;
    const formDef = ORI_FORMS[p.form];
    const formTex = this.formTextures[p.form];
    if (this.heroMaterial.map !== formTex.map) {
      this.heroMaterial.map = formTex.map;
      this.heroMaterial.emissiveMap = formTex.emissiveMap;
      this.heroMaterial.needsUpdate = true;
    }

    this.heroGroup.position.set(p.x, 0, p.z);
    const bob = p.isMoving ? Math.abs(Math.sin(p.animTime * 13)) * 0.16 : Math.sin(t * 3.2) * 0.06;
    const scaleX = p.facingX < -0.1 ? -1 : 1;
    const attackStretch = p.attackAnimTimer > 0 ? 1.12 : 1.0;
    const dashLean = p.dashTimer > 0 ? (p.dashDirX < 0 ? 0.28 : -0.28) : 0;

    this.heroSpriteMesh.position.y = 1.62 + bob;
    this.heroSpriteMesh.scale.set(scaleX * attackStretch, 2 - attackStretch * 0.96 + Math.sin(t * 3) * 0.02, 1);
    this.heroSpriteMesh.rotation.z = dashLean;
    this.heroSpriteMesh.quaternion.copy(this.camera.quaternion);
    if (scaleX < 0) {
      this.heroSpriteMesh.scale.x = -Math.abs(this.heroSpriteMesh.scale.x);
    }

    if (p.hitFlashTimer > 0) {
      this.heroMaterial.emissive.setHex(0xff5566);
      this.heroMaterial.emissiveIntensity = 0.95;
    } else if (p.formSwitchFlashTimer > 0) {
      this.heroMaterial.emissive.set(formDef.glowColor);
      this.heroMaterial.emissiveIntensity = 0.72;
    } else {
      this.heroMaterial.emissive.setHex(0x9be8ff);
      this.heroMaterial.emissiveIntensity = 0.22;
    }

    this.heroLight.color.set(formDef.glowColor);
    this.heroLight.intensity = p.formSwitchFlashTimer > 0 ? 5.2 : 2.1;
    (this.heroAuraRing.material as THREE.MeshBasicMaterial).color.set(formDef.glowColor);
    const auraScale = 1 + Math.sin(t * 4.5) * 0.08 + (p.formSwitchFlashTimer > 0 ? 0.9 : 0);
    this.heroAuraRing.scale.setScalar(auraScale);

    // Wisp companion orbiting Moonlit form
    const showWisp = formDef.hasWispCompanion;
    this.wispMesh.visible = showWisp;
    this.wispLight.visible = showWisp;
    if (showWisp) {
      const wx = p.x + Math.cos(state.wispAngle) * 1.15;
      const wz = p.z + Math.sin(state.wispAngle) * 1.15;
      const wy = 2.05 + Math.sin(t * 4.2) * 0.18;
      this.wispMesh.position.set(wx, wy, wz);
      this.wispMesh.quaternion.copy(this.camera.quaternion);
      this.wispLight.position.set(wx, wy, wz);
    }

    // Dash afterimage trail
    this.afterimageTimer -= dt;
    if (p.dashTimer > 0 && this.afterimageTimer <= 0) {
      this.afterimageTimer = 0.04;
      const ghost = new THREE.Mesh(
        new THREE.PlaneGeometry(3.2, 3.2),
        new THREE.MeshBasicMaterial({
          map: formTex.map,
          color: formDef.glowColor,
          transparent: true,
          opacity: 0.45,
          depthWrite: false
        })
      );
      ghost.position.set(p.x, 1.62, p.z);
      ghost.quaternion.copy(this.camera.quaternion);
      if (scaleX < 0) ghost.scale.x = -1;
      this.fxGroup.add(ghost);
      this.afterimages.push({ mesh: ghost, age: 0, maxAge: 0.28 });
    }
    this.afterimages = this.afterimages.filter((a) => {
      a.age += dt;
      if (a.age >= a.maxAge) {
        this.fxGroup.remove(a.mesh);
        (a.mesh.material as THREE.Material).dispose();
        a.mesh.geometry.dispose();
        return false;
      }
      const ratio = 1 - a.age / a.maxAge;
      (a.mesh.material as THREE.MeshBasicMaterial).opacity = ratio * 0.48;
      return true;
    });

    // Sync Enemies (skip dead enemies lingering during hit-stop)
    const activeEnemyIds = new Set<string>();
    for (const enemy of state.enemies) {
      if (enemy.hp <= 0) continue;
      activeEnemyIds.add(enemy.id);
      const node = this.getOrCreateEnemyNode(enemy);
      node.group.position.set(enemy.x, 0, enemy.z);

      const eBob = Math.sin(t * (enemy.isBoss ? 2.8 : 4.6) + enemy.x) * 0.1;
      const size = enemy.isBoss ? 4.35 : enemy.archetype === 'golem' ? 2.95 : 2.15;
      node.spriteMesh.position.y = size * 0.48 + eBob;
      node.spriteMesh.quaternion.copy(this.camera.quaternion);
      if (enemy.facingX < -0.1) node.spriteMesh.scale.x = -1;
      else node.spriteMesh.scale.x = 1;

      if (enemy.hitFlashTimer > 0) {
        node.material.emissive.setHex(0xffffff);
        node.material.emissiveIntensity = 0.9;
      } else if (enemy.isBoss && enemy.phase === 2) {
        node.material.emissive.setHex(0xc084fc);
        node.material.emissiveIntensity = 0.48;
      } else {
        node.material.emissive.setHex(0xffffff);
        node.material.emissiveIntensity = 0.34;
      }

      node.shieldBubble.visible = enemy.shield > 0;
      if (enemy.shield > 0) {
        node.shieldBubble.rotation.y = t * 1.4;
      }

      if (enemy.telegraphKind !== 'none' && enemy.aiState === 'windup') {
        node.telegraphMesh.visible = true;
        node.telegraphMesh.position.set(enemy.telegraphX, 0.06, enemy.telegraphZ);
        const pulse = 1 + Math.sin(t * 22) * 0.05;
        node.telegraphMesh.scale.setScalar(enemy.telegraphRadius * pulse);
      } else {
        node.telegraphMesh.visible = false;
      }

      if (!enemy.isBoss) {
        node.hpBarGroup.quaternion.copy(this.camera.quaternion);
        const hpRatio = Math.max(0.01, enemy.hp / enemy.maxHp);
        node.hpFillMesh.scale.x = hpRatio;
        node.hpFillMesh.position.x = -(1.37 * (1 - hpRatio)) / 2;
        node.shieldFillMesh.visible = enemy.shield > 0;
        if (enemy.shield > 0 && enemy.maxShield > 0) {
          const sRatio = Math.max(0.01, enemy.shield / enemy.maxShield);
          node.shieldFillMesh.scale.x = sRatio;
          node.shieldFillMesh.position.x = -(1.37 * (1 - sRatio)) / 2;
        }
      }
    }

    for (const [id, node] of this.enemyNodes.entries()) {
      if (!activeEnemyIds.has(id)) {
        this.disposeObjectTree(node.group, false);
        this.disposeObjectTree(node.telegraphMesh, false);
        this.entitiesGroup.remove(node.group);
        this.fxGroup.remove(node.telegraphMesh);
        this.enemyNodes.delete(id);
      }
    }

    // Sync Projectiles
    const activeProjIds = new Set<string>();
    for (const pr of state.projectiles) {
      activeProjIds.add(pr.id);
      let mesh = this.projectileMeshes.get(pr.id);
      if (!mesh) {
        const geo = pr.kind === 'crescent'
          ? new THREE.TorusGeometry(0.72, 0.14, 8, 24, Math.PI * 1.1)
          : new THREE.SphereGeometry(pr.radius * 0.72, 12, 10);
        if (pr.kind === 'crescent') geo.rotateX(Math.PI / 2);
        mesh = new THREE.Mesh(
          geo,
          new THREE.MeshBasicMaterial({ color: pr.color, transparent: true, opacity: 0.96 })
        );
        this.fxGroup.add(mesh);
        this.projectileMeshes.set(pr.id, mesh);
      }
      mesh.position.set(pr.x, 1.1, pr.z);
      if (pr.kind === 'crescent') {
        mesh.rotation.y = -Math.atan2(pr.vz, pr.vx);
      }
    }
    for (const [id, mesh] of this.projectileMeshes.entries()) {
      if (!activeProjIds.has(id)) {
        this.fxGroup.remove(mesh);
        mesh.geometry.dispose();
        (mesh.material as THREE.Material).dispose();
        this.projectileMeshes.delete(id);
      }
    }

    // Sync Pickups
    const activePickupIds = new Set<string>();
    for (const pk of state.pickups) {
      activePickupIds.add(pk.id);
      let mesh = this.pickupMeshes.get(pk.id);
      if (!mesh) {
        const geo = pk.kind === 'essence' ? new THREE.OctahedronGeometry(0.32) : new THREE.SphereGeometry(0.28, 10, 10);
        mesh = new THREE.Mesh(
          geo,
          new THREE.MeshBasicMaterial({ color: pk.kind === 'essence' ? 0x67e8f9 : 0x34d399 })
        );
        this.entitiesGroup.add(mesh);
        this.pickupMeshes.set(pk.id, mesh);
      }
      mesh.position.set(pk.x, 0.65 + Math.sin(t * 5 + pk.age) * 0.2, pk.z);
      mesh.rotation.y = t * 3.2;
    }
    for (const [id, mesh] of this.pickupMeshes.entries()) {
      if (!activePickupIds.has(id)) {
        this.entitiesGroup.remove(mesh);
        mesh.geometry.dispose();
        (mesh.material as THREE.Material).dispose();
        this.pickupMeshes.delete(id);
      }
    }

    // Sync Slash Ribbons & Novas
    const activeSlashIds = new Set<string>();
    for (const sl of state.slashes) {
      activeSlashIds.add(sl.id);
      let mesh = this.slashMeshes.get(sl.id);
      if (!mesh) {
        let geo: THREE.BufferGeometry;
        if (sl.kind === 'runic_burst' || sl.kind === 'boss_nova' || sl.kind === 'acrobatic') {
          geo = new THREE.RingGeometry(0.65, 1.0, 40);
          geo.rotateX(-Math.PI / 2);
        } else if (sl.kind === 'cross') {
          geo = new THREE.RingGeometry(0.38, 1.0, 4);
          geo.rotateX(-Math.PI / 2);
        } else {
          geo = new THREE.RingGeometry(0.55, 1.0, 28, 1, -Math.PI * 0.45, Math.PI * 0.9);
          geo.rotateX(-Math.PI / 2);
        }
        mesh = new THREE.Mesh(
          geo,
          new THREE.MeshBasicMaterial({
            color: sl.color,
            transparent: true,
            opacity: 0.92,
            side: THREE.DoubleSide
          })
        );
        this.fxGroup.add(mesh);
        this.slashMeshes.set(sl.id, mesh);
      }
      const prog = sl.age / sl.duration;
      const s = sl.kind === 'runic_burst' || sl.kind === 'boss_nova'
        ? sl.radius * (0.35 + prog * 0.85)
        : sl.radius * (0.72 + prog * 0.35);
      mesh.position.set(sl.x, sl.kind === 'boss_nova' ? 0.16 : 0.9, sl.z);
      mesh.rotation.y = -sl.angle;
      mesh.scale.setScalar(s);
      (mesh.material as THREE.MeshBasicMaterial).opacity = Math.max(0, (1 - prog) * 0.92);
    }
    for (const [id, mesh] of this.slashMeshes.entries()) {
      if (!activeSlashIds.has(id)) {
        this.fxGroup.remove(mesh);
        mesh.geometry.dispose();
        (mesh.material as THREE.Material).dispose();
        this.slashMeshes.delete(id);
      }
    }

    // Sync Floating Damage Numbers
    const activeDmgIds = new Set<string>();
    for (const fd of state.floatingDamages) {
      activeDmgIds.add(fd.id);
      let sp = this.damageSprites.get(fd.id);
      if (!sp) {
        const color = fd.kind === 'crit'
          ? '#fde047'
          : fd.kind === 'shield'
            ? '#38bdf8'
            : fd.kind === 'heal'
              ? '#4ade80'
              : fd.kind === 'hurt'
                ? '#fb7185'
                : '#ffffff';
        const prefix = fd.kind === 'heal' ? '+' : '';
        const tex = createFloatingTextTexture(`${prefix}${fd.amount}`, color);
        sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false }));
        sp.scale.set(fd.kind === 'crit' ? 1.85 : 1.4, fd.kind === 'crit' ? 0.7 : 0.54, 1);
        this.fxGroup.add(sp);
        this.damageSprites.set(fd.id, sp);
      }
      const prog = fd.age / fd.duration;
      sp.position.set(fd.x, 2.3 + prog * 1.45, fd.z);
      sp.material.opacity = Math.max(0, 1 - prog * prog);
    }
    for (const [id, sp] of this.damageSprites.entries()) {
      if (!activeDmgIds.has(id)) {
        this.fxGroup.remove(sp);
        sp.material.map?.dispose();
        sp.material.dispose();
        this.damageSprites.delete(id);
      }
    }

    // Portal visibility
    this.portalGroup.visible = state.portalActive;
    if (state.portalActive) {
      this.portalGroup.position.set(state.portalX, 0, state.portalZ);
      this.portalRingMesh.rotation.z = t * 1.8;
      this.portalCoreMesh.scale.setScalar(0.95 + Math.sin(t * 4.5) * 0.08);
    }

    // Smooth ~44° angled action camera follow with screen shake
    const shakeX = state.shakeTimer > 0 ? (Math.random() - 0.5) * state.shakeIntensity : 0;
    const shakeY = state.shakeTimer > 0 ? (Math.random() - 0.5) * state.shakeIntensity * 0.6 : 0;
    const desiredCamX = p.x * 0.58 + shakeX;
    const desiredCamY = 12.2 + shakeY;
    const desiredCamZ = p.z * 0.58 + 13.8;

    this.camera.position.x += (desiredCamX - this.camera.position.x) * Math.min(1, dt * 6.5);
    this.camera.position.y += (desiredCamY - this.camera.position.y) * Math.min(1, dt * 6.5);
    this.camera.position.z += (desiredCamZ - this.camera.position.z) * Math.min(1, dt * 6.5);
    this.camera.lookAt(p.x * 0.52, 0.85, p.z * 0.52 - 0.6);

    if (this.composer && this.bloomEnabled) {
      this.composer.render();
    } else if (this.renderer) {
      this.renderer.render(this.scene, this.camera);
    }
  }

  private renderCanvas2DFallback(state: CombatState): void {
    const ctx = this.fallbackCtx;
    if (!ctx) return;
    const w = this.canvas.width;
    const h = this.canvas.height;
    ctx.fillStyle = '#0a1622';
    ctx.fillRect(0, 0, w, h);

    const cx = w / 2;
    const cy = h / 2;
    const scale = Math.min(w, h) / (state.arenaRadius * 2.5);

    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(cx, cy, state.arenaRadius * scale, 0, Math.PI * 2);
    ctx.stroke();

    for (const p of state.pillars) {
      ctx.fillStyle = '#334155';
      ctx.beginPath();
      ctx.arc(cx + p.x * scale, cy + p.z * scale, p.radius * scale, 0, Math.PI * 2);
      ctx.fill();
    }

    for (const e of state.enemies) {
      ctx.fillStyle = e.isBoss ? '#c084fc' : '#f43f5e';
      ctx.beginPath();
      ctx.arc(cx + e.x * scale, cy + e.z * scale, e.radius * scale, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.fillStyle = ORI_FORMS[state.player.form].glowColor;
    ctx.beginPath();
    ctx.arc(cx + state.player.x * scale, cy + state.player.z * scale, state.player.radius * scale * 1.4, 0, Math.PI * 2);
    ctx.fill();
  }

  public dispose(): void {
    while (this.envGroup.children.length > 0) {
      const child = this.envGroup.children.pop()!;
      this.disposeObjectTree(child, true);
    }
    for (const node of this.enemyNodes.values()) {
      this.disposeObjectTree(node.group, false);
      this.disposeObjectTree(node.telegraphMesh, false);
    }
    this.enemyNodes.clear();
    for (const m of this.projectileMeshes.values()) this.disposeObjectTree(m, false);
    this.projectileMeshes.clear();
    for (const m of this.pickupMeshes.values()) this.disposeObjectTree(m, false);
    this.pickupMeshes.clear();
    for (const m of this.slashMeshes.values()) this.disposeObjectTree(m, false);
    this.slashMeshes.clear();
    for (const sp of this.damageSprites.values()) {
      sp.material.map?.dispose();
      sp.material.dispose();
    }
    this.damageSprites.clear();
    for (const a of this.afterimages) this.disposeObjectTree(a.mesh, false);
    this.afterimages = [];

    this.disposeObjectTree(this.heroGroup, false);
    this.disposeObjectTree(this.wispMesh, false);
    this.disposeObjectTree(this.portalGroup, false);

    const disposePair = (p: TexturePair) => {
      p.map.dispose();
      p.emissiveMap.dispose();
    };
    Object.values(this.formTextures).forEach(disposePair);
    Object.values(this.enemyTextures).forEach(disposePair);
    Object.values(this.bossTextures).forEach(disposePair);
    disposePair(this.wispTextures);

    this.composer?.dispose();
    this.renderer?.dispose();
  }
}
