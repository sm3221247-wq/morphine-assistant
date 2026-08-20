import { ProtectedUser } from './types';
import { safeStorageGet, safeStorageSet } from '../utils/chromeSafe';

export type ProtectedUsersListener = (users: ProtectedUser[]) => void;

/**
 * Free4Talk Protected Users Registry
 * Ensures protected users are never kicked or muted by automated bulk actions.
 */
export class ProtectedUsersManager {
  private protectedUsers: Map<string, ProtectedUser> = new Map();
  private listeners: Set<ProtectedUsersListener> = new Set();

  constructor() {
    this.loadFromStorage();
  }

  public subscribe(listener: ProtectedUsersListener): () => void {
    this.listeners.add(listener);
    listener(this.getAll());
    return () => this.listeners.delete(listener);
  }

  private notify() {
    const list = this.getAll();
    this.listeners.forEach((l) => l(list));
    this.saveToStorage();
  }

  public getAll(): ProtectedUser[] {
    return Array.from(this.protectedUsers.values());
  }

  public isProtected(nameOrId: string): boolean {
    const clean = nameOrId.toLowerCase().trim();
    return Array.from(this.protectedUsers.values()).some(
      (u) => u.id.toLowerCase() === clean || u.name.toLowerCase() === clean
    );
  }

  public add(name: string, isPermanent: boolean = true) {
    const clean = name.trim();
    if (!clean) return;
    const id = `prot_${clean.toLowerCase()}`;
    this.protectedUsers.set(id, {
      id,
      name: clean,
      isPermanent,
      addedAt: Date.now(),
    });
    this.notify();
  }

  public remove(id: string) {
    this.protectedUsers.delete(id);
    this.notify();
  }

  public clearTemporary() {
    for (const [id, u] of this.protectedUsers.entries()) {
      if (!u.isPermanent) {
        this.protectedUsers.delete(id);
      }
    }
    this.notify();
  }

  private loadFromStorage() {
    safeStorageGet(['protectedUsers'], (res: any) => {
      if (res?.protectedUsers && Array.isArray(res.protectedUsers)) {
        this.protectedUsers.clear();
        res.protectedUsers.forEach((u: ProtectedUser) => {
          this.protectedUsers.set(u.id, u);
        });
        this.listeners.forEach((l) => l(this.getAll()));
      }
    });
  }

  private saveToStorage() {
    safeStorageSet({ protectedUsers: this.getAll() });
  }
}

export const protectedUsersManager = new ProtectedUsersManager();
