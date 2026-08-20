import React from 'react';
import { Participant, RoomRole } from '../../room-management/types';
import { selectionManager } from '../../room-management/SelectionManager';
import { bulkActionExecutor } from '../../room-management/BulkActionExecutor';
import { protectedUsersManager } from '../../room-management/ProtectedUsers';
import { blacklistManager } from '../../room-management/BlacklistManager';

interface ParticipantRowProps {
  participant: Participant;
  isSelected: boolean;
  localRole: RoomRole;
  localUserName: string;
}

const roleColors: Record<RoomRole, { bg: string; text: string; border: string }> = {
  owner: { bg: 'rgba(234, 179, 8, 0.2)', text: '#facc15', border: 'rgba(234, 179, 8, 0.4)' },
  co_owner: { bg: 'rgba(99, 102, 241, 0.2)', text: '#a5b4fc', border: 'rgba(99, 102, 241, 0.4)' },
  guest: { bg: 'rgba(249, 115, 22, 0.2)', text: '#fb923c', border: 'rgba(249, 115, 22, 0.4)' },
  member: { bg: 'rgba(148, 163, 184, 0.15)', text: '#cbd5e1', border: 'rgba(148, 163, 184, 0.3)' },
  unknown: { bg: 'rgba(148, 163, 184, 0.15)', text: '#cbd5e1', border: 'rgba(148, 163, 184, 0.3)' },
};

export const ParticipantRow: React.FC<ParticipantRowProps> = ({
  participant,
  isSelected,
  localRole,
  localUserName,
}) => {
  const isProtected = protectedUsersManager.isProtected(participant.name);
  const isBanned = blacklistManager.isBlacklisted(participant.name);
  const color = roleColors[participant.role] || roleColors.member;

  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: '6px 8px',
        background: isSelected ? 'rgba(99, 102, 241, 0.12)' : isBanned ? 'rgba(239, 68, 68, 0.08)' : 'rgba(255, 255, 255, 0.03)',
        border: `1px solid ${isSelected ? 'rgba(99, 102, 241, 0.3)' : isBanned ? 'rgba(239, 68, 68, 0.25)' : 'rgba(255, 255, 255, 0.06)'}`,
        borderRadius: 8,
        gap: 6,
      }}
    >
      {/* Left: Checkbox + User Info */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, overflow: 'hidden' }}>
        {!participant.isLocal && (
          <input
            type="checkbox"
            checked={isSelected}
            onChange={() => selectionManager.toggle(participant.id)}
            style={{ accentColor: '#6366f1', cursor: 'pointer' }}
          />
        )}

        <div style={{ display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 4, flexWrap: 'wrap' }}>
            <span
              style={{
                fontSize: 11,
                fontWeight: 700,
                color: participant.isLocal ? '#93c5fd' : '#f8fafc',
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                maxWidth: 'clamp(90px, 30cqw, 240px)',
              }}
            >
              {participant.name} {participant.isLocal && '(You)'}
            </span>

            {/* Role Badge */}
            <span
              style={{
                fontSize: 8.5,
                fontWeight: 800,
                padding: '1px 4px',
                borderRadius: 4,
                background: color.bg,
                color: color.text,
                border: `1px solid ${color.border}`,
                textTransform: 'uppercase',
              }}
            >
              {participant.role.replace('_', '-')}
            </span>

            {isProtected && (
              <span title="Protected User (Never auto-kicked)" style={{ fontSize: 9.5 }}>
                🛡
              </span>
            )}

            {isBanned && (
              <span
                title="Auto-Kick Blacklisted: Will be kicked on sight"
                style={{
                  fontSize: 8,
                  fontWeight: 800,
                  padding: '1px 4px',
                  borderRadius: 4,
                  background: 'rgba(239, 68, 68, 0.2)',
                  color: '#f87171',
                  border: '1px solid rgba(239, 68, 68, 0.4)',
                }}
              >
                ⛔ Auto-Kick
              </span>
            )}
          </div>

          {/* Status info */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 9.5, color: '#94a3b8' }}>
            {participant.isSpeaking ? (
              <span style={{ color: '#4ade80' }}>🎙 Speaking</span>
            ) : participant.isMuted ? (
              <span style={{ color: '#f87171' }}>🔇 Muted</span>
            ) : (
              <span>🔊 Mic Open</span>
            )}
            {participant.handRaised && <span style={{ color: '#facc15' }}>✋ Hand Up</span>}
          </div>
        </div>
      </div>

      {/* Right: Quick Action Buttons */}
      {!participant.isLocal && (
        <div style={{ display: 'flex', gap: 3 }}>
          <button
            className="suggestion-btn"
            style={{ fontSize: 9.5, padding: '2px 5px' }}
            title="Mute User"
            onClick={() => bulkActionExecutor.executeBulkAction('mute', [participant], localUserName)}
          >
            🔇
          </button>
          <button
            className="suggestion-btn"
            style={{ fontSize: 9.5, padding: '2px 5px' }}
            title="Unmute User"
            onClick={() => bulkActionExecutor.executeBulkAction('unmute', [participant], localUserName)}
          >
            🔊
          </button>
          <button
            className="suggestion-btn"
            style={{ fontSize: 9.5, padding: '2px 5px', color: '#facc15' }}
            title="Lower Hand"
            onClick={() => bulkActionExecutor.executeBulkAction('lower_hand', [participant], localUserName)}
          >
            ✋
          </button>
          <button
            className="suggestion-btn"
            style={{
              fontSize: 9.5,
              padding: '2px 5px',
              color: isBanned ? '#f87171' : '#cbd5e1',
              background: isBanned ? 'rgba(239, 68, 68, 0.2)' : 'transparent',
              borderColor: isBanned ? 'rgba(239, 68, 68, 0.4)' : 'rgba(255, 255, 255, 0.1)',
            }}
            title={isBanned ? 'Remove from Auto-Kick list' : 'Add to Auto-Kick list (Instant Kick on Join)'}
            onClick={() => {
              if (isBanned) {
                const entry = blacklistManager.getAll().find((e) => e.pattern.toLowerCase() === participant.name.toLowerCase());
                if (entry) blacklistManager.removeEntry(entry.id);
              } else {
                blacklistManager.addEntry(participant.name, 'name');
              }
            }}
          >
            ⛔
          </button>
          <button
            className="suggestion-btn"
            style={{ fontSize: 9.5, padding: '2px 5px', color: '#f87171', borderColor: 'rgba(239,68,68,0.2)' }}
            title="Kick User Now"
            onClick={() => bulkActionExecutor.executeBulkAction('kick', [participant], localUserName)}
          >
            🚪
          </button>
        </div>
      )}
    </div>
  );
};
