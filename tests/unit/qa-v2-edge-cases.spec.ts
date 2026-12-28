import { describe, expect, it } from 'vitest';
import rawStages from '../../src/v2/data/stages.config.json';
import { UPGRADE_ORDER, UPGRADE_SPECS, createDefaultUpgrades } from '../../src/v2/domain/bonfireUpgrades';
import { BOSS_DEFINITIONS, checkBossPhaseTransition, createBossEntity } from '../../src/v2/domain/bosses';
import {
  STAGES,
  applyPlayerDamage,
  createCombatState,
  damageEnemy,
  drainCombatEvents,
  stepCombat,
  switchPlayerForm,
  triggerAttack,
  triggerDash,
  triggerHealPotion,
  triggerSkill1,
  triggerSkill2
} from '../../src/v2/domain/combatSim';
import { FORM_ORDER } from '../../src/v2/domain/forms';
import {
  applyStageClearToSave,
  createDefaultSaveV2,
  validateSaveV2
} from '../../src/v2/domain/saveV2';
import type { BossId, StageConfig, StageId } from '../../src/v2/domain/types';
import en from '../../src/v2/i18n/en.json';
import vi from '../../src/v2/i18n/vi.json';

const SPAWN_X = 0;
const SPAWN_Z = 2.2;
const PLAYER_RADIUS = 0.56;

const ALL_BOSS_STAGES: Array<{ stageId: StageId; bossId: BossId }> = [
  { stageId: '1-3', bossId: 'stag_lord' },
  { stageId: '2-3', bossId: 'spore_sovereign' },
  { stageId: '3-3', bossId: 'runic_colossus' },
  { stageId: '4-3', bossId: 'aetherion_reborn' }
];

function expectFinitePlayer(state: ReturnType<typeof createCombatState>): void {
  const p = state.player;
  const nums = [
    p.x,
    p.z,
    p.vx,
    p.vz,
    p.facingX,
    p.facingZ,
    p.hp,
    p.maxHp,
    p.atk,
    p.def,
    p.moveSpeed,
    p.potions,
    p.maxPotions,
    p.comboWindowTimer,
    p.attackCooldown,
    p.attackAnimTimer,
    p.dashTimer,
    p.dashCooldown,
    p.iframeTimer,
    p.skill1Cooldown,
    p.skill1AnimTimer,
    p.skill2Cooldown,
    p.skill2AnimTimer,
    p.formSwitchCooldown,
    p.wispCooldown,
    p.animTime
  ];
  for (const val of nums) {
    expect(Number.isFinite(val)).toBe(true);
  }
}

