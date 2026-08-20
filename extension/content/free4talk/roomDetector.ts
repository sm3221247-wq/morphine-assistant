type RoomListener = (roomId: string | null) => void;

export class RoomDetector {
  private listeners: RoomListener[] = [];
  private lastRoomId: string | null = null;
  private interval: ReturnType<typeof setInterval> | null = null;

  start(): void {
    this.interval = setInterval(() => this.check(), 2000);
    // Also listen to history changes
    window.addEventListener('popstate', () => this.check());
    this.check();
  }

  stop(): void {
    if (this.interval) clearInterval(this.interval);
  }

  on(listener: RoomListener): void {
    this.listeners.push(listener);
  }

  private check(): void {
    const url = window.location.href;
    const match = url.match(/room[s]?\/([^/?#]+)/i) ?? url.match(/\/([^/?#]+)$/);
    const roomId = match ? match[1] : null;

    if (roomId !== this.lastRoomId) {
      this.lastRoomId = roomId;
      this.listeners.forEach((l) => l(roomId));
      console.log('[Wingman] Room changed:', roomId);
    }
  }
}
