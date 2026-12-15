import type { GameSessionController } from '../app/gameSession';
import { expForLevel } from '../domain/creatureProgression';
import type { CreatureInstance, MoveConfig } from '../domain/types';

export class BattleView {
  private readonly root: HTMLElement;
  private readonly enemyCard: HTMLElement;
  private readonly playerCard: HTMLElement;
  private readonly bannerEl: HTMLElement;
  private readonly commandBar: HTMLElement;
  private subMenu: 'root' | 'fight' | 'bag' | 'party' = 'root';
  private lastPhase = '';

  constructor(
    container: HTMLElement,
    private readonly session: GameSessionController
  ) {
    this.root = document.createElement('div');
    this.root.className = 'battle-overlay is-hidden';
    this.root.dataset.testid = 'battle-overlay';

    this.enemyCard = document.createElement('section');
    this.enemyCard.className = 'battle-status-card battle-enemy-card';
    this.enemyCard.dataset.testid = 'battle-enemy-card';

    this.playerCard = document.createElement('section');
    this.playerCard.className = 'battle-status-card battle-player-card';
    this.playerCard.dataset.testid = 'battle-player-card';

    this.bannerEl = document.createElement('div');
    this.bannerEl.className = 'battle-banner is-hidden';
    this.bannerEl.dataset.testid = 'battle-timing-feedback';

    this.commandBar = document.createElement('div');
    this.commandBar.className = 'battle-command-bar';
    this.commandBar.dataset.testid = 'battle-command-bar';

    this.root.appendChild(this.enemyCard);
    this.root.appendChild(this.playerCard);
    this.root.appendChild(this.bannerEl);
    this.root.appendChild(this.commandBar);
    container.appendChild(this.root);

    this.session.onStateChange(() => this.refresh());
    this.refresh();
  }

  refresh(): void {
    const battle = this.session.battle;
    if (this.session.getScreen() !== 'battle' || !battle) {
      this.root.classList.add('is-hidden');
      this.subMenu = 'root';
      this.lastPhase = '';
      return;
    }

    if (battle.phase !== this.lastPhase) {
      this.subMenu = 'root';
      this.lastPhase = battle.phase;
    }

    this.root.classList.remove('is-hidden');
    const i18n = this.session.i18n;
    const player = battle.getActivePlayer();

    this.renderStatusCard(this.enemyCard, battle.enemy, false);
    this.renderStatusCard(this.playerCard, player, true);

    // Banner feedback (Action grade, trainer capture/run block)
    const bannerParts: string[] = [];
    if (
      battle.lastLog?.key === 'battle.run_blocked_trainer' ||
      battle.lastLog?.key === 'battle.boss_phase2_shift' ||
      battle.lastLog?.key === 'battle.barrier_broken'
    ) {
      bannerParts.push(i18n.t(battle.lastLog.key));
    } else if (battle.captureFeedbackKey) {
      const enemySpec = this.findSpecies(battle.enemy.speciesId);
      bannerParts.push(
        i18n.t(battle.captureFeedbackKey, {
          name: i18n.t(enemySpec.nameKey)
        })
      );
    } else if (battle.lastTimingGrade) {
      const key =
        battle.lastTimingGrade === 'perfect'
          ? 'battle.timing_perfect'
          : battle.lastTimingGrade === 'good'
            ? 'battle.timing_good'
            : 'battle.timing_normal';
      bannerParts.push(i18n.t(key));
    }

    if (bannerParts.length > 0) {
      this.bannerEl.textContent = bannerParts.join(' ');
      this.bannerEl.className = `battle-banner grade-${battle.lastTimingGrade ?? 'info'}`;
      this.bannerEl.classList.remove('is-hidden');
    } else {
      this.bannerEl.classList.add('is-hidden');
    }

    this.renderCommandBar();
  }

