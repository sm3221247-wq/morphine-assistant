import React from 'react';
import { Participant } from '../../room-management/types';

interface ConfirmationModalProps {
  isOpen: boolean;
  action: string;
  targets: Participant[];
  onConfirm: () => void;
  onCancel: () => void;
}

export const ConfirmationModal: React.FC<ConfirmationModalProps> = ({
  isOpen,
  action,
  targets,
  onConfirm,
  onCancel,
}) => {
  if (!isOpen) return null;

  return (
    <div
      style={{
        position: 'absolute',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        background: 'rgba(10, 10, 20, 0.88)',
        backdropFilter: 'blur(8px)',
        zIndex: 100,
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'center',
        alignItems: 'center',
        padding: 16,
        borderRadius: 12,
      }}
    >
      <div
        style={{
          background: 'rgba(30, 20, 30, 0.95)',
          border: '1px solid rgba(239, 68, 68, 0.4)',
          borderRadius: 10,
          padding: 14,
          maxWidth: 280,
          textAlign: 'center',
          boxShadow: '0 8px 32px rgba(239, 68, 68, 0.2)',
        }}
      >
        <div style={{ fontSize: 22, marginBottom: 4 }}>⚠</div>
        <div style={{ fontSize: 12.5, fontWeight: 800, color: '#f87171', marginBottom: 4 }}>
          Confirm Bulk {action.toUpperCase()}
        </div>
        <div style={{ fontSize: 10.5, color: '#cbd5e1', marginBottom: 12 }}>
          You are about to <b>{action}</b> {targets.length} participants:
          <div
            style={{
              maxHeight: 60,
              overflowY: 'auto',
              fontSize: 9.5,
              color: '#94a3b8',
              marginTop: 4,
              padding: '2px 4px',
              background: 'rgba(0,0,0,0.3)',
              borderRadius: 4,
            }}
          >
            {targets.map((t) => t.name).join(', ')}
          </div>
        </div>

        <div style={{ display: 'flex', gap: 8, justifyContent: 'center' }}>
          <button
            className="suggestion-btn"
            style={{ fontSize: 10.5, padding: '4px 10px' }}
            onClick={onCancel}
          >
            Cancel
          </button>
          <button
            className="suggestion-btn"
            style={{
              fontSize: 10.5,
              padding: '4px 12px',
              background: 'rgba(239, 68, 68, 0.4)',
              borderColor: '#f87171',
              color: '#fff',
              fontWeight: 700,
            }}
            onClick={onConfirm}
          >
            Confirm {action}
          </button>
        </div>
      </div>
    </div>
  );
};
