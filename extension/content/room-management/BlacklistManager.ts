import { BlacklistEntry, Participant, RoomRole } from './types';
import { safeStorageGet, safeStorageSet } from '../utils/chromeSafe';
import { bulkActionExecutor } from './BulkActionExecutor';
import { activityLogger } from './ActivityLogger';

export type BlacklistListener = (entries: BlacklistEntry[]) => void;

/**
 * Free4Talk Auto-Kick & Blacklist Manager
 * Automatically detects and kicks specified usernames or user IDs as soon as they appear in the room.
 */
export class BlacklistManager {
  private entries: Map<string, BlacklistEntry> = new Map();
  private listeners: Set<BlacklistListener> = new Set();
  private recentlyKicked: Set<string> = new Set(); // Prevent re-trigger spam within 3 seconds

  constructor() {
    this.loadFromStorage();
  }

  public subscribe(listener: BlacklistListener): () => void {
    this.listeners.add(listener);
    listener(this.getAll());
    return () => this.listeners.delete(listener);
  }

  private notify() {
    const list = this.getAll();
    this.listeners.forEach((l) => l(list));
    this.saveToStorage();
  }

  public getAll(): BlacklistEntry[] {
    return Array.from(this.entries.values());
  }

  public isBlacklisted(nameOrId: string): boolean {
    const clean = (nameOrId || '').toLowerCase().trim();
    if (!clean) return false;

    return Array.from(this.entries.values()).some((e) => {
      if (!e.isEnabled) return false;
      const pattern = e.pattern.toLowerCase().trim();
      return clean === pattern || clean.includes(pattern) || pattern.includes(clean);
    });
  }

  public addEntry(pattern: string, type: 'name' | 'user_id' = 'name') {
    const clean = pattern.trim();
    if (!clean) return;

    const id = `bl_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    this.entries.set(id, {
      id,
      pattern: clean,
      type,
      addedAt: Date.now(),
      triggerCount: 0,
      isEnabled: true,
    });
    this.notify();
  }

  public removeEntry(id: string) {
    this.entries.delete(id);
    this.notify();
  }

  public toggleEntry(id: string) {
    const item = this.entries.get(id);
    if (item) {
      item.isEnabled = !item.isEnabled;
      this.notify();
    }
  }

  /**
   * Scans room participants and auto-kicks any user matching the blacklist.
   * Called continuously on participant sync.
   */
  public checkAndAutoKick(
    participants: Participant[],
    localRole: RoomRole,
    localUserName: string
  ) {
    // Only moderators (Owner or Co-Owner) can execute kicks
    if (localRole !== 'owner' && localRole !== 'co_owner') return;

    const enabledEntries = Array.from(this.entries.values()).filter((e) => e.isEnabled);
    if (enabledEntries.length === 0) return;

    for (const p of participants) {
      if (p.isLocal || p.role === 'owner') continue;

      const pName = (p.name || '').toLowerCase().trim();
      const pId = (p.id || '').toLowerCase().trim();

      // Check if user was already kicked in the last 3s
      const debounceKey = `${p.name}_${p.id}`;
      if (this.recentlyKicked.has(debounceKey)) continue;

      for (const entry of enabledEntries) {
        const pattern = entry.pattern.toLowerCase().trim();
        const matchesName = entry.type === 'name' && (pName === pattern || pName.includes(pattern));
        const matchesId = entry.type === 'user_id' && (pId === pattern || pId.includes(pattern));
        const genericMatch = pName === pattern || pName.includes(pattern) || pId === pattern;

        if (matchesName || matchesId || genericMatch) {
          this.recentlyKicked.add(debounceKey);
          setTimeout(() => this.recentlyKicked.delete(debounceKey), 3500);

          entry.triggerCount++;
          this.notify();

          activityLogger.log(
            p.name,
            'kick',
            'success',
            `[Auto-Kick] User "${p.name}" matched blacklist entry "${entry.pattern}". Automatically kicked.`
          );

          // Execute immediate kick
          bulkActionExecutor.executeBulkAction('kick', [p], localUserName);
          break;
        }
      }
    }
  }

  private saveToStorage() {
    safeStorageSet({ autoKickBlacklist: this.getAll() });
  }

  private loadFromStorage() {
    safeStorageGet(['autoKickBlacklist'], (res: any) => {
      if (Array.isArray(res?.autoKickBlacklist)) {
        this.entries.clear();
        res.autoKickBlacklist.forEach((e: BlacklistEntry) => {
          if (e && e.id && e.pattern) {
            this.entries.set(e.id, e);
          }
        });
        const list = this.getAll();
        this.listeners.forEach((l) => l(list));
      }
    });
  }
}

export const blacklistManager = new BlacklistManager();