  private renderStatusCard(card: HTMLElement, creature: CreatureInstance, showStamina: boolean): void {
    const i18n = this.session.i18n;
    const spec = this.findSpecies(creature.speciesId);
    const hpPct = Math.max(0, Math.min(100, Math.round((creature.hp / Math.max(1, creature.maxHp)) * 100)));
    const staPct = Math.max(
      0,
      Math.min(100, Math.round((creature.stamina / Math.max(1, creature.maxStamina)) * 100))
    );
    const curFloor = expForLevel(creature.level);
    const nextFloor = expForLevel(creature.level + 1);
    const expPct =
      nextFloor > curFloor
        ? Math.max(0, Math.min(100, Math.round(((creature.exp - curFloor) / (nextFloor - curFloor)) * 100)))
        : 100;

    const elBadges = spec.elements
      .map((el) => `<span class="el-pill el-${el}">${i18n.t(`element.${el}`)}</span>`)
      .join('');

    card.innerHTML = `
      <div class="battle-card-head">
        <strong>${i18n.t(spec.nameKey)}</strong>
        <span class="battle-lv">Lv.${creature.level}</span>
      </div>
      <div class="battle-elements">${elBadges}</div>
      <div class="stat-bar-row">
        <span class="stat-label">HP ${creature.hp}/${creature.maxHp}</span>
        <div class="stat-track"><div class="stat-fill hp-fill" style="width:${hpPct}%"></div></div>
      </div>
      ${
        showStamina
          ? `<div class="stat-bar-row">
              <span class="stat-label">STA ${creature.stamina}/${creature.maxStamina}</span>
              <div class="stat-track"><div class="stat-fill sta-fill" style="width:${staPct}%"></div></div>
            </div>
            <div class="stat-bar-row">
              <span class="stat-label">EXP ${expPct}%</span>
              <div class="stat-track"><div class="stat-fill exp-fill" style="width:${expPct}%"></div></div>
            </div>`
          : ''
      }
    `;
  }

