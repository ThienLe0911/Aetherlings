/**
 * Pure TypeScript Multi-Region Blueprints & Terrain Functions for Aetherlings Part 1.
 * Covers Regions 1-4: Ancient Canopy, Fungal Caverns, Misty Marsh & Skyroot Spire.
 * Zero DOM / Three.js imports. Keeps Ancient Canopy & Fungal Caverns coordinates intact.
 */

import type {
  V4BashLantern,
  V4BouncePad,
  V4BrambleWall,
  V4Chest,
  V4ClimbWall,
  V4CombatArena,
  V4HazardZone,
  V4LoreStone,
  V4Npc,
  V4Platform,
  V4RegionPortal,
  V4RelicPickup,
  V4SanctuaryShrine,
  V4SecretWall,
  V4SoulShard,
  V4SpiritSeal,
  V4Updraft,
  V4WolfEnemy,
  V4ZoneId,
  V7RegionId
} from './explorationTypes';

export const V4_HOLLOW_FLOOR_Y = -4.2;
export const V7_CAVERN_CHASM_Y = -4.5;

export const V7_ZONE_NAMES: Record<V4ZoneId, string> = {
  moonlit_brook: 'Bờ Suối Ánh Trăng',
  briar_hollow: 'Hẻm Gai Tối',
  sealed_gate: 'Cổng Cổ Ngữ',
  memory_sanctuary: 'Thánh Địa Ký Ức',
  cavern_entry: 'Cửa Hang Phát Quang',
  spore_chasm: 'Vực Bào Tử Sâu',
  crystal_vault: 'Hầm Pha Lê Cổ',
  warden_arena: 'Đấu Trường Rễ Gai',
  marsh_edge: 'Bờ Sương Độc',
  toxic_fen: 'Đầm Độc Cổ',
  wraith_bog: 'Bãi Bóng Ma',
  primal_lair: 'Hang Ảnh Sói',
  spire_base: 'Chân Tháp Rễ',
  cloud_steps: 'Thềm Mây Vỡ',
  wind_ascent: 'Trụ Gió Đêm',
  star_summit: 'Điện Sao Trời',
  sanctum_gate: 'Cửa Hầm Cổ Tự',
  obsidian_hall: 'Đại Sảnh Hắc Diện',
  eclipse_bridge: 'Cầu Nhật Thực',
  heart_throne: 'Ngai Bóng Tối'
};

export function getRegionTerrainY(regionId: V7RegionId, x: number): number {
  if (regionId === 'fungal_caverns') {
    if (x > -25.5 && x < -18.5) return V7_CAVERN_CHASM_Y;
    if (x > 2.0 && x < 9.5) return V7_CAVERN_CHASM_Y;
    if (x <= -34.0) return 0;
    if (x >= 18.0 && x <= 25.0) return 0;
    if (x >= 28.0) return 0;
    if (x > -34.0 && x < -25.5) return Math.sin(((x + 34.0) / 8.5) * Math.PI) * 0.5;
    if (x > -18.5 && x < 2.0) return Math.sin(((x + 18.5) / 20.5) * Math.PI * 2) * 0.45;
    if (x > 9.5 && x < 18.0) return Math.sin(((x - 9.5) / 8.5) * Math.PI) * 0.55;
    return 0;
  }

  if (regionId === 'misty_marsh') {
    if (x <= -32.0 || (x >= 18.0 && x <= 25.5) || x >= 27.5) return 0;
    if (x > -25.0 && x < -17.5) return -0.55; // shallow sunken toxic pool
    if (x > 1.0 && x < 9.0) return -0.55;
    return Math.sin(((x + 32.0) / 50.0) * Math.PI * 3) * 0.35;
  }

  if (regionId === 'skyroot_spire') {
    if (x <= -33.0 || (x >= 19.0 && x <= 26.0) || x >= 28.0) return 0;
    if (x > -24.0 && x < -14.0) return -1.8;
    if (x > 2.0 && x < 12.0) return -1.8;
    return Math.sin(((x + 33.0) / 52.0) * Math.PI * 2) * 0.5;
  }

  if (regionId === 'elderwood_sanctum') {
    if (x <= -32.0 || (x >= 18.0 && x <= 26.0) || x >= 27.5) return 0;
    if (x > -18.0 && x < -10.0) return -1.2;
    return Math.sin(((x + 32.0) / 50.0) * Math.PI * 2) * 0.4;
  }

  // Default: ancient_canopy (100% preserved from V7.2.1!)
  if (x > -23.6 && x < -18.0) return V4_HOLLOW_FLOOR_Y;
  if (x > 8.4 && x < 14.2) return V4_HOLLOW_FLOOR_Y;

  if (x <= -38.0) return 0;
  if (x >= -29.0 && x <= -23.6) return 0;
  if (x >= -18.0 && x <= -5.0) return 0;
  if (x >= 2.8 && x <= 8.4) return 0;
  if (x >= 14.2 && x <= 18.0) return 0;
  if (x >= 25.0 && x <= 33.8) return 0;

  if (x > -38.0 && x < -29.0) return Math.sin(((x + 38.0) / 9.0) * Math.PI) * 0.55;
  if (x > -5.0 && x < 2.8) return Math.sin(((x + 5.0) / 7.8) * Math.PI) * 0.72;
  if (x > 18.0 && x < 25.0) return Math.sin(((x - 18.0) / 7.0) * Math.PI) * 0.65;
  if (x > 33.8 && x < 44.0) return Math.sin(((x - 33.8) / 10.2) * Math.PI) * 0.8;
  return 0;
}

export function getRegionTerrainSlope(regionId: V7RegionId, x: number): number {
  const dx = 0.25;
  const y0 = getRegionTerrainY(regionId, x - dx);
  const y1 = getRegionTerrainY(regionId, x + dx);
  if (Math.abs(y1 - y0) > 1.2) return 0;
  return Math.max(-0.32, Math.min(0.32, Math.atan2(y1 - y0, dx * 2)));
}

export function getRegionZone(regionId: V7RegionId, x: number): V4ZoneId {
  if (regionId === 'fungal_caverns') {
    if (x < -27) return 'cavern_entry';
    if (x < 9.5) return 'spore_chasm';
    if (x < 27.0) return 'crystal_vault';
    return 'warden_arena';
  }
  if (regionId === 'misty_marsh') {
    if (x < -26) return 'marsh_edge';
    if (x < 9.5) return 'toxic_fen';
    if (x < 27.0) return 'wraith_bog';
    return 'primal_lair';
  }
  if (regionId === 'skyroot_spire') {
    if (x < -26) return 'spire_base';
    if (x < 0) return 'cloud_steps';
    if (x < 27.5) return 'wind_ascent';
    return 'star_summit';
  }
  if (regionId === 'elderwood_sanctum') {
    if (x < -26) return 'sanctum_gate';
    if (x < 4) return 'obsidian_hall';
    if (x < 27.0) return 'eclipse_bridge';
    return 'heart_throne';
  }
  if (x < -6) return 'moonlit_brook';
  if (x < 18.5) return 'briar_hollow';
  if (x < 33.5) return 'sealed_gate';
  return 'memory_sanctuary';
}

export function getRegionChasmBounds(regionId: V7RegionId): Array<[number, number]> {
  if (regionId === 'fungal_caverns') {
    return [
      [-25.5, -18.5],
      [2.0, 9.5]
    ];
  }
  if (regionId === 'misty_marsh' || regionId === 'skyroot_spire' || regionId === 'elderwood_sanctum') {
    return [];
  }
  return [
    [-23.6, -18.0],
    [8.4, 14.2]
  ];
}

export interface V7RegionBlueprint {
  regionId: V7RegionId;
  minX: number;
  maxX: number;
  spawnX: number;
  defaultZone: V4ZoneId;
  introTitle: string;
  introText: string;
  sanctuaries: V4SanctuaryShrine[];
  soulShards: V4SoulShard[];
  relics: V4RelicPickup[];
  hazards: V4HazardZone[];
  platforms: V4Platform[];
  climbWalls: V4ClimbWall[];
  bouncePads: V4BouncePad[];
  updrafts: V4Updraft[];
  brambleWall: V4BrambleWall;
  seals: V4SpiritSeal[];
  loreStones: V4LoreStone[];
  pedestalX: number;
  gateX: number;
  heartX: number;
  heartY: number;
  starAltarX?: number;
  wolves: V4WolfEnemy[];
  portals: V4RegionPortal[];
  bashLanterns: V4BashLantern[];
  secretWalls: V4SecretWall[];
  chests: V4Chest[];
  combatArenas: V4CombatArena[];
  npcs: V4Npc[];
}

