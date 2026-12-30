import { describe, expect, it } from 'vitest';
import {
  createV4ExplorationState,
  drainV4Events,
  extractSaveFromState,
  startV4Attack,
  stepV4Exploration,
  triggerV4FocusHeal,
  triggerV4StarFlare
} from '../../src/v4/domain/explorationSim';
import { createDefaultSave, toggleEquipRelic } from '../../src/v4/domain/saveSystem';
import { ForestAudioEngine } from '../../src/v4/engine/forestAudio';

describe('V7.4 Part 1 Slice 3 — Deep Combat, Relics, Misty Marsh (Boss #2) & Skyroot Spire', () => {
  it('AC-1: allows real hero defeat (0 HP -> respawn at shrine + boss reset) and Soul Focus Heal [H]', () => {
    const s = createV4ExplorationState('moonlit', 'fungal_caverns');
    s.gateState = 'open';
    const boss = s.wolves.find((w) => w.enemyKind === 'boss_root_warden')!;
    boss.hp = 200;
    s.hero.x = boss.x - 1.0;
    s.hero.y = 0;
    s.hero.hp = 5;
    s.hero.iframeTimer = 0;
    s.hero.hitFlashTimer = 0;
    boss.aiState = 'lunge';
    boss.stateTimer = 0.25;
    stepV4Exploration(s, { moveX: 0 }, 0.02);

    expect(s.hero.hp).toBe(0);
    expect(s.hero.deathRespawnTimer).toBeGreaterThan(0);
    expect(drainV4Events(s).some((e) => e.type === 'hero_defeated')).toBe(true);

    // Wait out respawn timer -> back at active shrine with full HP & reset boss!
    for (let i = 0; i < 65; i += 1) stepV4Exploration(s, { moveX: 0 }, 0.02);
    expect(s.hero.hp).toBe(s.hero.maxHp);
    expect(boss.hp).toBe(boss.maxHp);
    expect(s.hero.x).toBeCloseTo(s.sanctuaries[0].x, 1);

    // Focus Heal consumes 30 soul & heals +35% Max HP
    s.hero.hp = 50;
    s.hero.soul = 45;
    expect(triggerV4FocusHeal(s)).toBe(true);
    expect(s.hero.soul).toBe(15);
    expect(s.hero.hp).toBeGreaterThan(85);
  });

  it('AC-2: Knight shatters Boss poise faster, triggers stagger 1.5x dmg & spawns magnetized essence orbs', () => {
    const sM = createV4ExplorationState('moonlit', 'fungal_caverns');
    const sK = createV4ExplorationState('knight', 'fungal_caverns');
    for (const s of [sM, sK]) {
      s.gateState = 'open';
      const b = s.wolves.find((w) => w.enemyKind === 'boss_root_warden')!;
      s.hero.x = b.x - 2.0;
      s.hero.y = 0;
      s.hero.facing = 1;
      startV4Attack(s, 'combo');
      for (let i = 0; i < 18; i += 1) stepV4Exploration(s, { moveX: 0 }, 0.02);
    }
    const bM = sM.wolves.find((w) => w.enemyKind === 'boss_root_warden')!;
    const bK = sK.wolves.find((w) => w.enemyKind === 'boss_root_warden')!;
    expect(bK.poise!).toBeLessThan(bM.poise!);

    // Finish poise break -> stagger state + soul gained + essence orbs on KO
    bK.poise = 10;
    sK.hero.action = 'idle';
    startV4Attack(sK, 'combo');
    for (let i = 0; i < 18; i += 1) stepV4Exploration(sK, { moveX: 0 }, 0.02);
    expect(bK.staggeredTimer).toBeGreaterThan(0);
    expect(sK.hero.soul).toBeGreaterThan(0);

    bK.hp = 10;
    sK.hero.action = 'idle';
    startV4Attack(sK, 'combo');
    for (let i = 0; i < 18; i += 1) stepV4Exploration(sK, { moveX: 0 }, 0.02);
    expect(bK.alive).toBe(false);
    expect(sK.essenceOrbs.length).toBeGreaterThan(0);
  });

  it('AC-3: enforces max 2 equipped Relics and applies Vampire Petal + Long Blade effects', () => {
    let save = createDefaultSave();
    save.collectedRelics = ['relic_vampire_petal', 'relic_long_blade', 'relic_iron_bark'];
    const r1 = toggleEquipRelic(save, 'relic_vampire_petal');
    expect(r1.ok).toBe(true);
    const r2 = toggleEquipRelic(r1.save, 'relic_long_blade');
    expect(r2.ok).toBe(true);
    const r3 = toggleEquipRelic(r2.save, 'relic_iron_bark');
    expect(r3.ok).toBe(false); // capped at 2!

    const s = createV4ExplorationState('knight', 'ancient_canopy');
    s.equippedRelics = ['relic_vampire_petal', 'relic_long_blade'];
    const w = s.wolves[0];
    w.hp = 5;
    s.hero.hp = 60;
    s.hero.x = w.x - 4.1; // beyond base 3.1 + 0.65, within 1.24x Long Blade reach!
    s.hero.y = 0;
    s.hero.facing = 1;
    startV4Attack(s, 'combo');
    for (let i = 0; i < 20; i += 1) stepV4Exploration(s, { moveX: 0 }, 0.02);
    expect(w.alive).toBe(false);
    expect(s.hero.hp).toBe(70); // +10 HP from Vampire Petal!
  });

  it('AC-4: Misty Marsh hazards (toxic pool slow, thorn bounce), crumbling slabs & mist_wraith homing orbs', () => {
    const s = createV4ExplorationState('moonlit', 'misty_marsh');
    const pool = s.hazards.find((h) => h.kind === 'toxic_pool')!;
    s.hero.x = (pool.xMin + pool.xMax) * 0.5;
    s.hero.y = pool.y;
    s.hero.grounded = true;
    const prevHp = s.hero.hp;
    stepV4Exploration(s, { moveX: 1 }, 0.02);
    expect(s.hero.toxicSlowTimer).toBeGreaterThan(0);
    expect(s.hero.hp).toBeLessThan(prevHp);

    // Crumble platform shakes then vanishes
    const cr = s.platforms.find((p) => p.crumble)!;
    s.hero.x = cr.x;
    s.hero.y = cr.y + 0.05;
    s.hero.vy = -2.0;
    stepV4Exploration(s, { moveX: 0 }, 0.04);
    expect(cr.crumbleState).toBe('shaking');
    for (let i = 0; i < 30; i += 1) stepV4Exploration(s, { moveX: 0 }, 0.04);
    expect(cr.crumbleState).toBe('gone');

    // Mist Wraith fires homing orb
    const sW = createV4ExplorationState('moonlit', 'misty_marsh');
    const wraith = sW.wolves.find((w) => w.enemyKind === 'mist_wraith')!;
    wraith.shootCooldown = 0;
    sW.hero.x = wraith.x - 5.5;
    sW.hero.y = wraith.baseY ?? 4.6;
    sW.hero.grounded = true;
    for (let i = 0; i < 45; i += 1) stepV4Exploration(sW, { moveX: 0 }, 0.02);
    expect(sW.projectiles.some((p) => p.kind === 'wraith_orb' && p.homing)).toBe(true);
  });

  it('AC-5: defeating Boss #2 Primal Wolf unlocks spirit_slam & skyroot_spire; slam shockwave damages foes', () => {
    const s = createV4ExplorationState('knight', 'misty_marsh');
    s.gateState = 'open';
    const boss = s.wolves.find((w) => w.enemyKind === 'boss_primal_wolf')!;
    boss.hp = 10;
    s.hero.x = boss.x - 2.0;
    s.hero.y = 0;
    s.hero.facing = 1;
    startV4Attack(s, 'combo');
    for (let i = 0; i < 20; i += 1) stepV4Exploration(s, { moveX: 0 }, 0.02);

    expect(boss.alive).toBe(false);
    expect(s.essence).toBeGreaterThanOrEqual(180);
    expect(s.unlockedAbilities).toContain('spirit_slam');
    const save = extractSaveFromState(s, createDefaultSave());
    expect(save.unlockedRegions).toContain('skyroot_spire');

    // Perform airborne Spirit Slam dive on clear flat ground -> shockwave hits foe!
    const foe = s.wolves.find((w) => w.enemyKind === 'briar_wolf')!;
    foe.x = 20.5;
    foe.y = 0;
    foe.patrolMinX = 18.0;
    foe.patrolMaxX = 24.0;
    const hpBefore = foe.hp;
    s.hero.x = foe.x - 1.5;
    s.hero.y = 3.2;
    s.hero.grounded = false;
    stepV4Exploration(s, { moveX: 0, downPressed: true, attackPressed: true }, 0.02);
    expect(s.hero.slamActive).toBe(true);
    for (let i = 0; i < 20; i += 1) stepV4Exploration(s, { moveX: 0 }, 0.02);
    expect(s.hero.slamActive).toBe(false);
    expect(foe.hp).toBeLessThan(hpBefore);
  });

  it('AC-6: Skyroot Spire Star Altar unlocks star_flare [R] & elderwood_sanctum', () => {
    const s = createV4ExplorationState('moonlit', 'skyroot_spire');
    s.gateState = 'open';
    s.hero.x = s.starAltarX!;
    s.hero.y = 0;
    stepV4Exploration(s, { moveX: 0 }, 0.02);
    expect(s.unlockedAbilities).toContain('star_flare');

    const save = extractSaveFromState(s, createDefaultSave());
    expect(save.unlockedRegions).toContain('elderwood_sanctum');

    s.hero.soul = 50;
    expect(triggerV4StarFlare(s)).toBe(true);
    expect(s.hero.soul).toBe(15);
    expect(s.projectiles.some((p) => p.kind === 'star_flare')).toBe(true);
  });

  it('AC-7: ForestAudioEngine supports 4 region moods & dynamic Boss music toggle safely', () => {
    const audio = new ForestAudioEngine();
    audio.setRegionMood('misty_marsh');
    expect(audio.getRegionMood()).toBe('misty_marsh');
    audio.setRegionMood('skyroot_spire');
    expect(audio.getRegionMood()).toBe('skyroot_spire');
    audio.setBossBattle(true);
    expect(audio.isBossBattleActive()).toBe(true);
    audio.setBossBattle(false);
    expect(audio.isBossBattleActive()).toBe(false);
    expect(() => audio.playEvent({ type: 'boss_staggered' })).not.toThrow();
    expect(() => audio.playEvent({ type: 'star_flare_cast' })).not.toThrow();
    audio.dispose();
  });
});
