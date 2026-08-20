/**
 * Free4Talk Room Automation & Moderation Bridge (V36)
 *
 * Direct Socket & State Store Bridge using Webpack 4 module extraction:
 * - Socket: kn.c (module 319 / search require.c) -> emits "room:owner:command"
 * - Store: R.d (module 26 / search require.c) -> free4talk:myself, free4talk:participantMap, free4talk:roomSettings
 * - React Fiber & DOM Fallbacks
 * - Floating Reactions & Status Badges
 */

console.log('[Wingman PageBridge V36] Direct Socket & Automation Bridge Loaded');

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// ────────────────────────────────────────────────────────
// WEBPACK 4 MODULE HOOK (Direct Socket & State Store)
// ────────────────────────────────────────────────────────

let f4tRequire: any = null;
let f4tSocket: any = null;
let f4tMyselfStore: any = null;
let f4tParticipantMapStore: any = null;
let f4tRoomSettingsStore: any = null;

function initWebpackBridge(): boolean {
  if (f4tRequire && f4tSocket && f4tParticipantMapStore) return true;

  try {
    const w = window as any;
    if (w.webpackJsonp && typeof w.webpackJsonp.push === 'function') {
      w.webpackJsonp.push([
        [],
        {
          '__wingman_probe__': function (_m: any, _e: any, req: any) {
            f4tRequire = req;
          },
        },
        [['__wingman_probe__']],
      ]);
    }
  } catch (e) {
    console.warn('[Wingman] Webpack hook error:', e);
  }

  if (f4tRequire) {
    // 1. Try direct known IDs
    try {
      const kn = f4tRequire(319);
      if (kn?.c && typeof kn.c.emit === 'function') {
        f4tSocket = kn.c;
      }
    } catch {}

    try {
      const R = f4tRequire(26);
      if (R && typeof R.d === 'function') {
        f4tMyselfStore = R.d('free4talk:myself');
        f4tParticipantMapStore = R.d('free4talk:participantMap');
        f4tRoomSettingsStore = R.d('free4talk:roomSettings');
      }
    } catch {}

    // 2. Scan installed modules cache if needed
    if (f4tRequire.c && (!f4tSocket || !f4tParticipantMapStore)) {
      for (const id of Object.keys(f4tRequire.c)) {
        try {
          const exp = f4tRequire.c[id]?.exports;
          if (!exp) continue;

          // Socket object search
          if (!f4tSocket) {
            if (exp.c && typeof exp.c.emit === 'function' && typeof exp.c.on === 'function') {
              f4tSocket = exp.c;
            } else if (typeof exp.emit === 'function' && typeof exp.on === 'function' && exp.connected !== undefined) {
              f4tSocket = exp;
            }
          }

          // State store function search
          if (!f4tParticipantMapStore && typeof exp.d === 'function') {
            try {
              const test = exp.d('free4talk:participantMap');
              if (test && typeof test.getState === 'function') {
                f4tParticipantMapStore = test;
                f4tMyselfStore = exp.d('free4talk:myself');
                f4tRoomSettingsStore = exp.d('free4talk:roomSettings');
              }
            } catch {}
          }
        } catch {}
      }
    }
  }

  // Fallback to window globals
  if (!f4tSocket) {
    const w = window as any;
    if (w.kn?.c && typeof w.kn.c.emit === 'function') {
      f4tSocket = w.kn.c;
    }
  }

  return !!f4tSocket;
}

// Continuously attempt hook until loaded
initWebpackBridge();
const hookInterval = setInterval(() => {
  if (initWebpackBridge()) {
    clearInterval(hookInterval);
    console.log('[Wingman] Free4Talk Webpack Socket Hook Active ✅');
  }
}, 300);

function getF4TRoomState(): {
  socket: any;
  rid: string | null;
  myself: any;
  participantMap: Record<string, any> | null;
} {
  initWebpackBridge();

  const myself = f4tMyselfStore?.getState?.() || null;
  const participantMap = f4tParticipantMapStore?.getState?.() || null;
  const roomSettings = f4tRoomSettingsStore?.getState?.() || null;

  let rid = roomSettings?.rid || myself?.rid || null;
  if (!rid) {
    const m = window.location.pathname.match(/\/room\/([^/?]+)/);
    if (m) rid = m[1];
  }

  const socket = f4tSocket || (window as any).kn?.c || null;

  return { socket, rid, myself, participantMap };
}

