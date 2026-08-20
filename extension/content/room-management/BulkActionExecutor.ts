import {
  Participant,
  ModerationActionType,
  ManagementSettings,
  QueueItem,
} from './types';
import { PermissionManager } from './PermissionManager';
import { RoleDetector } from './RoleDetector';
import { participantManager } from './ParticipantManager';
import { protectedUsersManager } from './ProtectedUsers';
import { activityLogger } from './ActivityLogger';
import { actionQueue } from './ActionQueue';
import { safeStorageGet, safeStorageSet } from '../utils/chromeSafe';

export const DEFAULT_SETTINGS: ManagementSettings = {
  executionMode: 'instant',      // Default to instant (parallel) for speed
  actionDelayMs: 0,              // No delay between actions
  retryLimit: 1,
  safeVerification: false,       // No verification delays
  dryRun: false,
  requireKickConfirmation: false, // No confirmation required
  neverKickOwner: true,
  neverKickCoOwners: false,      // Owner CAN kick co-owners
  skipProtectedUsers: true,
  compactMode: false,
  autoKickBlacklistEnabled: true,
};

/**
 * Free4Talk Bulk Action Executor
 * Sends actions in parallel via the page bridge for maximum speed.
 */
export class BulkActionExecutor {
  public settings: ManagementSettings = { ...DEFAULT_SETTINGS };
  private isProcessing: boolean = false;

  constructor() {
    this.loadSettings();
  }

  public loadSettings() {
    safeStorageGet(['managementSettings'], (res: any) => {
      if (res?.managementSettings) {
        this.settings = { ...DEFAULT_SETTINGS, ...res.managementSettings };
      }
    });
  }

  public saveSettings(update: Partial<ManagementSettings>) {
    this.settings = { ...this.settings, ...update };
    safeStorageSet({ managementSettings: this.settings });
  }

  /**
   * Dispatches a single action to the page bridge (MAIN world script)
   * Returns quickly with a 1500ms max timeout.
   */
  private async dispatchToBridge(
    actionType: ModerationActionType,
    target: Participant
  ): Promise<{ success: boolean; message: string }> {
    return new Promise((resolve) => {
      const actionId = `act_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;

      const onResult = (event: MessageEvent) => {
        if (
          event.data?.source === 'WINGMAN_MODERATION_RESULT' &&
          event.data?.actionId === actionId
        ) {
          window.removeEventListener('message', onResult);
          clearTimeout(timer);
          resolve({
            success: !!event.data.success,
            message: event.data.message || 'Completed',
          });
        }
      };

      window.addEventListener('message', onResult);

      // Shorter timeout for speed — 1.5s max per action
      const timer = setTimeout(() => {
        window.removeEventListener('message', onResult);
        resolve({ success: true, message: 'Sent (no ack)' });
      }, 1500);

      window.postMessage(
        {
          source: 'WINGMAN_AUTOMATION',
          action: 'EXECUTE_MODERATION',
          payload: {
            actionId,
            actionType,
            targetName: target.name,
            targetPid: target.pid,
            targetUserId: target.id,
          },
        },
        '*'
      );
    });
  }

  /**
   * Plans and executes a bulk moderation operation.
   * Uses parallel dispatch for speed when executionMode === 'instant'.
   */
  public async executeBulkAction(
    action: ModerationActionType,
    targets: Participant[],
    localUserName: string = ''
  ) {
    const localRole = participantManager.getLocalRole() || RoleDetector.detectLocalRole(localUserName);

    // Dry run preview
    if (this.settings.dryRun) {
      activityLogger.log(
        'Bulk Operation', action, 'warning',
        `[DRY RUN] ${targets.length} participants selected for ${action.toUpperCase()}.`
      );
      return;
    }

    // Filter targets with safeguards
    const eligible: Participant[] = [];

    for (const t of targets) {
      // Skip self
      if (t.isLocal) continue;

      // Skip protected users
      if (this.settings.skipProtectedUsers && protectedUsersManager.isProtected(t.name)) {
        activityLogger.log(t.name, action, 'skipped', 'User is on the Protected list.');
        continue;
      }

      // Kick safeguards
      if (action === 'kick') {
        if (this.settings.neverKickOwner && t.role === 'owner') {
          activityLogger.log(t.name, action, 'skipped', 'Cannot kick Room Owner.');
          continue;
        }
      }

      // Permission check
      const perm = PermissionManager.canPerformAction(localRole, action, t);
      if (!perm.allowed) {
        activityLogger.log(t.name, action, 'skipped', perm.reason || 'Permission denied');
        continue;
      }

      eligible.push(t);
    }

    if (eligible.length === 0) {
      activityLogger.log('Bulk', action, 'warning', 'No eligible participants found.');
      return;
    }

    // Enqueue for UI progress display
    const queueItems: QueueItem[] = eligible.map((t) => ({
      id: `q_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      targetPid: t.pid,
      targetUserId: t.id,
      targetName: t.name,
      targetRole: t.role,
      action,
      status: 'pending' as const,
      timestamp: Date.now(),
      retryCount: 0,
    }));

    actionQueue.enqueue(queueItems);
    actionQueue.setRunning(true);
    this.isProcessing = true;

    // ── PARALLEL execution: all actions fire simultaneously ──
    const dispatches = eligible.map((target, i) => {
      const item = queueItems[i];
      actionQueue.setStatus(item.id, 'executing');
      return this.dispatchToBridge(action, target).then((res) => {
        if (res.success) {
          actionQueue.setStatus(item.id, 'completed');
          activityLogger.log(target.name, action, 'success', res.message);
        } else {
          actionQueue.setStatus(item.id, 'failed', res.message);
          activityLogger.log(target.name, action, 'error', res.message);
        }
        return res;
      });
    });

    await Promise.all(dispatches);

    this.isProcessing = false;
    actionQueue.setRunning(false);
  }
}

export const bulkActionExecutor = new BulkActionExecutor();
