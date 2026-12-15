import {
  awardExpAndProcessEvolution,
  type ExpProgressionResult,
  type RosterManager
} from './creatureProgression';
import { getTypeMultiplier } from './elementChart';
import type {
  CreatureInstance,
  CreatureSpeciesConfig,
  ItemConfig,
  MealBuffState,
  MoveActionCommand,
  MoveConfig,
  TimingMode
} from './types';

export type TimingGrade = 'perfect' | 'good' | 'normal';

export type BattlePhase =
  | 'command_select'
  | 'attack_timing'
  | 'enemy_guard_timing'
  | 'victory'
  | 'purified'
  | 'captured'
  | 'escaped'
  | 'defeat_safe_retreat';

export interface CaptureResult {
  captured: boolean;
  blockedByTrainerRule: boolean;
  sentToBox: boolean;
}

export interface AttackTimingResult {
  grade: TimingGrade;
  damage: number;
}

export interface BattleLogEntry {
  key: string;
  params?: Record<string, string | number>;
}

export const SWEET_SPOT_PROGRESS = 0.82;

export function evaluateActionTiming(
  offsetMs: number,
  cmd: MoveActionCommand,
  timingMode: TimingMode,
  role: 'attack' | 'guard'
): TimingGrade {
  const factor = timingMode === 'chill' ? 1.85 : timingMode === 'relaxed' ? 1.6 : 1.0;
  const perfectHalf = cmd.perfectWindowMs * 0.5 * factor;
  const goodHalf = cmd.goodWindowMs * 0.5 * factor;
  const abs = Math.abs(offsetMs);

  let grade: TimingGrade = 'normal';
  if (abs <= perfectHalf) {
    grade = 'perfect';
  } else if (abs <= goodHalf) {
    grade = 'good';
  }

  if (role === 'guard' && (timingMode === 'relaxed' || timingMode === 'chill') && grade === 'normal') {
    return 'good';
  }
  return grade;
}

export function calculateBattleDamage(
  attacker: CreatureInstance,
  attackerSpec: CreatureSpeciesConfig,
  defender: CreatureInstance,
  defenderSpec: CreatureSpeciesConfig,
  move: MoveConfig,
  attackGrade: TimingGrade,
  guardGrade: TimingGrade,
  itemsCatalog: readonly ItemConfig[]
): number {
  if (move.category === 'status' || move.power <= 0) {
    return 0;
  }

  const stab = attackerSpec.elements.includes(move.element) ? 1.2 : 1.0;
  const typeMult = getTypeMultiplier(move.element, defenderSpec.elements);

  const atkGradeMult =
    attackGrade === 'perfect'
      ? move.actionCommand.perfectBonusMultiplier
      : attackGrade === 'good'
        ? move.actionCommand.goodBonusMultiplier
        : 1.0;

  const guardGradeMult = guardGrade === 'perfect' ? 0.65 : guardGrade === 'good' ? 0.82 : 1.0;

  let heldBoost = 1.0;
  if (attacker.heldItemId) {
    const heldSpec = itemsCatalog.find((i) => i.id === attacker.heldItemId);
    if (
      heldSpec?.effect.type === 'element_boost' &&
      heldSpec.effect.element === move.element &&
      heldSpec.effect.multiplier
    ) {
      heldBoost = heldSpec.effect.multiplier;
    }
  }

  const base =
    (((2 * attacker.level) / 5 + 2) * move.power * (attacker.atk / Math.max(1, defender.def))) / 18 + 2;

  return Math.max(1, Math.floor(base * stab * typeMult * atkGradeMult * guardGradeMult * heldBoost));
}

export function calculateCaptureProbability(
  enemy: CreatureInstance,
  catchRate: number,
  orbMult: number,
  statusMult = 1.0
): number {
  const hpFactor = (3 * enemy.maxHp - 2 * enemy.hp) / Math.max(1, 3 * enemy.maxHp);
  const statusBonus = statusMult * (enemy.status !== 'none' ? 1.25 : 1.0);
  const raw = (catchRate / 160) * orbMult * hpFactor * statusBonus;
  return Math.max(0.05, Math.min(0.98, raw));
}

