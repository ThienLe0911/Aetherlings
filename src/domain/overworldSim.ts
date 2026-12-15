import { moveWithCornerSlide, nudgeToNearestSafeGround } from './collision';
import { DialogueController } from './dialogueController';
import {
  canUseFieldSkillOnObstacle,
  ELEMENT_FIELD_SKILL_MAP,
  getMissingElementHintKey,
  resolveObstacleRequiredElement
} from './fieldSkills';
import {
  CollisionType,
  type Direction,
  type ElementType,
  type FieldObstacleKind,
  type MapConfig,
  type MapInteractiveObject,
  type MapNpcConfig,
  type MapObjectReward,
  type MapPortal,
  type MapUnlockTile,
  type RoamingCreatureRuntime
} from './types';

export interface SimInputFrame {
  moveX: number;
  moveY: number;
  dash: boolean;
  jumpPressed: boolean;
  interactPressed: boolean;
  fieldSkillPressed?: boolean;
}

export type SimEvent =
  | { type: 'jump_started' }
  | { type: 'landed' }
  | { type: 'dash_dust'; x: number; y: number }
  | { type: 'qblock_opened'; uid: string; x: number; y: number; reward: MapObjectReward }
  | { type: 'qblock_empty'; uid: string; x: number; y: number }
  | { type: 'dialogue_opened'; speakerKey: string | null }
  | { type: 'portal_blocked'; portalId: string }
  | { type: 'portal_triggered'; portal: MapPortal }
  | { type: 'floor_switch_activated'; uid: string; flag?: string; unlockTiles: MapUnlockTile[] }
  | { type: 'trainer_battle_requested'; npc: MapNpcConfig }
  | { type: 'starter_ceremony_requested' }
  | { type: 'wild_encounter'; speciesId: string; level: number }
  | { type: 'haven_rested'; uid: string; mapId: string; x: number; y: number }
  | { type: 'shop_opened'; npcId: string; shopId: string }
  | {
      type: 'side_quest_completed';
      questId: string;
      npcId: string;
      setsFlag: string;
      silentToast?: boolean;
      rewardsItemId?: string;
      rewardQty?: number;
      rewardCoins?: number;
    }
  | {
      type: 'astral_monument_inspected';
      uid: string;
      shardId?: string;
      setsFlag?: string;
      setsExpansionHook?: 'northernAstralGateInspected';
    }
  | {
      type: 'field_skill_used';
      uid: string;
      element: ElementType;
      obstacleKind?: FieldObstacleKind;
      reward?: MapObjectReward;
    }
  | {
      type: 'field_skill_missing_element';
      uid: string;
      requiredElement: ElementType;
    }
  | {
      type: 'roaming_creature_interacted';
      creature: RoamingCreatureRuntime;
    }
  | {
      type: 'roaming_corrupted_encounter';
      creature: RoamingCreatureRuntime;
    }
  | { type: 'garden_board_opened'; uid: string }
  | { type: 'cooking_fire_opened'; uid: string }
  | { type: 'waystone_interacted'; uid: string }
  | { type: 'memory_echo_interacted'; uid: string; memoryId: string };

export interface InteractiveObjectRuntime {
  config: MapInteractiveObject;
  opened: boolean;
  bounceOffsetZ: number;
  bounceVelocity: number;
}

const WALK_SPEED_PX = 74;
const DASH_MULTIPLIER = 1.55;
const JUMP_INITIAL_VZ = 108;
const GRAVITY_Z = 440;

export class OverworldSimulation {
  map: MapConfig;
  objects: InteractiveObjectRuntime[];
  readonly dialogue = new DialogueController();
  readonly worldFlags = new Set<string>();
  readonly defeatedTrainers = new Set<string>();
  readonly globalOpenedObjects = new Set<string>();
  readonly inventory: Record<string, number> = {};
  coins = 0;

  readonly player: {
    x: number;
    y: number;
    z: number;
    vz: number;
    facing: Direction;
    isMoving: boolean;
    isDashing: boolean;
    walkAnimTimer: number;
  };

  private dustTimer = 0;
  private jumpStrikeConsumed = false;
  private grassDistanceAccum = 0;
  private encounterCooldown = 0;
  private pendingStarterOnDialogueClose = false;
  private starterOfferedOnce = false;
  private dexCount = 1;
  private readonly partyElements = new Set<ElementType>();
  private roamingActive = false;
  private roamingCreatures: readonly RoamingCreatureRuntime[] = [];

