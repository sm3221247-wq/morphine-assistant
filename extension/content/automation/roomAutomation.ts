/**
 * RoomAutomation Controller (V15 - Single-Click Two-Step Orchestrator)
 *
 * Implements clean, single-click sequential execution:
 * 1. Reaction Emoji: Open Dock Menu -> Click Target Reaction -> Done
 * 2. Status Badge: Open Dock Menu -> Click Target Status -> Done
 * 3. Magic Mic: Single-click top toolbar button
 */

import { safeStorageGet, safeStorageSet } from '../utils/chromeSafe';

export interface AutomationSettings {
  emojiSpeed: number;
  statusSpeed: number;
  micSpeed: number;
  selectedStatuses: string[];
  selectedEmojis: number[];
  emojiMode: 'random' | 'sequential';
}

export const DEFAULT_AUTOMATION_SETTINGS: AutomationSettings = {
  emojiSpeed: 300,
  statusSpeed: 450,
  micSpeed: 200,
  selectedStatuses: ['None', 'AFK', 'BRB', 'Busy', '.zZ'],
  selectedEmojis: [0, 1, 2, 3, 10, 11],
  emojiMode: 'random',
};

export const FREE4TALK_EMOJI_LIST = [
  { id: 0, label: '😍 Love', icon: '😍' },
  { id: 1, label: '🤩 Star Eyes', icon: '🤩' },
  { id: 2, label: '😆 XD', icon: '😆' },
  { id: 3, label: '😂 Laugh', icon: '😂' },
  { id: 4, label: '😲 Shocked', icon: '😲' },
  { id: 5, label: '😱 Scream', icon: '😱' },
  { id: 6, label: '😤 Huff', icon: '😤' },
  { id: 7, label: '😭 Cry', icon: '😭' },
  { id: 8, label: '😡 Angry', icon: '😡' },
  { id: 9, label: '👏 Clap', icon: '👏' },
  { id: 10, label: '💖 Heart', icon: '💖' },
  { id: 11, label: '🎉 Party', icon: '🎉' },
  { id: 12, label: '👀 Eyes', icon: '👀' },
  { id: 13, label: '👉 Right', icon: '👉' },
  { id: 14, label: '👈 Left', icon: '👈' },
  { id: 15, label: '🦝 Raccoon', icon: '🦝' },
  { id: 16, label: '😒 Smirk', icon: '😒' },
  { id: 17, label: '😑 Expressionless', icon: '😑' },
  { id: 18, label: '🖕 Middle Finger', icon: '🖕' },
  { id: 19, label: '👄 Lips', icon: '👄' },
  { id: 20, label: '🤌 Pinch', icon: '🤌' },
  { id: 21, label: 'GB Goodbye', icon: 'GB' },
  { id: 22, label: '💋 Kiss', icon: '💋' },
  { id: 23, label: '😅 Sweat Smile', icon: '😅' },
];

// ────────────────────────────────────────────────────────
// SINGLE-CLICK NATIVE EXECUTOR
// ────────────────────────────────────────────────────────

function singleClick(el: HTMLElement) {
  if (!el) return;
  try {
    el.click();
  } catch {
    el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, view: window }));
  }
}

// ────────────────────────────────────────────────────────
// DOM ELEMENT LOCATORS
// ────────────────────────────────────────────────────────

function findDockTriggerButton(): HTMLElement | null {
  const allBtns = Array.from(document.querySelectorAll<HTMLElement>('button.custom-icon-btn, .custom-icon-btn, button'));

  // 1. By 30px icon in Free4Talk BottomMenu
  for (const btn of allBtns) {
    if (btn.closest('#wingman-root')) continue;
    const icon = btn.querySelector<HTMLElement>('.custom-icon, svg, i');
    if (icon) {
      const style = icon.getAttribute('style') || '';
      if (style.includes('30') || window.getComputedStyle(icon).fontSize === '30px') {
        return btn;
      }
    }
    const btnStyle = btn.getAttribute('style') || '';
    if (btnStyle.includes('30')) return btn;
  }

  // 2. By title
  for (const btn of allBtns) {
    if (btn.closest('#wingman-root')) continue;
    const title = (
      btn.getAttribute('title') ||
      btn.getAttribute('aria-label') ||
      btn.parentElement?.getAttribute('title') ||
      ''
    ).toLowerCase();
    if (title.includes('status') || title.includes('reaction')) {
      return btn;
    }
  }

  // 3. Fallback: 2nd button in the bottom dock
  const viewH = window.innerHeight;
  const bottomBtns = allBtns.filter((btn) => {
    if (btn.closest('#wingman-root')) return false;
    const r = btn.getBoundingClientRect();
    return r.top >= viewH - 140 && r.width >= 24 && r.width <= 75;
  });

  if (bottomBtns.length >= 2) {
    return bottomBtns[1];
  } else if (bottomBtns.length === 1) {
    return bottomBtns[0];
  }

  return null;
}