export interface StartWildBattleOptions {
  roster: RosterManager;
  speciesCatalog: readonly CreatureSpeciesConfig[];
  movesCatalog: readonly MoveConfig[];
  itemsCatalog: readonly ItemConfig[];
  enemySpeciesId: string;
  enemyLevel: number;
  timingMode: TimingMode;
  isCorrupted?: boolean;
  mealBuffType?: MealBuffState['buffType'] | null;
  rng?: () => number;
}

export interface StartTrainerBattleOptions {
  roster: RosterManager;
  speciesCatalog: readonly CreatureSpeciesConfig[];
  movesCatalog: readonly MoveConfig[];
  itemsCatalog: readonly ItemConfig[];
  trainerNameKey: string;
  enemyParty: Array<{ speciesId: string; level: number }>;
  timingMode: TimingMode;
  mealBuffType?: MealBuffState['buffType'] | null;
  bossPhaseCount?: number;
  rng?: () => number;
}

const DEFAULT_GUARD_COMMAND: MoveActionCommand = {
  pattern: 'shrink_ring',
  approachDurationMs: 700,
  goodWindowMs: 210,
  perfectWindowMs: 90,
  perfectBonusMultiplier: 1.25,
  goodBonusMultiplier: 1.12
};

const BASIC_STRIKE_MOVE: MoveConfig = {
  id: 'basic_strike',
  nameKey: 'battle.basic_strike_name',
  descKey: 'battle.basic_strike_desc',
  element: 'aether',
  category: 'physical',
  power: 24,
  accuracy: 100,
  staminaCost: 0,
  vfxId: 'vfx_aether',
  actionCommand: DEFAULT_GUARD_COMMAND
};

export class BattleSession {
  readonly roster: RosterManager;
  readonly speciesCatalog: readonly CreatureSpeciesConfig[];
  readonly movesCatalog: readonly MoveConfig[];
  readonly itemsCatalog: readonly ItemConfig[];
  readonly isTrainerBattle: boolean;
  readonly isCorrupted: boolean;
  readonly trainerNameKey: string | null;
  readonly mealBuffType: MealBuffState['buffType'] | null;
  readonly bossPhaseCount: number;
  timingMode: TimingMode;
  private readonly rng: () => number;
  private readonly enemyParty: CreatureInstance[];
  private activeEnemyIndex = 0;

  phase: BattlePhase = 'command_select';
  enemy: CreatureInstance;
  activePartyIndex: number;
  timingProgress01 = 0;
  purifyProgress = 0;
  bossPhase = 1;
  phase2BarrierActive = false;
  private purifyActionPending = false;
  pendingPlayerMove: MoveConfig | null = null;
  pendingEnemyMove: MoveConfig | null = null;
  lastTimingGrade: TimingGrade | null = null;
  lastTimingRole: 'attack' | 'guard' | null = null;
  lastDamageDealt = 0;
  lastTypeEffectiveness = 1.0;
  lastExpResult: ExpProgressionResult | null = null;
  captureFeedbackKey: string | null = null;
  lastLog: BattleLogEntry = { key: 'battle.log_start' };

  private constructor(opts: {
    roster: RosterManager;
    speciesCatalog: readonly CreatureSpeciesConfig[];
    movesCatalog: readonly MoveConfig[];
    itemsCatalog: readonly ItemConfig[];
    isTrainerBattle: boolean;
    isCorrupted?: boolean;
    mealBuffType?: MealBuffState['buffType'] | null;
    bossPhaseCount?: number;
    trainerNameKey: string | null;
    enemyParty: CreatureInstance[];
    timingMode: TimingMode;
    rng?: () => number;
  }) {
    this.roster = opts.roster;
    this.speciesCatalog = opts.speciesCatalog;
    this.movesCatalog = opts.movesCatalog;
    this.itemsCatalog = opts.itemsCatalog;
    this.isTrainerBattle = opts.isTrainerBattle;
    this.isCorrupted = Boolean(opts.isCorrupted);
    this.mealBuffType = opts.mealBuffType ?? null;
    this.bossPhaseCount = Math.max(1, opts.bossPhaseCount ?? 1);
    this.trainerNameKey = opts.trainerNameKey;
    this.enemyParty = opts.enemyParty;
    this.enemy = opts.enemyParty[0];
    this.timingMode = opts.timingMode;
    this.rng = opts.rng ?? Math.random;

    const firstAlive = this.roster.getFirstConsciousIndex();
    this.activePartyIndex = firstAlive >= 0 ? firstAlive : 0;
  }