function findParticipantIds(targetName: string): { pid: string | null; userId: string | null } {
  const clean = (targetName || '').toLowerCase().replace(/^select\s+/i, '').trim();
  const { participantMap } = getF4TRoomState();

  // 1. Search in official Free4Talk participantMap store
  if (participantMap) {
    for (const key of Object.keys(participantMap)) {
      const p = participantMap[key];
      if (p?.name && p.name.toLowerCase().includes(clean)) {
        return { pid: p.pid || key, userId: p.id || p.userId || null };
      }
    }
  }

  // 2. Search React Fiber trees on DOM elements
  const allCards = Array.from(
    document.querySelectorAll<HTMLElement>('.gutter4, [class*="card"], [class*="box"], div')
  ).filter((el) => !el.closest('#wingman-root'));

  for (const card of allCards) {
    const txt = (card.innerText || card.textContent || '').toLowerCase();
    if (clean && txt.includes(clean)) {
      let fiber = getReactFiber(card);
      let d = 0;
      while (fiber && d < 40) {
        const p = fiber.memoizedProps?.participant || fiber.memoizedProps?.user;
        if (p && (p.pid || p.id)) {
          return { pid: p.pid || null, userId: p.id || p.userId || null };
        }
        fiber = fiber.return;
        d++;
      }
    }
  }

  return { pid: null, userId: null };
}

// ────────────────────────────────────────────────────────
// STATUS NORMALIZER
// ────────────────────────────────────────────────────────

function normalizeStatusValue(statusName: string): string {
  const s = (statusName || '').trim().toLowerCase();
  if (s === 'none' || s === 'default' || s === 'clear' || s === '') return '';
  if (s === 'afk') return 'AFK';
  if (s === 'brb') return 'BRB';
  if (s === 'busy') return 'Busy';
  if (s.includes('zz') || s.includes('sleep')) return '.zZ';
  return statusName;
}

// ────────────────────────────────────────────────────────
// REACT FIBER EXTRACTOR
// ────────────────────────────────────────────────────────

function getReactFiber(el: Element): any {
  if (!el) return null;
  const key = Object.keys(el).find(
    (k) =>
      k.startsWith('__reactInternalInstance') ||
      k.startsWith('__reactFiber') ||
      k.startsWith('__reactProps')
  );
  return key ? (el as any)[key] : null;
}

function getFree4TalkFiberState() {
  const elements = [
    document.querySelector('#root'),
    document.querySelector('.gutter4'),
    document.querySelector('.room'),
    ...Array.from(document.querySelectorAll('button.custom-icon-btn, .custom-icon-btn, button, div')),
  ].filter(Boolean) as Element[];

  let sendReaction: any = null;
  let changeStatus: any = null;
  let emojis: any[] = [];

  for (const el of elements) {
    let fiber = getReactFiber(el);
    let depth = 0;
    while (fiber && depth < 60) {
      if (fiber.memoizedProps) {
        if (!sendReaction && typeof fiber.memoizedProps.handleSendReaction === 'function') {
          sendReaction = fiber.memoizedProps.handleSendReaction;
        }
        if (!changeStatus && typeof fiber.memoizedProps.handleChangeStatus === 'function') {
          changeStatus = fiber.memoizedProps.handleChangeStatus;
        }
        if (emojis.length === 0 && Array.isArray(fiber.memoizedProps.emojis) && fiber.memoizedProps.emojis.length > 0) {
          emojis = fiber.memoizedProps.emojis;
        }
      }
      fiber = fiber.return;
      depth++;
    }
    if (sendReaction && changeStatus && emojis.length > 0) break;
  }

  return { sendReaction, changeStatus, emojis };
}

// ────────────────────────────────────────────────────────
// DOM CLICKERS & HELPERS
// ────────────────────────────────────────────────────────

function singleClick(el: HTMLElement) {
  if (!el) return;
  try {
    const opts = { bubbles: true, cancelable: true, view: window };
    el.dispatchEvent(new PointerEvent('pointerdown', opts));
    el.dispatchEvent(new MouseEvent('mousedown', opts));
    el.dispatchEvent(new PointerEvent('pointerup', opts));
    el.dispatchEvent(new MouseEvent('mouseup', opts));
    el.click();
  } catch {
    try {
      el.click();
    } catch {}
  }
}

