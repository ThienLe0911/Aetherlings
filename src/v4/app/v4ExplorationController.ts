import {
  V4_FORMS,
  V4_ZONE_NAMES,
  applySaveToState,
  createRegionStateFromSave,
  createV4ExplorationState,
  drainV4Events,
  extractSaveFromState,
  getCollectedSealCount,
  releaseV4Bash,
  startV4Attack,
  stepV4Exploration,
  switchV4Form,
  triggerV4Bash,
  triggerV4Dash
} from '../domain/explorationSim';
import type {
  V4ExplorationState,
  V4FormId,
  V7AbilityId,
  V7RegionId,
  V7RelicId,
  V7SaveData,
  V7UpgradeStat
} from '../domain/explorationTypes';
import {
  V7_ABILITY_META,
  V7_MAX_EQUIPPED_RELICS,
  V7_REGION_META,
  V7_RELIC_META,
  V7_TOTAL_SHARDS,
  V7_UPGRADE_META,
  V8_QUEST_META,
  claimQuestReward,
  clearSaveStorage,
  computeCompletionPercent,
  computeHeroBonuses,
  createDefaultSave,
  formatPlayTime,
  getComboRank,
  getNextUpgradeCost,
  getQuestProgress,
  loadSaveFromStorage,
  purchaseUpgrade,
  saveToStorage,
  serializeSave,
  toggleEquipRelic
} from '../domain/saveSystem';
import { ForestAudioEngine } from '../engine/forestAudio';
import { OriWorldRenderer } from '../engine/oriWorldRenderer';

type ModalTab = 'map' | 'upgrades' | 'journal';

function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className?: string,
  text?: string
): HTMLElementTagNameMap[K] {
  const n = document.createElement(tag);
  if (className) n.className = className;
  if (text !== undefined) n.textContent = text;
  return n;
}

export class V4ExplorationController {
  private uiLayer: HTMLElement;
  private renderer: OriWorldRenderer;
  private audio = new ForestAudioEngine();
  private saveData: V7SaveData;
  private state: V4ExplorationState;

  private keys = new Set<string>();
  private touchMoveX = 0;
  private touchDown = false;
  private touchJumpHeld = false;
  private qJump = false;
  private qAtk = false;
  private qSkill = false;
  private qDash = false;
  private qHeal = false;
  private qFlare = false;
  private qBash = false;
  private qBashRel = false;
  private qSlam = false;

  private formLabel: HTMLElement;
  private zoneLabel: HTMLElement;
  private hpFill: HTMLElement;
  private soulFill: HTMLElement;
  private sealDots: HTMLElement[] = [];
  private sealText: HTMLElement;
  private essenceText: HTMLElement;
  private shardText: HTMLElement;
  private whisperBox: HTMLElement;
  private whisperTitle: HTMLElement;
  private whisperBody: HTMLElement;
  private bossHud: HTMLElement;
  private bossNameEl: HTMLElement;
  private bossPhaseEl: HTMLElement;
  private bossFillEl: HTMLElement;
  private bossPoiseEl: HTMLElement;
  private comboHud: HTMLElement;
  private comboCountEl: HTMLElement;
  private comboRankEl: HTMLElement;
  private comboBarEl: HTMLElement;
  private counterCallout: HTMLElement;
  private npcPromptBtn: HTMLButtonElement;
  private npcBackdrop: HTMLElement;
  private npcBody: HTMLElement;
  private npcDialogOpen = false;
  private minimapCanvas: HTMLCanvasElement;
  private minimapCtx: CanvasRenderingContext2D | null;
  private titleScreen: HTMLElement;
  private titleVisible = true;
  private victoryBackdrop: HTMLElement;
  private victoryStatsEl: HTMLElement;
  private victoryOpen = false;
  private transitionVeil: HTMLElement;
  private camBtn: HTMLButtonElement;
  private audioBtn: HTMLButtonElement;
  private formBtns = new Map<V4FormId, HTMLButtonElement>();

  private modalBackdrop: HTMLElement;
  private modalBody: HTMLElement;
  private modalTabBtns = new Map<ModalTab, HTMLButtonElement>();
  private modalOpen = false;
  private activeTab: ModalTab = 'map';

  private rafId = 0;
  private lastTs = 0;
  private autoSaveAcc = 0;
  private loopPaused = false;

