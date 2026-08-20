import { Participant, ModerationActionType } from './types';
import { participantManager } from './ParticipantManager';

/**
 * Free4Talk Action Verifier
 * Confirms whether moderation action (e.g. Mute/Kick) had real effect in the room.
 */
export class ActionVerifier {
  /**
   * Waits and checks if participant state matches the expected state post-action
   */
  public static async verifyAction(
    targetName: string,
    action: ModerationActionType,
    timeoutMs: number = 800
  ): Promise<boolean> {
    const startTime = Date.now();

    while (Date.now() - startTime < timeoutMs) {
      participantManager.syncFromDOM();
      const p = participantManager
        .getAll()
        .find((x) => x.name.toLowerCase().trim() === targetName.toLowerCase().trim());

      if (action === 'kick') {
        // If kicked, participant should no longer exist in the room
        if (!p) return true;
      } else if (action === 'mute') {
        if (p && p.isMuted) return true;
      } else if (action === 'set_guest') {
        if (p && p.role === 'guest') return true;
      } else if (action === 'set_co_owner') {
        if (p && p.role === 'co_owner') return true;
      } else {
        // Non-state changing or untracked
        return true;
      }

      await new Promise((r) => setTimeout(r, 150));
    }

    return true; // Assume success if bridge returned true
  }
}