  private renderCommandBar(): void {
    const battle = this.session.battle;
    if (!battle) return;
    const i18n = this.session.i18n;
    this.commandBar.innerHTML = '';

    if (battle.phase === 'attack_timing' || battle.phase === 'enemy_guard_timing') {
      const prompt = document.createElement('div');
      prompt.className = 'battle-timing-panel';

      const msg = document.createElement('p');
      msg.className = 'battle-prompt-text';
      msg.textContent = i18n.t(
        battle.phase === 'attack_timing'
          ? 'battle.timing_attack_prompt'
          : 'battle.timing_guard_prompt'
      );
      prompt.appendChild(msg);

      if (this.session.settings.timingMode === 'relaxed' || this.session.settings.timingMode === 'chill') {
        const badge = document.createElement('span');
        badge.className = 'relaxed-badge';
        badge.textContent =
          this.session.settings.timingMode === 'chill'
            ? i18n.t('battle.timing_chill_badge')
            : i18n.t('battle.timing_relaxed_badge');
        prompt.appendChild(badge);
      }

      const tapBtn = document.createElement('button');
      tapBtn.type = 'button';
      tapBtn.className = 'wood-btn wood-btn-primary battle-timing-btn';
      tapBtn.dataset.testid = 'battle-timing-tap-btn';
      tapBtn.textContent = i18n.t('battle.timing_btn_tap');
      tapBtn.addEventListener('click', () => {
        this.session.triggerBattleTiming();
      });
      prompt.appendChild(tapBtn);
      this.commandBar.appendChild(prompt);
      return;
    }

    if (
      battle.phase === 'victory' ||
      battle.phase === 'purified' ||
      battle.phase === 'captured' ||
      battle.phase === 'escaped' ||
      battle.phase === 'defeat_safe_retreat'
    ) {
      const summary = document.createElement('div');
      summary.className = 'battle-outcome-panel';
      const active = battle.getActivePlayer();
      const activeSpec = this.findSpecies(active.speciesId);
      const enemySpec = this.findSpecies(battle.enemy.speciesId);

      const lines: string[] = [];
      if (battle.phase === 'victory') {
        const exp = battle.lastExpResult?.expAwarded ?? 0;
        lines.push(
          i18n.t('battle.victory_exp', {
            name: i18n.t(activeSpec.nameKey),
            exp
          })
        );
        if (battle.lastExpResult?.evolvedFrom && battle.lastExpResult.evolvedTo) {
          const fromSpec = this.findSpecies(battle.lastExpResult.evolvedFrom);
          const toSpec = this.findSpecies(battle.lastExpResult.evolvedTo);
          lines.push(
            i18n.t('battle.evolved', {
              from: i18n.t(fromSpec.nameKey),
              to: i18n.t(toSpec.nameKey)
            })
          );
        }
      } else if (battle.phase === 'purified') {
        lines.push(
          i18n.t('battle.purified_summary', {
            name: i18n.t(enemySpec.nameKey)
          })
        );
        if (battle.lastExpResult?.expAwarded) {
          lines.push(
            i18n.t('battle.victory_exp', {
              name: i18n.t(activeSpec.nameKey),
              exp: battle.lastExpResult.expAwarded
            })
          );
        }
        if (battle.lastExpResult?.evolvedFrom && battle.lastExpResult.evolvedTo) {
          const fromSpec = this.findSpecies(battle.lastExpResult.evolvedFrom);
          const toSpec = this.findSpecies(battle.lastExpResult.evolvedTo);
          lines.push(
            i18n.t('battle.evolved', {
              from: i18n.t(fromSpec.nameKey),
              to: i18n.t(toSpec.nameKey)
            })
          );
        }
      } else if (battle.phase === 'captured') {
        lines.push(
          i18n.t(battle.captureFeedbackKey ?? 'battle.capture_success', {
            name: i18n.t(enemySpec.nameKey)
          })
        );
        if (battle.lastExpResult?.expAwarded) {
          lines.push(
            i18n.t('battle.victory_exp', {
              name: i18n.t(activeSpec.nameKey),
              exp: battle.lastExpResult.expAwarded
            })
          );
        }
      } else if (battle.phase === 'escaped') {
        lines.push(i18n.t('battle.run_success'));
      } else {
        lines.push(i18n.t('battle.defeat_retreat'));
      }

      const textEl = document.createElement('p');
      textEl.className = 'battle-prompt-text';
      textEl.textContent = lines.join(' · ');

      const finishBtn = document.createElement('button');
      finishBtn.type = 'button';
      finishBtn.className = 'wood-btn wood-btn-primary battle-finish-btn';
      finishBtn.dataset.testid = 'battle-finish-btn';
      finishBtn.textContent = i18n.t('battle.finish_btn');
      finishBtn.addEventListener('click', () => this.session.finishBattle());

      summary.appendChild(textEl);
      summary.appendChild(finishBtn);
      this.commandBar.appendChild(summary);
      return;
    }

    // command_select state
    if (this.subMenu === 'root') {
      const prompt = document.createElement('div');
      prompt.className = 'battle-prompt-text';
      const activeSpec = this.findSpecies(battle.getActivePlayer().speciesId);
      const basePrompt = battle.isCorrupted
        ? `${i18n.t('battle.choose_action', { name: i18n.t(activeSpec.nameKey) })} · ${i18n.t('battle.purify_meter', { pct: battle.purifyProgress })}`
        : i18n.t('battle.choose_action', { name: i18n.t(activeSpec.nameKey) });
      prompt.textContent = battle.phase2BarrierActive
        ? `${basePrompt} · ${i18n.t('battle.boss_phase2_badge')}`
        : battle.bossPhase === 2
          ? `${basePrompt} · ${i18n.t('battle.boss_phase2_label')}`
          : basePrompt;

      const grid = document.createElement('div');
      grid.className =
        battle.isCorrupted || battle.phase2BarrierActive
          ? 'battle-action-grid battle-action-grid-5'
          : 'battle-action-grid';

      const makeBtn = (labelKey: string, testId: string, cls: string, onClick: () => void) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = `wood-btn battle-cmd-btn ${cls}`;
        b.dataset.testid = testId;
        b.textContent = i18n.t(labelKey);
        b.addEventListener('click', onClick);
        return b;
      };

      grid.appendChild(
        makeBtn('battle.btn_fight', 'battle-btn-fight', 'wood-btn-primary', () => {
          this.subMenu = 'fight';
          this.renderCommandBar();
        })
      );
      grid.appendChild(
        makeBtn('battle.btn_bag', 'battle-btn-bag', '', () => {
          this.subMenu = 'bag';
          this.renderCommandBar();
        })
      );
      grid.appendChild(
        makeBtn('battle.btn_party', 'battle-btn-party', '', () => {
          this.subMenu = 'party';
          this.renderCommandBar();
        })
      );
      if (battle.isCorrupted || battle.phase2BarrierActive) {
        grid.appendChild(
          makeBtn('battle.btn_purify', 'battle-btn-purify', 'wood-btn-primary', () => {
            this.session.choosePurifyBattle();
          })
        );
      }
      grid.appendChild(
        makeBtn('battle.btn_run', 'battle-btn-run', '', () => {
          this.session.runFromBattle();
        })
      );

      this.commandBar.appendChild(prompt);
      this.commandBar.appendChild(grid);
      return;
    }