  constructor(canvas: HTMLCanvasElement, uiLayer: HTMLElement) {
    this.uiLayer = uiLayer;
    this.saveData = loadSaveFromStorage();
    this.state = createV4ExplorationState(this.saveData.heroForm, this.saveData.regionId);
    applySaveToState(this.state, this.saveData);
    this.audio.setRegionMood(this.state.regionId);
    this.renderer = new OriWorldRenderer(canvas, this.state);

    const top = el('div', 'v4-top');
    const status = el('div', 'v4-pill v4-status');
    const row = el('div', 'v4-status-row');
    this.formLabel = el('span', undefined, V4_FORMS[this.state.hero.form].name);
    this.zoneLabel = el('span', 'v4-zone', V4_ZONE_NAMES[this.state.zone]);
    row.append(this.formLabel, this.zoneLabel);

    const hpTrack = el('div', 'v4-hp-track');
    this.hpFill = el('div', 'v4-hp-fill');
    this.hpFill.style.width = '100%';
    hpTrack.append(this.hpFill);

    const soulTrack = el('div', 'v7-soul-track');
    this.soulFill = el('div', 'v7-soul-fill');
    soulTrack.append(this.soulFill);

    const sealRow = el('div', 'v4-seals');
    sealRow.dataset.testid = 'v4-seals-hud';
    for (let i = 0; i < 3; i += 1) {
      const dot = el('span', 'v4-seal-dot');
      this.sealDots.push(dot);
      sealRow.append(dot);
    }
    this.sealText = el('span', undefined, '0/3 Ấn Linh Hồn');
    sealRow.append(this.sealText);

    const resRow = el('div', 'v7-resources');
    this.essenceText = el('span', 'v7-essence', '✦ 0');
    this.essenceText.dataset.testid = 'v7-essence-hud';
    this.shardText = el('span', undefined, `◆ 0/${V7_TOTAL_SHARDS}`);
    this.shardText.dataset.testid = 'v7-shards-hud';
    resRow.append(this.essenceText, this.shardText);

    status.append(row, hpTrack, soulTrack, sealRow, resRow);

    const controls = el('div', 'v4-controls');
    this.camBtn = el('button', 'v4-btn', 'Vừa [V]');
    this.camBtn.dataset.testid = 'v4-btn-cam';
    this.camBtn.addEventListener('click', () => this.toggleCam());

    this.audioBtn = el('button', 'v4-btn', this.audio.isMuted() ? 'Im [M]' : 'Nhạc [M]');
    this.audioBtn.dataset.testid = 'v4-btn-audio';
    this.audioBtn.addEventListener('click', () => this.toggleAudio());

    const mapBtn = el('button', 'v4-btn', 'Bản Đồ [Tab]');
    mapBtn.dataset.testid = 'v4-btn-map';
    mapBtn.addEventListener('click', () => this.toggleModal('map'));

    controls.append(this.camBtn, this.audioBtn, mapBtn);

    (['moonlit', 'knight'] as V4FormId[]).forEach((fid) => {
      const active = this.state.hero.form === fid ? ' active' : '';
      const b = el('button', `v4-btn${active}`, `${V4_FORMS[fid].name} [${V4_FORMS[fid].order}]`);
      b.dataset.form = fid;
      b.dataset.testid = `v4-form-${fid}`;
      b.addEventListener('click', () => this.doSwitch(fid));
      controls.append(b);
      this.formBtns.set(fid, b);
    });
    top.append(status, controls);

    this.whisperBox = el('div', 'v4-whisper visible');
    this.whisperBox.dataset.testid = 'v4-whisper';
    this.whisperTitle = el('div', 'v4-whisper-title', this.state.whisperTitle ?? '');
    this.whisperBody = el('div', 'v4-whisper-text', this.state.whisperText ?? '');
    this.whisperBox.append(this.whisperTitle, this.whisperBody);

    this.bossHud = el('div', 'v7-boss-hud');
    this.bossHud.dataset.testid = 'v7-boss-hud';
    const bHead = el('div', 'v7-boss-head');
    this.bossNameEl = el('span', undefined, 'Hộ Vệ Rễ Gai');
    this.bossPhaseEl = el('span', 'v7-boss-phase', 'PHA I');
    bHead.append(this.bossNameEl, this.bossPhaseEl);
    const bTrack = el('div', 'v7-boss-track');
    this.bossFillEl = el('div', 'v7-boss-fill');
    bTrack.append(this.bossFillEl);
    const pTrack = el('div', 'v7-boss-poise-track');
    this.bossPoiseEl = el('div', 'v7-boss-poise-fill');
    pTrack.append(this.bossPoiseEl);
    this.bossHud.append(bHead, bTrack, pTrack);

    // V8.0 Combo Rank Meter HUD
    this.comboHud = el('div', 'v8-combo-hud');
    this.comboHud.dataset.testid = 'v8-combo-hud';
    const cTop = el('div', 'v8-combo-top');
    this.comboCountEl = el('span', 'v8-combo-count', 'x2');
    this.comboRankEl = el('span', 'v8-combo-rank', 'HẠNG D');
    cTop.append(this.comboCountEl, this.comboRankEl);
    const cTrack = el('div', 'v8-combo-track');
    this.comboBarEl = el('div', 'v8-combo-bar');
    cTrack.append(this.comboBarEl);
    this.comboHud.append(cTop, cTrack);

    this.counterCallout = el('div', 'v8-counter-callout', 'PHẢN ĐÒN HOÀN HẢO! +25 LINH LỰC');

    // V8.0 Ancient Owl Sage NPC prompt & illustrated quest dialog (XSS-safe!)
    this.npcPromptBtn = el('button', 'v8-npc-prompt', 'Nhấn [T] trò chuyện với Cụ Cú Cổ Ngữ');
    this.npcPromptBtn.dataset.testid = 'v8-npc-prompt';
    this.npcPromptBtn.addEventListener('click', () => this.openNpcDialog());

    this.npcBackdrop = el('div', 'v7-modal-backdrop');
    this.npcBackdrop.dataset.testid = 'v8-npc-dialog';
    this.npcBackdrop.addEventListener('click', (e) => {
      if (e.target === this.npcBackdrop) this.closeNpcDialog();
    });
    const nCard = el('div', 'v7-modal v8-npc-card');
    const nHead = el('div', 'v7-modal-header');
    nHead.append(el('div', 'v7-card-title', 'Cụ Cú Cổ Ngữ — Nhiệm Vụ Rừng Cổ'));
    const nClose = el('button', 'v7-action-btn', 'Đóng [Esc]');
    nClose.addEventListener('click', () => this.closeNpcDialog());
    nHead.append(nClose);
    this.npcBody = el('div', 'v7-modal-body');
    nCard.append(nHead, this.npcBody);
    this.npcBackdrop.append(nCard);

    this.transitionVeil = el('div', 'v7-transition-veil');

    // Live Minimap Canvas (desktop, bottom-right)
    this.minimapCanvas = document.createElement('canvas');
    this.minimapCanvas.width = 212;
    this.minimapCanvas.height = 58;
    this.minimapCanvas.className = 'v7-minimap';
    this.minimapCanvas.dataset.testid = 'v7-minimap';
    this.minimapCtx = this.minimapCanvas.getContext('2d');

    // Live Title Screen overlay directly atop the live animated 3D world!
    const hasProgress =
      this.saveData.playTimeSec > 3 ||
      this.saveData.essence > 0 ||
      this.saveData.collectedShards.length > 0 ||
      this.saveData.defeatedBosses.length > 0;
    const curRegionName = V7_REGION_META.find((r) => r.id === this.state.regionId)?.name ?? 'Thung Lũng Cổ Thụ';
    this.titleScreen = el('div', 'v7-title-screen');
    this.titleScreen.dataset.testid = 'v7-title-screen';
    const tLogo = el('div', 'v7-title-logo', 'AETHERLINGS');
    const tSub = el('div', 'v7-title-sub', 'Khúc Hát Rừng Cổ — Phần 1');
    const tMeta = el(
      'div',
      'v7-title-meta',
      hasProgress
        ? `${curRegionName} • ${computeCompletionPercent(this.saveData)}% hoàn thành`
        : '5 Vùng Đất • 3 Boss Cổ Đại • 2 Dạng Tinh Linh'
    );
    const tActions = el('div', 'v7-title-actions');
    const startBtn = el(
      'button',
      'v7-start-btn',
      hasProgress ? 'Tiếp Tục Hành Trình' : 'Bắt Đầu Hành Trình'
    );
    startBtn.dataset.testid = 'v7-start-btn';
    startBtn.addEventListener('click', () => {
      this.audio.unlock();
      this.dismissTitle();
    });
    tActions.append(startBtn);
    if (hasProgress) {
      const freshBtn = el('button', 'v7-start-btn secondary', 'Hành Trình Mới');
      freshBtn.addEventListener('click', () => {
        this.audio.unlock();
        clearSaveStorage();
        this.saveData = createDefaultSave();
        this.state = createV4ExplorationState('moonlit', 'ancient_canopy');
        applySaveToState(this.state, this.saveData);
        this.renderer.rebuildRegion(this.state);
        this.audio.setRegionMood('ancient_canopy');
        this.syncHud();
        this.dismissTitle();
      });
      tActions.append(freshBtn);
    }
    this.titleScreen.append(tLogo, tSub, tMeta, tActions);

    // Part 1 Victory Modal (Sea of Mists Gate -> Part 2 Hook!)
    this.victoryBackdrop = el('div', 'v7-modal-backdrop');
    this.victoryBackdrop.dataset.testid = 'v7-victory-modal';
    const vCard = el('div', 'v7-modal v7-victory-card');
    vCard.append(
      el('div', 'v7-title-logo', 'CHIẾN THẮNG'),
      el('div', 'v7-title-sub', 'Khúc Hát Rừng Cổ — Hoàn Thành Phần 1')
    );
    this.victoryStatsEl = el('div', 'v7-stat-row');
    vCard.append(
      this.victoryStatsEl,
      el(
        'div',
        'v7-card-sub',
        'Cổng Biển Sương đã mở — hãy lưu giữ file hành trình để bước tiếp vào Chương II!'
      )
    );
    const vActions = el('div', 'v7-row-actions');
    const keepBtn = el('button', 'v7-start-btn', 'Tiếp Tục Khám Phá');
    keepBtn.addEventListener('click', () => {
      this.victoryOpen = false;
      this.victoryBackdrop.classList.remove('open');
    });
    const expBtn = el('button', 'v7-start-btn secondary', 'Xuất File Lưu Phần 2 (.json)');
    expBtn.addEventListener('click', () => {
      this.persistSave();
      const blob = new Blob([serializeSave(this.saveData)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'aetherlings-part1-complete.json';
      a.click();
      URL.revokeObjectURL(url);
    });
    vActions.append(keepBtn, expBtn);
    vCard.append(vActions);
    this.victoryBackdrop.append(vCard);

    const legend = el(
      'div',
      'v4-legend',
      'A/D Đi • W/Space Nhảy • J Đánh • ↓+J Pogo • ↓+E Dậm • F/Chuột phải Bật Bash • H Hồi • R Quang Cầu • Shift Lướt • T Cụ Cú • Tab Bản đồ'
    );

    // XSS-safe World Map / Upgrade Altar / Journal & Save Modal
    this.modalBackdrop = el('div', 'v7-modal-backdrop');
    this.modalBackdrop.dataset.testid = 'v7-modal';
    this.modalBackdrop.addEventListener('click', (e) => {
      if (e.target === this.modalBackdrop) this.closeModal();
    });
    const modal = el('div', 'v7-modal');
    const mHead = el('div', 'v7-modal-header');
    const tabs = el('div', 'v7-tabs');
    (
      [
        ['map', 'Bản Đồ 5 Vùng'],
        ['upgrades', 'Đền Nâng Cấp'],
        ['journal', 'Nhật Ký & Lưu Trữ']
      ] as [ModalTab, string][]
    ).forEach(([id, label]) => {
      const tb = el('button', 'v7-tab', label);
      tb.dataset.testid = `v7-tab-${id}`;
      tb.addEventListener('click', () => {
        this.activeTab = id;
        this.renderModalContent();
      });
      this.modalTabBtns.set(id, tb);
      tabs.append(tb);
    });
    const closeBtn = el('button', 'v7-action-btn', 'Đóng [Esc]');
    closeBtn.dataset.testid = 'v7-modal-close';
    closeBtn.addEventListener('click', () => this.closeModal());
    mHead.append(tabs, closeBtn);

    this.modalBody = el('div', 'v7-modal-body');
    modal.append(mHead, this.modalBody);
    this.modalBackdrop.append(modal);

    // Mobile controls
    const mob = el('div', 'v4-mobile');
    mob.dataset.testid = 'v4-mobile';
    const pl = el('div', 'v4-pad-l');
    const pr = el('div', 'v4-pad-r');

    const bindMove = (b: HTMLButtonElement, d: number) => {
      b.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        this.audio.unlock();
        this.touchMoveX = d;
      });
      const rel = () => {
        if (this.touchMoveX === d) this.touchMoveX = 0;
      };
      b.addEventListener('pointerup', rel);
      b.addEventListener('pointercancel', rel);
      b.addEventListener('pointerleave', rel);
    };
    const lb = el('button', 'v4-touch', '◀');
    const rb = el('button', 'v4-touch', '▶');
    const db = el('button', 'v4-touch', '▼');
    db.dataset.testid = 'v4-touch-down';
    db.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      this.audio.unlock();
      this.touchDown = true;
    });
    const relDown = () => (this.touchDown = false);
    db.addEventListener('pointerup', relDown);
    db.addEventListener('pointercancel', relDown);
    db.addEventListener('pointerleave', relDown);
    bindMove(lb, -1);
    bindMove(rb, 1);
    pl.append(lb, db, rb);

    const mkAct = (txt: string, id: string, cls: string, fn: () => void) => {
      const b = el('button', `v4-touch ${cls}`, txt);
      b.dataset.testid = id;
      b.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        this.audio.unlock();
        fn();
      });
      return b;
    };
    const jb = mkAct('NHẢY', 'v4-touch-jump', '', () => {
      this.qJump = true;
      this.touchJumpHeld = true;
    });
    const relJump = () => (this.touchJumpHeld = false);
    jb.addEventListener('pointerup', relJump);
    jb.addEventListener('pointercancel', relJump);
    jb.addEventListener('pointerleave', relJump);
    pr.append(
      jb,
      mkAct('LƯỚT', 'v4-touch-dash', '', () => (this.qDash = true)),
      mkAct('BẬT', 'v8-touch-bash', '', () => (this.qBash = true)),
      mkAct('HỒI', 'v4-touch-heal', '', () => (this.qHeal = true)),
      mkAct('CHIÊU', 'v4-touch-skill', '', () => (this.qSkill = true)),
      mkAct('ĐÁNH', 'v4-touch-attack', 'primary', () => (this.qAtk = true))
    );
    mob.append(pl, pr);

    while (this.uiLayer.firstChild) this.uiLayer.removeChild(this.uiLayer.firstChild);
    this.uiLayer.append(
      top,
      this.bossHud,
      this.comboHud,
      this.counterCallout,
      this.minimapCanvas,
      this.npcPromptBtn,
      this.whisperBox,
      legend,
      mob,
      this.modalBackdrop,
      this.npcBackdrop,
      this.victoryBackdrop,
      this.titleScreen,
      this.transitionVeil
    );

    canvas.addEventListener('pointerdown', this.handleCanvasPointer);
    canvas.addEventListener('contextmenu', this.handleContextMenu);
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleBlur);

    this.syncHud();
    this.handleResize();
    this.exposeDebug();
    this.lastTs = performance.now();
    this.rafId = requestAnimationFrame(this.loop);
  }

  private dismissTitle(instant = false): void {
    if (!this.titleVisible && !instant) return;
    this.titleVisible = false;
    this.titleScreen.classList.add('hidden');
    if (instant) this.titleScreen.classList.add('instant');
  }

  private openVictoryModal(): void {
    this.persistSave();
    this.victoryOpen = true;
    this.audio.playEvent({ type: 'part1_victory' });
    this.clearNode(this.victoryStatsEl);
    this.victoryStatsEl.append(
      el('span', undefined, `Hoàn thành: ${computeCompletionPercent(this.saveData)}%`),
      el('span', undefined, `Boss: ${this.saveData.defeatedBosses.length}/3`),
      el('span', undefined, `Mảnh Hồn: ${this.saveData.collectedShards.length}/${V7_TOTAL_SHARDS}`),
      el('span', undefined, `Bia Ký Ức: ${this.saveData.discoveredLore.length}/15`),
      el('span', undefined, `⏱ ${formatPlayTime(this.state.playTimeSec)}`)
    );
    this.victoryBackdrop.classList.add('open');
  }

  private renderMinimap(): void {
    const ctx = this.minimapCtx;
    if (!ctx) return;
    const w = this.minimapCanvas.width;
    const h = this.minimapCanvas.height;
    ctx.clearRect(0, 0, w, h);

    const span = Math.max(1, this.state.maxX - this.state.minX);
    const mapX = (wx: number) => 10 + ((wx - this.state.minX) / span) * (w - 20);
    const mapY = (wy: number) => h - 14 - Math.max(-5, Math.min(15, wy)) * 2.1;

    // Ground baseline
    ctx.strokeStyle = 'rgba(110, 231, 183, 0.35)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(10, mapY(0));
    ctx.lineTo(w - 10, mapY(0));
    ctx.stroke();

    // Platforms
    ctx.fillStyle = 'rgba(148, 163, 184, 0.45)';
    for (const p of this.state.platforms) {
      if (p.crumble && p.crumbleState === 'gone') continue;
      const px = mapX(p.x - p.width * 0.5);
      const pw = Math.max(3, (p.width / span) * (w - 20));
      ctx.fillRect(px, mapY(p.y) - 1, pw, 2);
    }

    // Sanctuary Shrines
    for (const sh of this.state.sanctuaries) {
      ctx.fillStyle = sh.discovered ? '#7ef9ff' : '#475569';
      ctx.beginPath();
      ctx.arc(mapX(sh.x), mapY(sh.y) - 2, 3, 0, Math.PI * 2);
      ctx.fill();
    }

    // Portals
    for (const pt of this.state.portals) {
      ctx.fillStyle = pt.id === 'portal_c5_to_part2' ? '#fde047' : '#c084fc';
      ctx.fillRect(mapX(pt.x) - 2, mapY(pt.y) - 7, 4, 8);
    }

    // Treasure '?' markers (uncollected Seals, Shards, Relics!)
    ctx.font = 'bold 9px system-ui';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fde047';
    for (const s of this.state.seals) {
      if (!s.collected) ctx.fillText('?', mapX(s.x), mapY(s.y) + 2);
    }
    ctx.fillStyle = '#7dd3fc';
    for (const sd of this.state.soulShards) {
      if (!sd.collected) ctx.fillText('◆', mapX(sd.x), mapY(sd.y) + 2);
    }
    ctx.fillStyle = '#fbbf24';
    for (const r of this.state.relics) {
      if (!r.collected) ctx.fillText('✦', mapX(r.x), mapY(r.y) + 2);
    }

    // Unopened Treasure Chests & Owl NPC markers
    ctx.fillStyle = '#fbbf24';
    for (const ch of this.state.chests) {
      if (!ch.opened) ctx.fillRect(mapX(ch.x) - 2, mapY(ch.y) - 4, 4, 4);
    }
    ctx.fillStyle = '#6ee7b7';
    for (const npc of this.state.npcs) {
      ctx.beginPath();
      ctx.arc(mapX(npc.x), mapY(npc.y) - 4, 2.8, 0, Math.PI * 2);
      ctx.fill();
    }

    // Live Boss marker
    for (const enemy of this.state.wolves) {
      if (
        enemy.alive &&
        (enemy.enemyKind === 'boss_root_warden' ||
          enemy.enemyKind === 'boss_primal_wolf' ||
          enemy.enemyKind === 'boss_elder_shade')
      ) {
        ctx.fillStyle = '#fb7185';
        ctx.beginPath();
        ctx.arc(mapX(enemy.x), mapY(enemy.y) - 4, 4, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Hero beacon
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(mapX(this.state.hero.x), mapY(this.state.hero.y) - 2, 3.2, 0, Math.PI * 2);
    ctx.fill();
  }

  private persistSave(): void {
    this.saveData = extractSaveFromState(this.state, this.saveData);
    saveToStorage(this.saveData);
  }

  private transitionToRegion(targetRegion: V7RegionId, spawnX?: number): void {
    this.persistSave();
    this.transitionVeil.classList.add('active');
    this.state = createRegionStateFromSave(this.saveData, targetRegion, spawnX);
    this.saveData = extractSaveFromState(this.state, this.saveData);
    saveToStorage(this.saveData);
    this.renderer.rebuildRegion(this.state);
    this.audio.setRegionMood(targetRegion);
    this.syncHud();
    this.renderer.render(this.state, 0.016, true);
    window.setTimeout(() => this.transitionVeil.classList.remove('active'), 260);
  }

  private toggleModal(tab?: ModalTab): void {
    this.audio.unlock();
    if (this.modalOpen && (!tab || tab === this.activeTab)) {
      this.closeModal();
      return;
    }
    this.activeTab = tab ?? this.activeTab;
    this.modalOpen = true;
    this.persistSave();
    this.modalBackdrop.classList.add('open');
    this.renderModalContent();
  }

  private closeModal(): void {
    this.modalOpen = false;
    this.modalBackdrop.classList.remove('open');
  }

  private openNpcDialog(): void {
    this.audio.unlock();
    this.dismissTitle();
    this.persistSave();
    this.npcDialogOpen = true;
    this.npcBackdrop.classList.add('open');
    this.renderNpcDialogContent();
  }

  private closeNpcDialog(): void {
    this.npcDialogOpen = false;
    this.npcBackdrop.classList.remove('open');
  }

  private renderNpcDialogContent(): void {
    this.clearNode(this.npcBody);
    const npc = this.state.npcs[0];
    const header = el('div', 'v8-npc-intro');
    const portrait = document.createElement('img');
    portrait.src = `${import.meta.env?.BASE_URL ?? './'}assets/v8/npc_owl_sage.png`;
    portrait.alt = 'Cụ Cú Cổ Ngữ';
    portrait.className = 'v8-npc-portrait';
    const textWrap = el('div');
    textWrap.append(
      el('div', 'v7-card-title', npc?.title ?? 'Người Giữ Bí Ẩn Rừng Cổ'),
      el('div', 'v8-npc-quote', npc?.greeting ?? 'Chào Tinh Linh trẻ!')
    );
    header.append(portrait, textWrap);
    this.npcBody.append(header);

    for (const q of V8_QUEST_META) {
      const prog = getQuestProgress(this.saveData, q.id);
      const card = el('div', `v7-card${prog.claimed ? ' locked' : ''}`);
      const left = el('div');
      left.append(
        el('div', 'v7-card-title', `${q.title} (+${q.rewardEssence} ✦)`),
        el('div', 'v7-card-sub', `${q.desc} — Tiến độ: ${prog.current}/${prog.target}`)
      );
      const btn = el(
        'button',
        'v7-action-btn',
        prog.claimed ? 'Đã Nhận ✓' : prog.ready ? 'Nhận Thưởng' : `${prog.current}/${prog.target}`
      );
      btn.dataset.testid = `v8-claim-quest-${q.id}`;
      btn.disabled = !prog.ready || prog.claimed;
      btn.addEventListener('click', () => {
        this.saveData = extractSaveFromState(this.state, this.saveData);
        const res = claimQuestReward(this.saveData, q.id);
        if (res.ok) {
          this.saveData = res.save;
          this.state.essence = res.save.essence;
          this.state.completedQuests = [...(res.save.completedQuests ?? [])];
          saveToStorage(this.saveData);
          this.audio.playEvent({ type: 'quest_completed' });
          this.syncHud();
          this.renderNpcDialogContent();
        }
      });
      card.append(left, btn);
      this.npcBody.append(card);
    }
  }

  private clearNode(node: HTMLElement): void {
    while (node.firstChild) node.removeChild(node.firstChild);
  }

  private renderModalContent(): void {
    for (const [id, btn] of this.modalTabBtns.entries()) {
      btn.classList.toggle('active', id === this.activeTab);
    }
    this.clearNode(this.modalBody);

    if (this.activeTab === 'map') {
      const pct = computeCompletionPercent(this.saveData);
      const summary = el('div', 'v7-stat-row');
      summary.append(
        el('span', undefined, `Tiến độ Phần 1: ${pct}%`),
        el('span', undefined, `✦ Tinh Hoa: ${this.state.essence}`),
        el('span', undefined, `◆ Mảnh Hồn: ${this.saveData.collectedShards.length}/${V7_TOTAL_SHARDS}`),
        el('span', undefined, `⏱ ${formatPlayTime(this.state.playTimeSec)}`)
      );
      this.modalBody.append(summary);

      for (const r of V7_REGION_META) {
        const unlocked = this.saveData.unlockedRegions.includes(r.id);
        const current = this.state.regionId === r.id;
        const card = el('div', `v7-card${unlocked ? '' : ' locked'}`);
        const left = el('div');
        left.append(
          el('div', 'v7-card-title', `${r.order}. ${r.name}${current ? ' (Hiện tại)' : ''}`),
          el('div', 'v7-card-sub', r.subtitle)
        );
        if (unlocked && !current) {
          const goBtn = el('button', 'v7-action-btn', 'Dịch Chuyển');
          goBtn.dataset.testid = `v7-travel-${r.id}`;
          goBtn.addEventListener('click', () => {
            this.closeModal();
            this.transitionToRegion(r.id);
          });
          card.append(left, goBtn);
        } else {
          const badge = el('span', 'v7-action-btn', current ? 'Đang ở đây' : 'Đang khóa');
          card.append(left, badge);
        }
        this.modalBody.append(card);
      }

      const abTitle = el('div', 'v7-card-title', 'Kỹ Năng Cổ Ngữ');
      this.modalBody.append(abTitle);
      const abRow = el('div', 'v7-abilities-row');
      (
        ['double_jump', 'wall_jump', 'shadow_dash', 'spirit_slam', 'star_flare'] as V7AbilityId[]
      ).forEach((ab) => {
        const has = this.state.unlockedAbilities.includes(ab);
        const meta = V7_ABILITY_META[ab];
        const chip = el('span', `v7-ability-chip${has ? '' : ' locked'}`, `${has ? '✓' : '🔒'} ${meta.label}`);
        chip.title = meta.desc;
        chip.dataset.testid = `v7-ability-${ab}`;
        abRow.append(chip);
      });
      this.modalBody.append(abRow);

      const shrinesTitle = el('div', 'v7-card-title', 'Dịch chuyển nhanh — Đền Trăng đã mở');
      this.modalBody.append(shrinesTitle);
      const grid = el('div', 'v7-grid');
      for (const sh of this.state.sanctuaries) {
        const card = el('div', `v7-card${sh.discovered ? '' : ' locked'}`);
        const left = el('div');
        left.append(
          el('div', 'v7-card-title', sh.name),
          el('div', 'v7-card-sub', sh.discovered ? 'Sẵn sàng dịch chuyển & hồi máu' : 'Hãy khám phá đến đây để mở khóa')
        );
        const goBtn = el('button', 'v7-action-btn', this.state.activeShrineId === sh.id ? 'Điểm lưu' : 'Tới ngay');
        goBtn.disabled = !sh.discovered;
        goBtn.addEventListener('click', () => {
          this.state.hero.x = sh.x;
          this.state.hero.y = sh.y;
          this.state.hero.vx = 0;
          this.state.hero.vy = 0;
          this.state.hero.hp = this.state.hero.maxHp;
          this.state.activeShrineId = sh.id;
          this.persistSave();
          this.closeModal();
        });
        card.append(left, goBtn);
        grid.append(card);
      }
      this.modalBody.append(grid);
    } else if (this.activeTab === 'upgrades') {
      const topRow = el('div', 'v7-stat-row');
      topRow.append(
        el('span', 'v7-essence', `✦ Tinh Hoa hiện có: ${this.state.essence}`),
        el('span', undefined, `HP tối đa: ${this.state.hero.maxHp}`),
        el('span', undefined, `ATK thưởng: +${this.state.bonuses.bonusAtk}`)
      );
      this.modalBody.append(topRow);

      const grid = el('div', 'v7-grid');
      (['hp', 'atk', 'wisp', 'dash'] as V7UpgradeStat[]).forEach((stat) => {
        const meta = V7_UPGRADE_META[stat];
        const lv = this.saveData.upgrades[stat];
        const cost = getNextUpgradeCost(this.saveData, stat);

        const card = el('div', 'v7-card');
        const left = el('div');
        left.append(el('div', 'v7-card-title', `${meta.label} (Cấp ${lv}/${meta.maxLevel})`), el('div', 'v7-card-sub', meta.desc));
        const dots = el('div', 'v7-dots');
        for (let i = 0; i < meta.maxLevel; i += 1) {
          dots.append(el('span', `v7-dot${i < lv ? ' on' : ''}`));
        }
        left.append(dots);

        const btn = el('button', 'v7-action-btn', cost === null ? 'Tối đa' : `✦ ${cost}`);
        btn.dataset.testid = `v7-upg-${stat}`;
        btn.disabled = cost === null || this.state.essence < cost;
        btn.addEventListener('click', () => {
          this.saveData = extractSaveFromState(this.state, this.saveData);
          const res = purchaseUpgrade(this.saveData, stat);
          if (res.ok) {
            this.saveData = res.save;
            this.state.essence = res.save.essence;
            this.state.atkUpgradeLevel = res.save.upgrades.atk;
            this.state.bonuses = computeHeroBonuses(res.save);
            this.state.hero.maxHp = 100 + this.state.bonuses.bonusMaxHp;
            this.state.hero.hp = this.state.hero.maxHp;
            saveToStorage(this.saveData);
            this.audio.playEvent({ type: 'seal_collect' });
            this.syncHud();
            this.renderModalContent();
          }
        });
        card.append(left, btn);
        grid.append(card);
      });
      this.modalBody.append(grid);

      const relTitle = el(
        'div',
        'v7-card-title',
        `Ngọc Cổ Ngữ (Đang lắp: ${this.saveData.equippedRelics.length}/${V7_MAX_EQUIPPED_RELICS})`
      );
      this.modalBody.append(relTitle);
      const relGrid = el('div', 'v7-grid');
      (
        ['relic_vampire_petal', 'relic_shadow_burst', 'relic_long_blade', 'relic_iron_bark'] as V7RelicId[]
      ).forEach((rid) => {
        const owned = this.saveData.collectedRelics.includes(rid);
        const eq = this.saveData.equippedRelics.includes(rid);
        const meta = V7_RELIC_META[rid];
        const card = el('div', `v7-card v7-relic-card${eq ? ' equipped' : ''}${owned ? '' : ' locked'}`);
        const left = el('div');
        left.append(
          el('div', 'v7-card-title', meta.label),
          el('div', 'v7-card-sub', owned ? meta.desc : 'Chưa tìm thấy — hãy khám phá các vùng!')
        );
        const btn = el('button', 'v7-action-btn', eq ? 'Đang lắp ✓' : owned ? 'Lắp' : 'Khóa');
        btn.dataset.testid = `v7-relic-${rid}`;
        btn.disabled = !owned || (!eq && this.saveData.equippedRelics.length >= V7_MAX_EQUIPPED_RELICS);
        btn.addEventListener('click', () => {
          this.saveData = extractSaveFromState(this.state, this.saveData);
          const res = toggleEquipRelic(this.saveData, rid);
          if (res.ok) {
            this.saveData = res.save;
            this.state.equippedRelics = [...res.save.equippedRelics];
            saveToStorage(this.saveData);
            this.audio.playEvent({ type: 'seal_collect' });
            this.renderModalContent();
          }
        });
        card.append(left, btn);
        relGrid.append(card);
      });
      this.modalBody.append(relGrid);
    } else {
      const pct = computeCompletionPercent(this.saveData);
      const stats = el('div', 'v7-stat-row');
      stats.append(
        el('span', undefined, `Hoàn thành Phần 1: ${pct}%`),
        el('span', undefined, `Thời gian: ${formatPlayTime(this.state.playTimeSec)}`),
        el('span', undefined, `Bia Ký Ức: ${this.saveData.discoveredLore.length}/15`),
        el('span', undefined, `Boss đã hạ: ${this.saveData.defeatedBosses.length}/3`)
      );
      this.modalBody.append(stats);

      const actions = el('div', 'v7-row-actions');
      const saveBtn = el('button', 'v7-action-btn', 'Lưu Ngay');
      saveBtn.addEventListener('click', () => {
        this.persistSave();
        saveBtn.textContent = 'Đã lưu ✓';
      });
      const exportBtn = el('button', 'v7-action-btn', 'Tải File Lưu (.json)');
      exportBtn.addEventListener('click', () => {
        this.persistSave();
        const blob = new Blob([serializeSave(this.saveData)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'aetherlings-part1-save.json';
        a.click();
        URL.revokeObjectURL(url);
      });
      const resetBtn = el('button', 'v7-action-btn danger', 'Chơi Mới');
      resetBtn.addEventListener('click', () => {
        clearSaveStorage();
        this.saveData = createDefaultSave();
        this.state = createV4ExplorationState('moonlit', 'ancient_canopy');
        applySaveToState(this.state, this.saveData);
        this.renderer.rebuildRegion(this.state);
        this.audio.setRegionMood('ancient_canopy');
        this.syncHud();
        this.closeModal();
      });
      actions.append(saveBtn, exportBtn, resetBtn);
      this.modalBody.append(actions);

      const loreTitle = el('div', 'v7-card-title', 'Các Bia Ký Ức đã khám phá');
      this.modalBody.append(loreTitle);
      const discovered = this.state.loreStones.filter((l) => l.discovered);
      if (discovered.length === 0) {
        this.modalBody.append(el('div', 'v7-card-sub', 'Chưa tìm thấy Bia Ký Ức nào. Hãy khám phá khu rừng sâu!'));
      } else {
        for (const l of discovered) {
          const card = el('div', 'v7-card');
          const left = el('div');
          left.append(el('div', 'v7-card-title', l.title), el('div', 'v7-card-sub', l.whisper));
          card.append(left);
          this.modalBody.append(card);
        }
      }
    }
  }

  private exposeDebug(): void {
    (window as unknown as Record<string, unknown>).__AETHERLINGS_V4_DEBUG__ = {
      getState: () => {
        const activeBoss = this.state.wolves.find((w) => w.id === this.state.activeBossId && w.alive);
        return {
          x: this.state.hero.x,
          y: this.state.hero.y,
          regionId: this.state.regionId,
          form: this.state.hero.form,
          zone: this.state.zone,
          action: this.state.hero.action,
          attackPhase: this.state.hero.attackPhase,
          seals: getCollectedSealCount(this.state),
          essence: this.state.essence,
          shards: this.saveData.collectedShards.length,
          gateState: this.state.gateState,
          brambleBroken: this.state.brambleWall.broken,
          mysteryRevealed: this.state.mysteryRevealed,
          activeBossId: this.state.activeBossId,
          activeBossHp: activeBoss?.hp ?? 0,
          activeBossPhase: activeBoss?.bossPhase ?? 0,
          unlockedAbilities: [...this.state.unlockedAbilities],
          defeatedBosses: [...this.state.defeatedBosses],
          unlockedRegions: [...this.saveData.unlockedRegions],
          part1Completed: this.state.part1Completed,
          modelsReady: this.renderer.areModelsReady()
        };
      },
      dismissTitle: () => this.dismissTitle(true),
      triggerVictory: () => {
        this.dismissTitle(true);
        this.state.part1Completed = true;
        this.openVictoryModal();
      },
      travelToRegion: (regionId: V7RegionId, spawnX?: number) => {
        this.dismissTitle(true);
        this.transitionToRegion(regionId, spawnX);
      },
      openRegionGate: () => {
        this.dismissTitle(true);
        this.state.seals.forEach((s) => (s.collected = true));
        this.state.gateState = 'open';
        this.state.gateOpenProgress = 1;
      },
      damageActiveBoss: (amount: number) => {
        this.dismissTitle(true);
        const b = this.state.wolves.find(
          (w) =>
            (w.enemyKind === 'boss_root_warden' ||
              w.enemyKind === 'boss_primal_wolf' ||
              w.enemyKind === 'boss_elder_shade') &&
            w.alive
        );
        if (!b) return;
        this.state.gateState = 'open';
        this.state.hero.x = Math.max(this.state.gateX + 3.0, b.x - 2.1);
        this.state.hero.y = 0;
        this.state.hero.facing = 1;
        this.state.activeBossId = b.id;
        b.hp = Math.max(1, b.hp - Math.max(0, amount - 26));
        startV4Attack(this.state, 'combo');
        for (let i = 0; i < 20; i += 1) {
          stepV4Exploration(this.state, { moveX: 0 }, 0.016);
        }
        this.persistSave();
        this.syncHud();
      },
      grantRelic: (rid: V7RelicId, equip = true) => {
        if (!this.saveData.collectedRelics.includes(rid)) this.saveData.collectedRelics.push(rid);
        for (const r of this.state.relics) if (r.id === rid) r.collected = true;
        if (equip) {
          const res = toggleEquipRelic(this.saveData, rid);
          if (res.ok) {
            this.saveData = res.save;
            this.state.equippedRelics = [...res.save.equippedRelics];
          }
        }
        saveToStorage(this.saveData);
        this.syncHud();
      },
      claimStarAltar: () => {
        if (typeof this.state.starAltarX !== 'number') return;
        this.state.gateState = 'open';
        this.state.hero.x = this.state.starAltarX;
        this.state.hero.y = 0;
        stepV4Exploration(this.state, { moveX: 0 }, 0.02);
        this.persistSave();
        this.syncHud();
      },
      teleport: (x: number, y = 0, facing: 1 | -1 = 1) => {
        this.dismissTitle(true);
        this.state.hero.x = x;
        this.state.hero.y = y;
        this.state.hero.vx = 0;
        this.state.hero.vy = 0;
        this.state.hero.grounded = y === 0;
        this.state.hero.facing = facing;
      },
      switchForm: (f: V4FormId) => {
        this.state.hero.formSwitchCooldown = 0;
        return this.doSwitch(f);
      },
      setCameraWide: (wide: boolean) => {
        this.renderer.setWideMode(wide);
        this.syncCamLabel();
      },
      setZoomLevel: (level: 0 | 1 | 2) => {
        this.renderer.setZoomLevel(level);
        this.syncCamLabel();
      },
      getZoomLevel: () => this.renderer.getZoomLevel(),
      collectAllSeals: () => {
        this.state.seals.forEach((s) => (s.collected = true));
      },
      addEssence: (amount: number) => {
        this.state.essence += amount;
        this.persistSave();
        this.syncHud();
      },
      openMapModal: (tab: ModalTab = 'map') => {
        this.dismissTitle(true);
        this.activeTab = tab;
        this.modalOpen = true;
        this.persistSave();
        this.modalBackdrop.classList.add('open');
        this.renderModalContent();
      },
      closeMapModal: () => this.closeModal(),
      openNpcDialog: () => this.openNpcDialog(),
      closeNpcDialog: () => this.closeNpcDialog(),
      triggerBash: (dirX = 0.72, dirY = 0.7) => {
        this.dismissTitle(true);
        return triggerV4Bash(this.state, dirX, dirY);
      },
      releaseBash: (dirX?: number, dirY?: number) => releaseV4Bash(this.state, dirX, dirY),
      setCombo: (count: number) => {
        this.state.hero.comboCount = count;
        this.state.hero.comboTimer = count > 0 ? 3.8 : 0;
        this.syncHud();
      },
      setAtkLevel: (lv: number) => {
        this.state.atkUpgradeLevel = Math.max(0, Math.min(4, lv));
      },
      spawnBossPattern: () => {
        const b = this.state.wolves.find(
          (w) =>
            w.alive &&
            (w.enemyKind === 'boss_root_warden' ||
              w.enemyKind === 'boss_primal_wolf' ||
              w.enemyKind === 'boss_elder_shade')
        );
        if (!b) return;
        if (b.enemyKind === 'boss_root_warden') {
          this.state.groundTelegraphs.push({
            id: `dbg_rt_${Date.now()}`,
            x: this.state.hero.x + 2.2,
            y: 0,
            width: 1.8,
            timer: 0.4,
            eruptDuration: 0.8,
            erupted: true,
            damage: 16,
            hitHero: true
          });
        } else if (b.enemyKind === 'boss_elder_shade') {
          this.state.eclipseBeams.push({
            id: `dbg_eb_${Date.now()}`,
            y: 1.35,
            xMin: 29.0,
            xMax: 44.0,
            timer: 0.5,
            activeDuration: 0.8,
            active: true,
            damage: 20,
            hitHero: true
          });
        }
      },
      grantQuestProgress: (kills = 8, staggers = 1) => {
        this.state.totalKills = Math.max(this.state.totalKills, kills);
        this.state.bossStaggers = Math.max(this.state.bossStaggers, staggers);
        this.persistSave();
      },
      getSaveSnapshot: () => extractSaveFromState(this.state, this.saveData),
      triggerAction: (kind: 'jump' | 'attack' | 'skill1' | 'dash') => {
        if (kind === 'jump') this.qJump = true;
        else if (kind === 'dash') triggerV4Dash(this.state, 1);
        else startV4Attack(this.state, kind === 'attack' ? 'combo' : 'skill1');
      },
      setPaused: (paused: boolean) => {
        this.dismissTitle(true);
        this.loopPaused = paused;
      },
      step: (frames: number, moveX = 0, dt = 0.016, downPressed = false) => {
        for (let i = 0; i < frames; i += 1) {
          stepV4Exploration(this.state, { moveX, downPressed }, dt);
          this.renderer.render(this.state, dt, i === frames - 1);
        }
        this.syncHud();
      }
    };
  }

  private syncCamLabel(): void {
    const lvl = this.renderer.getZoomLevel();
    this.camBtn.textContent = lvl === 0 ? 'Vừa [V]' : lvl === 1 ? 'Toàn Cảnh [V]' : 'Cận Cảnh [V]';
  }

  private toggleCam(): void {
    this.renderer.cycleZoom();
    this.syncCamLabel();
  }

  private toggleAudio(): void {
    this.audio.unlock();
    const muted = this.audio.toggleMute();
    this.audioBtn.textContent = muted ? 'Im [M]' : 'Nhạc [M]';
  }

  private doSwitch(f: V4FormId): boolean {
    this.audio.unlock();
    const ok = switchV4Form(this.state, f);
    if (ok) {
      this.persistSave();
      this.syncHud();
    }
    return ok;
  }

  private syncHud(): void {
    const h = this.state.hero;
    this.formLabel.textContent = V4_FORMS[h.form].name;
    this.zoneLabel.textContent = V4_ZONE_NAMES[this.state.zone];
    this.hpFill.style.width = `${Math.max(0, Math.min(100, (h.hp / h.maxHp) * 100))}%`;
    this.soulFill.style.width = `${Math.max(0, Math.min(100, (h.soul / h.maxSoul) * 100))}%`;
    this.soulFill.classList.toggle('ready', h.soul >= 30);

    const c = getCollectedSealCount(this.state);
    this.sealDots.forEach((d, idx) => d.classList.toggle('lit', idx < c));
    this.sealText.textContent = `${c}/3 Ấn Linh Hồn`;
    this.essenceText.textContent = `✦ ${this.state.essence}`;
    const shardSet = new Set(this.saveData.collectedShards);
    for (const sd of this.state.soulShards) if (sd.collected) shardSet.add(sd.id);
    this.shardText.textContent = `◆ ${shardSet.size}/${V7_TOTAL_SHARDS}`;

    for (const [fid, btn] of this.formBtns.entries()) {
      btn.classList.toggle('active', h.form === fid);
    }

    const activeBoss = this.state.wolves.find((w) => w.id === this.state.activeBossId && w.alive);
    this.audio.setBossBattle(Boolean(activeBoss));
    if (activeBoss) {
      this.bossHud.classList.add('visible');
      this.bossNameEl.textContent = activeBoss.bossName ?? 'Boss';
      const staggered = (activeBoss.staggeredTimer ?? 0) > 0;
      const p2 = activeBoss.bossPhase === 2;
      const p3 = activeBoss.bossPhase === 3;
      this.bossPhaseEl.textContent = staggered ? 'CHOÁNG!' : p3 ? 'PHA III' : p2 ? 'PHA II' : 'PHA I';
      this.bossPhaseEl.classList.toggle('phase2', p2 && !staggered);
      this.bossPhaseEl.classList.toggle('phase3', p3 && !staggered);
      this.bossPhaseEl.classList.toggle('stagger', staggered);
      this.bossFillEl.style.width = `${Math.max(0, Math.min(100, (activeBoss.hp / activeBoss.maxHp) * 100))}%`;
      const pPct =
        typeof activeBoss.poise === 'number' && typeof activeBoss.maxPoise === 'number'
          ? (activeBoss.poise / activeBoss.maxPoise) * 100
          : 100;
      this.bossPoiseEl.style.width = `${Math.max(0, Math.min(100, staggered ? 0 : pPct))}%`;
    } else {
      this.bossHud.classList.remove('visible');
    }

    if (this.state.whisperText) {
      this.whisperBox.classList.add('visible');
      this.whisperTitle.textContent = this.state.whisperTitle ?? '';
      this.whisperBody.textContent = this.state.whisperText;
    } else {
      this.whisperBox.classList.remove('visible');
    }

    // V8.0 Combo Rank Meter HUD
    const combo = h.comboCount;
    const rankInfo = getComboRank(combo);
    if (combo >= 2 && rankInfo.rank) {
      const pctBonus = Math.round((rankInfo.essenceBonusMult - 1) * 100);
      this.comboHud.classList.add('visible');
      this.comboHud.dataset.rank = rankInfo.rank;
      this.comboCountEl.textContent = `x${combo}`;
      this.comboRankEl.textContent = `HẠNG ${rankInfo.rank}${pctBonus > 0 ? ` • +${pctBonus}% ✦` : ''}`;
      this.comboBarEl.style.width = `${Math.max(0, Math.min(100, (h.comboTimer / 3.8) * 100))}%`;
    } else {
      this.comboHud.classList.remove('visible');
    }
    this.counterCallout.classList.toggle('visible', h.perfectCounterFlash > 0);

    // V8.0 NPC talk prompt
    const nearNpc = this.state.npcs.some(
      (n) => Math.abs(h.x - n.x) <= 3.6 && Math.abs(h.y - n.y) <= 2.4
    );
    this.npcPromptBtn.classList.toggle('visible', nearNpc && !this.npcDialogOpen && !this.modalOpen);

    this.renderMinimap();
  }

  private handleContextMenu = (e: MouseEvent): void => {
    e.preventDefault();
  };

  private handleCanvasPointer = (e: PointerEvent): void => {
    if (this.modalOpen || this.npcDialogOpen) return;
    if (e.pointerType === 'mouse') {
      this.audio.unlock();
      if (e.button === 2) {
        e.preventDefault();
        this.qBash = true;
      } else if (e.button === 0) {
        this.qAtk = true;
      }
    }
  };

  private handleResize = (): void => {
    this.renderer.resize(window.innerWidth, window.innerHeight);
  };

  private handleBlur = (): void => {
    this.keys.clear();
    this.touchMoveX = 0;
    this.touchDown = false;
    this.touchJumpHeld = false;
  };

  private handleKeyDown = (e: KeyboardEvent): void => {
    this.audio.unlock();
    const k = e.key.toLowerCase();
    const fresh = !this.keys.has(k);
    this.keys.add(k);
    if (!fresh) return;

    if (this.titleVisible) {
      if (k === 'enter' || k === ' ') {
        e.preventDefault();
        this.dismissTitle();
      }
      return;
    }
    if (k === 'tab') {
      e.preventDefault();
      this.toggleModal('map');
      return;
    }
    if (k === 'escape' && this.npcDialogOpen) {
      this.closeNpcDialog();
      return;
    }
    if (k === 'escape' && this.modalOpen) {
      this.closeModal();
      return;
    }
    if (this.modalOpen || this.victoryOpen || this.npcDialogOpen) return;

    if (k === 't') {
      const nearNpc = this.state.npcs.some(
        (n) => Math.abs(this.state.hero.x - n.x) <= 3.8 && Math.abs(this.state.hero.y - n.y) <= 2.6
      );
      if (nearNpc) this.openNpcDialog();
    } else if (k === ' ' || k === 'w' || k === 'arrowup') {
      e.preventDefault();
      this.qJump = true;
    } else if (k === 'j') {
      this.qAtk = true;
    } else if (k === 'f') {
      this.qBash = true;
    } else if (k === 'e' || k === 'u') {
      if (this.keys.has('s') || this.keys.has('arrowdown')) this.qSlam = true;
      else this.qSkill = true;
    } else if (k === 'shift' || k === 'k') {
      e.preventDefault();
      this.qDash = true;
    } else if (k === 'h') {
      this.qHeal = true;
    } else if (k === 'r') {
      this.qFlare = true;
    } else if (k === '1') this.doSwitch('moonlit');
    else if (k === '2') this.doSwitch('knight');
    else if (k === 'q') {
      this.doSwitch(this.state.hero.form === 'moonlit' ? 'knight' : 'moonlit');
    } else if (k === 'v') {
      this.toggleCam();
    } else if (k === 'm') {
      this.toggleAudio();
    }
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    const k = e.key.toLowerCase();
    this.keys.delete(k);
    if (k === 'f' && this.state.hero.bashActive) {
      this.qBashRel = true;
    }
  };

  private loop = (ts: number): void => {
    const dt = Math.min(0.05, Math.max(0.001, (ts - this.lastTs) / 1000));
    this.lastTs = ts;
    if (this.loopPaused || this.modalOpen || this.titleVisible || this.victoryOpen || this.npcDialogOpen) {
      if (this.titleVisible) this.renderer.render(this.state, dt * 0.6);
      this.rafId = requestAnimationFrame(this.loop);
      return;
    }

    let mx = this.touchMoveX;
    if (this.keys.has('a') || this.keys.has('arrowleft')) mx -= 1;
    if (this.keys.has('d') || this.keys.has('arrowright')) mx += 1;
    let my = 0;
    if (this.keys.has('w') || this.keys.has('arrowup')) my += 1;
    if (this.keys.has('s') || this.keys.has('arrowdown') || this.touchDown) my -= 1;
    const downHeld = this.touchDown || this.keys.has('s') || this.keys.has('arrowdown');
    const jumpHeld =
      this.touchJumpHeld || this.keys.has(' ') || this.keys.has('w') || this.keys.has('arrowup');

    stepV4Exploration(
      this.state,
      {
        moveX: Math.max(-1, Math.min(1, mx)),
        moveY: my,
        jumpPressed: this.qJump,
        jumpHeld,
        downPressed: downHeld,
        attackPressed: this.qAtk,
        skill1Pressed: this.qSkill,
        dashPressed: this.qDash,
        healPressed: this.qHeal,
        flarePressed: this.qFlare,
        bashPressed: this.qBash,
        bashReleased: this.qBashRel,
        slamPressed: this.qSlam
      },
      dt
    );
    this.qJump = false;
    this.qAtk = false;
    this.qSkill = false;
    this.qDash = false;
    this.qHeal = false;
    this.qFlare = false;
    this.qBash = false;
    this.qBashRel = false;
    this.qSlam = false;

    let shouldSave = false;
    let pendingPortal: { targetRegion: V7RegionId; targetX: number } | null = null;
    for (const ev of drainV4Events(this.state)) {
      if (ev.type === 'jump') this.audio.playEvent({ type: 'jump' });
      else if (ev.type === 'attack_swing') this.audio.playEvent({ type: 'attack_swing', form: ev.form });
      else if (ev.type === 'hit') this.audio.playEvent({ type: 'hit', crit: ev.crit });
      else if (ev.type === 'dash') this.audio.playEvent({ type: 'dash', form: ev.form });
      else if (ev.type === 'form_switch') this.audio.playEvent({ type: 'form_switch', form: ev.form });
      else if (ev.type === 'seal_collect' || ev.type === 'shard_collect' || ev.type === 'ability_unlocked') {
        this.audio.playEvent({ type: 'seal_collect' });
        shouldSave = true;
      } else if (ev.type === 'sanctuary_rest' || ev.type === 'bramble_break' || ev.type === 'wolf_ko') {
        if (ev.type === 'sanctuary_rest') this.audio.playEvent({ type: 'seal_collect' });
        shouldSave = true;
      } else if (ev.type === 'boss_phase2') {
        this.audio.playEvent({ type: 'boss_phase2' });
      } else if (ev.type === 'boss_phase3') {
        this.audio.playEvent({ type: 'boss_phase3' });
      } else if (ev.type === 'bash_aim') {
        this.audio.playEvent({ type: 'bash_aim' });
      } else if (ev.type === 'bash_launch') {
        this.audio.playEvent({ type: 'bash_launch', deflected: ev.deflected });
      } else if (ev.type === 'pogo_bounce') {
        this.audio.playEvent({ type: 'pogo_bounce' });
      } else if (ev.type === 'perfect_counter') {
        this.audio.playEvent({ type: 'perfect_counter' });
      } else if (ev.type === 'shield_block') {
        this.audio.playEvent({ type: 'shield_block' });
      } else if (ev.type === 'chest_open' || ev.type === 'secret_wall_break' || ev.type === 'arena_cleared') {
        if (ev.type !== 'secret_wall_break') this.audio.playEvent({ type: ev.type });
        shouldSave = true;
      } else if (ev.type === 'arena_start') {
        this.audio.playEvent({ type: 'arena_start' });
      } else if (ev.type === 'boss_finisher') {
        this.audio.playEvent({ type: 'boss_finisher' });
      } else if (ev.type === 'part1_victory') {
        shouldSave = true;
        this.openVictoryModal();
      } else if (ev.type === 'boss_staggered') {
        this.audio.playEvent({ type: 'boss_staggered' });
      } else if (ev.type === 'focus_heal') {
        this.audio.playEvent({ type: 'focus_heal' });
      } else if (ev.type === 'spirit_slam_impact') {
        this.audio.playEvent({ type: 'spirit_slam_impact' });
      } else if (ev.type === 'star_flare_cast') {
        this.audio.playEvent({ type: 'star_flare_cast' });
      } else if (ev.type === 'orb_collect') {
        this.audio.playEvent({ type: 'orb_collect' });
      } else if (ev.type === 'hero_defeated') {
        this.audio.playEvent({ type: 'hero_defeated' });
      } else if (ev.type === 'relic_collect') {
        this.audio.playEvent({ type: 'seal_collect' });
        shouldSave = true;
      } else if (ev.type === 'boss_defeated') {
        this.audio.playEvent({ type: 'gate_awakening' });
        shouldSave = true;
      } else if (ev.type === 'mystery_revealed') {
        this.audio.playEvent({ type: 'mystery_revealed' });
        shouldSave = true;
      } else if (ev.type === 'gate_awakening') {
        this.audio.playEvent({ type: 'gate_awakening' });
        shouldSave = true;
      } else if (ev.type === 'region_portal') {
        pendingPortal = { targetRegion: ev.targetRegion, targetX: ev.targetX };
      }
    }

    if (pendingPortal) {
      this.transitionToRegion(pendingPortal.targetRegion, pendingPortal.targetX);
      this.rafId = requestAnimationFrame(this.loop);
      return;
    }

    this.autoSaveAcc += dt;
    if (shouldSave || this.autoSaveAcc >= 10) {
      this.autoSaveAcc = 0;
      this.persistSave();
    }

    this.syncHud();
    this.renderer.render(this.state, dt);
    this.rafId = requestAnimationFrame(this.loop);
  };

  public dispose(): void {
    cancelAnimationFrame(this.rafId);
    this.persistSave();
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleBlur);
    this.audio.dispose();
    this.renderer.dispose();
  }
}