  setDexCount(count: number): void {
    this.dexCount = Math.max(0, Math.floor(count));
  }

  setPartyElements(elements: Iterable<ElementType>): void {
    this.partyElements.clear();
    for (const el of elements) {
      this.partyElements.add(el);
    }
  }

  setRoamingActive(active: boolean): void {
    this.roamingActive = active;
  }

  setRoamingCreatures(creatures: readonly RoamingCreatureRuntime[]): void {
    this.roamingCreatures = creatures;
    this.roamingActive = creatures.length > 0;
  }

  constructor(map: MapConfig, mapObjects: MapInteractiveObject[]) {
    this.map = map;
    this.objects = mapObjects
      .filter((o) => o.mapId === map.id)
      .map((o) => ({
        config: o,
        opened: false,
        bounceOffsetZ: 0,
        bounceVelocity: 0
      }));

    for (const obj of this.objects) {
      if (obj.config.type === 'field_obstacle' && !obj.opened) {
        const idx = obj.config.y * this.map.width + obj.config.x;
        if (idx >= 0 && idx < this.map.layers.collision.length) {
          this.map.layers.collision[idx] = CollisionType.SOLID;
        }
      }
    }

    const ts = map.tileSize;
    this.player = {
      x: map.spawn.x * ts + ts * 0.5,
      y: map.spawn.y * ts + ts * 0.5,
      z: 0,
      vz: 0,
      facing: map.spawn.facing,
      isMoving: false,
      isDashing: false,
      walkAnimTimer: 0
    };
  }

  setPlayerPositionPx(x: number, y: number, facing?: Direction): void {
    this.player.x = x;
    this.player.y = y;
    this.player.z = 0;
    this.player.vz = 0;
    this.jumpStrikeConsumed = false;
    if (facing) this.player.facing = facing;
  }

  loadMap(
    map: MapConfig,
    allMapObjects: readonly MapInteractiveObject[],
    spawnTileX?: number,
    spawnTileY?: number,
    facing?: Direction
  ): void {
    this.dialogue.close();
    this.map = map;
    this.objects = allMapObjects
      .filter((o) => o.mapId === map.id)
      .map((o) => {
        const allReq = o.unlockWhenAllFlags
          ? o.unlockWhenAllFlags.every((f) => this.worldFlags.has(f))
          : false;
        const isOpened =
          this.globalOpenedObjects.has(o.uid) ||
          allReq ||
          (o.setsWorldFlag && !o.unlockWhenAllFlags ? this.worldFlags.has(o.setsWorldFlag) : false);
        if (isOpened && o.setsWorldFlag) {
          this.worldFlags.add(o.setsWorldFlag);
        }
        return {
          config: o,
          opened: isOpened,
          bounceOffsetZ: 0,
          bounceVelocity: 0
        };
      });

    for (const obj of this.objects) {
      if (
        (obj.config.type === 'floor_switch' ||
          obj.config.type === 'puzzle_gate' ||
          obj.config.type === 'field_obstacle') &&
        obj.opened &&
        obj.config.unlockTiles
      ) {
        this.applyUnlockTiles(obj.config.unlockTiles);
      } else if (obj.config.type === 'field_obstacle' && !obj.opened) {
        const idx = obj.config.y * this.map.width + obj.config.x;
        if (idx >= 0 && idx < this.map.layers.collision.length) {
          this.map.layers.collision[idx] = CollisionType.SOLID;
        }
      }
    }

    const ts = map.tileSize;
    const tx = spawnTileX ?? map.spawn.x;
    const ty = spawnTileY ?? map.spawn.y;
    this.setPlayerPositionPx(tx * ts + ts * 0.5, ty * ts + ts * 0.5, facing ?? map.spawn.facing);
    this.player.isMoving = false;
    this.player.isDashing = false;
    this.grassDistanceAccum = 0;
    this.encounterCooldown = 0.7;
  }

  private applyUnlockTiles(tiles: readonly MapUnlockTile[]): void {
    for (const t of tiles) {
      if (t.x < 0 || t.y < 0 || t.x >= this.map.width || t.y >= this.map.height) continue;
      const idx = t.y * this.map.width + t.x;
      this.map.layers.ground[idx] = t.newGroundTile;
      this.map.layers.collision[idx] = t.newCollision;
    }
  }

