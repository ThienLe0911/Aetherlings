import { moveWithCornerSlide, nudgeToNearestSafeGround } from './collision';
import { DialogueController } from './dialogueController';
import {
  CollisionType,
  type Direction,
  type MapConfig,
  type MapInteractiveObject,
  type MapObjectReward
} from './types';

export interface SimInputFrame {
  moveX: number;
  moveY: number;
  dash: boolean;
  jumpPressed: boolean;
  interactPressed: boolean;
}

export type SimEvent =
  | { type: 'jump_started' }
  | { type: 'landed' }
  | { type: 'dash_dust'; x: number; y: number }
  | { type: 'qblock_opened'; uid: string; x: number; y: number; reward: MapObjectReward }
  | { type: 'qblock_empty'; uid: string; x: number; y: number }
  | { type: 'dialogue_opened'; speakerKey: string | null }
  | { type: 'portal_blocked'; portalId: string }
  | { type: 'wild_encounter'; speciesId: string; level: number }
  | { type: 'haven_rested'; uid: string; mapId: string; x: number; y: number }
  | { type: 'shop_opened'; npcId: string; shopId: string };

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
  readonly map: MapConfig;
  readonly objects: InteractiveObjectRuntime[];
  readonly dialogue = new DialogueController();
  readonly worldFlags = new Set<string>();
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

  getShadowScale(): number {
    return Math.max(0.45, 1 - this.player.z / 26);
  }

  getNearbyInteractableHint(): boolean {
    if (this.dialogue.isOpen()) return false;
    return this.findFacingTarget() !== null;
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
      }
      return events;
    }

    // 1. Trigger NPC / Signpost / Bench / Campfire / Shop interaction
    if (input.interactPressed || (input.jumpPressed && this.player.z === 0)) {
      const target = this.findFacingTarget(!input.interactPressed);
      if (target) {
        this.player.isMoving = false;
        this.player.isDashing = false;
        if (target.shopId && target.npcId) {
          events.push({ type: 'shop_opened', npcId: target.npcId, shopId: target.shopId });
          return events;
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

    // 5. Check Map Portals (BR-S1-03: safe guard when requiredFlag is missing)
    this.checkPortals(events);

    return events;
  }

  private checkTallGrassEncounter(distMoved: number, events: SimEvent[]): void {
    if (this.player.z > 0 || this.encounterCooldown > 0) return;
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
        return {
          speakerKey: npc.nameKey,
          dialogueKeys: npc.dialogueKeys,
          shopId: npc.shopId,
          npcId: npc.id
        };
      }
    }

    for (const obj of this.objects) {
      if (
        obj.config.type === 'signpost' ||
        obj.config.type === 'rest_bench' ||
        obj.config.type === 'rest_campfire'
      ) {
        const ox = obj.config.x * ts + ts * 0.5;
        const oy = obj.config.y * ts + ts * 0.5;
        const inFront = Math.hypot(fx - ox, fy - oy) <= 13;
        const nearby = !strictFacing && Math.hypot(this.player.x - ox, this.player.y - oy) <= 18;
        const lines = obj.config.dialogueKeys ?? ['hud.bench_rest_toast'];
        if (inFront || nearby) {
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
    }
  }
}
