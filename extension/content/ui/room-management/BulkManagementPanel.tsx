import React, { useEffect, useState } from 'react';
import {
  Participant,
  RoomRole,
  QueueItem,
  ActivityLogEntry,
  ProtectedUser,
  AutomationRule,
  BlacklistEntry,
} from '../../room-management/types';
import { participantManager } from '../../room-management/ParticipantManager';
import { selectionManager } from '../../room-management/SelectionManager';
import { actionQueue } from '../../room-management/ActionQueue';
import { activityLogger } from '../../room-management/ActivityLogger';
import { protectedUsersManager } from '../../room-management/ProtectedUsers';
import { automationRulesEngine } from '../../room-management/AutomationRules';
import { blacklistManager } from '../../room-management/BlacklistManager';
import { RoleDetector } from '../../room-management/RoleDetector';
import { bulkActionExecutor } from '../../room-management/BulkActionExecutor';
import { roomSync } from '../../room-management/RoomSync';

import { FilterBar } from './FilterBar';
import { ParticipantList } from './ParticipantList';
import { BulkActionToolbar } from './BulkActionToolbar';
import { ProgressPanel } from './ProgressPanel';
import { ConfirmationModal } from './ConfirmationModal';
import { ActivityLogView } from './ActivityLogView';
import { ManagementSettings } from './ManagementSettings';
import { AutomationBuilder } from './AutomationBuilder';
import { BlacklistView } from './BlacklistView';

interface BulkManagementPanelProps {
  localUserName: string;
}

