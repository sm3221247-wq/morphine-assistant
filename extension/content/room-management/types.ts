/**
 * Free4Talk Bulk Room Management & Automation Types
 */

export type RoomRole = 'owner' | 'co_owner' | 'member' | 'guest' | 'unknown';

export interface Participant {
  id: string; // Free4Talk User ID (e.g. AVM2G5OHVL1B)
  pid: string; // Participant Peer ID
  name: string;
  avatar?: string;
  role: RoomRole;
  isLocal: boolean;
  isMuted: boolean;
  isSpeaking: boolean;
  handRaised?: boolean;
  joinedAt: number;
  volume?: number;
}

export type ModerationActionType =
  | 'mute'
  | 'unmute'
  | 'kick'
  | 'set_guest'
  | 'unset_guest'
  | 'set_co_owner'
  | 'unset_co_owner'
  | 'lower_hand'
  | 'clear_chat';

export type ExecutionMode = 'sequential' | 'instant' | 'safe_verified' | 'dry_run';

export type ActionStatus = 'pending' | 'executing' | 'completed' | 'failed' | 'skipped';

export interface QueueItem {
  id: string;
  targetPid: string;
  targetUserId: string;
  targetName: string;
  targetRole: RoomRole;
  action: ModerationActionType;
  status: ActionStatus;
  reason?: string;
  timestamp: number;
  retryCount: number;
}

export interface ActivityLogEntry {
  id: string;
  timestamp: number;
  targetName: string;
  action: ModerationActionType;
  status: 'success' | 'warning' | 'error' | 'skipped';
  message: string;
}

export interface ProtectedUser {
  id: string;
  name: string;
  isPermanent: boolean;
  addedAt: number;
}

export interface BlacklistEntry {
  id: string;
  pattern: string; // Name or User ID (e.g. "TrollUser" or "AVM...")
  type: 'name' | 'user_id';
  addedAt: number;
  triggerCount: number;
  isEnabled: boolean;
}

export interface TargetAutomation {
  targetNameOrId: string;
  autoMuteOnUnmute: boolean;
  autoLowerHand: boolean;
  autoKickOnRejoin: boolean;
}

export interface AutomationRule {
  id: string;
  name: string;
  enabled: boolean;
  trigger: 'user_joined' | 'user_speaks' | 'user_raises_hand';
  conditionRole?: RoomRole[];
  action: 'select' | 'mute' | 'welcome_prompt' | 'notify' | 'kick';
  actionParams?: Record<string, any>;
}

export interface ManagementSettings {
  executionMode: ExecutionMode;
  actionDelayMs: number; // default: 0ms
  retryLimit: number; // default: 1
  safeVerification: boolean; // default: false
  dryRun: boolean; // default: false
  requireKickConfirmation: boolean; // default: false
  neverKickOwner: boolean; // default: true
  neverKickCoOwners: boolean; // default: false
  skipProtectedUsers: boolean; // default: true
  compactMode: boolean; // default: false
  autoKickBlacklistEnabled: boolean; // default: true
}