export function buildRegionBlueprint(regionId: V7RegionId): V7RegionBlueprint {
  if (regionId === 'fungal_caverns') {
    return {
      regionId: 'fungal_caverns',
      minX: -44,
      maxX: 46,
      spawnX: -39.0,
      defaultZone: 'cavern_entry',
      introTitle: 'Hang Nấm Phát Quang',
      introText: 'Thu thập 3 Ấn Bào Tử để mở Đấu Trường Rễ Gai và đánh thức kỹ năng Lướt Bóng.',
      sanctuaries: [
        { id: 'sanctuary_cavern_entry', name: 'Đền Cửa Hang', x: -39.5, y: 0, regionId: 'fungal_caverns', discovered: true },
        { id: 'sanctuary_spore_altar', name: 'Đền Bào Tử Cổ', x: 22.0, y: 0, regionId: 'fungal_caverns', discovered: false }
      ],
      soulShards: [
        { id: 'shard_c2_chasm', label: 'Mảnh Vực Bào Tử', x: -22.0, y: -3.1, regionId: 'fungal_caverns', collected: false },
        { id: 'shard_c2_canopy', label: 'Mảnh Trần Thạch Nhũ', x: -4.5, y: 13.8, regionId: 'fungal_caverns', collected: false },
        { id: 'shard_c2_vault', label: 'Mảnh Hầm Pha Lê', x: 13.5, y: 7.4, regionId: 'fungal_caverns', collected: false }
      ],
      relics: [
        {
          id: 'relic_shadow_burst',
          label: 'Ấn Ảnh Nổ',
          desc: 'Lướt Bóng gây thêm +14 sát thương xuyên',
          x: 13.5,
          y: 4.1,
          regionId: 'fungal_caverns',
          collected: false
        }
      ],
      hazards: [],
      platforms: [
        { id: 'c2_entry_1', x: -34.0, y: 2.4, width: 5.4, style: 'moss_stone' },
        { id: 'c2_grate_w', x: -22.0, y: 0.0, width: 7.2, style: 'root', dropGrate: true },
        { id: 'c2_chasm_w_mid', x: -22.0, y: -2.2, width: 3.8, style: 'moss_stone' },
        { id: 'c2_w_tier1', x: -27.5, y: 4.8, width: 5.2, style: 'canopy' },
        { id: 'c2_w_tier2', x: -21.8, y: 8.6, width: 5.6, style: 'canopy' },
        { id: 'c2_w_high', x: -15.0, y: 6.4, width: 5.2, style: 'moss_stone' },
        { id: 'c2_mid_1', x: -10.5, y: 3.0, width: 5.8, style: 'moss_stone' },
        { id: 'c2_mid_2', x: -4.5, y: 5.8, width: 5.4, style: 'canopy' },
        { id: 'c2_mid_3', x: -4.5, y: 9.6, width: 5.2, style: 'canopy' },
        { id: 'c2_mid_crown', x: -4.5, y: 12.8, width: 5.6, style: 'canopy' },
        { id: 'c2_grate_e', x: 5.75, y: 0.0, width: 7.7, style: 'root', dropGrate: true },
        { id: 'c2_chasm_e_mid', x: 5.8, y: -2.1, width: 3.6, style: 'moss_stone' },
        { id: 'c2_e_tier1', x: 4.2, y: 4.6, width: 5.0, style: 'canopy' },
        { id: 'c2_e_tier2', x: 4.2, y: 8.4, width: 5.0, style: 'canopy' },
        { id: 'c2_e_crown', x: 4.2, y: 11.8, width: 5.6, style: 'canopy' },
        { id: 'c2_vault_1', x: 13.5, y: 2.8, width: 5.4, style: 'moss_stone' },
        { id: 'c2_vault_2', x: 13.5, y: 6.2, width: 5.2, style: 'canopy' },
        { id: 'c2_altar_step', x: 20.5, y: 3.0, width: 4.6, style: 'moss_stone' },
        { id: 'c2_arena_l', x: 32.5, y: 3.6, width: 4.8, style: 'canopy' },
        { id: 'c2_arena_r', x: 40.8, y: 3.6, width: 4.8, style: 'canopy' },
        { id: 'c2_mov_1', x: -14.0, y: 4.2, width: 4.2, style: 'moss_stone', moveAxis: 'x', moveRange: 3.2, moveSpeed: 1.35, movePhase: 0, originX: -14.0, originY: 4.2, prevX: -14.0, prevY: 4.2 },
        { id: 'c2_mov_2', x: 16.5, y: 5.2, width: 4.0, style: 'canopy', moveAxis: 'y', moveRange: 2.6, moveSpeed: 1.45, movePhase: 1.1, originX: 16.5, originY: 5.2, prevX: 16.5, prevY: 5.2 }
      ],
      climbWalls: [
        { id: 'c2_cw_w', x: -29.2, yMin: 0.8, yMax: 10.8, width: 1.4 },
        { id: 'c2_cw_mid', x: -1.0, yMin: 0.8, yMax: 12.6, width: 1.4 },
        { id: 'c2_cw_e', x: 1.4, yMin: 0.6, yMax: 11.8, width: 1.4 },
        { id: 'c2_cw_vault', x: 17.5, yMin: 0.6, yMax: 8.8, width: 1.4 }
      ],
      bouncePads: [
        { id: 'c2_bp_chasm_w', x: -22.0, y: V7_CAVERN_CHASM_Y, radius: 1.25, bounceVel: 23.0, squishTimer: 0 },
        { id: 'c2_bp_chasm_e', x: 5.8, y: V7_CAVERN_CHASM_Y, radius: 1.25, bounceVel: 23.0, squishTimer: 0 },
        { id: 'c2_bp_mid', x: -4.5, y: 5.8, radius: 1.15, bounceVel: 19.6, squishTimer: 0 },
        { id: 'c2_bp_e', x: 4.2, y: 4.6, radius: 1.15, bounceVel: 20.0, squishTimer: 0 }
      ],
      updrafts: [
        { id: 'c2_ud_w', x: -18.5, yMin: -4.2, yMax: 11.5, width: 3.2, liftAccel: 64.0 },
        { id: 'c2_ud_e', x: 8.2, yMin: -4.2, yMax: 13.0, width: 3.2, liftAccel: 64.0 }
      ],
      brambleWall: { id: 'bramble_c2_crystal', x: 10.6, y: 0, width: 1.6, height: 5.4, hp: 2, maxHp: 2, broken: false, hitFlashTimer: 0 },
      seals: [
        { id: 'seal_c2_1', x: -21.8, y: 9.5, collected: false, zone: 'spore_chasm', label: 'Ấn Bào Tử Tây' },
        { id: 'seal_c2_2', x: 4.2, y: 12.6, collected: false, zone: 'spore_chasm', label: 'Ấn Màn Đêm' },
        { id: 'seal_c2_3', x: 5.8, y: -2.8, collected: false, zone: 'spore_chasm', label: 'Ấn Vực Sâu' }
      ],
      loreStones: [
        { id: 'lore_c2_1', x: -31.5, y: 0, title: 'Bia Hang Nấm I', whisper: 'Khi ánh trăng rời mặt đất, những tán nấm sâu tự thắp sáng để che chở rễ cội nguồn.', discovered: false },
        { id: 'lore_c2_2', x: -6.5, y: 0, title: 'Bia Hang Nấm II', whisper: 'Bào tử tím là tiếng kêu đau đớn của Hộ Vệ Rễ Gai khi bị bóng tối nuốt lấy ý chí.', discovered: false },
        { id: 'lore_c2_3', x: 19.6, y: 0, title: 'Bia Hang Nấm III', whisper: 'Đặt ba Ấn Bào Tử lên bệ đá. Giải thoát Hộ Vệ để nhận lấy bí thuật Lướt Bóng Xuyên Gai.', discovered: false }
      ],
      pedestalX: 24.5,
      gateX: 27.0,
      heartX: 43.2,
      heartY: 2.2,
      wolves: [
        { id: 'stalker_c2_1', isAlpha: false, enemyKind: 'spore_stalker', shootCooldown: 1.6, x: -13.0, y: 0, vx: 0, vy: 0, facing: -1, patrolMinX: -16.8, patrolMaxX: -9.0, hp: 115, maxHp: 115, alive: true, dissolveTimer: 0, aiState: 'patrol', stateTimer: 0, hitFlashTimer: 0, attackCooldown: 1.8, walkCycle: 0, animTime: 0, scale: 1.0 },
        { id: 'bat_c2_1', isAlpha: false, enemyKind: 'cavern_bat', baseY: 5.6, x: -21.5, y: 5.6, vx: 0, vy: 0, facing: -1, patrolMinX: -26.0, patrolMaxX: -16.5, hp: 85, maxHp: 85, alive: true, dissolveTimer: 0, aiState: 'patrol', stateTimer: 0, hitFlashTimer: 0, attackCooldown: 1.6, walkCycle: 0.8, animTime: 0, scale: 1.0 },
        { id: 'wolf_c2_guard', isAlpha: false, enemyKind: 'briar_wolf', x: -3.0, y: 0, vx: 0, vy: 0, facing: -1, patrolMinX: -8.5, patrolMaxX: 1.5, hp: 140, maxHp: 140, alive: true, dissolveTimer: 0, aiState: 'patrol', stateTimer: 0, hitFlashTimer: 0, attackCooldown: 1.3, walkCycle: 1.2, animTime: 0, scale: 1.12 },
        { id: 'bat_c2_2', isAlpha: false, enemyKind: 'cavern_bat', baseY: 6.2, x: 5.5, y: 6.2, vx: 0, vy: 0, facing: -1, patrolMinX: 1.5, patrolMaxX: 9.8, hp: 85, maxHp: 85, alive: true, dissolveTimer: 0, aiState: 'patrol', stateTimer: 0, hitFlashTimer: 0, attackCooldown: 1.8, walkCycle: 2.1, animTime: 0, scale: 1.0 },
        { id: 'stalker_c2_2', isAlpha: false, enemyKind: 'spore_stalker', shootCooldown: 1.4, x: 15.2, y: 0, vx: 0, vy: 0, facing: -1, patrolMinX: 11.8, patrolMaxX: 18.2, hp: 120, maxHp: 120, alive: true, dissolveTimer: 0, aiState: 'patrol', stateTimer: 0, hitFlashTimer: 0, attackCooldown: 1.8, walkCycle: 1.9, animTime: 0, scale: 1.05 },
        { id: 'beetle_c2_1', isAlpha: false, enemyKind: 'shield_beetle', x: 12.6, y: 0, vx: 0, vy: 0, facing: -1, patrolMinX: 11.2, patrolMaxX: 16.2, hp: 150, maxHp: 150, alive: true, dissolveTimer: 0, aiState: 'patrol', stateTimer: 0, hitFlashTimer: 0, attackCooldown: 1.7, walkCycle: 0.6, animTime: 0, scale: 1.05 },
        {
          id: 'boss_root_warden',
          isAlpha: true,
          enemyKind: 'boss_root_warden',
          bossName: 'Nấm Mẫu Khổng Lồ',
          bossPhase: 1,
          poise: 110,
          maxPoise: 110,
          shootCooldown: 2.2,
          x: 37.5,
          y: 0,
          vx: 0,
          vy: 0,
          facing: -1,
          patrolMinX: 29.0,
          patrolMaxX: 43.2,
          hp: 520,
          maxHp: 520,
          alive: true,
          dissolveTimer: 0,
          aiState: 'patrol',
          stateTimer: 0,
          hitFlashTimer: 0,
          attackCooldown: 1.4,
          walkCycle: 0,
          animTime: 0,
          scale: 2.05
        }
      ],
      portals: [
        { id: 'portal_c2_to_c1', x: -42.2, y: 0, targetRegion: 'ancient_canopy', targetX: 41.2, label: 'Lối về Thung Lũng Cổ Thụ', implemented: true },
        { id: 'portal_c2_to_c3', x: 44.0, y: 0, targetRegion: 'misty_marsh', targetX: -39.0, label: 'Cổng Đầm Lầy Sương Độc', requiresBossDefeated: 'boss_root_warden', implemented: true }
      ],
      bashLanterns: [
        { id: 'bl_c2_1', x: -25.0, y: 6.4, color: '#67e8f9', pulseTimer: 0 },
        { id: 'bl_c2_2', x: 0.2, y: 6.8, color: '#e879f9', pulseTimer: 0 },
        { id: 'bl_c2_3', x: 14.5, y: 8.2, color: '#67e8f9', pulseTimer: 0 },
        { id: 'bl_c2_boss_l', x: 33.5, y: 6.2, color: '#fde047', pulseTimer: 0 },
        { id: 'bl_c2_boss_r', x: 40.0, y: 6.2, color: '#fde047', pulseTimer: 0 }
      ],
      secretWalls: [
        { id: 'sw_c2_1', x: -36.2, y: 0, width: 1.35, height: 4.4, hp: 2, maxHp: 2, broken: false, hitFlashTimer: 0 }
      ],
      chests: [
        { id: 'chest_c2_secret', x: -38.4, y: 0, essenceReward: 60, opened: false, openAnim: 0, label: 'Rương Pha Lê Ẩn' },
        { id: 'chest_c2_arena', x: -5.5, y: 0, essenceReward: 75, opened: false, openAnim: 0, label: 'Rương Đấu Trường Hang Nấm', requiresArenaId: 'arena_c2' }
      ],
      combatArenas: [
        { id: 'arena_c2', xMin: -10.0, xMax: -1.0, state: 'idle', wave: 0, waveEnemyIds: [], rewardChestId: 'chest_c2_arena' }
      ],
      npcs: [
        { id: 'npc_owl_sage', name: 'Cụ Cú Cổ Ngữ', title: 'Người Giữ Tri Thức Hang Sâu', x: -36.8, y: 0, regionId: 'fungal_caverns', greeting: 'Hừm... Hãy thử [F] Bật Đạn vào Bào Tử Khổng Lồ của Nấm Mẫu — nó sẽ làm hắn choáng váng!' }
      ]
    };
  }

  if (regionId === 'misty_marsh') {
    return {
      regionId: 'misty_marsh',
      minX: -44,
      maxX: 46,
      spawnX: -39.0,
      defaultZone: 'marsh_edge',
      introTitle: 'Đầm Lầy Sương Độc',
      introText: 'Vượt hồ sương độc & bệ đá sụp, dùng Hộ Vệ Rừng phá giáp Boss #2 Ảnh Sói Nguyên Thủy!',
      sanctuaries: [
        { id: 'sanctuary_marsh_entry', name: 'Đền Cửa Đầm', x: -39.5, y: 0, regionId: 'misty_marsh', discovered: true },
        { id: 'sanctuary_marsh_altar', name: 'Đền Sương Cổ', x: 22.0, y: 0, regionId: 'misty_marsh', discovered: false }
      ],
      soulShards: [
        { id: 'shard_c3_fen', label: 'Mảnh Sương Lục', x: -20.5, y: 6.2, regionId: 'misty_marsh', collected: false },
        { id: 'shard_c3_bog', label: 'Mảnh Đầm Lầy', x: 3.5, y: 11.4, regionId: 'misty_marsh', collected: false },
        { id: 'shard_c3_vault', label: 'Mảnh Ảnh Sói', x: 14.5, y: 7.6, regionId: 'misty_marsh', collected: false }
      ],
      relics: [
        {
          id: 'relic_long_blade',
          label: 'Lưỡi Nguyệt Dài',
          desc: 'Tăng +24% tầm đánh cận chiến',
          x: -36.0,
          y: 12.6,
          regionId: 'misty_marsh',
          collected: false
        }
      ],
      hazards: [
        { id: 'hz_m1', kind: 'toxic_pool', xMin: -25.0, xMax: -17.5, y: -0.4 },
        { id: 'hz_m2', kind: 'thorn_bed', xMin: -7.5, xMax: -4.0, y: 0.0 },
        { id: 'hz_m3', kind: 'toxic_pool', xMin: 1.0, xMax: 9.0, y: -0.4 }
      ],
      platforms: [
        { id: 'c3_p1', x: -35.5, y: 3.2, width: 5.0, style: 'root' },
        { id: 'c3_p2', x: -36.0, y: 7.2, width: 4.8, style: 'canopy' },
        { id: 'c3_p3', x: -36.0, y: 11.2, width: 5.0, style: 'canopy' },
        { id: 'c3_cr1', x: -23.0, y: 2.2, width: 3.8, style: 'moss_stone', crumble: true, crumbleState: 'solid', crumbleTimer: 0 },
        { id: 'c3_cr2', x: -18.5, y: 2.6, width: 3.8, style: 'moss_stone', crumble: true, crumbleState: 'solid', crumbleTimer: 0 },
        { id: 'c3_fen_hi', x: -20.5, y: 5.0, width: 4.8, style: 'canopy' },
        { id: 'c3_mid_1', x: -11.5, y: 3.4, width: 5.2, style: 'root' },
        { id: 'c3_thorn_skip', x: -5.8, y: 3.8, width: 4.6, style: 'canopy' },
        { id: 'c3_cr3', x: 3.0, y: 2.4, width: 3.8, style: 'moss_stone', crumble: true, crumbleState: 'solid', crumbleTimer: 0 },
        { id: 'c3_cr4', x: 7.2, y: 2.8, width: 3.8, style: 'moss_stone', crumble: true, crumbleState: 'solid', crumbleTimer: 0 },
        { id: 'c3_bog_1', x: 3.5, y: 6.4, width: 5.0, style: 'canopy' },
        { id: 'c3_bog_2', x: 3.5, y: 10.2, width: 5.2, style: 'canopy' },
        { id: 'c3_vault_1', x: 14.5, y: 3.2, width: 5.2, style: 'moss_stone' },
        { id: 'c3_vault_2', x: 14.5, y: 6.4, width: 5.0, style: 'canopy' },
        { id: 'c3_arena_l', x: 32.2, y: 3.6, width: 4.8, style: 'canopy' },
        { id: 'c3_arena_r', x: 41.0, y: 3.6, width: 4.8, style: 'canopy' },
        { id: 'c3_mov_1', x: -15.2, y: 5.4, width: 4.2, style: 'root', moveAxis: 'x', moveRange: 3.5, moveSpeed: 1.4, movePhase: 0.4, originX: -15.2, originY: 5.4, prevX: -15.2, prevY: 5.4 },
        { id: 'c3_mov_2', x: 1.5, y: 4.8, width: 4.0, style: 'canopy', moveAxis: 'y', moveRange: 2.8, moveSpeed: 1.5, movePhase: 1.6, originX: 1.5, originY: 4.8, prevX: 1.5, prevY: 4.8 }
      ],
      climbWalls: [
        { id: 'c3_cw1', x: -31.5, yMin: 0.8, yMax: 11.4, width: 1.4 },
        { id: 'c3_cw2', x: -1.5, yMin: 0.6, yMax: 10.6, width: 1.4 },
        { id: 'c3_cw3', x: 17.8, yMin: 0.6, yMax: 8.6, width: 1.4 }
      ],
      bouncePads: [
        { id: 'c3_bp1', x: -35.5, y: 3.2, radius: 1.15, bounceVel: 20.6, squishTimer: 0 },
        { id: 'c3_bp2', x: 3.5, y: 6.4, radius: 1.15, bounceVel: 20.8, squishTimer: 0 }
      ],
      updrafts: [
        { id: 'c3_ud1', x: -20.5, yMin: 0.0, yMax: 10.5, width: 3.2, liftAccel: 62.0 },
        { id: 'c3_ud2', x: 8.8, yMin: 0.0, yMax: 11.8, width: 3.2, liftAccel: 62.0 }
      ],
      brambleWall: { id: 'bramble_c3_marsh', x: 11.0, y: 0, width: 1.6, height: 5.2, hp: 2, maxHp: 2, broken: false, hitFlashTimer: 0 },
      seals: [
        { id: 'seal_c3_1', x: -20.5, y: 9.0, collected: false, zone: 'toxic_fen', label: 'Ấn Sương Độc' },
        { id: 'seal_c3_2', x: -5.8, y: 5.2, collected: false, zone: 'toxic_fen', label: 'Ấn Gai Đầm' },
        { id: 'seal_c3_3', x: 14.5, y: 4.4, collected: false, zone: 'wraith_bog', label: 'Ấn Hổ Phách' }
      ],
      loreStones: [
        { id: 'lore_c3_1', x: -29.0, y: 0, title: 'Bia Đầm Lầy I', whisper: 'Sương độc nuốt chửng ánh trăng, chỉ có Linh Lực thuần khiết giữ bước chân không chùn lại.', discovered: false },
        { id: 'lore_c3_2', x: -12.0, y: 0, title: 'Bia Đầm Lầy II', whisper: 'Ảnh Sói Nguyên Thủy không sợ lưỡi kiếm nhỏ — đòn nặng Hộ Vệ sẽ phá vỡ lớp giáp bóng tối.', discovered: false },
        { id: 'lore_c3_3', x: 19.6, y: 0, title: 'Bia Đầm Lầy III', whisper: 'Ba Ấn Sương sẽ đánh thức cánh cổng hang sói. Chiếm lấy Dậm Địa Phá Đá để mở Tháp Rễ.', discovered: false }
      ],
      pedestalX: 24.5,
      gateX: 27.0,
      heartX: 43.2,
      heartY: 2.2,
      wolves: [
        { id: 'wraith_c3_1', isAlpha: false, enemyKind: 'mist_wraith', baseY: 4.6, shootCooldown: 1.5, x: -16.0, y: 4.6, vx: 0, vy: 0, facing: -1, patrolMinX: -24.5, patrolMaxX: -10.5, hp: 110, maxHp: 110, alive: true, dissolveTimer: 0, aiState: 'patrol', stateTimer: 0, hitFlashTimer: 0, attackCooldown: 1.8, walkCycle: 0.4, animTime: 0, scale: 1.0 },
        { id: 'wolf_c3_1', isAlpha: false, enemyKind: 'briar_wolf', x: -9.5, y: 0, vx: 0, vy: 0, facing: -1, patrolMinX: -16.5, patrolMaxX: -8.0, hp: 155, maxHp: 155, alive: true, dissolveTimer: 0, aiState: 'patrol', stateTimer: 0, hitFlashTimer: 0, attackCooldown: 1.2, walkCycle: 0, animTime: 0, scale: 1.15 },
        { id: 'stalker_c3_1', isAlpha: false, enemyKind: 'spore_stalker', shootCooldown: 1.2, x: -1.5, y: 0, vx: 0, vy: 0, facing: -1, patrolMinX: -3.5, patrolMaxX: 0.5, hp: 125, maxHp: 125, alive: true, dissolveTimer: 0, aiState: 'patrol', stateTimer: 0, hitFlashTimer: 0, attackCooldown: 1.6, walkCycle: 1.0, animTime: 0, scale: 1.05 },
        { id: 'wraith_c3_2', isAlpha: false, enemyKind: 'mist_wraith', baseY: 5.2, shootCooldown: 1.4, x: 14.5, y: 5.2, vx: 0, vy: 0, facing: -1, patrolMinX: 9.5, patrolMaxX: 18.5, hp: 115, maxHp: 115, alive: true, dissolveTimer: 0, aiState: 'patrol', stateTimer: 0, hitFlashTimer: 0, attackCooldown: 1.7, walkCycle: 1.8, animTime: 0, scale: 1.0 },
        { id: 'beetle_c3_1', isAlpha: false, enemyKind: 'shield_beetle', x: -14.2, y: 0, vx: 0, vy: 0, facing: -1, patrolMinX: -17.0, patrolMaxX: -10.5, hp: 165, maxHp: 165, alive: true, dissolveTimer: 0, aiState: 'patrol', stateTimer: 0, hitFlashTimer: 0, attackCooldown: 1.6, walkCycle: 0.4, animTime: 0, scale: 1.08 },
        {
          id: 'boss_primal_wolf',
          isAlpha: true,
          enemyKind: 'boss_primal_wolf',
          bossName: 'Ảnh Sói Nguyên Thủy',
          bossPhase: 1,
          poise: 120,
          maxPoise: 120,
          shootCooldown: 1.8,
          x: 37.5,
          y: 0,
          vx: 0,
          vy: 0,
          facing: -1,
          patrolMinX: 29.0,
          patrolMaxX: 43.2,
          hp: 680,
          maxHp: 680,
          alive: true,
          dissolveTimer: 0,
          aiState: 'patrol',
          stateTimer: 0,
          hitFlashTimer: 0,
          attackCooldown: 1.15,
          walkCycle: 0,
          animTime: 0,
          scale: 2.15
        }
      ],
      portals: [
        { id: 'portal_c3_to_c2', x: -42.2, y: 0, targetRegion: 'fungal_caverns', targetX: 41.5, label: 'Lối về Hang Nấm Phát Quang', implemented: true },
        { id: 'portal_c3_to_c4', x: 44.0, y: 0, targetRegion: 'skyroot_spire', targetX: -38.5, label: 'Cổng Tháp Rễ Chọc Trời', requiresBossDefeated: 'boss_primal_wolf', implemented: true }
      ],
      bashLanterns: [
        { id: 'bl_c3_1', x: -21.0, y: 6.2, color: '#a3e635', pulseTimer: 0 },
        { id: 'bl_c3_2', x: -5.8, y: 6.4, color: '#5eead4', pulseTimer: 0 },
        { id: 'bl_c3_3', x: 5.2, y: 6.6, color: '#fde047', pulseTimer: 0 },
        { id: 'bl_c3_boss_l', x: 33.5, y: 6.2, color: '#fde047', pulseTimer: 0 },
        { id: 'bl_c3_boss_r', x: 40.0, y: 6.2, color: '#fde047', pulseTimer: 0 }
      ],
      secretWalls: [
        { id: 'sw_c3_1', x: -34.2, y: 0, width: 1.35, height: 4.4, hp: 2, maxHp: 2, broken: false, hitFlashTimer: 0 }
      ],
      chests: [
        { id: 'chest_c3_secret', x: -36.0, y: 0, essenceReward: 65, opened: false, openAnim: 0, label: 'Rương Đầm Lầy Cổ' },
        { id: 'chest_c3_arena', x: 15.5, y: 0, essenceReward: 85, opened: false, openAnim: 0, label: 'Rương Đấu Trường Sương', requiresArenaId: 'arena_c3' }
      ],
      combatArenas: [
        { id: 'arena_c3', xMin: 11.5, xMax: 19.5, state: 'idle', wave: 0, waveEnemyIds: [], rewardChestId: 'chest_c3_arena' }
      ],
      npcs: [
        { id: 'npc_owl_sage', name: 'Cụ Cú Cổ Ngữ', title: 'Người Giữ Tri Thức Đầm Đêm', x: -36.8, y: 0, regionId: 'misty_marsh', greeting: 'Coi chừng Hộ Vệ Giáp Đá! Lướt xuyên ra sau lưng [Shift] hoặc [↓+J] Pogo lên đầu để phá khiên.' }
      ]
    };
  }

  if (regionId === 'skyroot_spire') {
    return {
      regionId: 'skyroot_spire',
      minX: -44,
      maxX: 46,
      spawnX: -39.0,
      defaultZone: 'spire_base',
      introTitle: 'Tháp Rễ Chọc Trời',
      introText: 'Cưỡi cột gió đêm sao, vượt thềm mây sụp và đánh thức Điện Sao Trời để nhận Quang Cầu Bùng Nổ!',
      sanctuaries: [
        { id: 'sanctuary_spire_base', name: 'Đền Chân Tháp', x: -39.5, y: 0, regionId: 'skyroot_spire', discovered: true },
        { id: 'sanctuary_spire_summit', name: 'Đền Đỉnh Mây', x: 22.5, y: 0, regionId: 'skyroot_spire', discovered: false }
      ],
      soulShards: [
        { id: 'shard_c4_wind', label: 'Mảnh Gió Đêm', x: -22.0, y: 13.4, regionId: 'skyroot_spire', collected: false },
        { id: 'shard_c4_cloud', label: 'Mảnh Tầng Mây', x: 2.5, y: 14.2, regionId: 'skyroot_spire', collected: false },
        { id: 'shard_c4_star', label: 'Mảnh Sao Trời', x: 35.5, y: 8.4, regionId: 'skyroot_spire', collected: false }
      ],
      relics: [
        {
          id: 'relic_iron_bark',
          label: 'Vỏ Cổ Thụ',
          desc: 'Giảm 25% sát thương nhận vào khi HP < 40%',
          x: -11.5,
          y: 11.8,
          regionId: 'skyroot_spire',
          collected: false
        }
      ],
      hazards: [
        { id: 'hz_s1', kind: 'thorn_bed', xMin: -23.0, xMax: -15.0, y: -1.7 },
        { id: 'hz_s2', kind: 'thorn_bed', xMin: 3.0, xMax: 11.0, y: -1.7 }
      ],
      platforms: [
        { id: 'c4_p1', x: -33.5, y: 3.2, width: 5.0, style: 'root' },
        { id: 'c4_cr1', x: -26.0, y: 5.6, width: 4.0, style: 'canopy', crumble: true, crumbleState: 'solid', crumbleTimer: 0 },
        { id: 'c4_cr2', x: -19.5, y: 8.2, width: 4.0, style: 'canopy', crumble: true, crumbleState: 'solid', crumbleTimer: 0 },
        { id: 'c4_wind_top', x: -22.0, y: 12.2, width: 5.4, style: 'canopy' },
        { id: 'c4_mid_1', x: -11.5, y: 5.0, width: 5.0, style: 'moss_stone' },
        { id: 'c4_mid_top', x: -11.5, y: 10.6, width: 5.0, style: 'canopy' },
        { id: 'c4_cr3', x: -3.5, y: 6.8, width: 4.0, style: 'canopy', crumble: true, crumbleState: 'solid', crumbleTimer: 0 },
        { id: 'c4_cr4', x: 2.5, y: 9.2, width: 4.2, style: 'canopy', crumble: true, crumbleState: 'solid', crumbleTimer: 0 },
        { id: 'c4_cloud_top', x: 2.5, y: 13.0, width: 5.4, style: 'canopy' },
        { id: 'c4_cr5', x: 10.5, y: 6.0, width: 4.2, style: 'moss_stone', crumble: true, crumbleState: 'solid', crumbleTimer: 0 },
        { id: 'c4_east_1', x: 16.5, y: 3.4, width: 5.2, style: 'root' },
        { id: 'c4_star_step', x: 32.5, y: 3.6, width: 4.6, style: 'moss_stone' },
        { id: 'c4_star_top', x: 35.5, y: 7.2, width: 5.2, style: 'canopy' },
        { id: 'c4_mov_1', x: -16.2, y: 7.0, width: 4.0, style: 'canopy', moveAxis: 'x', moveRange: 3.2, moveSpeed: 1.5, movePhase: 0.2, originX: -16.2, originY: 7.0, prevX: -16.2, prevY: 7.0 },
        { id: 'c4_mov_2', x: 8.8, y: 7.8, width: 4.0, style: 'canopy', moveAxis: 'y', moveRange: 3.0, moveSpeed: 1.6, movePhase: 1.5, originX: 8.8, originY: 7.8, prevX: 8.8, prevY: 7.8 }
      ],
      climbWalls: [
        { id: 'c4_cw1', x: -29.0, yMin: 0.8, yMax: 12.0, width: 1.4 },
        { id: 'c4_cw2', x: -7.0, yMin: 0.8, yMax: 12.8, width: 1.4 },
        { id: 'c4_cw3', x: 13.5, yMin: 0.6, yMax: 11.4, width: 1.4 }
      ],
      bouncePads: [
        { id: 'c4_bp1', x: -11.5, y: 5.0, radius: 1.15, bounceVel: 21.8, squishTimer: 0 },
        { id: 'c4_bp2', x: 32.5, y: 3.6, radius: 1.15, bounceVel: 20.6, squishTimer: 0 }
      ],
      updrafts: [
        { id: 'c4_ud1', x: -22.0, yMin: -1.6, yMax: 13.6, width: 3.4, liftAccel: 68.0 },
        { id: 'c4_ud2', x: 2.5, yMin: -1.6, yMax: 14.6, width: 3.4, liftAccel: 68.0 },
        { id: 'c4_ud3', x: 15.5, yMin: 0.0, yMax: 12.2, width: 3.2, liftAccel: 64.0 }
      ],
      brambleWall: { id: 'bramble_c4_spire', x: 12.2, y: 0, width: 1.5, height: 5.2, hp: 2, maxHp: 2, broken: false, hitFlashTimer: 0 },
      seals: [
        { id: 'seal_c4_1', x: -22.0, y: 13.8, collected: false, zone: 'cloud_steps', label: 'Ấn Gió Bắc' },
        { id: 'seal_c4_2', x: 2.5, y: 14.8, collected: false, zone: 'wind_ascent', label: 'Ấn Ngân Hà' },
        { id: 'seal_c4_3', x: 16.5, y: 4.8, collected: false, zone: 'wind_ascent', label: 'Ấn Đỉnh Rễ' }
      ],
      loreStones: [
        { id: 'lore_c4_1', x: -31.0, y: 0, title: 'Bia Tháp Rễ I', whisper: 'Những rễ cây già nhất vươn tới tầng sao để uống giọt ánh sáng đầu tiên của bình minh.', discovered: false },
        { id: 'lore_c4_2', x: -1.5, y: 0, title: 'Bia Tháp Rễ II', whisper: 'Trên đỉnh tháp không có quái thú canh giữ — chỉ có Điện Sao Trời thử thách lòng kiên định.', discovered: false },
        { id: 'lore_c4_3', x: 20.0, y: 0, title: 'Bia Tháp Rễ III', whisper: 'Hãy đón lấy Quang Cầu Bùng Nổ rồi tiến vào Thánh Địa Cội Nguồn cho trận chiến cuối cùng.', discovered: false }
      ],
      pedestalX: 25.0,
      gateX: 27.5,
      heartX: 38.5,
      heartY: 2.6,
      starAltarX: 38.5,
      wolves: [
        { id: 'bat_c4_1', isAlpha: false, enemyKind: 'cavern_bat', baseY: 7.4, x: -21.0, y: 7.4, vx: 0, vy: 0, facing: -1, patrolMinX: -27.5, patrolMaxX: -15.5, hp: 95, maxHp: 95, alive: true, dissolveTimer: 0, aiState: 'patrol', stateTimer: 0, hitFlashTimer: 0, attackCooldown: 1.5, walkCycle: 0.2, animTime: 0, scale: 1.05 },
        { id: 'wraith_c4_1', isAlpha: false, enemyKind: 'mist_wraith', baseY: 8.8, shootCooldown: 1.3, x: -10.5, y: 8.8, vx: 0, vy: 0, facing: -1, patrolMinX: -16.0, patrolMaxX: -5.0, hp: 120, maxHp: 120, alive: true, dissolveTimer: 0, aiState: 'patrol', stateTimer: 0, hitFlashTimer: 0, attackCooldown: 1.6, walkCycle: 1.1, animTime: 0, scale: 1.0 },
        { id: 'bat_c4_2', isAlpha: false, enemyKind: 'cavern_bat', baseY: 9.8, x: 2.5, y: 9.8, vx: 0, vy: 0, facing: -1, patrolMinX: -3.5, patrolMaxX: 8.5, hp: 100, maxHp: 100, alive: true, dissolveTimer: 0, aiState: 'patrol', stateTimer: 0, hitFlashTimer: 0, attackCooldown: 1.4, walkCycle: 2.2, animTime: 0, scale: 1.08 },
        { id: 'wolf_c4_1', isAlpha: true, enemyKind: 'briar_wolf', x: -4.0, y: 0, vx: 0, vy: 0, facing: -1, patrolMinX: -12.0, patrolMaxX: 1.5, hp: 200, maxHp: 200, alive: true, dissolveTimer: 0, aiState: 'patrol', stateTimer: 0, hitFlashTimer: 0, attackCooldown: 1.2, walkCycle: 0, animTime: 0, scale: 1.28 },
        { id: 'wraith_c4_2', isAlpha: false, enemyKind: 'mist_wraith', baseY: 5.8, shootCooldown: 1.4, x: 16.5, y: 5.8, vx: 0, vy: 0, facing: -1, patrolMinX: 11.5, patrolMaxX: 20.5, hp: 125, maxHp: 125, alive: true, dissolveTimer: 0, aiState: 'patrol', stateTimer: 0, hitFlashTimer: 0, attackCooldown: 1.6, walkCycle: 2.8, animTime: 0, scale: 1.05 },
        { id: 'beetle_c4_1', isAlpha: false, enemyKind: 'shield_beetle', x: -12.5, y: 0, vx: 0, vy: 0, facing: -1, patrolMinX: -15.5, patrolMaxX: -8.5, hp: 175, maxHp: 175, alive: true, dissolveTimer: 0, aiState: 'patrol', stateTimer: 0, hitFlashTimer: 0, attackCooldown: 1.5, walkCycle: 1.0, animTime: 0, scale: 1.1 }
      ],
      portals: [
        { id: 'portal_c4_to_c3', x: -42.2, y: 0, targetRegion: 'misty_marsh', targetX: 41.5, label: 'Lối về Đầm Lầy Sương Độc', implemented: true },
        { id: 'portal_c4_to_c5', x: 44.0, y: 0, targetRegion: 'elderwood_sanctum', targetX: -39.0, label: 'Cổng Thánh Địa Cội Nguồn', implemented: true }
      ],
      bashLanterns: [
        { id: 'bl_c4_1', x: -24.0, y: 8.6, color: '#fde68a', pulseTimer: 0 },
        { id: 'bl_c4_2', x: -6.5, y: 8.2, color: '#93c5fd', pulseTimer: 0 },
        { id: 'bl_c4_3', x: 7.2, y: 10.6, color: '#fde68a', pulseTimer: 0 },
        { id: 'bl_c4_4', x: 33.5, y: 6.2, color: '#fde047', pulseTimer: 0 },
        { id: 'bl_c4_5', x: 40.0, y: 6.2, color: '#fde047', pulseTimer: 0 }
      ],
      secretWalls: [
        { id: 'sw_c4_1', x: 18.8, y: 0, width: 1.35, height: 4.4, hp: 2, maxHp: 2, broken: false, hitFlashTimer: 0 }
      ],
      chests: [
        { id: 'chest_c4_secret', x: 20.6, y: 0, essenceReward: 80, opened: false, openAnim: 0, label: 'Rương Ánh Sao' }
      ],
      combatArenas: [],
      npcs: [
        { id: 'npc_owl_sage', name: 'Cụ Cú Cổ Ngữ', title: 'Người Giữ Tri Thức Tầng Sao', x: -36.8, y: 0, regionId: 'skyroot_spire', greeting: 'Đèn lồng sao trên cao cho phép con bay vút qua cả biển mây bằng [F]! Đừng quên ghé Điện Sao Trời.' }
      ]
    };
  }

  if (regionId === 'elderwood_sanctum') {
    return {
      regionId: 'elderwood_sanctum',
      minX: -44,
      maxX: 46,
      spawnX: -39.0,
      defaultZone: 'sanctum_gate',
      introTitle: 'Thánh Địa Cội Nguồn',
      introText: 'Chinh phục Thực Thể Bóng Đêm Cổ Đại (3 Pha) để khai mở Cổng Biển Sương!',
      sanctuaries: [
        { id: 'sanctuary_sanctum_gate', name: 'Đền Hầm Cổ Tự', x: -39.5, y: 0, regionId: 'elderwood_sanctum', discovered: true },
        { id: 'sanctuary_sanctum_heart', name: 'Đền Cội Nguồn', x: 22.0, y: 0, regionId: 'elderwood_sanctum', discovered: false }
      ],
      soulShards: [],
      relics: [],
      hazards: [
        { id: 'hz_s5_1', kind: 'thorn_bed', xMin: -16.8, xMax: -11.2, y: -1.1 },
        { id: 'hz_s5_2', kind: 'toxic_pool', xMin: 0.5, xMax: 6.5, y: -0.25 }
      ],
      platforms: [
        { id: 'c5_p1', x: -33.0, y: 3.2, width: 5.2, style: 'moss_stone' },
        { id: 'c5_p2', x: -25.0, y: 6.2, width: 5.0, style: 'canopy' },
        { id: 'c5_cr1', x: -16.0, y: 3.2, width: 4.0, style: 'moss_stone', crumble: true, crumbleState: 'solid', crumbleTimer: 0 },
        { id: 'c5_cr2', x: -11.5, y: 5.4, width: 4.0, style: 'canopy', crumble: true, crumbleState: 'solid', crumbleTimer: 0 },
        { id: 'c5_mid_hi', x: -4.0, y: 8.8, width: 5.6, style: 'canopy' },
        { id: 'c5_cr3', x: 2.5, y: 3.4, width: 4.2, style: 'moss_stone', crumble: true, crumbleState: 'solid', crumbleTimer: 0 },
        { id: 'c5_cr4', x: 14.5, y: 4.8, width: 4.6, style: 'canopy', crumble: true, crumbleState: 'solid', crumbleTimer: 0 },
        { id: 'c5_arena_l', x: 32.0, y: 3.8, width: 4.8, style: 'moss_stone' },
        { id: 'c5_arena_r', x: 40.8, y: 3.8, width: 4.8, style: 'moss_stone' },
        { id: 'c5_mov_1', x: -20.5, y: 4.6, width: 4.2, style: 'moss_stone', moveAxis: 'x', moveRange: 3.4, moveSpeed: 1.5, movePhase: 0.5, originX: -20.5, originY: 4.6, prevX: -20.5, prevY: 4.6 },
        { id: 'c5_mov_2', x: 9.2, y: 6.4, width: 4.0, style: 'canopy', moveAxis: 'y', moveRange: 2.6, moveSpeed: 1.65, movePhase: 1.8, originX: 9.2, originY: 6.4, prevX: 9.2, prevY: 6.4 }
      ],
      climbWalls: [
        { id: 'c5_cw1', x: -28.0, yMin: 0.6, yMax: 10.6, width: 1.4 },
        { id: 'c5_cw2', x: -1.2, yMin: 0.6, yMax: 11.4, width: 1.4 },
        { id: 'c5_cw3', x: 17.5, yMin: 0.6, yMax: 9.2, width: 1.4 }
      ],
      bouncePads: [
        { id: 'c5_bp1', x: -25.0, y: 6.2, radius: 1.15, bounceVel: 20.0, squishTimer: 0 },
        { id: 'c5_bp2', x: 14.5, y: 4.8, radius: 1.15, bounceVel: 20.2, squishTimer: 0 }
      ],
      updrafts: [
        { id: 'c5_ud1', x: -6.5, yMin: 0.0, yMax: 12.2, width: 3.2, liftAccel: 66.0 }
      ],
      brambleWall: { id: 'bramble_c5_eclipse', x: 8.5, y: 0, width: 1.6, height: 5.4, hp: 2, maxHp: 2, broken: false, hitFlashTimer: 0 },
      seals: [
        { id: 'seal_c5_1', x: -25.0, y: 10.4, collected: false, zone: 'obsidian_hall', label: 'Ấn Hắc Diện' },
        { id: 'seal_c5_2', x: -4.0, y: 10.4, collected: false, zone: 'obsidian_hall', label: 'Ấn Nhật Thực' },
        { id: 'seal_c5_3', x: 14.5, y: 8.8, collected: false, zone: 'eclipse_bridge', label: 'Ấn Cội Nguồn' }
      ],
      loreStones: [
        { id: 'lore_c5_1', x: -30.5, y: 0, title: 'Bia Cội Nguồn I', whisper: 'Thực Thể Bóng Đêm sinh ra từ nỗi sợ rừng cổ lụi tàn — ánh sáng của hai dạng sẽ giải thoát nó.', discovered: false },
        { id: 'lore_c5_2', x: -8.0, y: 0, title: 'Bia Cội Nguồn II', whisper: 'Bên kia Ngai Bóng Tối là Biển Sương vô tận — nơi Chương II của Aetherlings đang chờ đón.', discovered: false },
        { id: 'lore_c5_3', x: 19.6, y: 0, title: 'Bia Cội Nguồn III', whisper: 'Hãy dồn hết Tinh Hoa & Ngọc Cổ Ngữ. Đây là trận chiến cuối cùng của Khúc Hát Rừng Cổ.', discovered: false }
      ],
      pedestalX: 24.5,
      gateX: 27.0,
      heartX: 43.8,
      heartY: 2.2,
      wolves: [
        { id: 'wraith_c5_1', isAlpha: false, enemyKind: 'mist_wraith', baseY: 5.2, shootCooldown: 1.2, x: -20.0, y: 5.2, vx: 0, vy: 0, facing: -1, patrolMinX: -25.0, patrolMaxX: -15.0, hp: 130, maxHp: 130, alive: true, dissolveTimer: 0, aiState: 'patrol', stateTimer: 0, hitFlashTimer: 0, attackCooldown: 1.4, walkCycle: 0.3, animTime: 0, scale: 1.05 },
        { id: 'stalker_c5_1', isAlpha: false, enemyKind: 'spore_stalker', shootCooldown: 1.1, x: -5.5, y: 0, vx: 0, vy: 0, facing: -1, patrolMinX: -9.5, patrolMaxX: -1.5, hp: 140, maxHp: 140, alive: true, dissolveTimer: 0, aiState: 'patrol', stateTimer: 0, hitFlashTimer: 0, attackCooldown: 1.4, walkCycle: 0.9, animTime: 0, scale: 1.08 },
        { id: 'wolf_c5_alpha', isAlpha: true, enemyKind: 'briar_wolf', x: 13.0, y: 0, vx: 0, vy: 0, facing: -1, patrolMinX: 9.8, patrolMaxX: 18.0, hp: 230, maxHp: 230, alive: true, dissolveTimer: 0, aiState: 'patrol', stateTimer: 0, hitFlashTimer: 0, attackCooldown: 1.1, walkCycle: 0, animTime: 0, scale: 1.32 },
        { id: 'bat_c5_1', isAlpha: false, enemyKind: 'cavern_bat', baseY: 6.4, x: 12.0, y: 6.4, vx: 0, vy: 0, facing: -1, patrolMinX: 7.0, patrolMaxX: 17.5, hp: 110, maxHp: 110, alive: true, dissolveTimer: 0, aiState: 'patrol', stateTimer: 0, hitFlashTimer: 0, attackCooldown: 1.3, walkCycle: 1.8, animTime: 0, scale: 1.1 },
        { id: 'beetle_c5_1', isAlpha: false, enemyKind: 'shield_beetle', x: -14.0, y: 0, vx: 0, vy: 0, facing: -1, patrolMinX: -17.5, patrolMaxX: -9.5, hp: 190, maxHp: 190, alive: true, dissolveTimer: 0, aiState: 'patrol', stateTimer: 0, hitFlashTimer: 0, attackCooldown: 1.4, walkCycle: 0.7, animTime: 0, scale: 1.12 },
        {
          id: 'boss_elder_shade',
          isAlpha: true,
          enemyKind: 'boss_elder_shade',
          bossName: 'Thực Thể Nhật Thực',
          bossPhase: 1,
          poise: 145,
          maxPoise: 145,
          shootCooldown: 1.6,
          x: 37.5,
          y: 0.75,
          baseY: 0.75,
          vx: 0,
          vy: 0,
          facing: -1,
          patrolMinX: 29.0,
          patrolMaxX: 43.0,
          hp: 960,
          maxHp: 960,
          alive: true,
          dissolveTimer: 0,
          aiState: 'patrol',
          stateTimer: 0,
          hitFlashTimer: 0,
          attackCooldown: 1.05,
          walkCycle: 0,
          animTime: 0,
          scale: 2.3
        }
      ],
      portals: [
        { id: 'portal_c5_to_c4', x: -42.2, y: 0, targetRegion: 'skyroot_spire', targetX: 41.5, label: 'Lối về Tháp Rễ Chọc Trời', implemented: true },
        { id: 'portal_c5_to_part2', x: 43.8, y: 0, targetRegion: 'elderwood_sanctum', targetX: 43.8, label: 'Cổng Biển Sương — Chương II', requiresBossDefeated: 'boss_elder_shade', implemented: true }
      ],
      bashLanterns: [
        { id: 'bl_c5_1', x: -19.5, y: 6.4, color: '#fde047', pulseTimer: 0 },
        { id: 'bl_c5_2', x: 4.5, y: 6.8, color: '#fb7185', pulseTimer: 0 },
        { id: 'bl_c5_boss_l', x: 33.5, y: 6.2, color: '#fde047', pulseTimer: 0 },
        { id: 'bl_c5_boss_r', x: 40.0, y: 6.2, color: '#fde047', pulseTimer: 0 }
      ],
      secretWalls: [
        { id: 'sw_c5_1', x: -35.0, y: 0, width: 1.35, height: 4.4, hp: 2, maxHp: 2, broken: false, hitFlashTimer: 0 }
      ],
      chests: [
        { id: 'chest_c5_secret', x: -37.2, y: 0, essenceReward: 95, opened: false, openAnim: 0, label: 'Rương Nhật Thực' }
      ],
      combatArenas: [],
      npcs: [
        { id: 'npc_owl_sage', name: 'Cụ Cú Cổ Ngữ', title: 'Người Chứng Kiến Nhật Thực', x: -36.8, y: 0, regionId: 'elderwood_sanctum', greeting: 'Trận chiến cuối cùng đã đến! Khi tia sáng vàng quét ngang, hãy bật [F] lên Đèn Lồng để né rồi phản đòn.' }
      ]
    };
  }

  // Default: ancient_canopy (100% backward-compatible!)
  return {
    regionId: 'ancient_canopy',
    minX: -44,
    maxX: 46,
    spawnX: -28.0,
    defaultZone: 'moonlit_brook',
    introTitle: 'Thung Lũng Cổ Thụ',
    introText: 'Khám phá rừng cổ, phá tường gai bí mật và tìm 3 Ấn Linh Hồn để mở Cổng Thánh Địa.',
    sanctuaries: [
      { id: 'sanctuary_brook', name: 'Đền Bờ Suối', x: -39.8, y: 0, regionId: 'ancient_canopy', discovered: true },
      { id: 'sanctuary_heart', name: 'Đền Thánh Địa', x: 39.5, y: 0, regionId: 'ancient_canopy', discovered: false }
    ],
    soulShards: [
      { id: 'shard_c1_hollow', label: 'Mảnh Rễ Sâu', x: -22.2, y: -2.9, regionId: 'ancient_canopy', collected: false },
      { id: 'shard_c1_canopy', label: 'Mảnh Đỉnh Tán', x: -34.0, y: 13.8, regionId: 'ancient_canopy', collected: false },
      { id: 'shard_c1_east', label: 'Mảnh Đông Lâm', x: 22.8, y: 11.2, regionId: 'ancient_canopy', collected: false }
    ],
    relics: [
      {
        id: 'relic_vampire_petal',
        label: 'Cánh Hoa Hút Hồn',
        desc: 'Hồi +10 HP mỗi khi hạ gục kẻ địch',
        x: -40.0,
        y: 9.8,
        regionId: 'ancient_canopy',
        collected: false
      }
    ],
    hazards: [],
    platforms: [
      { id: 'p_start_l', x: -34.5, y: 2.2, width: 5.5, style: 'root' },
      { id: 'p_grate_w', x: -20.8, y: 0.0, width: 6.2, style: 'root', dropGrate: true },
      { id: 'p_cav_w1', x: -21.0, y: -2.0, width: 3.4, style: 'moss_stone' },
      { id: 'p_grate_e', x: 11.3, y: 0.0, width: 6.4, style: 'root', dropGrate: true },
      { id: 'p_cav_e1', x: 11.2, y: -2.0, width: 3.6, style: 'moss_stone' },
      { id: 'p_west_mid', x: -26.5, y: 4.3, width: 5.2, style: 'canopy' },
      { id: 'p_west_high', x: -33.2, y: 6.6, width: 5.8, style: 'canopy' },
      { id: 'p_west_alcove', x: -40.0, y: 8.6, width: 5.8, style: 'moss_stone' },
      { id: 'p_brook_1', x: -18.5, y: 2.3, width: 5.4, style: 'root' },
      { id: 'p_brook_2', x: -10.5, y: 4.6, width: 5.4, style: 'canopy' },
      { id: 'p_brook_3', x: -11.0, y: 7.6, width: 5.0, style: 'canopy' },
      { id: 'p_hollow_entry', x: -2.5, y: 2.5, width: 5.2, style: 'root' },
      { id: 'p_hollow_mid', x: -2.2, y: 5.8, width: 5.0, style: 'canopy' },
      { id: 'p_hollow_top', x: 4.6, y: 5.8, width: 5.6, style: 'canopy' },
      { id: 'p_hollow_hi', x: 4.8, y: 9.2, width: 5.2, style: 'canopy' },
      { id: 'p_secret_low', x: 10.6, y: 2.4, width: 5.6, style: 'moss_stone' },
      { id: 'p_east_1', x: 17.5, y: 4.6, width: 5.4, style: 'root' },
      { id: 'p_east_2', x: 23.2, y: 6.8, width: 5.4, style: 'canopy' },
      { id: 'p_east_3', x: 22.8, y: 9.8, width: 5.0, style: 'canopy' },
      { id: 'p_crown_w', x: -38.2, y: 13.0, width: 6.0, style: 'canopy' },
      { id: 'p_crown_w2', x: -29.8, y: 13.8, width: 5.6, style: 'canopy' },
      { id: 'p_crown_mid', x: -4.0, y: 12.6, width: 5.8, style: 'canopy' },
      { id: 'p_crown_e', x: 22.8, y: 11.6, width: 5.4, style: 'canopy' },
      { id: 'p_gate_l', x: 28.0, y: 2.2, width: 4.6, style: 'moss_stone' },
      { id: 'p_sanc_1', x: 37.5, y: 2.6, width: 5.4, style: 'moss_stone' },
      { id: 'p_sanc_heart', x: 41.8, y: 4.8, width: 5.4, style: 'canopy' },
      { id: 'p_c1_mov_1', x: -7.2, y: 6.2, width: 4.2, style: 'canopy', moveAxis: 'x', moveRange: 2.8, moveSpeed: 1.25, movePhase: 0, originX: -7.2, originY: 6.2, prevX: -7.2, prevY: 6.2 }
    ],
    climbWalls: [
      { id: 'cw_w1', x: -31.0, yMin: 1.6, yMax: 13.2, width: 1.4 },
      { id: 'cw_w2', x: -14.2, yMin: 0.6, yMax: 10.6, width: 1.4 },
      { id: 'cw_mid', x: 1.4, yMin: 0.6, yMax: 12.2, width: 1.4 },
      { id: 'cw_e1', x: 16.5, yMin: 0.6, yMax: 10.8, width: 1.4 },
      { id: 'cw_sanc', x: 34.8, yMin: 0.6, yMax: 8.4, width: 1.4 }
    ],
    bouncePads: [
      { id: 'bp_cav_w', x: -20.8, y: V4_HOLLOW_FLOOR_Y, radius: 1.2, bounceVel: 22.2, squishTimer: 0 },
      { id: 'bp_cav_e', x: 11.3, y: V4_HOLLOW_FLOOR_Y, radius: 1.2, bounceVel: 22.2, squishTimer: 0 },
      { id: 'bp_west_1', x: -38.5, y: 8.6, radius: 1.15, bounceVel: 20.8, squishTimer: 0 },
      { id: 'bp_mid_1', x: -10.5, y: 4.6, radius: 1.15, bounceVel: 19.6, squishTimer: 0 },
      { id: 'bp_mid_2', x: 4.6, y: 5.8, radius: 1.15, bounceVel: 19.8, squishTimer: 0 },
      { id: 'bp_east_1', x: 23.2, y: 6.8, radius: 1.15, bounceVel: 19.8, squishTimer: 0 }
    ],
    updrafts: [
      { id: 'ud_w', x: -20.0, yMin: -4.0, yMax: 14.2, width: 3.2, liftAccel: 62.0 },
      { id: 'ud_e', x: 19.5, yMin: 0.0, yMax: 13.5, width: 3.2, liftAccel: 62.0 }
    ],
    brambleWall: { id: 'bramble_main', x: 4.5, y: 0, width: 1.5, height: 5.2, hp: 2, maxHp: 2, broken: false, hitFlashTimer: 0 },
    seals: [
      { id: 'seal_1', x: -38.2, y: 14.5, collected: false, zone: 'moonlit_brook', label: 'Ấn Ánh Trăng' },
      { id: 'seal_2', x: 11.3, y: -2.7, collected: false, zone: 'briar_hollow', label: 'Ấn Gai Rừng' },
      { id: 'seal_3', x: 22.8, y: 13.0, collected: false, zone: 'sealed_gate', label: 'Ấn Cổ Ngữ' }
    ],
    loreStones: [
      { id: 'lore_1', x: -24.5, y: 0, title: 'Bia Rừng Thứ I', whisper: 'Khi vầng trăng khuất sau tán rễ cổ, ba Ấn Linh Hồn đã tản mát để giữ lại tia sáng cuối cùng.', discovered: false },
      { id: 'lore_2', x: 7.8, y: 0, title: 'Bia Rừng Thứ II', whisper: 'Tường gai không sinh ra để giam cầm — nó che giấu Ký Ức trước cơn thịnh nộ của bóng đêm.', discovered: false },
      { id: 'lore_3', x: 26.2, y: 0, title: 'Bia Rừng Thứ III', whisper: 'Hãy đặt ba Ấn lên Bệ Cổ Ngữ. Cổng Thánh Địa sẽ trả lời người mang trái tim thuần khiết.', discovered: false }
    ],
    pedestalX: 28.4,
    gateX: 32.0,
    heartX: 41.8,
    heartY: 6.2,
    wolves: [
      { id: 'wolf_1', isAlpha: false, enemyKind: 'briar_wolf', x: -11.5, y: 0, vx: 0, vy: 0, facing: -1, patrolMinX: -17.5, patrolMaxX: -5.5, hp: 120, maxHp: 120, alive: true, dissolveTimer: 0, aiState: 'patrol', stateTimer: 0, hitFlashTimer: 0, attackCooldown: 1.2, walkCycle: 0, animTime: 0, scale: 1.0 },
      { id: 'wolf_2', isAlpha: false, enemyKind: 'briar_wolf', x: 13.5, y: 0, vx: 0, vy: 0, facing: -1, patrolMinX: 7.2, patrolMaxX: 18.5, hp: 145, maxHp: 145, alive: true, dissolveTimer: 0, aiState: 'patrol', stateTimer: 0, hitFlashTimer: 0, attackCooldown: 1.5, walkCycle: 1.4, animTime: 0.7, scale: 1.05 },
      { id: 'wolf_alpha', isAlpha: true, enemyKind: 'briar_wolf', x: 22.8, y: 0, vx: 0, vy: 0, facing: -1, patrolMinX: 17.0, patrolMaxX: 26.8, hp: 240, maxHp: 240, alive: true, dissolveTimer: 0, aiState: 'patrol', stateTimer: 0, hitFlashTimer: 0, attackCooldown: 1.3, walkCycle: 2.3, animTime: 1.5, scale: 1.32 }
    ],
    portals: [
      { id: 'portal_c1_to_c2', x: 43.4, y: 0, targetRegion: 'fungal_caverns', targetX: -38.5, label: 'Cổng Hang Nấm Phát Quang', requiresGateOpen: true, implemented: true }
    ],
    bashLanterns: [
      { id: 'bl_c1_1', x: -24.5, y: 6.8, color: '#67e8f9', pulseTimer: 0 },
      { id: 'bl_c1_2', x: -6.8, y: 5.6, color: '#fde68a', pulseTimer: 0 },
      { id: 'bl_c1_3', x: 14.8, y: 6.2, color: '#6ee7b7', pulseTimer: 0 },
      { id: 'bl_c1_4', x: 35.8, y: 5.8, color: '#fde047', pulseTimer: 0 }
    ],
    secretWalls: [
      { id: 'sw_c1_1', x: -41.4, y: 0, width: 1.3, height: 4.2, hp: 2, maxHp: 2, broken: false, hitFlashTimer: 0 }
    ],
    chests: [
      { id: 'chest_c1_secret', x: -42.6, y: 0, essenceReward: 45, opened: false, openAnim: 0, label: 'Rương Ánh Trăng' }
    ],
    combatArenas: [],
    npcs: [
      { id: 'npc_owl_sage', name: 'Cụ Cú Cổ Ngữ', title: 'Người Giữ Bí Ẩn Rừng Cổ', x: -36.8, y: 0, regionId: 'ancient_canopy', greeting: 'Chào Tinh Linh trẻ! Nhấn [F] gần Đèn Lồng để phóng vút lên không, và hoàn thành 3 nhiệm vụ giúp ta nhé!' }
    ]
  };
}