export const BulkManagementPanel: React.FC<BulkManagementPanelProps> = ({ localUserName }) => {
  const [participants, setParticipants] = useState<Participant[]>([]);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [queueItems, setQueueItems] = useState<QueueItem[]>([]);
  const [isQueueRunning, setIsQueueRunning] = useState(false);
  const [isQueuePaused, setIsQueuePaused] = useState(false);
  const [logs, setLogs] = useState<ActivityLogEntry[]>([]);
  const [protectedUsers, setProtectedUsers] = useState<ProtectedUser[]>([]);
  const [blacklistEntries, setBlacklistEntries] = useState<BlacklistEntry[]>(blacklistManager.getAll());
  const [rules, setRules] = useState<AutomationRule[]>(automationRulesEngine.getRules());
  const [currentRole, setCurrentRole] = useState<RoomRole>(participantManager.getLocalRole());

  // Subviews: 'list' | 'blacklist' | 'activity' | 'settings' | 'rules'
  const [activeView, setActiveView] = useState<'list' | 'blacklist' | 'activity' | 'settings' | 'rules'>('list');

  // Confirmation Modal state
  const [confirmModal, setConfirmModal] = useState<{
    isOpen: boolean;
    action: string;
    targets: Participant[];
  }>({ isOpen: false, action: '', targets: [] });

  const localRole: RoomRole = currentRole !== 'member' ? currentRole : RoleDetector.detectLocalRole(localUserName);
  const isMod = localRole === 'owner' || localRole === 'co_owner';

  // Subscriptions
  useEffect(() => {
    roomSync.start(localUserName);

    const unsubP = participantManager.subscribe((list, role) => {
      setParticipants(list);
      if (role) setCurrentRole(role);
    });
    const unsubS = selectionManager.subscribe(setSelectedIds);
    const unsubQ = actionQueue.subscribe((items, running, paused) => {
      setQueueItems(items);
      setIsQueueRunning(running);
      setIsQueuePaused(paused);
    });
    const unsubL = activityLogger.subscribe(setLogs);
    const unsubProt = protectedUsersManager.subscribe(setProtectedUsers);
    const unsubBl = blacklistManager.subscribe(setBlacklistEntries);

    return () => {
      unsubP();
      unsubS();
      unsubQ();
      unsubL();
      unsubProt();
      unsubBl();
    };
  }, [localUserName]);

  const selectedParticipants = participants.filter((p) => selectedIds.has(p.id));

  const handleRequestKickConfirm = (targets: Participant[]) => {
    setConfirmModal({
      isOpen: true,
      action: 'kick',
      targets,
    });
  };

  const handleConfirmKick = () => {
    const targets = confirmModal.targets;
    setConfirmModal({ isOpen: false, action: '', targets: [] });
    bulkActionExecutor.executeBulkAction('kick', targets, localUserName);
  };

  return (
    <div className="wingman-body" style={{ position: 'relative' }}>
      {/* Top Header Row with View Toggles */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 6, marginBottom: 6 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
          <span style={{ fontSize: 11.5, fontWeight: 700, color: '#f8fafc' }}>
            👥 Room Management
          </span>
          <span
            style={{
              fontSize: 8.5,
              fontWeight: 800,
              padding: '1px 5px',
              borderRadius: 4,
              background: isMod ? 'rgba(255, 255, 255, 0.12)' : 'rgba(148, 163, 184, 0.15)',
              color: isMod ? '#ffffff' : '#94a3b8',
              border: `1px solid ${isMod ? 'rgba(255, 255, 255, 0.2)' : 'rgba(148, 163, 184, 0.3)'}`,
              textTransform: 'uppercase',
            }}
          >
            {localRole.replace('_', '-')}
          </span>
        </div>

        {/* View Switchers */}
        <div style={{ display: 'flex', gap: 3, flexWrap: 'wrap' }}>
          <button
            className={`wingman-icon-btn ${activeView === 'list' ? 'active' : ''}`}
            style={{ fontSize: 10, padding: '2px 5px' }}
            onClick={() => setActiveView('list')}
            title="Participant List & Bulk Controls"
          >
            👥 List
          </button>
          <button
            className={`wingman-icon-btn ${activeView === 'blacklist' ? 'active' : ''}`}
            style={{ fontSize: 10, padding: '2px 5px', color: activeView === 'blacklist' ? '#fca5a5' : undefined }}
            onClick={() => setActiveView('blacklist')}
            title="Auto-Kick Blacklist on Join"
          >
            ⛔ Auto-Kick {blacklistEntries.length > 0 && `(${blacklistEntries.length})`}
          </button>
          <button
            className={`wingman-icon-btn ${activeView === 'rules' ? 'active' : ''}`}
            style={{ fontSize: 10, padding: '2px 5px' }}
            onClick={() => setActiveView('rules')}
            title="Event Automation Rules"
          >
            ⚡ Rules
          </button>
          <button
            className={`wingman-icon-btn ${activeView === 'activity' ? 'active' : ''}`}
            style={{ fontSize: 10, padding: '2px 5px' }}
            onClick={() => setActiveView('activity')}
            title="Moderation Activity Logs"
          >
            📋 Logs {logs.length > 0 && `(${logs.length})`}
          </button>
          <button
            className={`wingman-icon-btn ${activeView === 'settings' ? 'active' : ''}`}
            style={{ fontSize: 10, padding: '2px 5px' }}
            onClick={() => setActiveView('settings')}
            title="Automation & Protection Settings"
          >
            ⚙
          </button>
        </div>
      </div>

      {/* Permission notice if non-moderator */}
      {!isMod && (
        <div
          style={{
            fontSize: 9.5,
            padding: '4px 6px',
            background: 'rgba(234, 179, 8, 0.15)',
            border: '1px solid rgba(234, 179, 8, 0.3)',
            borderRadius: 6,
            color: '#fde047',
            marginBottom: 6,
          }}
        >
          ℹ You are in Guest/Member mode. Moderation actions are enabled when you are Owner or Co-Owner.
        </div>
      )}

      {/* Live Queue Progress Bar */}
      <ProgressPanel
        queueItems={queueItems}
        isRunning={isQueueRunning}
        isPaused={isQueuePaused}
      />

      {/* Primary Subviews */}
      {activeView === 'list' && (
        <>
          <FilterBar
            participants={participants}
            selectedCount={selectedParticipants.length}
          />

          <ParticipantList
            participants={participants}
            selectedIds={selectedIds}
            localRole={localRole}
            localUserName={localUserName}
          />

          <BulkActionToolbar
            selectedParticipants={selectedParticipants}
            allParticipants={participants}
            localRole={localRole}
            localUserName={localUserName}
            onRequestKickConfirm={handleRequestKickConfirm}
          />
        </>
      )}

      {activeView === 'blacklist' && (
        <BlacklistView
          entries={blacklistEntries}
          participants={participants}
          onClose={() => setActiveView('list')}
        />
      )}

      {activeView === 'activity' && (
        <ActivityLogView logs={logs} onClose={() => setActiveView('list')} />
      )}

      {activeView === 'settings' && (
        <ManagementSettings
          protectedUsers={protectedUsers}
          onClose={() => setActiveView('list')}
        />
      )}

      {activeView === 'rules' && (
        <AutomationBuilder rules={rules} onClose={() => setActiveView('list')} />
      )}

      {/* Kick Safety Confirmation Modal */}
      <ConfirmationModal
        isOpen={confirmModal.isOpen}
        action={confirmModal.action}
        targets={confirmModal.targets}
        onConfirm={handleConfirmKick}
        onCancel={() => setConfirmModal({ isOpen: false, action: '', targets: [] })}
      />
    </div>
  );
};
