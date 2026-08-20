import { Participant, RoomRole } from './types';
import { RoleDetector } from './RoleDetector';
import { useWingmanStore } from '../state/store';
import { blacklistManager } from './BlacklistManager';

export type ParticipantListener = (participants: Participant[], localRole: RoomRole) => void;

/**
 * Free4Talk Participant Registry and Manager
 * Scrapes and maintains live participant objects from the room via React Fiber + DOM.
 */
export class ParticipantManager {
  private participants: Map<string, Participant> = new Map();
  private listeners: Set<ParticipantListener> = new Set();
  private localUserName: string = '';
  private localRole: RoomRole = 'member';

  constructor() {
    this.listenToBridge();
  }

  public setLocalUserName(name: string) {
    this.localUserName = name;
  }

  public getLocalRole(): RoomRole {
    return this.localRole;
  }

  public subscribe(listener: ParticipantListener): () => void {
    this.listeners.add(listener);
    listener(this.getAll(), this.localRole);
    return () => this.listeners.delete(listener);
  }

  private notify() {
    const list = this.getAll();
    this.listeners.forEach((l) => l(list, this.localRole));
    blacklistManager.checkAndAutoKick(list, this.localRole, this.localUserName);
  }

  public getAll(): Participant[] {
    return Array.from(this.participants.values());
  }

  public getById(id: string): Participant | undefined {
    return this.participants.get(id);
  }

  public getByPid(pid: string): Participant | undefined {
    return Array.from(this.participants.values()).find((p) => p.pid === pid);
  }

  private lastSyncFingerprint: string = '';

  private listenToBridge() {
    window.addEventListener('message', (event) => {
      if (event.data?.source === 'WINGMAN_PARTICIPANTS_SYNC') {
        const { participants, localRole, myselfName } = event.data;
        if (localRole) {
          this.localRole = RoleDetector.normalizeRole(localRole);
        }
        if (myselfName) {
          this.localUserName = myselfName;
          useWingmanStore.getState().setUserName(myselfName);
        }
        if (Array.isArray(participants) && participants.length > 0) {
          // Clean names (remove any "Select " prefix)
          const cleaned = participants.map((p: any) => {
            const raw = (p.name || 'Participant').trim();
            const clean = raw.replace(/^select\s+/i, '').trim();
            return {
              ...p,
              name: clean,
              role: RoleDetector.normalizeRole(p.role),
            };
          });

          // Check if data actually changed
          const fingerprint = JSON.stringify(
            cleaned.map((p) => `${p.name}_${p.role}_${p.isMuted}_${p.isSpeaking}`)
          ) + `_local_${this.localRole}`;

          if (fingerprint === this.lastSyncFingerprint) {
            return; // No change, prevent render flicker
          }
          this.lastSyncFingerprint = fingerprint;

          const nextMap = new Map<string, Participant>();
          cleaned.forEach((p: any) => {
            const key = p.name.toLowerCase().trim();
            const existing = this.participants.get(key);
            nextMap.set(key, {
              id: p.id || existing?.id || `u_${key}`,
              pid: p.pid || existing?.pid || `pid_${key}`,
              name: p.name,
              avatar: p.avatar,
              role: p.role,
              isLocal: p.isLocal || p.name.toLowerCase() === this.localUserName.toLowerCase(),
              isMuted: p.isMuted ?? false,
              isSpeaking: p.isSpeaking ?? false,
              handRaised: p.handRaised ?? false,
              joinedAt: existing?.joinedAt || Date.now(),
              volume: existing?.volume ?? 100,
            });
          });
          this.participants = nextMap;
          this.notify();
        }
      }
    });
  }

  /**
   * Scrapes live participant tiles from Free4Talk room DOM
   */
  public syncFromDOM(): Participant[] {
    const nextMap = new Map<string, Participant>();
    const seenNames = new Set<string>();

    const nameElements = Array.from(
      document.querySelectorAll<HTMLElement>('.name-info, .name, [class*="name-info"], [class*="username"]')
    ).filter((el) => !el.closest('#wingman-root'));

    for (const nameEl of nameElements) {
      const rawName = (nameEl.innerText || nameEl.textContent || '').trim();
      const cleanName = rawName.replace(/^select\s+/i, '').trim();

      if (!cleanName || cleanName.length < 1 || cleanName.length > 40) continue;
      if (
        ['owner', 'co-owner', 'guest', 'member', 'connected', 'room owner', 'participant', 'action:', 'pm', 'mute', 'kick'].includes(
          cleanName.toLowerCase()
        )
      ) {
        continue;
      }

      const key = cleanName.toLowerCase();
      if (seenNames.has(key)) continue;
      seenNames.add(key);

      let card: HTMLElement | null = nameEl.parentElement;
      let depth = 0;
      while (card && depth < 6) {
        if (card.tagName === 'BODY' || card.id === 'root') break;
        const txt = card.textContent || '';
        if (
          card.querySelector('img, video') ||
          card.querySelector('.anticon-setting, [data-icon="setting"]') ||
          card.classList.contains('gutter4') ||
          card.classList.contains('my-bg') ||
          txt.includes('Co-Owner') ||
          txt.includes('Owner')
        ) {
          if (txt.includes('Co-Owner') || txt.includes('Owner') || card.querySelector('img')) {
            break;
          }
        }
        card = card.parentElement;
        depth++;
      }
      if (!card) card = nameEl.parentElement?.parentElement || nameEl.parentElement;

      let role: RoomRole = 'member';
      let isMuted = false;
      let isSpeaking = false;
      let isLocal = false;

      if (card) {
        const fullText = (card.innerText || card.textContent || '').trim();
        if (fullText.includes('Co-Owner') || fullText.includes('co-owner')) {
          role = 'co_owner';
        } else if (fullText.includes('Owner') || fullText.includes('owner')) {
          role = 'owner';
        } else if (fullText.includes('Guest') || fullText.includes('guest')) {
          role = 'guest';
        }

        if (card.querySelector('i[class*="mic"], [class*="muted"], svg[data-icon="audio-muted"], .anticon-audio-muted')) {
          isMuted = true;
        }
        if (card.classList.contains('speaking') || card.querySelector('.speaking')) {
          isSpeaking = true;
        }
        if (card.classList.contains('my-bg') || (this.localUserName && cleanName.toLowerCase() === this.localUserName.toLowerCase())) {
          isLocal = true;
          this.localRole = role;
          if (!this.localUserName) this.localUserName = cleanName;
        }
      }

      const existing = this.participants.get(key);

      const participant: Participant = {
        id: existing?.id || `user_${key}`,
        pid: existing?.pid || `pid_${key}`,
        name: cleanName,
        role,
        isLocal,
        isMuted,
        isSpeaking,
        joinedAt: existing?.joinedAt || Date.now(),
        volume: existing?.volume ?? 100,
      };

      nextMap.set(key, participant);
    }

    if (nextMap.size > 0) {
      this.participants = nextMap;
      this.notify();
    }

    return this.getAll();
  }
}

export const participantManager = new ParticipantManager();