  static startWildBattle(opts: StartWildBattleOptions): BattleSession {
    const enemy = opts.roster.createWild(opts.enemySpeciesId, opts.enemyLevel);
    return new BattleSession({
      roster: opts.roster,
      speciesCatalog: opts.speciesCatalog,
      movesCatalog: opts.movesCatalog,
      itemsCatalog: opts.itemsCatalog,
      isTrainerBattle: false,
      isCorrupted: opts.isCorrupted,
      mealBuffType: opts.mealBuffType ?? null,
      trainerNameKey: null,
      enemyParty: [enemy],
      timingMode: opts.timingMode,
      rng: opts.rng
    });
  }

  static startTrainerBattle(opts: StartTrainerBattleOptions): BattleSession {
    const enemyParty = opts.enemyParty.map((e) => opts.roster.createWild(e.speciesId, e.level));
    return new BattleSession({
      roster: opts.roster,
      speciesCatalog: opts.speciesCatalog,
      movesCatalog: opts.movesCatalog,
      itemsCatalog: opts.itemsCatalog,
      isTrainerBattle: true,
      mealBuffType: opts.mealBuffType ?? null,
      bossPhaseCount: opts.bossPhaseCount ?? 1,
      trainerNameKey: opts.trainerNameKey,
      enemyParty,
      timingMode: opts.timingMode,
      rng: opts.rng
    });
  }

  setTimingMode(mode: TimingMode): void {
    this.timingMode = mode;
  }

  getActivePlayer(): CreatureInstance {
    return this.roster.party[this.activePartyIndex] ?? this.roster.party[0];
  }

  getActiveTimingCommand(): MoveActionCommand {
    if (this.phase === 'attack_timing' && this.pendingPlayerMove) {
      return this.pendingPlayerMove.actionCommand;
    }
    if (this.phase === 'enemy_guard_timing' && this.pendingEnemyMove) {
      return this.pendingEnemyMove.actionCommand;
    }
    return DEFAULT_GUARD_COMMAND;
  }

  chooseMove(moveIndex: number): boolean {
    if (this.phase !== 'command_select') return false;
    const player = this.getActivePlayer();
    if (!player || player.hp <= 0) return false;

    const moveId = player.moveIds[moveIndex];
    if (!moveId) return false;
    const move = this.movesCatalog.find((m) => m.id === moveId);
    if (!move || player.stamina < move.staminaCost) return false;

    player.stamina -= move.staminaCost;
    this.purifyActionPending = false;
    this.pendingPlayerMove = move;
    this.timingProgress01 = 0;
    this.phase = 'attack_timing';
    this.captureFeedbackKey = null;
    return true;
  }

  chooseBasicStrike(): boolean {
    if (this.phase !== 'command_select') return false;
    const player = this.getActivePlayer();
    if (!player || player.hp <= 0) return false;

    this.purifyActionPending = false;
    this.pendingPlayerMove = BASIC_STRIKE_MOVE;
    this.timingProgress01 = 0;
    this.phase = 'attack_timing';
    this.captureFeedbackKey = null;
    return true;
  }

  choosePurify(): boolean {
    if (this.phase !== 'command_select' || (!this.isCorrupted && !this.phase2BarrierActive)) {
      return false;
    }
    const player = this.getActivePlayer();
    if (!player || player.hp <= 0) return false;

    this.purifyActionPending = true;
    this.pendingPlayerMove = BASIC_STRIKE_MOVE;
    this.timingProgress01 = 0;
    this.phase = 'attack_timing';
    this.captureFeedbackKey = null;
    return true;
  }

  update(dtMs: number): void {
    if (this.phase !== 'attack_timing' && this.phase !== 'enemy_guard_timing') {
      return;
    }
    const cmd = this.getActiveTimingCommand();
    const duration = Math.max(250, cmd.approachDurationMs);
    this.timingProgress01 += dtMs / duration;
    if (this.timingProgress01 >= 1.15) {
      this.submitActionTiming(true);
    }
  }