  getShadowScale(): number {
    return Math.max(0.45, 1 - this.player.z / 26);
  }

  getNearbyInteractableHint(): boolean {
    if (this.dialogue.isOpen()) return false;
    if (this.findFacingTarget() !== null) return true;
    if (this.findNearbyGentleCreature() !== null) return true;
    const ts = this.map.tileSize;
    return this.objects.some(
      (obj) =>
        obj.config.type === 'field_obstacle' &&
        !obj.opened &&
        Math.hypot(this.player.x - (obj.config.x * ts + ts * 0.5), this.player.y - (obj.config.y * ts + ts * 0.5)) <= 22
    );
  }

  step(dtSeconds: number, input: SimInputFrame): SimEvent[] {
    const events: SimEvent[] = [];
    this.encounterCooldown = Math.max(0, this.encounterCooldown - dtSeconds);

    // Update bouncing '?' blocks smoothly regardless of dialogue lock
    for (const obj of this.objects) {
      if (obj.bounceOffsetZ > 0 || obj.bounceVelocity !== 0) {
        obj.bounceOffsetZ += obj.bounceVelocity * dtSeconds;
        obj.bounceVelocity -= 240 * dtSeconds;
        if (obj.bounceOffsetZ <= 0) {
          obj.bounceOffsetZ = 0;
          obj.bounceVelocity = 0;
        }
      }
    }

    // Lock movement while dialogue is open; allow advancing/closing dialogue via interact or jump
    if (this.dialogue.isOpen()) {
      this.player.isMoving = false;
      this.player.isDashing = false;
      if (input.interactPressed || input.jumpPressed) {
        this.dialogue.confirmOrAdvance();
        if (!this.dialogue.isOpen() && this.pendingStarterOnDialogueClose) {
          this.pendingStarterOnDialogueClose = false;
          this.starterOfferedOnce = true;
          events.push({ type: 'starter_ceremony_requested' });
        }
      }
      return events;
    }

    // 0. Check Field Skill key (F) or Interact before unopened field_obstacle
    if (input.fieldSkillPressed) {
      const triggered = this.tryUseFieldSkill(events);
      if (triggered) {
        this.player.isMoving = false;
        this.player.isDashing = false;
        return events;
      }
    }

    // 1. Trigger NPC / Signpost / Bench / Campfire / Shop / Trainer / Field Obstacle / Gentle Roaming interaction
    if (input.interactPressed || (input.jumpPressed && this.player.z === 0)) {
      if (input.interactPressed && this.tryUseFieldSkill(events)) {
        this.player.isMoving = false;
        this.player.isDashing = false;
        return events;
      }
      const target = this.findFacingTarget(!input.interactPressed);
      if (!target && input.interactPressed) {
        const gentleTarget = this.findNearbyGentleCreature();
        if (gentleTarget) {
          this.player.isMoving = false;
          this.player.isDashing = false;
          events.push({ type: 'roaming_creature_interacted', creature: gentleTarget });
          return events;
        }
      }
      if (target) {
        this.player.isMoving = false;
        this.player.isDashing = false;
        if (target.shopId && target.npcId) {
          events.push({ type: 'shop_opened', npcId: target.npcId, shopId: target.shopId });
          return events;
        }
        if (target.gardenBoardUid) {
          events.push({ type: 'garden_board_opened', uid: target.gardenBoardUid });
          return events;
        }
        if (target.cookingFireUid) {
          events.push({ type: 'cooking_fire_opened', uid: target.cookingFireUid });
          return events;
        }
        if (target.waystoneUid) {
          events.push({ type: 'waystone_interacted', uid: target.waystoneUid });
          return events;
        }
        if (target.memoryEcho) {
          events.push({
            type: 'memory_echo_interacted',
            uid: target.memoryEcho.uid,
            memoryId: target.memoryEcho.memoryId
          });
          this.dialogue.open(null, target.dialogueKeys);
          events.push({ type: 'dialogue_opened', speakerKey: null });
          return events;
        }
        if (target.trainerNpc) {
          events.push({ type: 'trainer_battle_requested', npc: target.trainerNpc });
          return events;
        }
        if (target.summonWild) {
          if (target.summonWild.setsFlag) {
            this.worldFlags.add(target.summonWild.setsFlag);
          }
          events.push({
            type: 'wild_encounter',
            speciesId: target.summonWild.speciesId,
            level: target.summonWild.level
          });
          return events;
        }
        if (target.astralMonument) {
          if (target.astralMonument.setsFlag) {
            this.worldFlags.add(target.astralMonument.setsFlag);
          }
          events.push({
            type: 'astral_monument_inspected',
            uid: target.astralMonument.uid,
            shardId: target.astralMonument.shardId,
            setsFlag: target.astralMonument.setsFlag,
            setsExpansionHook: target.astralMonument.setsExpansionHook
          });
        }
        if (target.starterCeremony && target.dialogueKeys.length === 0) {
          events.push({ type: 'starter_ceremony_requested' });
          return events;
        }
        if (target.starterCeremony) {
          this.pendingStarterOnDialogueClose = true;
        }
        if (target.sideQuestNpc?.sideQuestConfig) {
          const sq = target.sideQuestNpc.sideQuestConfig;
          if (sq.consumeItem && sq.requiresItemId) {
            const left = (this.inventory[sq.requiresItemId] ?? 0) - 1;
            if (left <= 0) {
              delete this.inventory[sq.requiresItemId];
            } else {
              this.inventory[sq.requiresItemId] = left;
            }
          }
          if (sq.rewardsItemId) {
            const qty = sq.rewardQty ?? 1;
            this.inventory[sq.rewardsItemId] = (this.inventory[sq.rewardsItemId] ?? 0) + qty;
          }
          if (sq.rewardCoins && sq.rewardCoins > 0) {
            this.coins += sq.rewardCoins;
          }
          this.worldFlags.add(sq.setsFlag);
          events.push({
            type: 'side_quest_completed',
            questId: sq.questId,
            npcId: target.sideQuestNpc.id,
            setsFlag: sq.setsFlag,
            silentToast: sq.silentToast,
            rewardsItemId: sq.rewardsItemId,
            rewardQty: sq.rewardQty,
            rewardCoins: sq.rewardCoins
          });
        }
        this.dialogue.open(target.speakerKey, target.dialogueKeys);
        events.push({ type: 'dialogue_opened', speakerKey: target.speakerKey });
        if (target.havenUid) {
          const ts = this.map.tileSize;
          events.push({
            type: 'haven_rested',
            uid: target.havenUid,
            mapId: this.map.id,
            x: Math.floor(this.player.x / ts),
            y: Math.floor(this.player.y / ts)
          });
        }
        return events;
      }
    }

    // 2. Z-axis Jump initiation (no double jump: only when z === 0)
    if (input.jumpPressed && this.player.z === 0) {
      this.player.vz = JUMP_INITIAL_VZ;
      this.jumpStrikeConsumed = false;
      events.push({ type: 'jump_started' });
    }

    // 3. Z-axis Jump integration & Mystery '?' Block strike check
    if (this.player.z > 0 || this.player.vz > 0) {
      this.player.z += this.player.vz * dtSeconds;
      this.player.vz -= GRAVITY_Z * dtSeconds;

      // Check upward/apex hit against Mystery Blocks
      if (!this.jumpStrikeConsumed && this.player.z >= 5.5 && this.player.vz >= -25) {
        this.tryStrikeMysteryBlock(events);
      }

      if (this.player.z <= 0) {
        this.player.z = 0;
        this.player.vz = 0;
        this.jumpStrikeConsumed = false;
        const safePos = nudgeToNearestSafeGround(this.map, this.player.x, this.player.y);
        this.player.x = safePos.x;
        this.player.y = safePos.y;
        events.push({ type: 'landed' });
      }
    }

    // 4. Normalized 2D Movement + Dash + Corner Slide
    let mx = input.moveX;
    let my = input.moveY;
    const len = Math.hypot(mx, my);
    if (len > 0.001) {
      mx /= len;
      my /= len;

      if (Math.abs(mx) >= Math.abs(my)) {
        this.player.facing = mx > 0 ? 'right' : 'left';
      } else {
        this.player.facing = my > 0 ? 'down' : 'up';
      }

      const dashing = input.dash;
      const speed = WALK_SPEED_PX * (dashing ? DASH_MULTIPLIER : 1);
      const moved = moveWithCornerSlide(
        this.map,
        this.player.x,
        this.player.y,
        this.player.z,
        mx * speed * dtSeconds,
        my * speed * dtSeconds
      );

      const distMoved = Math.hypot(moved.x - this.player.x, moved.y - this.player.y);
      this.player.x = moved.x;
      this.player.y = moved.y;
      this.player.isMoving = distMoved > 0.01;
      this.player.isDashing = dashing && this.player.isMoving;

      if (this.player.isMoving) {
        this.player.walkAnimTimer += dtSeconds;
        this.checkTallGrassEncounter(distMoved, events);
      }

      if (this.player.isDashing && this.player.z === 0) {
        this.dustTimer += dtSeconds;
        if (this.dustTimer >= 0.09) {
          this.dustTimer = 0;
          events.push({ type: 'dash_dust', x: this.player.x, y: this.player.y });
        }
      }
    } else {
      this.player.isMoving = false;
      this.player.isDashing = false;
    }

    // 5. Check Floor Switches, Corrupted Roaming Contact & Map Portals (BR-S1-03)
    this.checkFloorSwitches(events);
    this.checkCorruptedRoamingContact(events);
    this.checkPortals(events);

    return events;
  }

