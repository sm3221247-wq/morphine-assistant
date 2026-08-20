import React, { useState } from 'react';
import { Participant, RoomRole } from '../../room-management/types';
import { ParticipantRow } from './ParticipantRow';

interface ParticipantListProps {
  participants: Participant[];
  selectedIds: Set<string>;
  localRole: RoomRole;
  localUserName: string;
}

export const ParticipantList: React.FC<ParticipantListProps> = ({
  participants,
  selectedIds,
  localRole,
  localUserName,
}) => {
  const [searchQuery, setSearchQuery] = useState('');

  const filtered = participants.filter((p) =>
    p.name.toLowerCase().includes(searchQuery.toLowerCase().trim())
  );

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
      {/* Search Bar */}
      <input
        type="text"
        placeholder="🔍 Search participant..."
        value={searchQuery}
        onChange={(e) => setSearchQuery(e.target.value)}
        style={{
          width: '100%',
          padding: '4px 8px',
          borderRadius: 6,
          background: 'rgba(255, 255, 255, 0.05)',
          border: '1px solid rgba(255, 255, 255, 0.1)',
          color: '#fff',
          fontSize: 10.5,
          outline: 'none',
        }}
      />

      {/* List Container */}
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: 4,
          maxHeight: 180,
          overflowY: 'auto',
          paddingRight: 2,
        }}
      >
        {filtered.length === 0 ? (
          <div style={{ fontSize: 10.5, color: '#94a3b8', textAlign: 'center', padding: '12px 0' }}>
            No participants found
          </div>
        ) : (
          filtered.map((p) => (
            <ParticipantRow
              key={p.id}
              participant={p}
              isSelected={selectedIds.has(p.id)}
              localRole={localRole}
              localUserName={localUserName}
            />
          ))
        )}
      </div>
    </div>
  );
};
