import React from 'react';
import { Participant, RoomRole } from '../../room-management/types';
import { selectionManager } from '../../room-management/SelectionManager';

interface FilterBarProps {
  participants: Participant[];
  selectedCount: number;
}

export const FilterBar: React.FC<FilterBarProps> = ({ participants, selectedCount }) => {
  return (
    <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', marginBottom: 8 }}>
      <button
        className="suggestion-btn"
        style={{
          fontSize: 9.5,
          padding: '2px 6px',
          background: selectedCount === participants.filter((p) => !p.isLocal).length && selectedCount > 0 ? 'rgba(99, 102, 241, 0.4)' : 'rgba(255, 255, 255, 0.06)',
          borderColor: selectedCount > 0 ? '#818cf8' : 'rgba(255, 255, 255, 0.1)',
        }}
        onClick={() => selectionManager.selectAll(participants)}
      >
        ☑ All ({participants.filter((p) => !p.isLocal).length})
      </button>

      <button
        className="suggestion-btn"
        style={{ fontSize: 9.5, padding: '2px 6px', color: '#facc15' }}
        onClick={() => selectionManager.selectByRole(participants, ['owner'])}
      >
        👑 Owner ({participants.filter((p) => p.role === 'owner').length})
      </button>

      <button
        className="suggestion-btn"
        style={{ fontSize: 9.5, padding: '2px 6px', color: '#a5b4fc' }}
        onClick={() => selectionManager.selectByRole(participants, ['co_owner'])}
      >
        🛡 Co-Owners ({participants.filter((p) => p.role === 'co_owner').length})
      </button>

      <button
        className="suggestion-btn"
        style={{ fontSize: 9.5, padding: '2px 6px' }}
        onClick={() => selectionManager.selectByRole(participants, ['guest'])}
      >
        👤 Guests ({participants.filter((p) => p.role === 'guest').length})
      </button>

      <button
        className="suggestion-btn"
        style={{ fontSize: 9.5, padding: '2px 6px' }}
        onClick={() => selectionManager.selectByRole(participants, ['member'])}
      >
        👥 Users ({participants.filter((p) => p.role === 'member').length})
      </button>

      <button
        className="suggestion-btn"
        style={{ fontSize: 9.5, padding: '2px 6px' }}
        onClick={() => selectionManager.selectByStatus(participants, 'speaking')}
      >
        🎙 Speaking ({participants.filter((p) => p.isSpeaking).length})
      </button>

      <button
        className="suggestion-btn"
        style={{ fontSize: 9.5, padding: '2px 6px' }}
        onClick={() => selectionManager.selectByStatus(participants, 'muted')}
      >
        🔇 Muted ({participants.filter((p) => p.isMuted).length})
      </button>

      <button
        className="suggestion-btn"
        style={{ fontSize: 9.5, padding: '2px 6px' }}
        onClick={() => selectionManager.selectExceptMods(participants)}
      >
        🛡 Non-Mods
      </button>

      {selectedCount > 0 && (
        <button
          className="suggestion-btn"
          style={{ fontSize: 9.5, padding: '2px 6px', color: '#f87171', borderColor: 'rgba(239, 68, 68, 0.3)' }}
          onClick={() => selectionManager.clear()}
        >
          ✕ Clear ({selectedCount})
        </button>
      )}
    </div>
  );
};
