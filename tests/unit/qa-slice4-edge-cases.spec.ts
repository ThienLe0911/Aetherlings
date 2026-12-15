import { describe, expect, it } from 'vitest';
import { GameSessionController } from '../../src/app/gameSession';
import { MemorySaveStorage } from '../../src/app/saveStorage';
import { CollisionType } from '../../src/domain/types';

const IDLE_INPUT = {
  moveX: 0,
  moveY: 0,
  dash: false,
  jumpPressed: false,
  interactPressed: false,
  settingsPressed: false
} as const;

function createOverworldSession(): GameSessionController {
  const session = new GameSessionController('vi', new MemorySaveStorage());
  session.startNewJourney();
  session.tick(0.4);
  session.tick(0.4);
  return session;
}

describe('Independent QA Edge & Negative Cases — Slice 4 (AC-S4-01..AC-S4-05)', () => {
  it('TC-QA-S4-01 (AC-S4-02): supports all 3 starters (pyrokit, aquafin, verdapaw) and prevents duplicate +5 aether_orb when re-choosing or when flag_chosen_starter is already set', () => {
    const starters = ['pyrokit', 'aquafin', 'verdapaw'] as const;

    for (const starterId of starters) {
      const session = createOverworldSession();
      session.setStarterModalOpen(true);
      expect(session.isStarterModalOpen()).toBe(true);

      const ok = session.chooseStarter(starterId);
      expect(ok).toBe(true);
      expect(session.roster.party[0].speciesId).toBe(starterId);
      expect(session.roster.party[0].level).toBe(5);
      expect(session.roster.party[0].hp).toBe(session.roster.party[0].maxHp);
      expect(session.roster.exportDexIds().caughtIds).toContain(starterId);
      expect(session.sim.worldFlags.has('flag_chosen_starter')).toBe(true);
      expect(session.sim.inventory.aether_orb).toBe(5);
      expect(session.isStarterModalOpen()).toBe(false);

      // Re-choosing another starter when flag_chosen_starter is already set must NOT grant another +5 aether_orb
      const otherStarter = starterId === 'pyrokit' ? 'aquafin' : 'pyrokit';
      expect(session.chooseStarter(otherStarter)).toBe(true);
      expect(session.sim.inventory.aether_orb).toBe(5);
      expect(session.sim.worldFlags.has('flag_chosen_starter')).toBe(true);
    }

    // Pre-existing flag_chosen_starter with custom orb count must not add +5
    const preFlagged = createOverworldSession();
    preFlagged.sim.worldFlags.add('flag_chosen_starter');
    preFlagged.sim.inventory.aether_orb = 2;
    expect(preFlagged.chooseStarter('verdapaw')).toBe(true);
    expect(preFlagged.roster.party[0].speciesId).toBe('verdapaw');
    expect(preFlagged.sim.inventory.aether_orb).toBe(2);

    // Invalid speciesId must return false and not set flag or grant orbs
    const invalidSession = createOverworldSession();
    expect(invalidSession.chooseStarter('invalid_starter' as 'pyrokit')).toBe(false);
    expect(invalidSession.sim.worldFlags.has('flag_chosen_starter')).toBe(false);
    expect(invalidSession.sim.inventory.aether_orb).toBeUndefined();
  });

  it('TC-QA-S4-02 (AC-S4-04): defeating npc_leader_sylva once grants rewards/flag and subsequent interactions open defeatedDialogueKeys instead of re-starting trainer battle', () => {
    const session = createOverworldSession();
    session.chooseStarter('pyrokit');
    const coinsBefore = session.sim.coins;

    session.switchToMap('sylvan_shrine', 16, 10, 'right');

    // 1st interaction starts Trainer battle with Sylva
    const firstEvents = session.tick(1 / 60, { ...IDLE_INPUT, interactPressed: true });
    expect(firstEvents.some((e) => e.type === 'trainer_battle_requested' && e.npc.id === 'npc_leader_sylva')).toBe(true);
    expect(session.getScreen()).toBe('battle');
    expect(session.battle).not.toBeNull();
    expect(session.battle!.isTrainerBattle).toBe(true);

    const defeatedEnemies: string[] = [];
    for (let i = 0; i < 3; i++) {
      defeatedEnemies.push(session.battle!.enemy.speciesId);
      session.battle!.enemy.hp = 1;
      session.battle!.chooseMove(0);
      session.triggerBattleTiming();
    }
    expect(defeatedEnemies).toEqual(['briarhare', 'sporecap', 'florapanther']);
    expect(session.battle!.phase).toBe('victory');
    session.finishBattle();

    expect(session.getScreen()).toBe('overworld');
    expect(session.defeatedTrainers.has('npc_leader_sylva')).toBe(true);
    expect(session.sim.defeatedTrainers.has('npc_leader_sylva')).toBe(true);
    expect(session.sim.coins).toBe(coinsBefore + 450);
    expect(session.sim.worldFlags.has('flag_badge_forest')).toBe(true);
    expect(session.sim.inventory.sylvan_seal).toBe(1);
    expect(session.shrineSeals.has('sylvan_seal')).toBe(true);

    // 2nd interaction with Sylva MUST NOT open battle; must open celebratory defeatedDialogueKeys
    const secondEvents = session.tick(1 / 60, { ...IDLE_INPUT, interactPressed: true });
    expect(secondEvents.some((e) => e.type === 'trainer_battle_requested')).toBe(false);
    expect(secondEvents.some((e) => e.type === 'dialogue_opened')).toBe(true);
    expect(session.getScreen()).toBe('overworld');
    expect(session.battle).toBeNull();
    expect(session.sim.dialogue.isOpen()).toBe(true);
    expect(session.sim.dialogue.getCurrentLineKey()).toBe('npc.sylva.after_win');

    // Verify persistence across export/import SaveDataV1
    const restored = new GameSessionController('vi', new MemorySaveStorage());
    expect(restored.importSaveJson(session.exportSaveJson()).ok).toBe(true);
    const postLoadEvents = restored.tick(1 / 60, { ...IDLE_INPUT, interactPressed: true });
    expect(postLoadEvents.some((e) => e.type === 'trainer_battle_requested')).toBe(false);
    expect(restored.sim.dialogue.getCurrentLineKey()).toBe('npc.sylva.after_win');
  });

  it('TC-QA-S4-03 (AC-S4-01, BR-05): defeat_safe_retreat after resting at traveler_campfire returns player from glowshroom_woods to traveler_campfire with 100% HP/STA & preserved coins/items', () => {
    const session = createOverworldSession();
    session.chooseStarter('aquafin');

    // Add 2nd party creature and set non-default coins/inventory
    const secondMember = session.roster.createWild('mossbun', 5);
    session.roster.addCapturedCreature(secondMember);
    session.sim.coins = 345;
    session.sim.inventory.dew_potion = 3;

    // Rest at Traveler Campfire (campfire_haven_01 is at (12, 10))
    session.switchToMap('traveler_campfire', 12, 11, 'up');
    const restEvents = session.tick(1 / 60, { ...IDLE_INPUT, interactPressed: true });
    expect(restEvents.some((e) => e.type === 'haven_rested' && e.mapId === 'traveler_campfire')).toBe(true);
    expect(session.lastHavenRespawn).toEqual({ mapId: 'traveler_campfire', x: 12, y: 11 });

    // Travel to Glowshroom Woods and engage a trainer battle (npc_ranger_tram at (11, 9))
    session.switchToMap('glowshroom_woods', 10, 9, 'right');
    const battleEvents = session.tick(1 / 60, { ...IDLE_INPUT, interactPressed: true });
    expect(battleEvents.some((e) => e.type === 'trainer_battle_requested' && e.npc.id === 'npc_ranger_tram')).toBe(true);
    expect(session.getScreen()).toBe('battle');

    // Faint 1st creature, put 2nd creature at 1 HP / 0 STA / burn status, then let enemy knock it out
    session.roster.party[0].hp = 0;
    session.roster.party[0].stamina = 0;
    session.roster.party[0].status = 'paralysis';
    session.roster.party[1].hp = 1;
    session.roster.party[1].stamina = 0;
    session.roster.party[1].status = 'burn';

    expect(session.switchBattleCreature(1)).toBe(true);
    // switchBattleCreature triggers enemy_guard_timing -> time out guard so enemy defeats party[1]
    session.battle!.update(2500);
    expect(session.battle!.phase).toBe('defeat_safe_retreat');

    session.finishBattle();

    const ts = session.sim.map.tileSize;
    expect(session.getScreen()).toBe('overworld');
    expect(session.battle).toBeNull();
    expect(session.sim.map.id).toBe('traveler_campfire');
    expect(Math.floor(session.sim.player.x / ts)).toBe(12);
    expect(Math.floor(session.sim.player.y / ts)).toBe(11);

    // 100% HP/STA & status cleared for all party members
    for (const member of session.roster.party) {
      expect(member.hp).toBe(member.maxHp);
      expect(member.stamina).toBe(member.maxStamina);
      expect(member.status).toBe('none');
    }

    // Coins, inventory & trainer unbeaten state preserved
    expect(session.sim.coins).toBe(345);
    expect(session.sim.inventory.dew_potion).toBe(3);
    expect(session.sim.inventory.aether_orb).toBe(5);
    expect(session.defeatedTrainers.has('npc_ranger_tram')).toBe(false);
  });

  it('TC-QA-S4-04 (AC-S4-01, AC-S4-03): floor_switch does not re-trigger on 2nd step and all 5 Act 1 portals traverse cleanly in both directions', () => {
    const session = createOverworldSession();
    session.chooseStarter('verdapaw');

    // 1. Floor switch idempotency in glowshroom_woods
    session.switchToMap('glowshroom_woods', 15, 7, 'up');
    const bridgeCoords = [
      [18, 10],
      [19, 10],
      [18, 11],
      [19, 11]
    ] as const;

    for (const [bx, by] of bridgeCoords) {
      expect(session.sim.map.layers.collision[by * session.sim.map.width + bx]).toBe(CollisionType.WATER);
    }

    const firstStep = session.tick(1 / 60, IDLE_INPUT);
    expect(firstStep.filter((e) => e.type === 'floor_switch_activated')).toHaveLength(1);
    expect(session.sim.worldFlags.has('flag_glowwood_bridge_a_open')).toBe(true);
    for (const [bx, by] of bridgeCoords) {
      expect(session.sim.map.layers.collision[by * session.sim.map.width + bx]).toBe(
        CollisionType.WALKABLE
      );
    }

    // Close switch dialogue, step off (15, 8), then step back onto (15, 7)
    while (session.sim.dialogue.isOpen()) {
      session.tick(1 / 60, { ...IDLE_INPUT, interactPressed: true });
    }
    const ts = session.sim.map.tileSize;
    session.sim.setPlayerPositionPx(15 * ts + 8, 8 * ts + 8, 'up');
    const secondStep = session.tick(0.25, { ...IDLE_INPUT, moveY: -1 });
    expect(Math.floor(session.sim.player.y / ts)).toBe(7);
    expect(secondStep.some((e) => e.type === 'floor_switch_activated')).toBe(false);
    expect(session.sim.dialogue.isOpen()).toBe(false);

    // 2. Two-way portal traversal across all 5 Act 1 maps
    const stepThroughPortal = (
      fromMap: string,
      startTileX: number,
      startTileY: number,
      moveX: number,
      expectedMap: string,
      expectedX: number,
      expectedY: number
    ) => {
      expect(session.sim.map.id).toBe(fromMap);
      session.sim.setPlayerPositionPx(startTileX * ts + 8, startTileY * ts + 8, moveX > 0 ? 'right' : 'left');
      const evs = session.tick(1 / 60, { ...IDLE_INPUT, moveX });
      expect(evs.some((e) => e.type === 'portal_triggered')).toBe(true);
      // Complete 420ms slide_fade transition
      session.tick(0.25, IDLE_INPUT);
      session.tick(0.25, IDLE_INPUT);
      expect(session.sim.map.id).toBe(expectedMap);
      expect(Math.floor(session.sim.player.x / ts)).toBe(expectedX);
      expect(Math.floor(session.sim.player.y / ts)).toBe(expectedY);

      // Standing idle on arrival tile must not re-trigger return portal
      const afterIdle = session.tick(1 / 60, IDLE_INPUT);
      expect(afterIdle.some((e) => e.type === 'portal_triggered')).toBe(false);
      expect(session.sim.map.id).toBe(expectedMap);
    };

    session.switchToMap('starter_village', 38, 14, 'right');
    // Forward: starter_village -> emerald_meadow -> traveler_campfire -> glowshroom_woods -> sylvan_shrine
    stepThroughPortal('starter_village', 39, 14, 1, 'emerald_meadow', 2, 14);
    stepThroughPortal('emerald_meadow', 34, 12, 1, 'traveler_campfire', 2, 11);
    stepThroughPortal('traveler_campfire', 22, 11, 1, 'glowshroom_woods', 2, 10);
    stepThroughPortal('glowshroom_woods', 34, 11, 1, 'sylvan_shrine', 2, 10);

    // Backward: sylvan_shrine -> glowshroom_woods -> traveler_campfire -> emerald_meadow -> starter_village
    stepThroughPortal('sylvan_shrine', 1, 10, -1, 'glowshroom_woods', 32, 11);
    stepThroughPortal('glowshroom_woods', 1, 10, -1, 'traveler_campfire', 20, 11);
    stepThroughPortal('traveler_campfire', 1, 11, -1, 'emerald_meadow', 32, 12);
    stepThroughPortal('emerald_meadow', 1, 14, -1, 'starter_village', 37, 14);
  });

  it('TC-QA-S4-05 (AC-S4-02): locks Overworld movement, jump & interactions when isStarterModalOpen() is true and guards screen state', () => {
    // Guard: cannot open Starter Modal on title screen
    const titleSession = new GameSessionController('vi', new MemorySaveStorage());
    titleSession.setStarterModalOpen(true);
    expect(titleSession.isStarterModalOpen()).toBe(false);

    const session = createOverworldSession();
    const ts = session.sim.map.tileSize;
    session.sim.setPlayerPositionPx(26 * ts + 8, 12 * ts + 8, 'up');
    const startX = session.sim.player.x;
    const startY = session.sim.player.y;
    const startZ = session.sim.player.z;

    session.setStarterModalOpen(true);
    expect(session.isStarterModalOpen()).toBe(true);

    const lockedEvents = session.tick(0.25, {
      moveX: 1,
      moveY: 1,
      dash: true,
      jumpPressed: true,
      interactPressed: true,
      settingsPressed: false
    });
    expect(lockedEvents).toEqual([]);
    expect(session.sim.player.x).toBe(startX);
    expect(session.sim.player.y).toBe(startY);
    expect(session.sim.player.z).toBe(startZ);
    expect(session.sim.player.facing).toBe('up');
    expect(session.sim.player.isMoving).toBe(false);
    expect(session.sim.player.isDashing).toBe(false);
    expect(session.sim.dialogue.isOpen()).toBe(false);

    // Escape / settingsPressed closes Starter Modal and unlocks movement
    session.tick(1 / 60, { ...IDLE_INPUT, settingsPressed: true });
    expect(session.isStarterModalOpen()).toBe(false);
    session.tick(0.25, { ...IDLE_INPUT, moveY: 1 });
    expect(session.sim.player.y).toBeGreaterThan(startY);
  });

  it('TC-QA-S4-06 (AC-S4-02, FR-S4-04): talking to Professor Linh (npc_prof_linh, starterCeremony: true) before choosing starter opens StarterCeremonyModal', () => {
    const session = createOverworldSession();
    const ts = session.sim.map.tileSize;
    // npc_prof_linh is at (19, 10) facing down; stand directly in front at (19, 11) facing up
    session.sim.setPlayerPositionPx(19 * ts + 8, 11 * ts + 8, 'up');

    let ceremonyTriggered = false;
    for (let i = 0; i < 6; i++) {
      const evs = session.tick(1 / 60, { ...IDLE_INPUT, interactPressed: true });
      if (evs.some((e) => e.type === 'starter_ceremony_requested') || session.isStarterModalOpen()) {
        ceremonyTriggered = true;
        break;
      }
    }

    expect(ceremonyTriggered).toBe(true);
    expect(session.isStarterModalOpen()).toBe(true);
  });
});
