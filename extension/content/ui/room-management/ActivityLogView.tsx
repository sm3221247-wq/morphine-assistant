import React from 'react';
import { ActivityLogEntry } from '../../room-management/types';
import { activityLogger } from '../../room-management/ActivityLogger';

interface ActivityLogViewProps {
  logs: ActivityLogEntry[];
  onClose: () => void;
}

export const ActivityLogView: React.FC<ActivityLogViewProps> = ({ logs, onClose }) => {
  const handleCopy = () => {
    navigator.clipboard.writeText(activityLogger.exportAsText());
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <span style={{ fontSize: 11, fontWeight: 700, color: '#c7d2fe' }}>
          📋 Moderation Activity ({logs.length})
        </span>
        <div style={{ display: 'flex', gap: 4 }}>
          <button className="suggestion-btn" style={{ fontSize: 9.5, padding: '2px 5px' }} onClick={handleCopy}>
            📋 Copy
          </button>
          <button className="suggestion-btn" style={{ fontSize: 9.5, padding: '2px 5px' }} onClick={() => activityLogger.clear()}>
            🗑 Clear
          </button>
          <button className="wingman-icon-btn" style={{ fontSize: 10 }} onClick={onClose}>
            ✕
          </button>
        </div>
      </div>

      <div
        style={{
          maxHeight: 180,
          overflowY: 'auto',
          display: 'flex',
          flexDirection: 'column',
          gap: 4,
          paddingRight: 2,
        }}
      >
        {logs.length === 0 ? (
          <div style={{ fontSize: 10.5, color: '#94a3b8', textAlign: 'center', padding: '12px 0' }}>
            No recent activity
          </div>
        ) : (
          logs.map((l) => (
            <div
              key={l.id}
              style={{
                fontSize: 9.5,
                padding: '4px 6px',
                background: 'rgba(255, 255, 255, 0.03)',
                border: '1px solid rgba(255, 255, 255, 0.06)',
                borderRadius: 6,
                display: 'flex',
                justifyContent: 'space-between',
              }}
            >
              <div>
                <span
                  style={{
                    color:
                      l.status === 'success'
                        ? '#4ade80'
                        : l.status === 'error'
                        ? '#f87171'
                        : l.status === 'skipped'
                        ? '#94a3b8'
                        : '#facc15',
                    fontWeight: 700,
                  }}
                >
                  {l.status === 'success' ? '✓' : l.status === 'error' ? '✕' : '⚠'} {l.action.toUpperCase()}:
                </span>{' '}
                <span style={{ color: '#f8fafc' }}>{l.targetName}</span>
                <div style={{ color: '#94a3b8', fontSize: 8.5 }}>{l.message}</div>
              </div>
              <span style={{ color: '#64748b', fontSize: 8.5 }}>
                {new Date(l.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
              </span>
            </div>
          ))
        )}
      </div>
    </div>
  );
};
