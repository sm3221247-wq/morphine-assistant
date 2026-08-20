import { RoomRole, ModerationActionType, Participant } from './types';

export interface PermissionCheckResult {
  allowed: boolean;
  reason?: string;
}

/**
 * Validates moderation actions based on Free4Talk platform permission rules.
 */
export class PermissionManager {
  /**
   * Evaluates whether the local user can execute an action on a target participant
   */
  public static canPerformAction(
    localRole: RoomRole,
    action: ModerationActionType,
    target: Participant,
    isLocalUser: boolean = false
  ): PermissionCheckResult {
    // 1. Prevent destructive actions against oneself
    if (isLocalUser || target.isLocal) {
      return {
        allowed: false,
        reason: 'Cannot perform moderation actions on yourself.',
      };
    }

    // 2. Members and Guests have zero room moderation permissions
    if (localRole !== 'owner' && localRole !== 'co_owner') {
      return {
        allowed: false,
        reason: 'Only Room Owner or Co-Owners can moderate participants.',
      };
    }

    // 3. Room Owner has supreme authority over everyone except cannot kick self
    if (localRole === 'owner') {
      return { allowed: true };
    }

    // 4. Co-Owner permissions
    if (localRole === 'co_owner') {
      // Co-Owners cannot moderate or kick the Room Owner
      if (target.role === 'owner') {
        return {
          allowed: false,
          reason: 'Cannot moderate or kick the Room Owner.',
        };
      }

      // Co-Owners cannot demote other Co-Owners (only Owner can change roles)
      if (target.role === 'co_owner' && action === 'unset_co_owner') {
        return {
          allowed: false,
          reason: 'Only Room Owner can demote Co-Owners.',
        };
      }

      // Co-Owners cannot promote anyone to Co-Owner (Only Owner can assign Co-Owner)
      if (action === 'set_co_owner') {
        return {
          allowed: false,
          reason: 'Only the Room Owner can assign Co-Owners.',
        };
      }

      // Allowed actions on Members and Guests: Mute, Kick, Set Guest, Unset Guest, Lower Hand, Clear Chat
      return { allowed: true };
    }

    return {
      allowed: false,
      reason: 'Insufficient permissions.',
    };
  }

  /**
   * Filters a list of participants to only those who can receive the given action
   */
  public static filterEligibleParticipants(
    localRole: RoomRole,
    action: ModerationActionType,
    targets: Participant[]
  ): { eligible: Participant[]; skipped: { participant: Participant; reason: string }[] } {
    const eligible: Participant[] = [];
    const skipped: { participant: Participant; reason: string }[] = [];

    for (const t of targets) {
      const check = this.canPerformAction(localRole, action, t);
      if (check.allowed) {
        eligible.push(t);
      } else {
        skipped.push({ participant: t, reason: check.reason || 'Permission denied' });
      }
    }

    return { eligible, skipped };
  }
}