function hoverElement(el: HTMLElement) {
  const opts = { bubbles: true, cancelable: true, view: window };
  el.dispatchEvent(new MouseEvent('mouseover', opts));
  el.dispatchEvent(new MouseEvent('mouseenter', opts));
  el.dispatchEvent(new PointerEvent('pointerover', opts));
}

function findDockButton(): HTMLElement | null {
  const allBtns = Array.from(
    document.querySelectorAll<HTMLElement>('button.no-border.custom-icon-btn, button.custom-icon-btn, .custom-icon-btn, button')
  ).filter((b) => !b.closest('#wingman-root'));

  // 1. By bottom dock icons (Raise hand / Status Reaction button)
  const viewH = window.innerHeight;
  const bottomBtns = allBtns.filter((btn) => {
    const r = btn.getBoundingClientRect();
    return r.top >= viewH - 140;
  });

  if (bottomBtns.length >= 2) return bottomBtns[1];
  if (bottomBtns.length >= 1) return bottomBtns[0];

  for (const btn of allBtns) {
    const icon = btn.querySelector<HTMLElement>('.custom-icon, svg, i');
    if (icon) return btn;
  }

  return null;
}

function findReactionPopover(): HTMLElement | null {
  const popovers = Array.from(
    document.querySelectorAll<HTMLElement>('.ant-popover:not(.ant-popover-hidden), .ant-popover')
  ).filter((el) => !el.closest('#wingman-root'));

  for (const pop of popovers) {
    if (
      pop.querySelector('.ant-radio-group') ||
      pop.querySelectorAll('button.ant-btn-circle, .ant-btn-circle').length >= 4 ||
      pop.querySelectorAll('img[src*="emoji"], img[src*="reactions"]').length >= 4
    ) {
      return pop;
    }
  }

  return popovers[popovers.length - 1] || null;
}

async function ensureReactionPopoverOpen(): Promise<HTMLElement | null> {
  const existing = findReactionPopover();
  if (existing && window.getComputedStyle(existing).display !== 'none') {
    return existing;
  }

  const dockBtn = findDockButton();
  if (!dockBtn) return null;

  singleClick(dockBtn);
  await sleep(150);

  return findReactionPopover();
}

// ────────────────────────────────────────────────────────
// FLOATING REACTION AUTOMATION (1 to 24)
// ────────────────────────────────────────────────────────

async function dispatchFloatingReaction(index: number): Promise<{ success: boolean; error?: string }> {
  const { sendReaction, emojis } = getFree4TalkFiberState();
  if (typeof sendReaction === 'function') {
    const emojiObj = Array.isArray(emojis) && emojis[index] ? emojis[index] : { id: index, index, key: String(index) };
    try {
      sendReaction(emojiObj);
      return { success: true };
    } catch {}
  }

  const popover = await ensureReactionPopoverOpen();
  if (!popover) return { success: false, error: 'Reaction menu not accessible' };

  const buttons = Array.from(
    popover.querySelectorAll<HTMLElement>('button.ant-btn-circle, .ant-btn-circle, button')
  ).filter((b) => !b.closest('.ant-radio-group') && !b.closest('#wingman-root'));

  if (buttons.length > index && buttons[index]) {
    singleClick(buttons[index]);
    return { success: true };
  }

  return { success: false, error: `Reaction button at index ${index} not found` };
}

// ────────────────────────────────────────────────────────
// STATUS AUTOMATION (None, AFK, BRB, Busy, .zZ)
// ────────────────────────────────────────────────────────

