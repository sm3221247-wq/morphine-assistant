import { participantManager } from './ParticipantManager';

/**
 * Free4Talk Live Room Synchronizer
 * Listens to DOM mutations and window events to keep participant state updated in real-time.
 */
export class RoomSync {
  private observer: MutationObserver | null = null;
  private timer: any = null;
  private isRunning: boolean = false;

  public start(localUserName: string = '') {
    if (this.isRunning) return;
    this.isRunning = true;
    if (localUserName) participantManager.setLocalUserName(localUserName);

    // Initial sync
    participantManager.syncFromDOM();

    // Observe DOM changes in video grid / room container (ignoring wingman widget)
    let debounceTimer: any = null;
    const roomContainer = document.querySelector('.room, #room, #app, #root') || document.body;

    this.observer = new MutationObserver((mutations) => {
      // Ignore mutations originating inside Wingman widget
      const fromWingman = mutations.every((m) =>
        m.target instanceof Element && m.target.closest('#wingman-root')
      );
      if (fromWingman) return;

      if (debounceTimer) clearTimeout(debounceTimer);
      debounceTimer = setTimeout(() => {
        participantManager.syncFromDOM();
      }, 300);
    });

    this.observer.observe(roomContainer, {
      childList: true,
      subtree: true,
    });

    // Periodic heartbeat sync every 2500ms
    this.timer = setInterval(() => {
      participantManager.syncFromDOM();
    }, 2500);
  }

  public stop() {
    this.isRunning = false;
    if (this.observer) {
      this.observer.disconnect();
      this.observer = null;
    }
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }
}

export const roomSync = new RoomSync();