describe('QA V2 Edge Cases', () => {
  describe('1. Stage pillar geometry across all 12 stages', () => {
    const stages = rawStages as StageConfig[];

    it('keeps every pillar clear of player spawn (0, 2.2) and inside arenaRadius', () => {
      expect(stages).toHaveLength(12);
      expect(STAGES).toHaveLength(12);

      for (const stage of stages) {
        expect(stage.arenaRadius).toBeGreaterThan(0);
        const state = createCombatState(stage.id);
        expect(state.player.x).toBe(SPAWN_X);
        expect(state.player.z).toBe(SPAWN_Z);
        expect(state.player.radius).toBe(PLAYER_RADIUS);

        for (const pillar of stage.pillars) {
          expect(Number.isFinite(pillar.x)).toBe(true);
          expect(Number.isFinite(pillar.z)).toBe(true);
          expect(pillar.radius).toBeGreaterThan(0);

          // Not overlapping spawn (including player body radius)
          const distToSpawn = Math.hypot(pillar.x - SPAWN_X, pillar.z - SPAWN_Z);
          expect(distToSpawn).toBeGreaterThanOrEqual(pillar.radius + PLAYER_RADIUS);

          // Completely inside arena boundary
          const distFromOrigin = Math.hypot(pillar.x, pillar.z);
          expect(distFromOrigin + pillar.radius).toBeLessThanOrEqual(stage.arenaRadius);
        }
      }
    });

    it('has no duplicate pillar IDs or overlapping pillars inside any stage', () => {
      for (const stage of stages) {
        const ids = new Set<string>();
        for (const p of stage.pillars) {
          expect(ids.has(p.id)).toBe(false);
          ids.add(p.id);
        }
        for (let i = 0; i < stage.pillars.length; i += 1) {
          for (let j = i + 1; j < stage.pillars.length; j += 1) {
            const a = stage.pillars[i];
            const b = stage.pillars[j];
            expect(Math.hypot(b.x - a.x, b.z - a.z)).toBeGreaterThanOrEqual(a.radius + b.radius);
          }
        }
      }
    });

    it('resolves all stage/boss/form/upgrade i18n keys in both vi and en', () => {
      const viMap = vi as Record<string, string>;
      const enMap = en as Record<string, string>;
      const keys = new Set<string>();

      for (const stage of stages) {
        keys.add(stage.nameKey);
        keys.add(stage.chapterNameKey);
        if (stage.storyBannerKey) keys.add(stage.storyBannerKey);
      }
      for (const boss of Object.values(BOSS_DEFINITIONS)) {
        keys.add(boss.nameKey);
        keys.add(boss.titleKey);
      }
      for (const spec of Object.values(UPGRADE_SPECS)) {
        keys.add(spec.labelKey);
        keys.add(spec.descKey);
      }

      for (const key of keys) {
        expect(viMap[key]?.trim().length, `missing vi key: ${key}`).toBeGreaterThan(0);
        expect(enMap[key]?.trim().length, `missing en key: ${key}`).toBeGreaterThan(0);
      }
    });
  });

  describe('2. 3-step combo & Skill 1/2 with no enemies', () => {
    it.each(FORM_ORDER)('runs combo 1->2->3, Skill 1, and Skill 2 safely with zero enemies in %s form', (form) => {
      const state = createCombatState('1-1', form);
      state.enemies = [];
      state.waveSpawned = false; // isolate combat actions from auto-opening portal

      // Combo step 1
      expect(triggerAttack(state, 0, 0)).toBe(true);
      expect(state.player.comboStep).toBe(1);
      expectFinitePlayer(state);

      for (let i = 0; i < 6; i += 1) {
        stepCombat(state, { moveX: 0, moveZ: 0 }, 0.05);
      }
      // Combo step 2
      expect(triggerAttack(state, 1, 0)).toBe(true);
      expect(state.player.comboStep).toBe(2);
      expectFinitePlayer(state);

      for (let i = 0; i < 7; i += 1) {
        stepCombat(state, { moveX: 0, moveZ: 0 }, 0.05);
      }
      // Combo step 3
      expect(triggerAttack(state)).toBe(true);
      expect(state.player.comboStep).toBe(3);
      expectFinitePlayer(state);

      // Skill 1 and Skill 2 with no enemies
      expect(triggerSkill1(state, 0, 0)).toBe(true);
      expect(triggerSkill2(state)).toBe(true);
      expectFinitePlayer(state);

      // Step simulation forward to process slashes & projectiles (e.g., fox crescent)
      for (let i = 0; i < 30; i += 1) {
        stepCombat(state, { moveX: 0, moveZ: 0, aimX: 0, aimZ: 0 }, 0.05);
      }
      expectFinitePlayer(state);
      for (const pr of state.projectiles) {
        expect(Number.isFinite(pr.x)).toBe(true);
        expect(Number.isFinite(pr.z)).toBe(true);
        expect(Number.isFinite(pr.vx)).toBe(true);
        expect(Number.isFinite(pr.vz)).toBe(true);
      }
      for (const sl of state.slashes) {
        expect(Number.isFinite(sl.x)).toBe(true);
        expect(Number.isFinite(sl.z)).toBe(true);
        expect(Number.isFinite(sl.angle)).toBe(true);
        expect(Number.isFinite(sl.radius)).toBe(true);
      }
    });
  });

  describe('3. stepCombat rawDt clamping (extreme positive & negative)', () => {
    it('clamps rawDt = 10s safely without tunneling out of arena or producing NaN', () => {
      const state = createCombatState('1-1');
      triggerDash(state, 1, 0);
      const startTime = state.time;

      for (let i = 0; i < 200; i += 1) {
        stepCombat(state, { moveX: 1, moveZ: 1, aimX: 1, aimZ: -1 }, 10);
        expectFinitePlayer(state);
        expect(Number.isFinite(state.time)).toBe(true);

        const maxR = state.arenaRadius - state.player.radius + 1e-4;
        expect(Math.hypot(state.player.x, state.player.z)).toBeLessThanOrEqual(maxR);

        for (const p of state.pillars) {
          expect(Math.hypot(state.player.x - p.x, state.player.z - p.z)).toBeGreaterThanOrEqual(
            p.radius + state.player.radius - 1e-4
          );
        }
        for (const e of state.enemies) {
          expect(Number.isFinite(e.x)).toBe(true);
          expect(Number.isFinite(e.z)).toBe(true);
        }
      }

      // 200 steps clamped to 0.05s max each => exactly 10.0s elapsed
      expect(state.time - startTime).toBeCloseTo(200 * 0.05, 5);
    });

    it('clamps rawDt = -1s to 0 safely without rewinding time, moving player, or producing NaN', () => {
      const state = createCombatState('1-1');
      stepCombat(state, { moveX: 1, moveZ: 0 }, 0.05);
      const snapshot = {
        time: state.time,
        x: state.player.x,
        z: state.player.z,
        wispAngle: state.wispAngle
      };

      for (let i = 0; i < 50; i += 1) {
        stepCombat(state, { moveX: 1, moveZ: -1, aimX: -1, aimZ: 1 }, -1);
      }

      expectFinitePlayer(state);
      expect(state.time).toBe(snapshot.time);
      expect(state.wispAngle).toBe(snapshot.wispAngle);
      expect(state.player.x).toBe(snapshot.x);
      expect(state.player.z).toBe(snapshot.z);
      expect(Math.hypot(state.player.x, state.player.z)).toBeLessThanOrEqual(
        state.arenaRadius - state.player.radius + 1e-4
      );
    });

    it('handles negative rawDt while dashing and during hit-stop without negative timers', () => {
      const state = createCombatState('1-1');
      state.hitStopTimer = 0.05;
      stepCombat(state, { moveX: 1, moveZ: 0 }, -1);
      expect(state.hitStopTimer).toBe(0.05);

      state.hitStopTimer = 0;
      expect(triggerDash(state, 0, -1)).toBe(true);
      const dashTimerBefore = state.player.dashTimer;
      stepCombat(state, { moveX: 0, moveZ: -1 }, -1);
      expect(state.player.dashTimer).toBe(dashTimerBefore);
      expectFinitePlayer(state);
    });
  });

  describe('4. All 4 bosses: single Phase 2 transition, shield > 0, no resurrection', () => {
    it.each(ALL_BOSS_STAGES)(
      'boss $bossId (stage $stageId) transitions to Phase 2 exactly once with shield > 0',
      ({ stageId, bossId }) => {
        const state = createCombatState(stageId);
        const boss = state.enemies.find((e) => e.isBoss && e.bossId === bossId);
        expect(boss).toBeDefined();
        if (!boss) return;

        const def = BOSS_DEFINITIONS[bossId];
        expect(def.phase2Shield).toBeGreaterThan(0);
        expect(boss.phase).toBe(1);
        expect(boss.phaseTransitioned).toBe(false);
        expect(boss.shield).toBe(0);

        // Just above 50% HP => must stay Phase 1
        drainCombatEvents(state);
        const hpAboveHalf = Math.floor(boss.maxHp * 0.5) + 1;
        damageEnemy(state, boss, boss.maxHp - hpAboveHalf, 0, 1, 0);
        expect(boss.hp).toBe(hpAboveHalf);
        expect(boss.phase).toBe(1);
        expect(boss.phaseTransitioned).toBe(false);
        expect(drainCombatEvents(state).filter((ev) => ev.type === 'boss_phase2')).toHaveLength(0);

        // Drop to exact 50% HP => must transition once with shield > 0
        damageEnemy(state, boss, 1, 0, 1, 0);
        expect(boss.hp).toBe(Math.floor(boss.maxHp * 0.5));
        expect(boss.phase).toBe(2);
        expect(boss.phaseTransitioned).toBe(true);
        expect(boss.shield).toBe(def.phase2Shield);
        expect(boss.shield).toBeGreaterThan(0);
        expect(drainCombatEvents(state).filter((ev) => ev.type === 'boss_phase2')).toHaveLength(1);

        // Additional hits & direct checkBossPhaseTransition call must NOT re-trigger
        damageEnemy(state, boss, 40, 10, 1, 0);
        expect(checkBossPhaseTransition(boss)).toBe(false);
        expect(drainCombatEvents(state).filter((ev) => ev.type === 'boss_phase2')).toHaveLength(0);

        // Break shield and kill boss
        damageEnemy(state, boss, 10, boss.shield + 100, 1, 0);
        expect(boss.shield).toBe(0);
        damageEnemy(state, boss, boss.hp + 500, 0, 1, 0);
        expect(boss.hp).toBe(0);
        const dieEvents = drainCombatEvents(state).filter((ev) => ev.type === 'enemy_die');
        expect(dieEvents).toHaveLength(1);

        // Post-mortem hits must NOT resurrect HP, shield, or emit events
        damageEnemy(state, boss, 999, 999, 1, 0);
        expect(checkBossPhaseTransition(boss)).toBe(false);
        expect(boss.hp).toBe(0);
        expect(boss.shield).toBe(0);
        const afterEvents = drainCombatEvents(state);
        expect(afterEvents.filter((ev) => ev.type === 'boss_phase2')).toHaveLength(0);
        expect(afterEvents.filter((ev) => ev.type === 'enemy_die')).toHaveLength(0);

        // Stepping past hitStopTimer (0.06s after shield break) removes dead boss and it never respawns
        for (let i = 0; i < 4; i += 1) {
          stepCombat(state, { moveX: 0, moveZ: 0 }, 0.05);
        }
        expect(state.enemies.find((e) => e.id === boss.id)).toBeUndefined();
      }
    );

    it.each(ALL_BOSS_STAGES)(
      'one-shotting $bossId directly to 0 HP does not trigger Phase 2 resurrection or shield',
      ({ bossId }) => {
        const boss = createBossEntity(`b_${bossId}`, bossId, 0, -5);
        const state = createCombatState('1-1');
        state.enemies = [boss];
        drainCombatEvents(state);

        damageEnemy(state, boss, boss.maxHp + 1000, 0, 0, -1);
        expect(boss.hp).toBe(0);
        expect(boss.phaseTransitioned).toBe(false);
        expect(boss.shield).toBe(0);
        expect(checkBossPhaseTransition(boss)).toBe(false);

        const events = drainCombatEvents(state);
        expect(events.filter((ev) => ev.type === 'boss_phase2')).toHaveLength(0);
        expect(events.filter((ev) => ev.type === 'enemy_die')).toHaveLength(1);

        stepCombat(state, { moveX: 0, moveZ: 0 }, 0.05);
        expect(state.enemies.find((e) => e.id === boss.id)).toBeUndefined();
        expect(state.enemies.some((e) => e.isBoss)).toBe(false);
      }
    );
  });

  describe('5. triggerHealPotion edge cases', () => {
    it('refuses to heal when HP is full and does not consume a potion', () => {
      const state = createCombatState('1-1');
      const initialPotions = state.player.potions;
      expect(state.player.hp).toBe(state.player.maxHp);
      drainCombatEvents(state);

      expect(triggerHealPotion(state)).toBe(false);
      expect(state.player.potions).toBe(initialPotions);
      expect(state.player.hp).toBe(state.player.maxHp);
      expect(drainCombatEvents(state).filter((ev) => ev.type === 'player_heal')).toHaveLength(0);
    });

    it('never drops potions below 0 when spamming heal while injured', () => {
      const state = createCombatState('1-1');
      const totalPotions = state.player.potions;
      expect(totalPotions).toBeGreaterThan(0);

      for (let i = 0; i < totalPotions; i += 1) {
        state.player.hp = 1;
        expect(triggerHealPotion(state)).toBe(true);
        expect(state.player.potions).toBe(totalPotions - i - 1);
        expect(state.player.hp).toBeGreaterThan(1);
        expect(state.player.hp).toBeLessThanOrEqual(state.player.maxHp);
      }

      // Now at 0 potions — spam more calls while injured
      state.player.hp = 1;
      for (let i = 0; i < 5; i += 1) {
        expect(triggerHealPotion(state)).toBe(false);
        expect(state.player.potions).toBe(0);
        expect(state.player.hp).toBe(1);
      }
    });

    it('blocks healing during defeat and stage_clear phases', () => {
      const defeatState = createCombatState('1-1');
      defeatState.player.hp = 1;
      applyPlayerDamage(defeatState, 9999);
      expect(defeatState.phase).toBe('defeat');
      const potionsBefore = defeatState.player.potions;
      expect(triggerHealPotion(defeatState)).toBe(false);
      expect(defeatState.player.potions).toBe(potionsBefore);

      const clearState = createCombatState('1-1');
      clearState.player.hp = 1;
      clearState.phase = 'stage_clear';
      expect(triggerHealPotion(clearState)).toBe(false);
      expect(clearState.player.potions).toBe(clearState.player.maxPotions);
    });
  });

  describe('6. validateSaveV2 rejects malformed fields', () => {
    it('rejects fake stageId in lastStageId, clearedStages, and unlockedStages', () => {
      const base = createDefaultSaveV2();
      expect(validateSaveV2(base)).toBe(true);

      for (const fakeStage of ['9-9', '1-4', '0-1', '', 'boss-1', 123, null]) {
        expect(validateSaveV2({ ...base, lastStageId: fakeStage })).toBe(false);
        expect(validateSaveV2({ ...base, clearedStages: ['1-1', fakeStage] })).toBe(false);
        expect(validateSaveV2({ ...base, unlockedStages: ['1-1', fakeStage] })).toBe(false);
      }
    });

    it('rejects invalid preferredForm values', () => {
      const base = createDefaultSaveV2();
      for (const fakeForm of ['ori', 'dragon', 'shadow', 'MOONLIT', '', null, 1]) {
        expect(validateSaveV2({ ...base, preferredForm: fakeForm })).toBe(false);
      }
    });

    it('rejects negative and non-integer upgrade levels for every upgrade key', () => {
      const base = createDefaultSaveV2();
      for (const key of UPGRADE_ORDER) {
        for (const badLevel of [-1, -100, 0.5, 1.25, Number.NaN, Number.POSITIVE_INFINITY, '2', null]) {
          expect(
            validateSaveV2({
              ...base,
              upgrades: {
                ...createDefaultUpgrades(),
                [key]: badLevel
              }
            })
          ).toBe(false);
        }
      }

      // Also verify negative/float essences and totalKills are rejected
      expect(validateSaveV2({ ...base, essences: -1 })).toBe(false);
      expect(validateSaveV2({ ...base, essences: 12.5 })).toBe(false);
      expect(validateSaveV2({ ...base, totalKills: -5 })).toBe(false);
      expect(validateSaveV2({ ...base, totalKills: 3.1 })).toBe(false);
    });

    it('rejects invalid locale values', () => {
      const base = createDefaultSaveV2();
      for (const badLocale of ['ja', 'fr', 'VI', 'EN', 'vi-VN', '', null, 42]) {
        expect(validateSaveV2({ ...base, locale: badLocale })).toBe(false);
      }
    });

    it('accepts switching preferredForm across all valid forms and valid locales', () => {
      const base = createDefaultSaveV2();
      for (const form of FORM_ORDER) {
        expect(validateSaveV2({ ...base, preferredForm: form, locale: 'vi' })).toBe(true);
        expect(validateSaveV2({ ...base, preferredForm: form, locale: 'en' })).toBe(true);
      }
    });
  });

  describe('7. applyStageClearToSave deduplication & immutability', () => {
    it('does not duplicate entries in clearedStages or unlockedStages when clearing the same stage repeatedly', () => {
      const initial = createDefaultSaveV2();
      const after1 = applyStageClearToSave(initial, '1-1', 50, 5);
      const after2 = applyStageClearToSave(after1, '1-1', 50, 5);
      const after3 = applyStageClearToSave(after2, '1-1', 25, 2);

      // Original save untouched
      expect(initial.clearedStages).toEqual([]);
      expect(initial.unlockedStages).toEqual(['1-1']);
      expect(initial.essences).toBe(0);

      // No duplicates
      expect(after3.clearedStages).toEqual(['1-1']);
      expect(after3.clearedStages).toHaveLength(1);
      expect(after3.unlockedStages).toEqual(['1-1', '1-2']);
      expect(after3.unlockedStages).toHaveLength(2);
      expect(new Set(after3.clearedStages).size).toBe(after3.clearedStages.length);
      expect(new Set(after3.unlockedStages).size).toBe(after3.unlockedStages.length);

      // Rewards still accumulate properly
      expect(after3.essences).toBe(125);
      expect(after3.totalKills).toBe(12);
    });

    it('does not duplicate final stage 4-3 and clamps negative reward inputs to 0', () => {
      let save = createDefaultSaveV2();
      save = applyStageClearToSave(save, '4-3', 360, 4);
      save = applyStageClearToSave(save, '4-3', -100, -10);

      expect(save.victory).toBe(true);
      expect(save.lastStageId).toBe('4-3');
      expect(save.clearedStages).toEqual(['4-3']);
      expect(save.unlockedStages).toEqual(['1-1', '4-3']);
      expect(save.essences).toBe(360);
      expect(save.totalKills).toBe(4);
    });

    it('deduplicates pre-existing duplicate entries if passed in', () => {
      const save = createDefaultSaveV2();
      save.clearedStages = ['1-1', '1-1'];
      save.unlockedStages = ['1-1', '1-1', '1-2', '1-2'];

      const updated = applyStageClearToSave(save, '1-1', 10, 1);
      expect(updated.clearedStages).toEqual(['1-1']);
      expect(updated.unlockedStages).toEqual(['1-1', '1-2']);
    });
  });

  describe('8. Additional switchPlayerForm sanity on empty arena', () => {
    it('switches cleanly between all forms during gameplay without losing HP invariant', () => {
      const state = createCombatState('1-1', 'moonlit');
      state.enemies = [];
      state.player.hp = 1;
      for (const target of ['fox', 'knight', 'moonlit'] as const) {
        for (let i = 0; i < 10; i += 1) {
          stepCombat(state, { moveX: 0, moveZ: 0 }, 0.05);
        }
        expect(switchPlayerForm(state, target)).toBe(true);
        expect(state.player.hp).toBeGreaterThanOrEqual(1);
        expect(state.player.hp).toBeLessThanOrEqual(state.player.maxHp);
        expectFinitePlayer(state);
      }
    });
  });
});