  submitActionTiming(timedOut = false): AttackTimingResult {
    if (this.phase === 'attack_timing' && this.pendingPlayerMove) {
      const move = this.pendingPlayerMove;
      const cmd = move.actionCommand;
      const offsetMs = timedOut
        ? Number.POSITIVE_INFINITY
        : Math.abs(this.timingProgress01 - SWEET_SPOT_PROGRESS) * cmd.approachDurationMs;
      const grade = evaluateActionTiming(offsetMs, cmd, this.timingMode, 'attack');
      this.lastTimingGrade = grade;
      this.lastTimingRole = 'attack';

      if (this.purifyActionPending) {
        this.purifyActionPending = false;
        this.pendingPlayerMove = null;
        if (!this.isCorrupted && this.phase2BarrierActive) {
          this.phase2BarrierActive = false;
          this.lastDamageDealt = 0;
          this.lastTypeEffectiveness = 1.0;
          this.lastLog = { key: 'battle.barrier_broken' };
          this.beginEnemyGuardPhase();
          return { grade, damage: 0 };
        }
        const hpRatio = this.enemy.hp / Math.max(1, this.enemy.maxHp);
        const basePurify = hpRatio <= 0.6 ? 55 : 35;
        const mult = grade === 'perfect' ? 1.4 : grade === 'good' ? 1.15 : 1.0;
        this.purifyProgress = Math.min(100, Math.round(this.purifyProgress + basePurify * mult));
        this.lastDamageDealt = 0;
        this.lastTypeEffectiveness = 1.0;

        if (this.purifyProgress >= 100) {
          this.handleEnemyDefeated();
          this.phase = 'purified';
          this.lastLog = { key: 'battle.purified_success' };
        } else {
          this.lastLog = { key: 'battle.log_purify_step', params: { pct: this.purifyProgress } };
          this.beginEnemyGuardPhase();
        }
        return { grade, damage: 0 };
      }

      const player = this.getActivePlayer();
      const playerSpec = this.findSpec(player.speciesId);
      const enemySpec = this.findSpec(this.enemy.speciesId);

      let damage = 0;
      if (move.category === 'status') {
        if (move.secondaryEffect?.type === 'heal_self') {
          const healAmt = Math.max(4, Math.round(player.maxHp * (grade === 'perfect' ? 0.35 : 0.25)));
          player.hp = Math.min(player.maxHp, player.hp + healAmt);
        }
        this.lastTypeEffectiveness = 1.0;
      } else {
        damage = calculateBattleDamage(
          player,
          playerSpec,
          this.enemy,
          enemySpec,
          move,
          grade,
          'normal',
          this.itemsCatalog
        );
        if (this.phase2BarrierActive) {
          if (grade === 'perfect' || grade === 'good') {
            this.phase2BarrierActive = false;
          } else {
            damage = Math.max(1, Math.floor(damage * 0.65));
          }
        }
        this.enemy.hp = Math.max(0, this.enemy.hp - damage);
        this.lastTypeEffectiveness = getTypeMultiplier(move.element, enemySpec.elements);

        if (move.secondaryEffect?.type === 'heal_self') {
          const healAmt = Math.max(4, Math.round(player.maxHp * 0.2));
          player.hp = Math.min(player.maxHp, player.hp + healAmt);
        } else if (move.secondaryEffect && this.enemy.hp > 0) {
          if (move.secondaryEffect.type === 'burn' && this.rng() <= move.secondaryEffect.chance) {
            this.enemy.status = 'burn';
          } else if (
            move.secondaryEffect.type === 'paralysis' &&
            this.rng() <= move.secondaryEffect.chance
          ) {
            this.enemy.status = 'paralysis';
          }
        }
      }

      this.lastDamageDealt = damage;
      this.pendingPlayerMove = null;
      this.lastLog = {
        key: 'battle.log_player_attack',
        params: { move: move.id, dmg: damage }
      };

      if (this.enemy.hp <= 0) {
        this.handleEnemyDefeated();
      } else {
        if (
          this.bossPhaseCount >= 2 &&
          this.bossPhase === 1 &&
          this.activeEnemyIndex === this.enemyParty.length - 1 &&
          this.enemy.hp <= Math.floor(this.enemy.maxHp * 0.5)
        ) {
          this.bossPhase = 2;
          this.phase2BarrierActive = true;
          this.lastLog = { key: 'battle.boss_phase2_shift' };
        }
        this.beginEnemyGuardPhase();
      }

      return { grade, damage };
    }

    if (this.phase === 'enemy_guard_timing') {
      const move = this.pendingEnemyMove ?? this.movesCatalog[0];
      const cmd = move.actionCommand;
      const offsetMs = timedOut
        ? Number.POSITIVE_INFINITY
        : Math.abs(this.timingProgress01 - SWEET_SPOT_PROGRESS) * cmd.approachDurationMs;
      const grade = evaluateActionTiming(offsetMs, cmd, this.timingMode, 'guard');
      this.lastTimingGrade = grade;
      this.lastTimingRole = 'guard';

      const player = this.getActivePlayer();
      const playerSpec = this.findSpec(player.speciesId);
      const enemySpec = this.findSpec(this.enemy.speciesId);

      let damage = 0;
      if (move.category !== 'status' && move.power > 0) {
        damage = calculateBattleDamage(
          this.enemy,
          enemySpec,
          player,
          playerSpec,
          move,
          'normal',
          grade,
          this.itemsCatalog
        );
        if (this.mealBuffType === 'guard_boost') {
          damage = Math.max(1, Math.floor(damage * 0.75));
        }
        player.hp = Math.max(0, player.hp - damage);
      }

      // End-of-turn burn tick on active fighters
      if (this.enemy.hp > 0 && this.enemy.status === 'burn') {
        this.enemy.hp = Math.max(1, this.enemy.hp - Math.max(1, Math.floor(this.enemy.maxHp * 0.06)));
      }

      this.lastDamageDealt = damage;
      this.pendingEnemyMove = null;
      this.lastLog = {
        key: 'battle.log_enemy_attack',
        params: { move: move.id, dmg: damage }
      };

      this.captureFeedbackKey = null;
      if (player.hp <= 0) {
        const nextAlive = this.roster.getFirstConsciousIndex();
        if (nextAlive < 0) {
          this.phase = 'defeat_safe_retreat';
        } else {
          this.activePartyIndex = nextAlive;
          this.phase = 'command_select';
        }
      } else {
        const staRegen = this.mealBuffType === 'stamina_regen' ? 5 : 3;
        player.stamina = Math.min(player.maxStamina, player.stamina + staRegen);
        this.phase = 'command_select';
      }

      return { grade, damage };
    }

    return { grade: 'normal', damage: 0 };
  }

