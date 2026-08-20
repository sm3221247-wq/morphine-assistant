import React, { useState } from 'react';
import { bulkActionExecutor } from '../../room-management/BulkActionExecutor';
import { protectedUsersManager } from '../../room-management/ProtectedUsers';
import { ProtectedUser, ExecutionMode } from '../../room-management/types';

interface ManagementSettingsProps {
  protectedUsers: ProtectedUser[];
  onClose: () => void;
}

export const ManagementSettings: React.FC<ManagementSettingsProps> = ({
  protectedUsers,
  onClose,
}) => {
  const [settings, setSettings] = useState(bulkActionExecutor.settings);
  const [newProtectedName, setNewProtectedName] = useState('');

  const updateSetting = (key: string, val: any) => {
    const next = { ...settings, [key]: val };
    setSettings(next);
    bulkActionExecutor.saveSettings(next);
  };

  const handleAddProtected = () => {
    if (newProtectedName.trim()) {
      protectedUsersManager.add(newProtectedName.trim(), true);
      setNewProtectedName('');
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <span style={{ fontSize: 11, fontWeight: 700, color: '#c7d2fe' }}>
          ⚙ Bulk Automation & Safety Settings
        </span>
        <button className="wingman-icon-btn" style={{ fontSize: 10 }} onClick={onClose}>
          ✕
        </button>
      </div>

      {/* Execution Mode */}
      <div>
        <div style={{ fontSize: 10, color: 'rgba(255,255,255,0.6)', marginBottom: 2 }}>
          Execution Mode
        </div>
        <select
          style={{
            width: '100%',
            padding: '5px 8px',
            borderRadius: 6,
            background: 'rgba(20, 20, 35, 0.9)',
            border: '1px solid rgba(255,255,255,0.15)',
            color: '#fff',
            fontSize: 10.5,
          }}
          value={settings.executionMode}
          onChange={(e) => updateSetting('executionMode', e.target.value as ExecutionMode)}
        >
          <option value="sequential">⏱ Sequential Mode (Safe & Rate Limited)</option>
          <option value="instant">⚡ Instant Mode (Fast Batch)</option>
          <option value="safe_verified">🛡 Safe Verified Mode (Double Check Effect)</option>
          <option value="dry_run">🔍 Dry Run Mode (Preview Only)</option>
        </select>
      </div>

      {/* Delay Slider */}
      <div>
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10, color: 'rgba(255,255,255,0.6)', marginBottom: 2 }}>
          <span>Sequential Action Delay</span>
          <span style={{ color: '#a5b4fc', fontWeight: 700 }}>{settings.actionDelayMs} ms</span>
        </div>
        <input
          type="range"
          min="50"
          max="1000"
          step="50"
          value={settings.actionDelayMs}
          onChange={(e) => updateSetting('actionDelayMs', Number(e.target.value))}
          style={{ width: '100%', accentColor: '#6366f1', cursor: 'pointer' }}
        />
      </div>

      {/* Safeguards */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
        <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 10, color: '#e2e8f0', cursor: 'pointer' }}>
          <input
            type="checkbox"
            checked={settings.neverKickOwner}
            onChange={(e) => updateSetting('neverKickOwner', e.target.checked)}
            style={{ accentColor: '#6366f1' }}
          />
          Never Kick Room Owner
        </label>
        <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 10, color: '#e2e8f0', cursor: 'pointer' }}>
          <input
            type="checkbox"
            checked={settings.neverKickCoOwners}
            onChange={(e) => updateSetting('neverKickCoOwners', e.target.checked)}
            style={{ accentColor: '#6366f1' }}
          />
          Never Kick Co-Owners
        </label>
        <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 10, color: '#e2e8f0', cursor: 'pointer' }}>
          <input
            type="checkbox"
            checked={settings.requireKickConfirmation}
            onChange={(e) => updateSetting('requireKickConfirmation', e.target.checked)}
            style={{ accentColor: '#6366f1' }}
          />
          Require confirmation before Kick
        </label>
        <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 10, color: '#e2e8f0', cursor: 'pointer' }}>
          <input
            type="checkbox"
            checked={settings.autoKickBlacklistEnabled}
            onChange={(e) => updateSetting('autoKickBlacklistEnabled', e.target.checked)}
            style={{ accentColor: '#6366f1' }}
          />
          ⚡ Enable Auto-Kick Blacklist on Join
        </label>
        <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 10, color: '#e2e8f0', cursor: 'pointer' }}>
          <input
            type="checkbox"
            checked={settings.skipProtectedUsers}
            onChange={(e) => updateSetting('skipProtectedUsers', e.target.checked)}
            style={{ accentColor: '#6366f1' }}
          />
          Skip Protected Whitelist Users
        </label>
      </div>

      {/* Protected Whitelist Users */}
      <div style={{ background: 'rgba(255, 255, 255, 0.03)', padding: 8, borderRadius: 8, border: '1px solid rgba(255, 255, 255, 0.08)' }}>
        <div style={{ fontSize: 10.5, fontWeight: 700, color: '#c7d2fe', marginBottom: 4 }}>
          🛡 Protected Users Whitelist ({protectedUsers.length})
        </div>

        <div style={{ display: 'flex', gap: 4, marginBottom: 6 }}>
          <input
            type="text"
            placeholder="Username to protect..."
            value={newProtectedName}
            onChange={(e) => setNewProtectedName(e.target.value)}
            style={{
              flex: 1,
              padding: '4px 6px',
              borderRadius: 4,
              background: 'rgba(255, 255, 255, 0.06)',
              border: '1px solid rgba(255, 255, 255, 0.12)',
              color: '#fff',
              fontSize: 10,
              outline: 'none',
            }}
          />
          <button className="suggestion-btn" style={{ fontSize: 10, padding: '4px 8px' }} onClick={handleAddProtected}>
            + Add
          </button>
        </div>

        <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', maxHeight: 60, overflowY: 'auto' }}>
          {protectedUsers.map((u) => (
            <span
              key={u.id}
              style={{
                fontSize: 9,
                background: 'rgba(99, 102, 241, 0.2)',
                border: '1px solid rgba(99, 102, 241, 0.4)',
                borderRadius: 4,
                padding: '1px 5px',
                color: '#c7d2fe',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 4,
              }}
            >
              {u.name}
              <button
                style={{ background: 'none', border: 'none', color: '#f87171', cursor: 'pointer', padding: 0, fontSize: 10 }}
                onClick={() => protectedUsersManager.remove(u.id)}
              >
                ✕
              </button>
            </span>
          ))}
        </div>
      </div>
    </div>
  );
};