async function dispatchStatus(statusName: string): Promise<{ success: boolean; error?: string }> {
  const targetStatus = normalizeStatusValue(statusName);

  // 1. Direct Webpack Store update
  if (f4tMyselfStore && typeof f4tMyselfStore.setState === 'function') {
    try {
      f4tMyselfStore.setState((prev: any) => ({
        ...prev,
        status: targetStatus,
      }));
    } catch {}
  }

  // 2. React Fiber handler (Free4Talk expects { target: { value: targetStatus } })
  const { changeStatus } = getFree4TalkFiberState();
  if (typeof changeStatus === 'function') {
    try {
      changeStatus({ target: { value: targetStatus } });
      return { success: true };
    } catch {}
  }

  // 3. Direct Ant Design Radio DOM search & click
  let radios = Array.from(document.querySelectorAll<HTMLInputElement>('input[type="radio"]'))
    .filter((el) => !el.closest('#wingman-root'));

  let matchedRadio = radios.find((r) => {
    const val = (r.value || '').toLowerCase().trim();
    const cleanTarget = targetStatus.toLowerCase();
    return val === cleanTarget || (cleanTarget === '' && (val === 'none' || val === ''));
  });

  if (!matchedRadio) {
    const popover = await ensureReactionPopoverOpen();
    if (popover) {
      radios = Array.from(popover.querySelectorAll<HTMLInputElement>('input[type="radio"]'));
      matchedRadio = radios.find((r) => {
        const val = (r.value || '').toLowerCase().trim();
        const cleanTarget = targetStatus.toLowerCase();
        return val === cleanTarget || (cleanTarget === '' && (val === 'none' || val === ''));
      });
    }
  }

  if (matchedRadio) {
    singleClick(matchedRadio);
    const parentLabel = matchedRadio.closest('label');
    if (parentLabel) singleClick(parentLabel);
    return { success: true };
  }

  return { success: false, error: `Status ${statusName} not found` };
}

// ────────────────────────────────────────────────────────
// MAGIC MIC AUTOMATION
// ────────────────────────────────────────────────────────

function dispatchMicToggle(): { success: boolean; isMuted?: boolean } {
  const magicMicBtn = Array.from(
    document.querySelectorAll<HTMLElement>('.gutter4 button, button')
  ).find((b) => {
    if (b.closest('#wingman-root')) return false;
    const txt = (b.innerText || b.textContent || b.getAttribute('title') || '').toLowerCase();
    return txt.includes('magic') || txt.includes('mic') || b.querySelector('.anticon-audio, .anticon-audio-muted');
  });

  if (magicMicBtn) {
    singleClick(magicMicBtn);
    return { success: true };
  }

  return { success: false };
}

// ────────────────────────────────────────────────────────
// MODERATION ACTIONS (Mute, Kick, Co-Owner, Guest, Lower Hand, Clear Chat)
// ────────────────────────────────────────────────────────

function findCurrentPopover(): HTMLElement | null {
  const pops = Array.from(document.querySelectorAll<HTMLElement>('.ant-popover, .ant-modal'))
    .filter((el) => !el.closest('#wingman-root') && !el.classList.contains('ant-popover-hidden'));

  for (let i = pops.length - 1; i >= 0; i--) {
    const txt = (pops[i].innerText || pops[i].textContent || '').toLowerCase();
    if (txt.includes('mute') || txt.includes('kick') || txt.includes('pm') || txt.includes('volume') || txt.includes('co-owner') || txt.includes('guest')) {
      return pops[i];
    }
  }
  return null;
}

async function openParticipantMenu(targetName: string): Promise<HTMLElement | null> {
  const cleanTarget = (targetName || '').replace(/^select\s+/i, '').toLowerCase().trim();

  // Check if already open
  const already = findCurrentPopover();
  if (already) {
    const txt = (already.innerText || already.textContent || '').toLowerCase();
    if (txt.includes(cleanTarget) || txt.includes('mute') || txt.includes('kick')) return already;
  }

  // Find target video card
  let targetTile: HTMLElement | null = null;
  const allCards = Array.from(
    document.querySelectorAll<HTMLElement>('.gutter4, [class*="card"], [class*="box"], [class*="user"], div')
  ).filter((el) => !el.closest('#wingman-root'));

  for (const card of allCards) {
    const txt = (card.innerText || card.textContent || '').toLowerCase();
    if (cleanTarget && txt.includes(cleanTarget) && (card.querySelector('img') || card.querySelector('button'))) {
      targetTile = card;
      break;
    }
  }

  if (!targetTile) return null;

  hoverElement(targetTile);
  await sleep(150);

  // Click gear button (top right circle button)
  let gearBtn: HTMLElement | null = targetTile.querySelector<HTMLElement>(
    'button.ant-btn-circle, .anticon-setting, [data-icon="setting"], [aria-label="setting"], button'
  );
  if (gearBtn && gearBtn.tagName !== 'BUTTON') {
    gearBtn = gearBtn.closest('button') || gearBtn;
  }

  if (gearBtn) {
    hoverElement(gearBtn);
    await sleep(50);
    singleClick(gearBtn);
  } else {
    singleClick(targetTile);
  }

  for (let attempt = 0; attempt < 8; attempt++) {
    await sleep(120);
    const pop = findCurrentPopover();
    if (pop) return pop;
  }

  return null;
}

