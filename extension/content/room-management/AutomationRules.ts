import { AutomationRule, Participant } from './types';
import { bulkActionExecutor } from './BulkActionExecutor';
import { safeStorageGet, safeStorageSet } from '../utils/chromeSafe';

export const DEFAULT_RULES: AutomationRule[] = [
  {
    id: 'rule_auto_kick_blacklist',
    name: '⚡ Auto-Kick Blacklisted Users',
    enabled: true,
    trigger: 'user_joined',
    action: 'kick',
  },
  {
    id: 'rule_auto_lower_hands',
    name: '✋ Auto-Lower Raised Hands',
    enabled: false,
    trigger: 'user_raises_hand',
    action: 'mute',
  },
  {
    id: 'rule_auto_mute_guests',
    name: '🔇 Auto-Mute New Guests',
    enabled: false,
    trigger: 'user_joined',
    conditionRole: ['guest'],
    action: 'mute',
  },
  {
    id: 'rule_welcome_guest',
    name: '👋 Welcome New Guests',
    enabled: true,
    trigger: 'user_joined',
    conditionRole: ['guest', 'member'],
    action: 'welcome_prompt',
  },
];

/**
 * Free4Talk Custom Automation Rules Engine
 */
export class AutomationRulesEngine {
  private rules: AutomationRule[] = [...DEFAULT_RULES];

  constructor() {
    this.loadRules();
  }

  public getRules(): AutomationRule[] {
    return [...this.rules];
  }

  public toggleRule(id: string) {
    const r = this.rules.find((x) => x.id === id);
    if (r) {
      r.enabled = !r.enabled;
      this.saveRules();
    }
  }

  public addRule(rule: AutomationRule) {
    this.rules.push(rule);
    this.saveRules();
  }

  public removeRule(id: string) {
    this.rules = this.rules.filter((r) => r.id !== id);
    this.saveRules();
  }

  private loadRules() {
    safeStorageGet(['customAutomationRules'], (res: any) => {
      if (res?.customAutomationRules && Array.isArray(res.customAutomationRules)) {
        this.rules = res.customAutomationRules;
      }
    });
  }

  private saveRules() {
    safeStorageSet({ customAutomationRules: this.rules });
  }

  // ────────────────────────────────────────────────────────
  // READY-MADE MODERATION PRESETS
  // ────────────────────────────────────────────────────────

  /** Preset 1: 🔇 Mute All Guests */
  public async presetMuteAllGuests(participants: Participant[], localUserName: string) {
    const guests = participants.filter((p) => !p.isLocal && p.role === 'guest');
    await bulkActionExecutor.executeBulkAction('mute', guests, localUserName);
  }

  /** Preset 2: 🔊 Unmute Everyone */
  public async presetUnmuteEveryone(participants: Participant[], localUserName: string) {
    const all = participants.filter((p) => !p.isLocal);
    await bulkActionExecutor.executeBulkAction('unmute', all, localUserName);
  }

  /** Preset 3: 🧹 Clean Room — Kick all non-mods */
  public async presetCleanRoom(participants: Participant[], localUserName: string) {
    const nonMods = participants.filter(
      (p) => !p.isLocal && p.role !== 'owner' && p.role !== 'co_owner'
    );
    await bulkActionExecutor.executeBulkAction('kick', nonMods, localUserName);
  }

  /** Preset 4: 🔇 Mute All Members (everyone except mods) */
  public async presetMuteAllMembers(participants: Participant[], localUserName: string) {
    const all = participants.filter(
      (p) => !p.isLocal && p.role !== 'owner' && p.role !== 'co_owner'
    );
    await bulkActionExecutor.executeBulkAction('mute', all, localUserName);
  }

  /** Preset 5: 🔊 Unmute All Members */
  public async presetUnmuteAllMembers(participants: Participant[], localUserName: string) {
    const all = participants.filter(
      (p) => !p.isLocal && p.role !== 'owner' && p.role !== 'co_owner'
    );
    await bulkActionExecutor.executeBulkAction('unmute', all, localUserName);
  }

  /** Preset 6: 🚪 Kick All Members (non-mods only) */
  public async presetKickAllMembers(participants: Participant[], localUserName: string) {
    const members = participants.filter(
      (p) => !p.isLocal && p.role !== 'owner' && p.role !== 'co_owner'
    );
    await bulkActionExecutor.executeBulkAction('kick', members, localUserName);
  }

  /** Preset 7: 🚪 Kick All — kick everyone including co-owners (owner only) */
  public async presetKickAll(participants: Participant[], localUserName: string) {
    const all = participants.filter((p) => !p.isLocal && p.role !== 'owner');
    await bulkActionExecutor.executeBulkAction('kick', all, localUserName);
  }

  /** Preset 8: 👑 Set All as Co-Owner (Owner only) */
  public async presetSetAllCoOwner(participants: Participant[], localUserName: string) {
    const nonOwners = participants.filter(
      (p) => !p.isLocal && p.role !== 'owner' && p.role !== 'co_owner'
    );
    await bulkActionExecutor.executeBulkAction('set_co_owner', nonOwners, localUserName);
  }

  /** Preset 9: 🔓 Unset All Co-Owners (demote all back to member) */
  public async presetUnsetAllCoOwner(participants: Participant[], localUserName: string) {
    const coOwners = participants.filter((p) => !p.isLocal && p.role === 'co_owner');
    await bulkActionExecutor.executeBulkAction('unset_co_owner', coOwners, localUserName);
  }

  /** Preset 10: 🚪 Kick All Co-Owners (kick all other Co-Owners) */
  public async presetKickCoOwners(participants: Participant[], localUserName: string) {
    const coOwners = participants.filter((p) => !p.isLocal && p.role === 'co_owner');
    await bulkActionExecutor.executeBulkAction('kick', coOwners, localUserName);
  }
}

export const automationRulesEngine = new AutomationRulesEngine();