  chooseCaptureOrb(itemId: string, inventory: Record<string, number>): CaptureResult {
    if (this.phase !== 'command_select') {
      return { captured: false, blockedByTrainerRule: false, sentToBox: false };
    }

    if (this.isTrainerBattle) {
      this.captureFeedbackKey = 'battle.capture_blocked_trainer';
      this.lastLog = { key: 'battle.capture_blocked_trainer' };
      return { captured: false, blockedByTrainerRule: true, sentToBox: false };
    }

    const qty = inventory[itemId] ?? 0;
    const itemSpec = this.itemsCatalog.find((i) => i.id === itemId);
    if (qty <= 0 || !itemSpec || itemSpec.effect.type !== 'capture') {
      return { captured: false, blockedByTrainerRule: false, sentToBox: false };
    }

    inventory[itemId] = qty - 1;
    const enemySpec = this.findSpec(this.enemy.speciesId);
    const orbMult = itemSpec.effect.catchMultiplier ?? 1.0;
    const pCatch = calculateCaptureProbability(this.enemy, enemySpec.catchRate, orbMult, 1.0);

    if (this.rng() <= pCatch) {
      const dest = this.roster.addCapturedCreature(this.enemy);
      const baseExp = Math.max(18, Math.round((enemySpec.baseExpYield * this.enemy.level) / 5.5));
      const captureExp = this.mealBuffType === 'exp_boost' ? Math.round(baseExp * 1.35) : baseExp;
      const active = this.getActivePlayer();
      this.lastExpResult = awardExpAndProcessEvolution(
        active,
        captureExp,
        this.speciesCatalog,
        this.movesCatalog,
        this.itemsCatalog
      );
      if (this.lastExpResult.evolvedTo) {
        this.roster.markCaught(this.lastExpResult.evolvedTo);
      }
      this.phase = 'captured';
      this.captureFeedbackKey =
        dest === 'box' ? 'battle.capture_sent_box' : 'battle.capture_success';
      this.lastLog = { key: this.captureFeedbackKey };
      return {
        captured: true,
        blockedByTrainerRule: false,
        sentToBox: dest === 'box'
      };
    }

    this.captureFeedbackKey = 'battle.capture_failed';
    this.lastLog = { key: 'battle.capture_failed' };
    this.beginEnemyGuardPhase();
    return { captured: false, blockedByTrainerRule: false, sentToBox: false };
  }