  private tryUseFieldSkill(events: SimEvent[]): boolean {
    const ts = this.map.tileSize;
    const reach = 16;
    const fx =
      this.player.x +
      (this.player.facing === 'right' ? reach : this.player.facing === 'left' ? -reach : 0);
    const fy =
      this.player.y +
      (this.player.facing === 'down' ? reach : this.player.facing === 'up' ? -reach : 0);

    for (const obj of this.objects) {
      if (obj.config.type !== 'field_obstacle' || obj.opened) continue;
      const ox = obj.config.x * ts + ts * 0.5;
      const oy = obj.config.y * ts + ts * 0.5;
      const inFront = Math.hypot(fx - ox, fy - oy) <= 14;
      const nearby = Math.hypot(this.player.x - ox, this.player.y - oy) <= 22;
      if (!inFront && !nearby) continue;

      const req = resolveObstacleRequiredElement(obj.config);
      if (!canUseFieldSkillOnObstacle(this.partyElements, obj.config)) {
        const hintKey = getMissingElementHintKey(req);
        this.dialogue.open(null, [hintKey]);
        events.push({
          type: 'field_skill_missing_element',
          uid: obj.config.uid,
          requiredElement: req
        });
        return true;
      }

      obj.opened = true;
      this.globalOpenedObjects.add(obj.config.uid);
      if (obj.config.setsWorldFlag) {
        this.worldFlags.add(obj.config.setsWorldFlag);
      }
      if (obj.config.unlockTiles && obj.config.unlockTiles.length > 0) {
        this.applyUnlockTiles(obj.config.unlockTiles);
      }
      if (obj.config.reward) {
        this.coins += obj.config.reward.coins;
        this.inventory[obj.config.reward.itemId] =
          (this.inventory[obj.config.reward.itemId] ?? 0) + obj.config.reward.quantity;
      }
      const successKey =
        obj.config.dialogueKeys?.[0] ?? ELEMENT_FIELD_SKILL_MAP[req].successDialogueKey;
      this.dialogue.open(null, [successKey]);
      events.push({
        type: 'field_skill_used',
        uid: obj.config.uid,
        element: req,
        obstacleKind: obj.config.obstacleKind,
        reward: obj.config.reward
      });
      this.evaluatePuzzleGates(events);
      return true;
    }
    return false;
  }

