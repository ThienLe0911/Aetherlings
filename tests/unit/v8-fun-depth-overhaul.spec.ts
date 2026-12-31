import { describe, expect, it } from 'vitest';
import {
  createV4ExplorationState,
  drainV4Events,
  extractSaveFromState,
  releaseV4Bash,
  startV4Attack,
  stepV4Exploration,
  triggerV4Bash,
  triggerV4Dash
} from '../../src/v4/domain/explorationSim';
import {
  claimQuestReward,
  createDefaultSave,
  deserializeSave,
  getComboRank,
  getQuestProgress
} from '../../src/v4/domain/saveSystem';
import { ForestAudioEngine } from '../../src/v4/engine/forestAudio';

describe('V8.0 — Fun & Depth Overhaul', () => {
  it('AC-1: Ori Bash launches hero off Bash Lantern & deflects enemy projectiles at >= 2.4x damage', () => {
    const s = createV4ExplorationState('moonlit', 'ancient_canopy');
    // No target within 4.6m -> false safely
    s.hero.x = -35.0;
    s.hero.y = 0;
    expect(triggerV4Bash(s, 1, 1)).toBe(false);

    // Near Bash Lantern -> enters slow-mo then launches & restores jumps/dash
    const lantern = s.bashLanterns[0];
    s.hero.x = lantern.x - 1.5;
    s.hero.y = lantern.y - 1.2;
    s.hero.grounded = false;
    s.hero.jumpsRemaining = 0;
    s.hero.dashCooldown = 0.6;
    expect(triggerV4Bash(s, 1, 1)).toBe(true);
    expect(s.hero.bashActive).toBe(true);
    expect(releaseV4Bash(s, 0.7, 0.7)).toBe(true);
    expect(s.hero.bashActive).toBe(false);
    expect(s.hero.jumpsRemaining).toBe(2);
    expect(s.hero.dashCooldown).toBe(0);
    expect(s.hero.vy).toBeGreaterThan(9.5);

    // Deflect incoming enemy projectile into bashed_orb (>= 2.4x damage, breaks poise & secret walls!)
    s.projectiles.push({
      id: 'ep_test',
      kind: 'enemy_spore',
      fromEnemy: true,
      x: s.hero.x + 1.2,
      y: s.hero.y + 1.1,
      vx: -7.0,
      vy: 0,
      facing: -1,
      radius: 0.42,
      damage: 25,
      life: 0,
      maxLife: 2.0,
      pierce: false,
      hitIds: [],
      color: '#e879f9'
    });
    expect(triggerV4Bash(s, -1, 0)).toBe(true);
    expect(releaseV4Bash(s, -1, 0)).toBe(true);
    const deflected = s.projectiles.find((p) => p.id === 'ep_test')!;
    expect(deflected.fromEnemy).toBe(false);
    expect(deflected.kind).toBe('bashed_orb');
    expect(deflected.damage).toBeGreaterThanOrEqual(60); // 25 * 2.4 = 60
  });

  it('AC-2: Pogo Down-Slash bounces hero off Shield Beetle & Thorn Bed while bypassing shield', () => {
    const s = createV4ExplorationState('moonlit', 'misty_marsh');
    const beetle = s.wolves.find((w) => w.enemyKind === 'shield_beetle')!;
    const hpBefore = beetle.hp;
    s.hero.x = beetle.x;
    s.hero.y = 1.9;
    s.hero.grounded = false;
    s.hero.jumpsRemaining = 0;
    s.hero.dashCooldown = 0.5;
    stepV4Exploration(s, { moveX: 0, downPressed: true, attackPressed: true }, 0.02);
    expect(s.hero.action).toBe('pogo');
    expect(s.hero.vy).toBeGreaterThan(15.0);
    expect(s.hero.jumpsRemaining).toBe(2);
    expect(s.hero.dashCooldown).toBe(0);
    expect(beetle.hp).toBeLessThan(hpBefore);

    // Pogo off thorn bed (clear hitstop from previous strike)
    s.hitStopTimer = 0;
    const thorn = s.hazards.find((h) => h.kind === 'thorn_bed')!;
    s.hero.x = (thorn.xMin + thorn.xMax) * 0.5;
    s.hero.y = thorn.y + 1.4;
    s.hero.grounded = false;
    s.hero.vy = -4.0;
    stepV4Exploration(s, { moveX: 0, downPressed: true, attackPressed: true }, 0.02);
    expect(s.hero.vy).toBeGreaterThan(15.0);
  });

  it('AC-3: Perfect Dash Counter triggers hitstop, +25 Soul, +3 Combo; Combo Ranks scale Essence bonus', () => {
    expect(getComboRank(0)).toEqual({ rank: '', essenceBonusMult: 1.0 });
    expect(getComboRank(3).rank).toBe('D');
    expect(getComboRank(6).rank).toBe('C');
    expect(getComboRank(11).rank).toBe('B');
    expect(getComboRank(16).rank).toBe('A');
    expect(getComboRank(24)).toEqual({ rank: 'S', essenceBonusMult: 1.5 });

    const s = createV4ExplorationState('moonlit', 'ancient_canopy');
    s.hero.x = -15.0;
    s.hero.y = 0;
    s.hero.soul = 10;
    s.projectiles.push({
      id: 'threat_p',
      kind: 'enemy_spore',
      fromEnemy: true,
      x: -13.5,
      y: 1.0,
      vx: -6.0,
      vy: 0,
      facing: -1,
      radius: 0.4,
      damage: 14,
      life: 0,
      maxLife: 2.0,
      pierce: false,
      hitIds: [],
      color: '#e879f9'
    });
    expect(triggerV4Dash(s, 1)).toBe(true);
    expect(s.hero.soul).toBeGreaterThanOrEqual(35); // +25 counter (+ crit bonus if foe caught in shockwave!)
    expect(s.hero.comboCount).toBeGreaterThanOrEqual(3);
    expect(drainV4Events(s).some((e) => e.type === 'perfect_counter')).toBe(true);
  });

  it('AC-4: Shield Beetle blocks frontal attack1; unique Boss patterns & Boss Finisher slow-mo', () => {
    const s = createV4ExplorationState('moonlit', 'misty_marsh');
    const beetle = s.wolves.find((w) => w.enemyKind === 'shield_beetle')!;
    beetle.facing = -1;
    const hp0 = beetle.hp;
    // Attack from front (-X side while beetle faces -1)
    s.hero.x = beetle.x - 2.0;
    s.hero.y = 0;
    s.hero.facing = 1;
    startV4Attack(s, 'combo');
    for (let i = 0; i < 18; i += 1) stepV4Exploration(s, { moveX: 0 }, 0.02);
    expect(beetle.hp).toBe(hp0);
    expect(drainV4Events(s).some((e) => e.type === 'shield_block')).toBe(true);

    // Attack from behind while beetle faces away -> deals damage!
    s.hitStopTimer = 0;
    s.hero.action = 'idle';
    beetle.facing = -1;
    beetle.aiState = 'stagger';
    beetle.stateTimer = 1.0;
    s.hero.x = beetle.x + 2.0;
    s.hero.facing = -1;
    startV4Attack(s, 'combo');
    for (let i = 0; i < 18; i += 1) stepV4Exploration(s, { moveX: 0 }, 0.02);
    expect(beetle.hp).toBeLessThan(hp0);

    // Boss kill triggers finisher slow-mo
    const b2 = s.wolves.find((w) => w.enemyKind === 'boss_primal_wolf')!;
    b2.hp = 5;
    s.gateState = 'open';
    s.hero.action = 'idle';
    s.hero.x = b2.x - 1.8;
    s.hero.facing = 1;
    startV4Attack(s, 'combo');
    for (let i = 0; i < 18; i += 1) stepV4Exploration(s, { moveX: 0 }, 0.02);
    expect(b2.alive).toBe(false);
    expect(s.bossFinisherTimer).toBeGreaterThan(0);

    // Boss #1 ground root spikes telegraph & bashable spore orbs
    const s1 = createV4ExplorationState('moonlit', 'fungal_caverns');
    s1.gateState = 'open';
    const b1 = s1.wolves.find((w) => w.enemyKind === 'boss_root_warden')!;
    b1.shootCooldown = 0;
    b1.attackCooldown = 0;
    s1.hero.x = 30.5;
    let sawB1 = false;
    for (let i = 0; i < 120; i += 1) {
      stepV4Exploration(s1, { moveX: 0 }, 0.02);
      if (s1.groundTelegraphs.length > 0 || s1.projectiles.some((p) => p.fromEnemy)) {
        sawB1 = true;
        break;
      }
    }
    expect(sawB1).toBe(true);

    // Boss #3 eclipse beam & wave patterns
    const s3 = createV4ExplorationState('moonlit', 'elderwood_sanctum');
    s3.gateState = 'open';
    const b3 = s3.wolves.find((w) => w.enemyKind === 'boss_elder_shade')!;
    b3.shootCooldown = 0;
    b3.attackCooldown = 0;
    s3.hero.x = 30.5;
    let sawB3 = false;
    for (let i = 0; i < 120; i += 1) {
      stepV4Exploration(s3, { moveX: 0 }, 0.02);
      if (s3.eclipseBeams.length > 0 || s3.projectiles.some((p) => p.fromEnemy)) {
        sawB3 = true;
        break;
      }
    }
    expect(sawB3).toBe(true);
  });

  it('AC-5: Moving platform carries hero, secret wall breaks, chest bursts orbs & 2-wave Combat Arena unlocks reward', () => {
    const s = createV4ExplorationState('knight', 'fungal_caverns');
    const mp = s.platforms.find((p) => p.moveAxis === 'x')!;
    s.hero.x = mp.x;
    s.hero.y = mp.y;
    s.hero.grounded = true;
    const xStart = s.hero.x;
    for (let i = 0; i < 12; i += 1) stepV4Exploration(s, { moveX: 0 }, 0.04);
    expect(s.hero.x).not.toBeCloseTo(xStart, 2);

    // Secret wall break -> Chest open
    const sw = s.secretWalls[0];
    s.hero.x = sw.x + 1.8;
    s.hero.y = 0;
    s.hero.facing = -1;
    startV4Attack(s, 'combo');
    for (let i = 0; i < 20; i += 1) stepV4Exploration(s, { moveX: 0 }, 0.02);
    expect(sw.broken).toBe(true);

    const ch = s.chests.find((c) => !c.requiresArenaId)!;
    ch.opened = false; // reset in case secret-wall swing clipped it
    const e0 = s.essence;
    s.hero.x = ch.x;
    s.hero.y = 0;
    stepV4Exploration(s, { moveX: 0 }, 0.02);
    expect(ch.opened).toBe(true);
    expect(s.essence).toBe(e0 + ch.essenceReward);
    expect(s.essenceOrbs.length).toBeGreaterThan(0);

    // Combat Arena: Wave 1 -> Wave 2 -> Cleared
    const arena = s.combatArenas[0];
    s.hero.x = (arena.xMin + arena.xMax) * 0.5;
    s.hero.y = 0;
    stepV4Exploration(s, { moveX: 0 }, 0.02);
    expect(arena.state).toBe('active');
    expect(arena.wave).toBe(1);
    s.wolves.filter((w) => arena.waveEnemyIds.includes(w.id)).forEach((w) => (w.alive = false));
    stepV4Exploration(s, { moveX: 0 }, 0.02);
    expect(arena.wave).toBe(2);
    s.wolves.filter((w) => arena.waveEnemyIds.includes(w.id)).forEach((w) => (w.alive = false));
    stepV4Exploration(s, { moveX: 0 }, 0.02);
    expect(arena.state).toBe('cleared');
  });

  it('AC-6: Legacy V7 save deserializes safely and Owl Sage quests reward once', () => {
    const legacyJson = JSON.stringify({
      schemaVersion: 2,
      regionId: 'ancient_canopy',
      activeShrineId: 'sanctuary_brook',
      heroForm: 'moonlit',
      essence: 40,
      playTimeSec: 12,
      unlockedRegions: ['ancient_canopy'],
      discoveredShrines: ['sanctuary_brook'],
      collectedShards: ['s1', 's2', 's3'],
      collectedSeals: [],
      discoveredLore: [],
      brokenWalls: [],
      defeatedBosses: [],
      unlockedAbilities: ['double_jump', 'wall_jump'],
      collectedRelics: [],
      equippedRelics: [],
      upgrades: { hp: 0, atk: 2, wisp: 0, dash: 0 },
      gateOpened: false,
      mysteryRevealed: false,
      updatedAt: 1000
    });
    const save = deserializeSave(legacyJson);
    expect(save.openedChests).toEqual([]);
    expect(save.completedQuests).toEqual([]);
    expect(save.totalKills).toBe(0);

    const p1 = getQuestProgress(save, 'quest_shards_3');
    expect(p1.ready).toBe(true);
    const claim1 = claimQuestReward(save, 'quest_shards_3');
    expect(claim1.ok).toBe(true);
    expect(claim1.save.essence).toBe(115); // 40 + 75
    const claim2 = claimQuestReward(claim1.save, 'quest_shards_3');
    expect(claim2.ok).toBe(false); // cannot claim twice!

    const s = createV4ExplorationState('moonlit', 'ancient_canopy');
    s.totalKills = 9;
    s.bossStaggers = 1;
    const saved = extractSaveFromState(s, createDefaultSave());
    expect(saved.totalKills).toBe(9);
    expect(saved.bossStaggers).toBe(1);

    const audio = new ForestAudioEngine();
    expect(() => audio.playEvent({ type: 'bash_launch', deflected: true })).not.toThrow();
    expect(() => audio.playEvent({ type: 'perfect_counter' })).not.toThrow();
    expect(() => audio.playEvent({ type: 'quest_completed' })).not.toThrow();
    audio.dispose();
  });
});