function findOpenPopover(): HTMLElement | null {
  const popovers = Array.from(
    document.querySelectorAll<HTMLElement>('.ant-popover:not(.ant-popover-hidden), .ant-popover')
  );

  for (const pop of popovers) {
    if (pop.closest('#wingman-root')) continue;
    if (pop.classList.contains('ant-popover-hidden')) continue;
    if (pop.querySelector('.ant-radio-group, button.ant-btn-circle, img[alt="reaction"]')) {
      return pop;
    }
    const text = pop.textContent || '';
    if (text.includes('Status') && text.includes('Reactions')) {
      return pop;
    }
  }

  return null;
}

function findReactionCircleButtons(popover: HTMLElement): HTMLElement[] {
  const btns = Array.from(
    popover.querySelectorAll<HTMLElement>(
      'button.ant-btn-circle, button[shape="circle"], button:has(img[alt="reaction"])'
    )
  );

  if (btns.length > 0) {
    btns.sort((a, b) => {
      const ra = a.getBoundingClientRect();
      const rb = b.getBoundingClientRect();
      if (Math.abs(ra.top - rb.top) > 10) return ra.top - rb.top;
      return ra.left - rb.left;
    });
    return btns;
  }

  const imgs = Array.from(popover.querySelectorAll<HTMLElement>('img[alt="reaction"], img'));
  const list = imgs.map((img) => img.closest('button') || img) as HTMLElement[];
  return Array.from(new Set(list));
}

function findStatusRadioButtons(popover: HTMLElement): { key: string; el: HTMLElement }[] {
  const results: { key: string; el: HTMLElement }[] = [];

  const radioGroup = popover.querySelector('.ant-radio-group');
  if (radioGroup) {
    const labels = Array.from(radioGroup.querySelectorAll<HTMLElement>('.ant-radio-button-wrapper, label'));
    for (const label of labels) {
      const text = (label.innerText || label.textContent || '').trim().toLowerCase();
      results.push({ key: text === 'none' ? 'none' : text, el: label });
    }
    if (results.length > 0) return results;
  }

  const STATUS_KEYS = ['none', 'afk', 'brb', 'busy', '.zz'];
  const allLabels = Array.from(popover.querySelectorAll<HTMLElement>('label, button, span'));
  for (const key of STATUS_KEYS) {
    for (const el of allLabels) {
      const text = (el.innerText || el.textContent || '').trim().toLowerCase();
      if (text === key) {
        const target = (el.closest('label, button') as HTMLElement) || el;
        if (!results.some((r) => r.key === key)) {
          results.push({ key, el: target });
        }
      }
    }
  }

  return results;
}

function findMicButton(): HTMLElement | null {
  const toolbar = document.querySelector<HTMLElement>('.gutter4.my-bg, .gutter4');
  if (toolbar) {
    const firstBtn = toolbar.querySelector<HTMLElement>('button');
    if (firstBtn) return firstBtn;
  }

  const iconBtns = Array.from(document.querySelectorAll<HTMLElement>('button.icon-btn, button.ant-btn'));
  for (const btn of iconBtns) {
    if (btn.closest('#wingman-root')) continue;
    const hasMagic = btn.querySelector('.magic') !== null;
    const hasBlind = btn.querySelector('.blind') !== null;
    const text = (btn.textContent || '').toLowerCase();
    if (hasMagic || hasBlind || text.includes('magic') || text.includes('microphone')) {
      return btn;
    }
  }

  return null;
}

// ────────────────────────────────────────────────────────
// TWO-STEP ORCHESTRATION FUNCTIONS
// ────────────────────────────────────────────────────────

async function openPopoverAndAcquire(): Promise<HTMLElement | null> {
  let pop = findOpenPopover();
  if (pop) return pop;

  const trigger = findDockTriggerButton();
  if (!trigger) return null;

  // Step 1: Open Popover
  singleClick(trigger);

  // Step 2: Wait for Ant Design Popover to mount
  for (let i = 0; i < 8; i++) {
    await new Promise((r) => setTimeout(r, 35));
    pop = findOpenPopover();
    if (pop) return pop;
  }

  return null;
}

// ────────────────────────────────────────────────────────
// ROOM AUTOMATION CLASS
// ────────────────────────────────────────────────────────

export class RoomAutomation {
  private emojiTimer: ReturnType<typeof setInterval> | null = null;
  private statusTimer: ReturnType<typeof setInterval> | null = null;
  private micTimer: ReturnType<typeof setInterval> | null = null;

  public isEmojiAutoRunning = false;
  public isStatusAutoRunning = false;
  public isMicStrobeRunning = false;

  public settings: AutomationSettings = { ...DEFAULT_AUTOMATION_SETTINGS };
  private onStateChangeCallback?: () => void;

  constructor() {
    this.loadSettings();
  }

  private loadSettings() {
    safeStorageGet(['automationSettings'], (res) => {
      if (res?.automationSettings) {
        this.settings = { ...DEFAULT_AUTOMATION_SETTINGS, ...res.automationSettings };
        this.notify();
      }
    });
  }

  saveSettings(newSettings: Partial<AutomationSettings>) {
    this.settings = { ...this.settings, ...newSettings };
    safeStorageSet({ automationSettings: this.settings });
    this.notify();
  }

  setOnStateChange(cb: () => void) {
    this.onStateChangeCallback = cb;
  }