  chooseMedicineItem(
    itemId: string,
    partyIndex: number,
    inventory: Record<string, number>
  ): boolean {
    if (this.phase !== 'command_select') return false;
    const ok = this.roster.useMedicineItem(itemId, partyIndex, inventory, this.itemsCatalog);
    if (!ok) return false;
    this.lastLog = { key: 'battle.log_used_item' };
    this.beginEnemyGuardPhase();
    return true;
  }

  chooseSwitchCreature(partyIndex: number): boolean {
    if (this.phase !== 'command_select') return false;
    const target = this.roster.party[partyIndex];
    if (!target || target.hp <= 0 || partyIndex === this.activePartyIndex) return false;
    this.activePartyIndex = partyIndex;
    this.lastLog = { key: 'battle.log_switch' };
    this.beginEnemyGuardPhase();
    return true;
  }

  chooseRun(): boolean {
    if (this.phase !== 'command_select') return false;
    if (this.isTrainerBattle) {
      this.lastLog = { key: 'battle.run_blocked_trainer' };
      return false;
    }
    this.phase = 'escaped';
    this.lastLog = { key: 'battle.run_success' };
    return true;
  }

  checkBattleResolution(): BattlePhase | null {
    if (this.roster.getFirstConsciousIndex() < 0) {
      this.phase = 'defeat_safe_retreat';
      return 'defeat_safe_retreat';
    }
    if (
      this.phase === 'victory' ||
      this.phase === 'purified' ||
      this.phase === 'captured' ||
      this.phase === 'escaped' ||
      this.phase === 'defeat_safe_retreat'
    ) {
      return this.phase;
    }
    return null;
  }

  private handleEnemyDefeated(): void {
    const enemySpec = this.findSpec(this.enemy.speciesId);
    const baseExp = Math.max(24, Math.round((enemySpec.baseExpYield * this.enemy.level) / 4.2));
    const rawExp = this.mealBuffType === 'exp_boost' ? Math.round(baseExp * 1.35) : baseExp;
    const active = this.getActivePlayer();
    this.lastExpResult = awardExpAndProcessEvolution(
      active,
      rawExp,
      this.speciesCatalog,
      this.movesCatalog,
      this.itemsCatalog
    );
    if (this.lastExpResult.evolvedTo) {
      this.roster.markCaught(this.lastExpResult.evolvedTo);
    }

    if (this.activeEnemyIndex + 1 < this.enemyParty.length) {
      this.activeEnemyIndex += 1;
      this.enemy = this.enemyParty[this.activeEnemyIndex];
      this.phase = 'command_select';
    } else {
      this.phase = 'victory';
    }
  }

  private beginEnemyGuardPhase(): void {
    const moveIds = this.enemy.moveIds;
    const chosenId = moveIds[Math.floor(this.rng() * moveIds.length)] ?? moveIds[0];
    this.pendingEnemyMove =
      this.movesCatalog.find((m) => m.id === chosenId) ?? this.movesCatalog[0];
    this.timingProgress01 = 0;
    this.phase = 'enemy_guard_timing';
  }

  private findSpec(speciesId: string): CreatureSpeciesConfig {
    return this.speciesCatalog.find((s) => s.id === speciesId) ?? this.speciesCatalog[0];
  }
}