async function dispatchModerationAction(
  actionType: string,
  targetName: string,
  targetPid?: string,
  targetUserId?: string
): Promise<{ success: boolean; message: string }> {
  const cleanTarget = (targetName || '').replace(/^select\s+/i, '').trim();

  // Resolve target PIDs & IDs
  let pid = targetPid && !targetPid.startsWith('pid_') ? targetPid : undefined;
  let userId = targetUserId && !targetUserId.startsWith('u_') ? targetUserId : undefined;

  if (!pid || !userId) {
    const resolved = findParticipantIds(cleanTarget);
    pid = pid || resolved.pid || undefined;
    userId = userId || resolved.userId || undefined;
  }

  // ── LAYER 1: Direct Free4Talk Socket Emission ──
  try {
    const { socket, rid } = getF4TRoomState();

    if (socket && rid && pid) {
      if (actionType === 'mute') {
        socket.emit('room:owner:command', { roomId: rid, targetPid: pid, command: 'muted' });
        return { success: true, message: `[Socket] Muted ${cleanTarget}` };
      }
      if (actionType === 'unmute') {
        socket.emit('room:owner:command', { roomId: rid, targetPid: pid, command: 'muted' });
        return { success: true, message: `[Socket] Unmuted ${cleanTarget}` };
      }
      if (actionType === 'kick') {
        socket.emit('room:owner:command', {
          roomId: rid,
          targetPid: pid,
          targetUserId: userId,
          command: 'blocked',
          params: {},
        });
        return { success: true, message: `[Socket] Kicked ${cleanTarget}` };
      }
      if (actionType === 'lower_hand') {
        socket.emit('room:owner:command', { roomId: rid, targetPid: pid, command: 'lower-hand' });
        return { success: true, message: `[Socket] Lowered hand for ${cleanTarget}` };
      }
      if (actionType === 'set_co_owner') {
        socket.emit('room:owner:command', {
          roomId: rid,
          targetPid: pid,
          targetUserId: userId,
          command: 'set-mod',
        });
        return { success: true, message: `[Socket] Set ${cleanTarget} as Co-Owner` };
      }
      if (actionType === 'unset_co_owner') {
        socket.emit('room:owner:command', {
          roomId: rid,
          targetPid: pid,
          targetUserId: userId,
          command: 'unset-mod',
        });
        return { success: true, message: `[Socket] Demoted ${cleanTarget}` };
      }
      if (actionType === 'set_guest') {
        socket.emit('room:owner:command', {
          roomId: rid,
          targetPid: pid,
          targetUserId: userId,
          command: 'set-guest',
        });
        return { success: true, message: `[Socket] Set ${cleanTarget} as Guest` };
      }
      if (actionType === 'unset_guest') {
        socket.emit('room:owner:command', {
          roomId: rid,
          targetPid: pid,
          targetUserId: userId,
          command: 'unset-guest',
        });
        return { success: true, message: `[Socket] Unset Guest for ${cleanTarget}` };
      }
      if (actionType === 'clear_chat') {
        socket.emit('room:owner:command', {
          roomId: rid,
          targetPid: pid,
          targetUserId: userId,
          command: 'remove-messages',
        });
        return { success: true, message: `[Socket] Cleared chat for ${cleanTarget}` };
      }
    }
  } catch (e) {
    console.warn('[Wingman] Socket dispatch failed:', e);
  }

  // ── LAYER 2: React Fiber Direct Handlers ──
  try {
    const candidateCards = Array.from(
      document.querySelectorAll<HTMLElement>('.gutter4, [class*="card"], [class*="box"], div')
    ).filter((el) => !el.closest('#wingman-root'));

    for (const card of candidateCards) {
      const txt = (card.innerText || card.textContent || '').toLowerCase();
      if (cleanTarget && txt.includes(cleanTarget.toLowerCase())) {
        let fiber = getReactFiber(card);
        let depth = 0;
        while (fiber && depth < 40) {
          const props = fiber.memoizedProps;
          if (props) {
            if (actionType === 'mute' && typeof props.handleMute === 'function') {
              props.handleMute(); return { success: true, message: `Muted ${cleanTarget}` };
            }
            if (actionType === 'kick' && typeof props.handleKick === 'function') {
              props.handleKick(); return { success: true, message: `Kicked ${cleanTarget}` };
            }
            if (actionType === 'lower_hand' && typeof props.handleLowerHand === 'function') {
              props.handleLowerHand(); return { success: true, message: `Lowered hand for ${cleanTarget}` };
            }
            if (actionType === 'set_co_owner' && typeof props.handleSetMod === 'function') {
              props.handleSetMod(); return { success: true, message: `Set Co-Owner ${cleanTarget}` };
            }
            if (actionType === 'unset_co_owner' && typeof props.handleUnsetMod === 'function') {
              props.handleUnsetMod(); return { success: true, message: `Demoted ${cleanTarget}` };
            }
          }
          fiber = fiber.return;
          depth++;
        }
      }
    }
  } catch (e) {}

  // ── LAYER 3: DOM Context-Menu Automation Fallback ──
  const menu = await openParticipantMenu(cleanTarget);
  if (menu) {
    const buttons = Array.from(
      menu.querySelectorAll<HTMLElement>('button, .ant-btn, a, div[role="button"], span')
    );
    for (const btn of buttons) {
      const txt = (btn.innerText || btn.textContent || '').trim().toLowerCase();
      const clickable: HTMLElement = btn.tagName === 'BUTTON' ? btn : (btn.closest('button') as HTMLElement) || btn;

      if (actionType === 'mute' && txt === 'mute') {
        singleClick(clickable); return { success: true, message: `Muted ${cleanTarget}` };
      }
      if (actionType === 'unmute' && txt === 'mute') {
        singleClick(clickable); return { success: true, message: `Unmuted ${cleanTarget}` };
      }
      if (actionType === 'kick' && txt === 'kick') {
        singleClick(clickable);
        await sleep(250);
        const okBtn = Array.from(
          document.querySelectorAll<HTMLElement>('.ant-popover-buttons button.ant-btn-primary, button.ant-btn-primary')
        ).filter((b) => !b.closest('#wingman-root')).pop();
        if (okBtn) singleClick(okBtn);
        return { success: true, message: `Kicked ${cleanTarget}` };
      }
      if (actionType === 'lower_hand' && txt.includes('lower hand')) {
        singleClick(clickable); return { success: true, message: `Lowered hand for ${cleanTarget}` };
      }
      if (actionType === 'set_co_owner' && (txt.includes('set co-owner') || txt.includes('set mod'))) {
        singleClick(clickable); return { success: true, message: `Set Co-Owner ${cleanTarget}` };
      }
      if (actionType === 'unset_co_owner' && (txt.includes('unset co-owner') || txt.includes('unset mod'))) {
        singleClick(clickable); return { success: true, message: `Demoted ${cleanTarget}` };
      }
      if (actionType === 'clear_chat' && txt.includes('clear chat')) {
        singleClick(clickable);
        await sleep(250);
        const confirmBtn = Array.from(
          document.querySelectorAll<HTMLElement>('.ant-popover-buttons button.ant-btn-primary')
        ).filter((b) => !b.closest('#wingman-root')).pop();
        if (confirmBtn) singleClick(confirmBtn);
        return { success: true, message: `Cleared chat for ${cleanTarget}` };
      }
    }
  }

  return { success: false, message: `Action not found for ${cleanTarget}` };
}