  private notify() {
    this.onStateChangeCallback?.();
  }

  private sendBridgeMessage(action: string, payload?: any) {
    try {
      window.postMessage({ source: 'WINGMAN_AUTOMATION', action, payload }, '*');
    } catch {}
  }

  // ==========================================
  // 1. REACTION ACTIONS
  // ==========================================

  async triggerSingleReaction(index: number) {
    this.sendBridgeMessage('FIRE_REACTION', { index });

    const pop = await openPopoverAndAcquire();
    if (!pop) return;

    const reactions = findReactionCircleButtons(pop);
    if (reactions.length === 0) return;

    const target = reactions[index % reactions.length];
    if (target) {
      singleClick(target);
    }
  }

  startEmojiAuto(speedMs?: number) {
    this.stopEmojiAuto();
    const interval = Math.max(100, speedMs ?? this.settings.emojiSpeed);
    this.isEmojiAutoRunning = true;
    this.notify();

    let seqIndex = 0;

    const runTick = async () => {
      const activeIndices =
        this.settings.selectedEmojis.length > 0
          ? this.settings.selectedEmojis
          : Array.from({ length: 24 }, (_, i) => i);

      let targetIndex: number;
      if (this.settings.emojiMode === 'sequential') {
        targetIndex = activeIndices[seqIndex % activeIndices.length];
        seqIndex++;
      } else {
        targetIndex = activeIndices[Math.floor(Math.random() * activeIndices.length)];
      }

      await this.triggerSingleReaction(targetIndex);
    };

    runTick();
    this.emojiTimer = setInterval(runTick, interval);
  }

  stopEmojiAuto() {
    if (this.emojiTimer) {
      clearInterval(this.emojiTimer);
      this.emojiTimer = null;
    }
    this.isEmojiAutoRunning = false;
    this.notify();
  }

  toggleEmojiAuto(speedMs?: number) {
    if (this.isEmojiAutoRunning) {
      this.stopEmojiAuto();
    } else {
      this.startEmojiAuto(speedMs);
    }
  }

  triggerBurst(index: number, count = 8) {
    let fired = 0;
    const interval = setInterval(async () => {
      await this.triggerSingleReaction(index);
      fired++;
      if (fired >= count) {
        clearInterval(interval);
      }
    }, 120);
  }

  // ==========================================
  // 2. STATUS ACTIONS
  // ==========================================

  async triggerSingleStatus(statusName: string) {
    this.sendBridgeMessage('FIRE_STATUS', { status: statusName });

    const pop = findOpenPopover();
    if (pop) {
      const statuses = findStatusRadioButtons(pop);
      const targetKey = statusName.trim().toLowerCase();
      const match = statuses.find((s) => s.key === targetKey || s.key.includes(targetKey));
      if (match) {
        singleClick(match.el);
      }
    }
  }

  startStatusAuto(speedMs?: number) {
    this.stopStatusAuto();
    const interval = Math.max(50, speedMs ?? this.settings.statusSpeed);
    this.isStatusAutoRunning = true;
    this.notify();

    const statuses =
      this.settings.selectedStatuses.length > 0
        ? this.settings.selectedStatuses
        : ['None', 'AFK', 'BRB', 'Busy', '.zZ'];

    let currentIndex = 0;

    const runTick = async () => {
      const targetStatus = statuses[currentIndex % statuses.length];
      await this.triggerSingleStatus(targetStatus);
      currentIndex++;
    };

    runTick();
    this.statusTimer = setInterval(runTick, interval);
  }

  stopStatusAuto() {
    if (this.statusTimer) {
      clearInterval(this.statusTimer);
      this.statusTimer = null;
    }
    this.isStatusAutoRunning = false;
    this.notify();
  }

  toggleStatusAuto(speedMs?: number) {
    if (this.isStatusAutoRunning) {
      this.stopStatusAuto();
    } else {
      this.startStatusAuto(speedMs);
    }
  }

  // ==========================================
  // 3. MIC FLASHER
  // ==========================================

  triggerSingleMicToggle() {
    this.sendBridgeMessage('TOGGLE_MIC');
    const micBtn = findMicButton();
    if (micBtn) {
      singleClick(micBtn);
    }
  }

  startMicStrobe(speedMs?: number) {
    this.stopMicStrobe();
    const interval = Math.max(80, speedMs ?? this.settings.micSpeed);
    this.isMicStrobeRunning = true;
    this.notify();

    this.micTimer = setInterval(() => {
      this.triggerSingleMicToggle();
    }, interval);
  }

  stopMicStrobe() {
    if (this.micTimer) {
      clearInterval(this.micTimer);
      this.micTimer = null;
    }
    this.isMicStrobeRunning = false;
    this.notify();
  }

  toggleMicStrobe(speedMs?: number) {
    if (this.isMicStrobeRunning) {
      this.stopMicStrobe();
    } else {
      this.startMicStrobe(speedMs);
    }
  }

  stopAll() {
    this.stopEmojiAuto();
    this.stopStatusAuto();
    this.stopMicStrobe();
  }
}

export const roomAutomation = new RoomAutomation();