  private findNearbyGentleCreature(): RoamingCreatureRuntime | null {
    const ts = this.map.tileSize;
    const fx =
      this.player.x +
      (this.player.facing === 'right' ? ts : this.player.facing === 'left' ? -ts : 0);
    const fy =
      this.player.y +
      (this.player.facing === 'down' ? ts : this.player.facing === 'up' ? -ts : 0);

    for (const c of this.roamingCreatures) {
      if (c.temperament !== 'gentle') continue;
      if (Math.hypot(fx - c.x, fy - c.y) <= 15 || Math.hypot(this.player.x - c.x, this.player.y - c.y) <= 20) {
        return c;
      }
    }
    return null;
  }

  private checkCorruptedRoamingContact(events: SimEvent[]): void {
    if (this.player.z > 0 || this.encounterCooldown > 0) return;
    for (const c of this.roamingCreatures) {
      if (c.temperament !== 'corrupted') continue;
      if (Math.hypot(this.player.x - c.x, this.player.y - c.y) <= 12) {
        this.encounterCooldown = 1.6;
        this.player.isMoving = false;
        this.player.isDashing = false;
        events.push({ type: 'roaming_corrupted_encounter', creature: c });
        return;
      }
    }
  }

  private checkFloorSwitches(events: SimEvent[]): void {
    if (this.player.z > 0) return;
    const ts = this.map.tileSize;
    const tx = Math.floor(this.player.x / ts);
    const ty = Math.floor(this.player.y / ts);

    for (const obj of this.objects) {
      if (obj.config.type !== 'floor_switch' || obj.opened) continue;
      if (obj.config.x === tx && obj.config.y === ty) {
        obj.opened = true;
        this.globalOpenedObjects.add(obj.config.uid);
        if (obj.config.setsWorldFlag) {
          this.worldFlags.add(obj.config.setsWorldFlag);
        }
        const tiles = obj.config.unlockTiles ?? [];
        if (tiles.length > 0) {
          this.applyUnlockTiles(tiles);
        }
        if (obj.config.dialogueKeys && obj.config.dialogueKeys.length > 0) {
          this.dialogue.open(null, obj.config.dialogueKeys);
        }
        events.push({
          type: 'floor_switch_activated',
          uid: obj.config.uid,
          flag: obj.config.setsWorldFlag,
          unlockTiles: tiles
        });
        this.evaluatePuzzleGates(events);
      }
    }
  }

