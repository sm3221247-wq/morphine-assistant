import { QueueItem, ActionStatus } from './types';

export type QueueListener = (items: QueueItem[], isRunning: boolean, isPaused: boolean) => void;

/**
 * Free4Talk Moderation Action Queue
 */
export class ActionQueue {
  private queue: QueueItem[] = [];
  private isRunning: boolean = false;
  private isPaused: boolean = false;
  private listeners: Set<QueueListener> = new Set();

  public subscribe(listener: QueueListener): () => void {
    this.listeners.add(listener);
    listener([...this.queue], this.isRunning, this.isPaused);
    return () => this.listeners.delete(listener);
  }

  private notify() {
    const copy = [...this.queue];
    this.listeners.forEach((l) => l(copy, this.isRunning, this.isPaused));
  }

  public enqueue(items: QueueItem[]) {
    this.queue.push(...items);
    this.notify();
  }

  public getItems(): QueueItem[] {
    return [...this.queue];
  }

  public getPending(): QueueItem[] {
    return this.queue.filter((i) => i.status === 'pending');
  }

  public setStatus(id: string, status: ActionStatus, reason?: string) {
    const item = this.queue.find((i) => i.id === id);
    if (item) {
      item.status = status;
      if (reason) item.reason = reason;
      this.notify();
    }
  }

  public setRunning(running: boolean) {
    this.isRunning = running;
    this.notify();
  }

  public setPaused(paused: boolean) {
    this.isPaused = paused;
    this.notify();
  }

  public clear() {
    this.queue = [];
    this.isRunning = false;
    this.isPaused = false;
    this.notify();
  }

  public cancelRemaining() {
    this.queue.forEach((i) => {
      if (i.status === 'pending') {
        i.status = 'skipped';
        i.reason = 'Cancelled by user';
      }
    });
    this.isRunning = false;
    this.notify();
  }

  public retryFailed() {
    this.queue.forEach((i) => {
      if (i.status === 'failed') {
        i.status = 'pending';
        i.retryCount = 0;
      }
    });
    this.notify();
  }
}

export const actionQueue = new ActionQueue();