    if (this.subMenu === 'fight') {
      const active = battle.getActivePlayer();
      const moves = active.moveIds;
      const list = document.createElement('div');
      list.className = 'battle-sub-grid';
      let hasAffordableMove = false;

      moves.forEach((moveId, idx) => {
        const m = this.findMove(moveId);
        const affordable = active.stamina >= m.staminaCost;
        if (affordable) hasAffordableMove = true;
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'wood-btn battle-move-btn';
        btn.dataset.testid = `battle-move-${idx}`;
        btn.disabled = !affordable;
        btn.innerHTML = `<strong>${i18n.t(m.nameKey)}</strong><small>${i18n.t(`element.${m.element}`)} · PWR ${m.power} · STA ${m.staminaCost}</small>`;
        btn.addEventListener('click', () => {
          this.session.selectBattleMove(idx);
        });
        list.appendChild(btn);
      });

      if (!hasAffordableMove) {
        const basicBtn = document.createElement('button');
        basicBtn.type = 'button';
        basicBtn.className = 'wood-btn wood-btn-primary battle-move-btn';
        basicBtn.dataset.testid = 'battle-move-basic';
        basicBtn.innerHTML = `<strong>${i18n.t('battle.basic_strike_name')}</strong><small>${i18n.t('element.aether')} · PWR 24 · STA 0</small>`;
        basicBtn.addEventListener('click', () => {
          this.session.selectBasicStrike();
        });
        list.appendChild(basicBtn);
      }

      this.commandBar.appendChild(list);
      this.commandBar.appendChild(this.createBackBtn());
      return;
    }

    if (this.subMenu === 'bag') {
      const list = document.createElement('div');
      list.className = 'battle-sub-grid';
      const inv = this.session.sim.inventory;
      const faintedIndex = this.session.roster.party.findIndex((m) => m.hp <= 0);

      for (const item of this.session.bundle.items.items) {
        const qty = inv[item.id] ?? 0;
        if (!item.usableInBattle || qty <= 0) continue;
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'wood-btn battle-move-btn';
        btn.dataset.testid = `battle-use-item-${item.id}`;
        const isRevive = item.effect.type === 'revive';
        if (isRevive && faintedIndex < 0) {
          btn.disabled = true;
        }
        btn.innerHTML = `<strong>${i18n.t(item.nameKey)}</strong><small>×${qty}</small>`;
        btn.addEventListener('click', () => {
          if (item.category === 'capture') {
            this.session.throwBattleOrb(item.id);
          } else {
            const targetIdx = isRevive ? faintedIndex : battle.activePartyIndex;
            if (targetIdx >= 0) {
              this.session.useBattleMedicine(item.id, targetIdx);
            }
          }
        });
        list.appendChild(btn);
      }

      if (list.children.length === 0) {
        const empty = document.createElement('span');
        empty.className = 'battle-prompt-text';
        empty.textContent = '0';
        list.appendChild(empty);
      }

      this.commandBar.appendChild(list);
      this.commandBar.appendChild(this.createBackBtn());
      return;
    }

    if (this.subMenu === 'party') {
      const list = document.createElement('div');
      list.className = 'battle-sub-grid';

      this.session.roster.party.forEach((member, idx) => {
        const spec = this.findSpecies(member.speciesId);
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'wood-btn battle-move-btn';
        btn.dataset.testid = `battle-switch-${idx}`;
        btn.disabled = member.hp <= 0 || idx === battle.activePartyIndex;
        btn.innerHTML = `<strong>${i18n.t(spec.nameKey)}</strong><small>Lv.${member.level} · HP ${member.hp}/${member.maxHp}</small>`;
        btn.addEventListener('click', () => {
          this.session.switchBattleCreature(idx);
        });
        list.appendChild(btn);
      });

      this.commandBar.appendChild(list);
      this.commandBar.appendChild(this.createBackBtn());
    }
  }

  private createBackBtn(): HTMLButtonElement {
    const back = document.createElement('button');
    back.type = 'button';
    back.className = 'wood-btn battle-back-btn';
    back.dataset.testid = 'battle-sub-back';
    back.textContent = this.session.i18n.t('battle.btn_back');
    back.addEventListener('click', () => {
      this.subMenu = 'root';
      this.renderCommandBar();
    });
    return back;
  }

  private findSpecies(speciesId: string) {
    return (
      this.session.creatureBundle.creatures.creatures.find((c) => c.id === speciesId) ??
      this.session.creatureBundle.creatures.creatures[0]
    );
  }

  private findMove(moveId: string): MoveConfig {
    return (
      this.session.creatureBundle.moves.moves.find((m) => m.id === moveId) ??
      this.session.creatureBundle.moves.moves[0]
    );
  }
}
