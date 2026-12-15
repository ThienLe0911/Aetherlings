import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const SPRITES_DIR = path.resolve(process.cwd(), 'public/assets/sprites');

function readPngDimensions(filePath: string): { width: number; height: number } {
  const buf = fs.readFileSync(filePath);
  expect(buf[0]).toBe(0x89);
  expect(buf[1]).toBe(0x50);
  expect(buf[2]).toBe(0x4e);
  expect(buf[3]).toBe(0x47);
  return {
    width: buf.readUInt32BE(16),
    height: buf.readUInt32BE(20)
  };
}

describe('CHG-03: Tiny RPG Chibi-Heroic 32x32 Characters & External Sprite Loader', () => {
  it('TC-CHG3-01: generates 704x192 characters_sheet.png with 32x32 hero/NPCs (22 cols) and non-overlapping critters', () => {
    const sheetPath = path.join(SPRITES_DIR, 'characters_sheet.png');
    const atlasPath = path.join(SPRITES_DIR, 'atlas.json');
    expect(fs.existsSync(sheetPath)).toBe(true);
    expect(fs.existsSync(atlasPath)).toBe(true);

    const dims = readPngDimensions(sheetPath);
    expect(dims.width).toBe(704);
    expect(dims.height).toBe(192);

    const atlas = JSON.parse(fs.readFileSync(atlasPath, 'utf8'));
    expect(atlas.sheets.characters_sheet.width).toBe(704);
    expect(atlas.sheets.characters_sheet.height).toBe(192);

    const regions = atlas.regions;
    for (const id of ['hero_walk', 'npc_professor', 'npc_scout', 'npc_architect', 'npc_elder']) {
      expect(regions[id].w).toBe(32);
      expect(regions[id].h).toBe(32);
      expect(regions[id].frames).toBe(22);
    }

    // Critters must live below y=160 without overlapping 5x32px=160px humanoid block
    expect(regions.meadow_slime.y).toBe(160);
    expect(regions.meadow_slime.w).toBe(16);
    expect(regions.meadow_slime.h).toBe(16);
    expect(regions.bloom_bud.y).toBe(176);
    expect(regions.bloom_bud.w).toBe(16);
    expect(regions.bloom_bud.h).toBe(16);
  });

  it('TC-CHG3-02: resolves grid_4dir (32x32) and strip_horizontal_2dir (Tiny RPG 100x100 flipX) frames cleanly and rejects bad configs', async () => {
    const specMod = await import('../../src/domain/characterSpriteSpec');

    const cfg = specMod.loadCharactersConfig();
    const report = specMod.validateCharactersConfig(cfg, [
      'hero',
      'npc_professor',
      'npc_scout',
      'npc_architect',
      'npc_elder'
    ]);
    expect(report.valid).toBe(true);

    // grid_4dir: hero idle, walk left, jump
    const heroCfg = cfg.characters.hero;
    const idleF = specMod.resolveCharacterFrame(heroCfg, {
      facing: 'down',
      state: 'idle',
      animTimer: 0.5,
      blink: false
    });
    expect(idleF.sx % 32).toBe(0);
    expect(idleF.sw).toBe(32);
    expect(idleF.sh).toBe(32);
    expect(idleF.flipX).toBe(false);

    const jumpF = specMod.resolveCharacterFrame(heroCfg, {
      facing: 'down',
      state: 'jump',
      animTimer: 0,
      blink: false
    });
    expect(jumpF.sx).toBe(21 * 32);

    const blinkF = specMod.resolveCharacterFrame(heroCfg, {
      facing: 'down',
      state: 'idle',
      animTimer: 0,
      blink: true
    });
    expect(blinkF.sx).toBe(20 * 32);

    // strip_horizontal_2dir preset (Tiny RPG Soldier 100x100)
    const soldier = cfg.externalPresets!.tiny_rpg_soldier;
    const solWalkLeft = specMod.resolveCharacterFrame(soldier, {
      facing: 'left',
      state: 'walk',
      animTimer: 0.3,
      blink: false
    });
    expect(solWalkLeft.sw).toBe(100);
    expect(solWalkLeft.sh).toBe(100);
    expect(solWalkLeft.flipX).toBe(true);
    expect(solWalkLeft.anchorY).toBe(64);
    expect(solWalkLeft.imagePath).toContain('Soldier-Walk.png');

    // Invalid config rejection
    const badCfg = structuredClone(cfg);
    badCfg.characters.hero = {
      ...heroCfg,
      frameWidth: 0
    };
    const badReport = specMod.validateCharactersConfig(badCfg);
    expect(badReport.valid).toBe(false);
    expect(badReport.errors.some((e: string) => e.includes('frameWidth'))).toBe(true);

    // Domain layer remains 100% pure
    const domainDir = path.resolve(process.cwd(), 'src/domain');
    for (const file of fs.readdirSync(domainDir).filter((f) => f.endsWith('.ts'))) {
      const content = fs.readFileSync(path.join(domainDir, file), 'utf8');
      expect(content).not.toMatch(/from\s+['"]\.\.\/engine\//);
    }
  });

  it('TC-CHG3-03: maps 100% of starter_village hero & NPC spriteIds and handles negative/large animTimer safely', async () => {
    const { loadStarterVillageBundle } = await import('../../src/domain/dataLoader');
    const specMod = await import('../../src/domain/characterSpriteSpec');

    const bundle = loadStarterVillageBundle();
    const cfg = specMod.loadCharactersConfig();
    const requiredIds = ['hero', ...bundle.map.npcs.map((n) => n.spriteId)];
    const report = specMod.validateCharactersConfig(cfg, requiredIds);
    expect(report.valid).toBe(true);

    for (const id of requiredIds) {
      const entry = cfg.characters[id];
      for (const t of [-5, 0, 999.9]) {
        for (const state of ['idle', 'walk', 'dash', 'jump'] as const) {
          for (const facing of ['down', 'up', 'left', 'right'] as const) {
            const f = specMod.resolveCharacterFrame(entry, { facing, state, animTimer: t, blink: false });
            expect(f.sx).toBeGreaterThanOrEqual(0);
            expect(f.sy).toBeGreaterThanOrEqual(0);
            expect(Number.isFinite(f.sx)).toBe(true);
          }
        }
      }
    }
  });
});