  private evaluatePuzzleGates(events: SimEvent[]): void {
    for (const gate of this.objects) {
      if (gate.config.type !== 'puzzle_gate' || gate.opened) continue;
      const reqs = gate.config.unlockWhenAllFlags ?? [];
      if (reqs.length === 0 || !reqs.every((f) => this.worldFlags.has(f))) continue;

      gate.opened = true;
      this.globalOpenedObjects.add(gate.config.uid);
      if (gate.config.setsWorldFlag) {
        this.worldFlags.add(gate.config.setsWorldFlag);
      }
      const tiles = gate.config.unlockTiles ?? [];
      if (tiles.length > 0) {
        this.applyUnlockTiles(tiles);
      }
      if (gate.config.dialogueKeys && gate.config.dialogueKeys.length > 0) {
        this.dialogue.open(null, gate.config.dialogueKeys);
      }
      events.push({
        type: 'floor_switch_activated',
        uid: gate.config.uid,
        flag: gate.config.setsWorldFlag,
        unlockTiles: tiles
      });
    }
  }

  private checkTallGrassEncounter(distMoved: number, events: SimEvent[]): void {
    if (this.roamingActive || this.player.z > 0 || this.encounterCooldown > 0) return;
    const table = this.map.encounterTable;
    if (!table || table.length === 0) return;

    const ts = this.map.tileSize;
    const tx = Math.floor(this.player.x / ts);
    const ty = Math.floor(this.player.y / ts);
    if (tx < 0 || ty < 0 || tx >= this.map.width || ty >= this.map.height) return;

    const col = this.map.layers.collision[ty * this.map.width + tx];
    if (col !== CollisionType.TALL_GRASS) {
      this.grassDistanceAccum = 0;
      return;
    }

    this.grassDistanceAccum += distMoved;
    if (this.grassDistanceAccum < 38) return;

    this.grassDistanceAccum = 0;
    this.encounterCooldown = 2.0;

    const totalWeight = table.reduce((acc, entry) => acc + Math.max(1, entry.weight), 0);
    let roll = Math.random() * totalWeight;
    let picked = table[0];
    for (const entry of table) {
      roll -= Math.max(1, entry.weight);
      if (roll <= 0) {
        picked = entry;
        break;
      }
    }

    const span = Math.max(0, picked.maxLevel - picked.minLevel);
    const level = picked.minLevel + Math.floor(Math.random() * (span + 1));
    this.player.isMoving = false;
    this.player.isDashing = false;
    events.push({
      type: 'wild_encounter',
      speciesId: picked.speciesId,
      level
    });
  }

