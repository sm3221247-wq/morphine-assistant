import { Participant, RoomRole } from './types';

export type SelectionListener = (selectedIds: Set<string>) => void;

/**
 * Manages participant selection state and smart filter selectors.
 */
export class SelectionManager {
  private selectedIds: Set<string> = new Set();
  private listeners: Set<SelectionListener> = new Set();

  public subscribe(listener: SelectionListener): () => void {
    this.listeners.add(listener);
    listener(new Set(this.selectedIds));
    return () => this.listeners.delete(listener);
  }

  private notify() {
    const copy = new Set(this.selectedIds);
    this.listeners.forEach((l) => l(copy));
  }

  public getSelected(): Set<string> {
    return new Set(this.selectedIds);
  }

  public isSelected(id: string): boolean {
    return this.selectedIds.has(id);
  }

  public toggle(id: string) {
    if (this.selectedIds.has(id)) {
      this.selectedIds.delete(id);
    } else {
      this.selectedIds.add(id);
    }
    this.notify();
  }

  public select(id: string) {
    this.selectedIds.add(id);
    this.notify();
  }

  public deselect(id: string) {
    this.selectedIds.delete(id);
    this.notify();
  }

  public clear() {
    this.selectedIds.clear();
    this.notify();
  }

  public selectAll(participants: Participant[]) {
    // Select all non-local participants
    participants.filter((p) => !p.isLocal).forEach((p) => this.selectedIds.add(p.id));
    this.notify();
  }

  public selectByRole(participants: Participant[], roles: RoomRole[]) {
    this.selectedIds.clear();
    participants
      .filter((p) => !p.isLocal && roles.includes(p.role))
      .forEach((p) => this.selectedIds.add(p.id));
    this.notify();
  }

  public selectByStatus(participants: Participant[], status: 'speaking' | 'muted') {
    this.selectedIds.clear();
    participants
      .filter((p) => !p.isLocal && (status === 'speaking' ? p.isSpeaking : p.isMuted))
      .forEach((p) => this.selectedIds.add(p.id));
    this.notify();
  }

  public selectExceptMods(participants: Participant[]) {
    this.selectedIds.clear();
    participants
      .filter((p) => !p.isLocal && p.role !== 'owner' && p.role !== 'co_owner')
      .forEach((p) => this.selectedIds.add(p.id));
    this.notify();
  }
}

export const selectionManager = new SelectionManager();
