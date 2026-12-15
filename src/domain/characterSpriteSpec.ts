import charactersData from '../data/characters.config.json';
import type {
  CharacterAnimState,
  CharactersConfigFile,
  CharacterSpriteConfig,
  DataValidationReport,
  Direction
} from './types';

export interface CharacterFrameQuery {
  facing: Direction;
  state: CharacterAnimState;
  animTimer: number;
  blink: boolean;
}

export interface ResolvedCharacterFrame {
  imagePath: string;
  sx: number;
  sy: number;
  sw: number;
  sh: number;
  anchorX: number;
  anchorY: number;
  flipX: boolean;
}

export function loadCharactersConfig(): CharactersConfigFile {
  return structuredClone(charactersData) as CharactersConfigFile;
}

function validateSpriteEntry(id: string, entry: CharacterSpriteConfig, errors: string[]): void {
  if (!(entry.frameWidth > 0) || !(entry.frameHeight > 0)) {
    errors.push(`Character '${id}' invalid frameWidth/frameHeight (${entry.frameWidth}x${entry.frameHeight}).`);
  }
  if (entry.mode === 'grid_4dir') {
    if (entry.row < 0) errors.push(`Character '${id}' row must be >= 0.`);
    if (!Array.isArray(entry.idleCols) || entry.idleCols.length === 0) {
      errors.push(`Character '${id}' idleCols must be non-empty.`);
    }
    for (const dir of ['down', 'up', 'left', 'right'] as const) {
      const arr = entry.walkCols?.[dir];
      if (!Array.isArray(arr) || arr.length === 0) {
        errors.push(`Character '${id}' walkCols.${dir} must be non-empty.`);
      }
    }
  } else if (entry.mode === 'strip_horizontal_2dir') {
    const anims = entry.anims;
    if (!anims || !anims.idle || !anims.walk) {
      errors.push(`Character '${id}' strip_horizontal_2dir requires anims.idle and anims.walk.`);
      return;
    }
    for (const [animName, anim] of Object.entries(anims)) {
      if (!anim) continue;
      if (typeof anim.imagePath !== 'string' || anim.imagePath.trim().length === 0) {
        errors.push(`Character '${id}' anims.${animName}.imagePath must be non-empty.`);
      }
      if (!(anim.frameCount > 0)) {
        errors.push(`Character '${id}' anims.${animName}.frameCount must be > 0.`);
      }
    }
  } else {
    errors.push(`Character '${id}' has unknown mode '${String((entry as { mode?: unknown }).mode)}'.`);
  }
}

export function validateCharactersConfig(
  cfg: CharactersConfigFile,
  requiredIds: readonly string[] = []
): DataValidationReport {
  const errors: string[] = [];

  for (const id of requiredIds) {
    if (!cfg.characters[id]) {
      errors.push(`Missing required character spriteId '${id}' in characters.config.json.`);
    }
  }

  for (const [id, entry] of Object.entries(cfg.characters)) {
    validateSpriteEntry(id, entry, errors);
  }
  if (cfg.externalPresets) {
    for (const [id, entry] of Object.entries(cfg.externalPresets)) {
      validateSpriteEntry(`externalPresets.${id}`, entry, errors);
    }
  }

  return {
    valid: errors.length === 0,
    errors
  };
}

function positiveMod(index: number, len: number): number {
  if (len <= 1) return 0;
  const m = index % len;
  return m < 0 ? m + len : m;
}

export function resolveCharacterFrame(
  config: CharacterSpriteConfig,
  query: CharacterFrameQuery
): ResolvedCharacterFrame {
  const safeTime = Number.isFinite(query.animTimer) ? Math.max(0, query.animTimer) : 0;

  if (config.mode === 'grid_4dir') {
    let col = config.idleCols[0];
    if (query.state === 'jump') {
      col = config.jumpCol;
    } else if (query.state === 'walk' || query.state === 'dash') {
      const cols = config.walkCols[query.facing] ?? config.walkCols.down;
      const fps = query.state === 'dash' ? 11 : 7.5;
      const idx = positiveMod(Math.floor(safeTime * fps), cols.length);
      col = cols[idx];
    } else if (query.facing === 'down') {
      if (query.blink) {
        col = config.blinkCol;
      } else {
        const idx = positiveMod(Math.floor(safeTime * 4.2), config.idleCols.length);
        col = config.idleCols[idx];
      }
    } else {
      const cols = config.walkCols[query.facing] ?? config.walkCols.down;
      col = cols[0];
    }

    return {
      imagePath: config.sheet,
      sx: col * config.frameWidth,
      sy: config.row * config.frameHeight,
      sw: config.frameWidth,
      sh: config.frameHeight,
      anchorX: config.anchorX,
      anchorY: config.anchorY,
      flipX: false
    };
  }

  // strip_horizontal_2dir (Tiny RPG Soldier/Orc style)
  const anim =
    query.state === 'jump'
      ? (config.anims.jump ?? config.anims.walk)
      : query.state === 'walk' || query.state === 'dash'
        ? config.anims.walk
        : config.anims.idle;
  const fps = query.state === 'dash' ? anim.fps * 1.4 : anim.fps;
  const frameIdx = positiveMod(Math.floor(safeTime * fps), anim.frameCount);

  const defaultRight = config.defaultFacingRight ?? true;
  const flipX =
    query.facing === 'left'
      ? defaultRight
      : query.facing === 'right'
        ? !defaultRight
        : false;

  return {
    imagePath: anim.imagePath,
    sx: frameIdx * config.frameWidth,
    sy: 0,
    sw: config.frameWidth,
    sh: config.frameHeight,
    anchorX: config.anchorX,
    anchorY: config.anchorY,
    flipX
  };
}

export function resolveSafeCharacterRenderFrame(
  config: CharacterSpriteConfig,
  fallbackGridConfig: CharacterSpriteConfig,
  query: CharacterFrameQuery,
  externalImageReady: boolean
): ResolvedCharacterFrame {
  if (config.mode === 'strip_horizontal_2dir' && !externalImageReady) {
    return resolveCharacterFrame(fallbackGridConfig, query);
  }
  return resolveCharacterFrame(config, query);
}