  private tryStrikeMysteryBlock(events: SimEvent[]): void {
    const ts = this.map.tileSize;
    for (const obj of this.objects) {
      if (obj.config.type !== 'mystery_block') continue;
      const bx = obj.config.x * ts + ts * 0.5;
      const by = obj.config.y * ts + ts * 0.5;
      if (Math.hypot(this.player.x - bx, this.player.y - by) <= 13) {
        this.jumpStrikeConsumed = true;
        obj.bounceVelocity = 52;
        if (!obj.opened) {
          obj.opened = true;
          this.globalOpenedObjects.add(obj.config.uid);
          if (obj.config.setsWorldFlag) {
            this.worldFlags.add(obj.config.setsWorldFlag);
          }
          const reward = obj.config.reward ?? { itemId: 'aether_orb', quantity: 1, coins: 10 };
          this.coins += reward.coins;
          this.inventory[reward.itemId] = (this.inventory[reward.itemId] ?? 0) + reward.quantity;
          events.push({
            type: 'qblock_opened',
            uid: obj.config.uid,
            x: bx,
            y: by - 10,
            reward
          });
        } else {
          events.push({
            type: 'qblock_empty',
            uid: obj.config.uid,
            x: bx,
            y: by - 10
          });
        }
        return;
      }
    }
  }