// ────────────────────────────────────────────────────────
// PARTICIPANT & ROLE SYNCHRONIZATION (STORE + FIBER + DOM)
// ────────────────────────────────────────────────────────

function resolveLocalUser(myselfFromStore: any): { name: string; role: string; id?: string; pid?: string } {
  let name = (myselfFromStore?.name || '').trim();
  let role = '';
  let id = myselfFromStore?.id;
  let pid = myselfFromStore?.pid;

  if (myselfFromStore) {
    if (myselfFromStore.isOwner || myselfFromStore.isGroupOwner) role = 'owner';
    else if (myselfFromStore.isCoOwner || myselfFromStore.isGroupCoOwner || myselfFromStore.isMod) role = 'co_owner';
    else if (myselfFromStore.isGuest || myselfFromStore.isGroupGuest) role = 'guest';
    else if (myselfFromStore.role) role = myselfFromStore.role.toLowerCase();
  }

  // Strategy A: Search React Fiber trees for isMyself === true
  if (!name || !role) {
    const candidates = Array.from(
      document.querySelectorAll<HTMLElement>('.gutter4, [class*="card"], [class*="box"], [class*="video"], div')
    ).filter((el) => !el.closest('#wingman-root'));

    for (const el of candidates) {
      let fiber = getReactFiber(el);
      let depth = 0;
      while (fiber && depth < 40) {
        const p = fiber.memoizedProps;
        if (p && (p.isMyself === true || p.myself)) {
          const u = p.participant || p.user || p.myself;
          if (u?.name) {
            if (!name) name = u.name.trim();
            if (!id) id = u.id;
            if (!pid) pid = u.pid;
            if (!role) {
              if (p.isOwner || p.isGroupOwner || u.isOwner || u.isGroupOwner) role = 'owner';
              else if (p.isCoOwner || p.isGroupCoOwner || p.isMod || u.isCoOwner || u.isGroupCoOwner) role = 'co_owner';
              else if (p.isGuest || p.isGroupGuest || u.isGuest) role = 'guest';
              else if (u.role) role = u.role.toLowerCase();
            }
            break;
          }
        }
        fiber = fiber.return;
        depth++;
      }
      if (name && role) break;
    }
  }

  // Strategy B: In Free4Talk, remote tiles have gear buttons (⚙), but the LOCAL user's tile DOES NOT
  if (!name || !role) {
    const nameInfoEls = Array.from(
      document.querySelectorAll<HTMLElement>('.name-info, .name, [class*="name-info"]')
    ).filter((el) => !el.closest('#wingman-root'));

    for (const nameEl of nameInfoEls) {
      let card: HTMLElement | null = nameEl.parentElement;
      let d = 0;
      while (card && d < 6) {
        if (card.tagName === 'BODY') break;
        if (card.querySelector('img')) break;
        card = card.parentElement;
        d++;
      }

      if (card) {
        const hasGear = !!card.querySelector('.anticon-setting, [data-icon="setting"], [aria-label="setting"]');
        const cardText = (card.innerText || card.textContent || '');
        const cardName = (nameEl.innerText || nameEl.textContent || '').replace(/^select\s+/i, '').trim();

        if (!hasGear && cardName) {
          if (!name) name = cardName;
          if (!role) {
            if (cardText.includes('Owner') && !cardText.includes('Co-Owner')) role = 'owner';
            else if (cardText.includes('Co-Owner') || cardText.includes('Co-owner')) role = 'co_owner';
            else if (cardText.includes('Guest')) role = 'guest';
          }
          break;
        }
      }
    }
  }

  return { name: name || '', role: role || 'member', id, pid };
}

