import { ActivityLogEntry, ModerationActionType } from './types';

export type ActivityLogListener = (logs: ActivityLogEntry[]) => void;

/**
 * Free4Talk Moderation Activity Logger
 */
export class ActivityLogger {
  private logs: ActivityLogEntry[] = [];
  private listeners: Set<ActivityLogListener> = new Set();
  private maxLogs: number = 100;

  public subscribe(listener: ActivityLogListener): () => void {
    this.listeners.add(listener);
    listener([...this.logs]);
    return () => this.listeners.delete(listener);
  }

  private notify() {
    const copy = [...this.logs];
    this.listeners.forEach((l) => l(copy));
  }

  public log(
    targetName: string,
    action: ModerationActionType,
    status: 'success' | 'warning' | 'error' | 'skipped',
    message: string
  ) {
    const entry: ActivityLogEntry = {
      id: `log_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      timestamp: Date.now(),
      targetName,
      action,
      status,
      message,
    };

    this.logs.unshift(entry);
    if (this.logs.length > this.maxLogs) {
      this.logs.pop();
    }
    this.notify();
  }

  public getLogs(): ActivityLogEntry[] {
    return [...this.logs];
  }

  public clear() {
    this.logs = [];
    this.notify();
  }

  public exportAsText(): string {
    return this.logs
      .map((l) => {
        const time = new Date(l.timestamp).toLocaleTimeString();
        return `[${time}] [${l.status.toUpperCase()}] ${l.targetName}: ${l.message}`;
      })
      .join('\n');
  }
}

export const activityLogger = new ActivityLogger();