  private findFacingTarget(strictFacing = false): {
    speakerKey: string | null;
    dialogueKeys: string[];
    havenUid?: string;
    shopId?: string;
    npcId?: string;
    trainerNpc?: MapNpcConfig;
    sideQuestNpc?: MapNpcConfig;
    summonWild?: { speciesId: string; level: number; setsFlag?: string };
    astralMonument?: {
      uid: string;
      shardId?: string;
      setsFlag?: string;
      setsExpansionHook?: 'northernAstralGateInspected';
    };
    starterCeremony?: boolean;
    gardenBoardUid?: string;
    cookingFireUid?: string;
    waystoneUid?: string;
    memoryEcho?: { uid: string; memoryId: string };
  } | null {
    const ts = this.map.tileSize;
    const reach = 16;
    const fx =
      this.player.x +
      (this.player.facing === 'right' ? reach : this.player.facing === 'left' ? -reach : 0);
    const fy =
      this.player.y +
      (this.player.facing === 'down' ? reach : this.player.facing === 'up' ? -reach : 0);

    for (const npc of this.map.npcs) {
      const nx = npc.x * ts + ts * 0.5;
      const ny = npc.y * ts + ts * 0.5;
      const inFront = Math.hypot(fx - nx, fy - ny) <= 13;
      const nearby = !strictFacing && Math.hypot(this.player.x - nx, this.player.y - ny) <= 19;
      if (inFront || nearby) {
        if (npc.trainerTeam && npc.trainerTeam.length > 0 && !this.defeatedTrainers.has(npc.id)) {
          if (npc.requiresFlagOnChallenge && !this.worldFlags.has(npc.requiresFlagOnChallenge)) {
            return {
              speakerKey: npc.nameKey,
              dialogueKeys: npc.blockedChallengeDialogueKeys ?? npc.dialogueKeys,
              npcId: npc.id
            };
          }
          return {
            speakerKey: npc.nameKey,
            dialogueKeys: npc.dialogueKeys,
            trainerNpc: npc
          };
        }
        if (npc.sideQuestConfig) {
          const sq = npc.sideQuestConfig;
          if (this.worldFlags.has(sq.setsFlag)) {
            return {
              speakerKey: npc.nameKey,
              dialogueKeys: sq.completedDialogueKeys,
              npcId: npc.id
            };
          }
          const hasFlag = !sq.requiresFlag || this.worldFlags.has(sq.requiresFlag);
          const hasItem = !sq.requiresItemId || (this.inventory[sq.requiresItemId] ?? 0) >= 1;
          const hasDex = sq.requiresDexCount === undefined || this.dexCount >= sq.requiresDexCount;
          if (hasFlag && hasItem && hasDex) {
            return {
              speakerKey: npc.nameKey,
              dialogueKeys: npc.dialogueKeys,
              npcId: npc.id,
              sideQuestNpc: npc
            };
          }
          return {
            speakerKey: npc.nameKey,
            dialogueKeys: sq.notReadyDialogueKeys,
            npcId: npc.id
          };
        }
        return {
          speakerKey: npc.nameKey,
          dialogueKeys:
            npc.trainerTeam && this.defeatedTrainers.has(npc.id) && npc.defeatedDialogueKeys
              ? npc.defeatedDialogueKeys
              : npc.dialogueKeys,
          shopId: npc.shopId,
          npcId: npc.id,
          starterCeremony:
            Boolean(npc.starterCeremony) &&
            !this.worldFlags.has('flag_chosen_starter') &&
            !this.starterOfferedOnce
        };
      }
    }

    for (const obj of this.objects) {
      if (
        obj.config.type === 'signpost' ||
        obj.config.type === 'rest_bench' ||
        obj.config.type === 'rest_campfire' ||
        obj.config.type === 'crystal_altar' ||
        obj.config.type === 'astral_monument' ||
        obj.config.type === 'starter_altar' ||
        obj.config.type === 'garden_board' ||
        obj.config.type === 'cooking_fire' ||
        obj.config.type === 'waystone' ||
        obj.config.type === 'memory_echo'
      ) {
        const ox = obj.config.x * ts + ts * 0.5;
        const oy = obj.config.y * ts + ts * 0.5;
        const inFront = Math.hypot(fx - ox, fy - oy) <= 13;
        const nearby = !strictFacing && Math.hypot(this.player.x - ox, this.player.y - oy) <= 18;
        const lines = obj.config.dialogueKeys ?? ['hud.bench_rest_toast'];
        if (inFront || nearby) {
          if (obj.config.type === 'garden_board') {
            return { speakerKey: null, dialogueKeys: lines, gardenBoardUid: obj.config.uid };
          }
          if (obj.config.type === 'cooking_fire') {
            return { speakerKey: null, dialogueKeys: lines, cookingFireUid: obj.config.uid };
          }
          if (obj.config.type === 'waystone') {
            return { speakerKey: null, dialogueKeys: lines, waystoneUid: obj.config.uid };
          }
          if (obj.config.type === 'memory_echo' && obj.config.memoryId) {
            return {
              speakerKey: null,
              dialogueKeys: lines,
              memoryEcho: { uid: obj.config.uid, memoryId: obj.config.memoryId }
            };
          }
          if (obj.config.type === 'starter_altar' && !this.worldFlags.has('flag_chosen_starter')) {
            return {
              speakerKey: null,
              dialogueKeys: lines,
              starterCeremony: true
            };
          }
          if (obj.config.type === 'crystal_altar' && obj.config.summonWild) {
            return {
              speakerKey: null,
              dialogueKeys: lines,
              summonWild: obj.config.summonWild
            };
          }
          if (obj.config.type === 'astral_monument') {
            return {
              speakerKey: null,
              dialogueKeys: lines,
              astralMonument: {
                uid: obj.config.uid,
                shardId: obj.config.addsRelicShard,
                setsFlag: obj.config.setsWorldFlag,
                setsExpansionHook: obj.config.setsExpansionHook
              }
            };
          }
          return {
            speakerKey: null,
            dialogueKeys: lines,
            havenUid:
              obj.config.type === 'rest_bench' || obj.config.type === 'rest_campfire'
                ? obj.config.uid
                : undefined
          };
        }
      }
    }

    return null;
  }

  private checkPortals(events: SimEvent[]): void {
    const ts = this.map.tileSize;
    const tx = Math.floor(this.player.x / ts);
    const ty = Math.floor(this.player.y / ts);

    for (const portal of this.map.portals) {
      const inside =
        tx >= portal.x &&
        tx < portal.x + portal.width &&
        ty >= portal.y &&
        ty < portal.y + portal.height;
      if (!inside) continue;

      if (portal.requiredFlag && !this.worldFlags.has(portal.requiredFlag)) {
        if (portal.blockedDialogueKey) {
          this.dialogue.open(null, [portal.blockedDialogueKey]);
        }
        // Step player safely 10px back from the portal boundary
        if (portal.x >= this.map.width - 2) {
          this.player.x = portal.x * ts - 8;
          this.player.facing = 'left';
        } else if (portal.x <= 1) {
          this.player.x = (portal.x + portal.width) * ts + 8;
          this.player.facing = 'right';
        }
        this.player.isMoving = false;
        this.player.isDashing = false;
        events.push({ type: 'portal_blocked', portalId: portal.id });
        return;
      }

      this.player.isMoving = false;
      this.player.isDashing = false;
      events.push({ type: 'portal_triggered', portal });
      return;
    }
  }
}