function syncRoomParticipantsNow() {
  const { myself, participantMap } = getF4TRoomState();
  const localResolved = resolveLocalUser(myself);

  const finalParticipants: any[] = [];
  const myselfName = localResolved.name;
  let localRole = localResolved.role || 'member';

  // Add local user
  if (myselfName) {
    finalParticipants.push({
      id: localResolved.id || myself?.id || 'myself',
      pid: localResolved.pid || myself?.pid || 'myself_pid',
      name: myselfName,
      avatar: myself?.avatar,
      role: localRole,
      isLocal: true,
      isMuted: !!myself?.isMuted,
      isSpeaking: !!myself?.isSpeaking,
      handRaised: !!myself?.isRaiseHand,
    });
  }

  // Populate from official Free4Talk participantMap store
  if (participantMap && typeof participantMap === 'object') {
    for (const key of Object.keys(participantMap)) {
      const p = participantMap[key];
      if (!p) continue;
      if (myself && (p.id === myself.id || p.pid === myself.pid)) continue;
      if (myselfName && p.name && p.name.toLowerCase() === myselfName.toLowerCase()) continue;

      let r = 'member';
      if (p.isOwner || p.isGroupOwner) r = 'owner';
      else if (p.isCoOwner || p.isGroupCoOwner || p.isMod) r = 'co_owner';
      else if (p.isGuest || p.isGroupGuest) r = 'guest';
      else if (p.role) r = p.role.toLowerCase();

      finalParticipants.push({
        id: p.id || key,
        pid: p.pid || key,
        name: p.name || 'Participant',
        avatar: p.avatar,
        role: r,
        isLocal: false,
        isMuted: !!p.isMuted,
        isSpeaking: !!p.isSpeaking,
        handRaised: !!p.isRaiseHand,
      });
    }
  }

  // DOM badge reconciliation for all visible cards
  const nameInfoEls = Array.from(
    document.querySelectorAll<HTMLElement>('.name-info, .name, [class*="name-info"]')
  ).filter((el) => !el.closest('#wingman-root'));

  for (const nameEl of nameInfoEls) {
    const rawName = (nameEl.innerText || nameEl.textContent || '').trim();
    const cleanName = rawName.replace(/^select\s+/i, '').trim();
    if (!cleanName) continue;

    let card: HTMLElement | null = nameEl.parentElement;
    let d = 0;
    let detectedRole = 'member';
    let avatarUrl: string | undefined;
    let hasGear = false;

    while (card && d < 6) {
      if (card.tagName === 'BODY') break;
      if (card.querySelector('.anticon-setting, [data-icon="setting"], [aria-label="setting"]')) {
        hasGear = true;
      }
      const text = card.innerText || card.textContent || '';
      if (text.includes('Owner') && !text.includes('Co-Owner')) detectedRole = 'owner';
      else if (text.includes('Co-Owner') || text.includes('Co-owner')) detectedRole = 'co_owner';
      else if (text.includes('Guest')) detectedRole = 'guest';

      const img = card.querySelector<HTMLImageElement>('img');
      if (img && img.src && !avatarUrl) avatarUrl = img.src;

      card = card.parentElement;
      d++;
    }

    const isLocalUser =
      (myselfName !== '' && cleanName.toLowerCase() === myselfName.toLowerCase()) ||
      (!myselfName && !hasGear);

    if (isLocalUser && detectedRole !== 'member') {
      localRole = detectedRole;
    }

    const existing = finalParticipants.find(
      (p) => p.name.toLowerCase() === cleanName.toLowerCase()
    );

    if (existing) {
      if (detectedRole !== 'member') existing.role = detectedRole;
      if (!existing.avatar && avatarUrl) existing.avatar = avatarUrl;
      if (isLocalUser) {
        existing.isLocal = true;
        existing.role = localRole;
      }
    } else {
      finalParticipants.push({
        id: `u_${cleanName.toLowerCase().replace(/\s+/g, '_')}`,
        pid: `pid_${cleanName.toLowerCase().replace(/\s+/g, '_')}`,
        name: cleanName,
        avatar: avatarUrl,
        role: detectedRole,
        isLocal: isLocalUser,
        isMuted: false,
        isSpeaking: false,
        handRaised: false,
      });
    }
  }

  // Ensure local user object has isLocal: true and accurate localRole
  const localObj = finalParticipants.find(
    (p) => p.isLocal || (myselfName && p.name.toLowerCase() === myselfName.toLowerCase())
  );
  if (localObj) {
    localObj.isLocal = true;
    localObj.role = localRole;
  }

  window.postMessage(
    {
      source: 'WINGMAN_PARTICIPANTS_SYNC',
      participants: finalParticipants,
      localRole,
      myselfName,
    },
    '*'
  );
}

// Run participant sync every 1 second
setInterval(syncRoomParticipantsNow, 1000);
setTimeout(syncRoomParticipantsNow, 500);

// ────────────────────────────────────────────────────────
// WINDOW MESSAGE LISTENER
// ────────────────────────────────────────────────────────

window.addEventListener('message', async (event) => {
  if (event.data?.source !== 'WINGMAN_AUTOMATION') return;
  const { action, payload } = event.data;

  if (action === 'FIRE_REACTION') {
    await dispatchFloatingReaction(payload?.index ?? 0);
  } else if (action === 'FIRE_STATUS') {
    await dispatchStatus(payload?.status || 'AFK');
  } else if (action === 'TOGGLE_MIC') {
    dispatchMicToggle();
  } else if (action === 'REQUEST_SYNC_PARTICIPANTS') {
    syncRoomParticipantsNow();
  } else if (action === 'EXECUTE_MODERATION') {
    const res = await dispatchModerationAction(
      payload?.actionType,
      payload?.targetName,
      payload?.targetPid,
      payload?.targetUserId
    );
    window.postMessage(
      {
        source: 'WINGMAN_MODERATION_RESULT',
        actionId: payload?.actionId,
        ...res,
      },
      '*'
    );
  }
});
