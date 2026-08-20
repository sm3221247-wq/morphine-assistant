import React, { useState } from 'react';
import { blacklistManager } from '../../room-management/BlacklistManager';
import { BlacklistEntry, Participant } from '../../room-management/types';

interface BlacklistViewProps {
  entries: BlacklistEntry[];
  participants: Participant[];
  onClose: () => void;
}

export const BlacklistView: React.FC<BlacklistViewProps> = ({
  entries,
  participants,
  onClose,
}) => {
  const [inputVal, setInputVal] = useState('');
  const [searchFilter, setSearchFilter] = useState('');
  const [matchType, setMatchType] = useState<'name' | 'user_id'>('name');
  const [notification, setNotification] = useState<string | null>(null);
  const [selectedEntryIds, setSelectedEntryIds] = useState<Set<string>>(new Set());

  const showNotice = (msg: string) => {
    setNotification(msg);
    setTimeout(() => setNotification(null), 2500);
  };

  const handleAdd = () => {
    const trimmed = inputVal.trim();
    if (!trimmed) return;
    blacklistManager.addEntry(trimmed, matchType);
    showNotice(`Added "${trimmed}" to Auto-Kick list.`);
    setInputVal('');
  };

  const handleAutoKickAllInRoom = () => {
    let addedCount = 0;
    nonLocal.forEach((p) => {
      if (!blacklistManager.isBlacklisted(p.name)) {
        blacklistManager.addEntry(p.name, 'name');
        addedCount++;
      }
    });
    showNotice(`Added ${addedCount} room participants to Auto-Kick list.`);
  };

  const handleRemove = (entry: BlacklistEntry) => {
    blacklistManager.removeEntry(entry.id);
    selectedEntryIds.delete(entry.id);
    setSelectedEntryIds(new Set(selectedEntryIds));
    showNotice(`Removed "${entry.pattern}" from Auto-Kick list.`);
  };

  const handleToggleEntrySelect = (id: string) => {
    const next = new Set(selectedEntryIds);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setSelectedEntryIds(next);
  };

  const handleSelectAllTargets = () => {
    if (selectedEntryIds.size === filteredEntries.length && filteredEntries.length > 0) {
      setSelectedEntryIds(new Set());
    } else {
      setSelectedEntryIds(new Set(filteredEntries.map((e) => e.id)));
    }
  };

  const handleRemoveSelected = () => {
    selectedEntryIds.forEach((id) => blacklistManager.removeEntry(id));
    showNotice(`Removed ${selectedEntryIds.size} targets from Auto-Kick list.`);
    setSelectedEntryIds(new Set());
  };

  const handlePauseSelected = () => {
    selectedEntryIds.forEach((id) => {
      const entry = entries.find((e) => e.id === id);
      if (entry && entry.isEnabled) blacklistManager.toggleEntry(id);
    });
    showNotice(`Paused ${selectedEntryIds.size} Auto-Kick targets.`);
  };

  const handleActivateSelected = () => {
    selectedEntryIds.forEach((id) => {
      const entry = entries.find((e) => e.id === id);
      if (entry && !entry.isEnabled) blacklistManager.toggleEntry(id);
    });
    showNotice(`Activated ${selectedEntryIds.size} Auto-Kick targets.`);
  };

  const handleClearAll = () => {
    if (confirm('Are you sure you want to remove ALL users from the Auto-Kick list?')) {
      entries.forEach((e) => blacklistManager.removeEntry(e.id));
      setSelectedEntryIds(new Set());
      showNotice('Cleared all Auto-Kick targets.');
    }
  };

  const nonLocal = participants.filter((p) => !p.isLocal && p.role !== 'owner');

  const filteredEntries = entries.filter((e) =>
    e.pattern.toLowerCase().includes(searchFilter.toLowerCase().trim())
  );

  const allSelected = filteredEntries.length > 0 && selectedEntryIds.size === filteredEntries.length;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <span style={{ fontSize: 11.5, fontWeight: 700, color: '#fca5a5', display: 'flex', alignItems: 'center', gap: 5 }}>
          ⚡ Auto-Kick Target Manager ({entries.length})
        </span>
        <button className="wingman-icon-btn" style={{ fontSize: 10 }} onClick={onClose} title="Back to Participant List">
          ✕
        </button>
      </div>

      {/* Helper Banner */}
      <div
        style={{
          fontSize: 9.5,
          color: '#cbd5e1',
          lineHeight: 1.35,
          background: 'rgba(239, 68, 68, 0.08)',
          border: '1px solid rgba(239, 68, 68, 0.2)',
          borderRadius: 6,
          padding: '5px 7px',
        }}
      >
        💡 <b>How it works:</b> Anyone on this list is <b>auto-kicked instantly</b> when they join the room. Even if a person leaves or is offline, they stay on this list until you click <b>🗑 Remove</b>.
      </div>

      {/* Notification Toast */}
      {notification && (
        <div
          style={{
            fontSize: 9.5,
            padding: '3px 8px',
            borderRadius: 4,
            background: 'rgba(99, 102, 241, 0.25)',
            border: '1px solid rgba(99, 102, 241, 0.4)',
            color: '#a5b4fc',
            textAlign: 'center',
          }}
        >
          {notification}
        </div>
      )}

      {/* Add New Target Input */}
      <div style={{ display: 'flex', gap: 4, alignItems: 'center' }}>
        <input
          type="text"
          placeholder={matchType === 'name' ? 'Add name to auto-kick (e.g. Suzuka)...' : 'Add User ID (e.g. AVM2...)...'}
          value={inputVal}
          onChange={(e) => setInputVal(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && handleAdd()}
          style={{
            flex: 1,
            padding: '5px 8px',
            borderRadius: 6,
            background: 'rgba(255, 255, 255, 0.08)',
            border: '1px solid rgba(239, 68, 68, 0.35)',
            color: '#fff',
            fontSize: 10.5,
            outline: 'none',
          }}
        />
        <select
          value={matchType}
          onChange={(e) => setMatchType(e.target.value as any)}
          style={{
            padding: '5px 4px',
            borderRadius: 6,
            background: 'rgba(20, 20, 35, 0.9)',
            border: '1px solid rgba(255, 255, 255, 0.15)',
            color: '#cbd5e1',
            fontSize: 10,
            outline: 'none',
          }}
        >
          <option value="name">Name</option>
          <option value="user_id">User ID</option>
        </select>
        <button
          className="suggestion-btn"
          style={{
            fontSize: 10,
            padding: '5px 10px',
            background: 'rgba(239, 68, 68, 0.25)',
            borderColor: 'rgba(239, 68, 68, 0.5)',
            color: '#fca5a5',
            fontWeight: 700,
          }}
          onClick={handleAdd}
        >
          ➕ Add
        </button>
      </div>

      {/* Quick Add from Current Room Participants */}
      {nonLocal.length > 0 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: 9, color: '#64748b', fontWeight: 700, textTransform: 'uppercase' }}>
              Quick-Add Users in Room:
            </span>
            <button
              className="suggestion-btn"
              style={{
                fontSize: 9,
                padding: '2px 7px',
                color: '#fca5a5',
                background: 'rgba(239, 68, 68, 0.15)',
                borderColor: 'rgba(239, 68, 68, 0.35)',
                fontWeight: 700,
              }}
              onClick={handleAutoKickAllInRoom}
              title="Add all participants currently in room to Auto-Kick list"
            >
              ➕ Auto-Kick All in Room ({nonLocal.length})
            </button>
          </div>

          <div style={{ display: 'flex', gap: 3, flexWrap: 'wrap' }}>
            {nonLocal.slice(0, 6).map((p) => {
              const already = blacklistManager.isBlacklisted(p.name);
              return (
                <button
                  key={p.id}
                  className="suggestion-btn"
                  style={{
                    fontSize: 9,
                    padding: '2px 6px',
                    color: already ? '#f87171' : '#cbd5e1',
                    background: already ? 'rgba(239, 68, 68, 0.15)' : 'rgba(255,255,255,0.04)',
                    borderColor: already ? 'rgba(239, 68, 68, 0.4)' : 'rgba(255,255,255,0.1)',
                  }}
                  onClick={() => {
                    if (!already) {
                      blacklistManager.addEntry(p.name, 'name');
                      showNotice(`Added "${p.name}" to Auto-Kick list.`);
                    }
                  }}
                  title={already ? 'Already on Auto-Kick list' : `Add ${p.name} to Auto-Kick list`}
                >
                  {already ? `⛔ ${p.name}` : `+ ${p.name}`}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Search & Bulk Select Controls */}
      {entries.length > 0 && (
        <div style={{ display: 'flex', gap: 4, alignItems: 'center', justifyContent: 'space-between' }}>
          <button
            className="suggestion-btn"
            style={{
              fontSize: 9,
              padding: '2px 6px',
              color: allSelected ? '#a5b4fc' : '#94a3b8',
              background: allSelected ? 'rgba(99, 102, 241, 0.2)' : 'transparent',
              borderColor: allSelected ? '#818cf8' : 'rgba(255, 255, 255, 0.1)',
            }}
            onClick={handleSelectAllTargets}
          >
            {allSelected ? '☑ Deselect All' : `☑ Select All (${entries.length})`}
          </button>

          {selectedEntryIds.size > 0 && (
            <div style={{ display: 'flex', gap: 3 }}>
              <button
                className="suggestion-btn"
                style={{ fontSize: 8.5, padding: '2px 6px', color: '#4ade80' }}
                onClick={handleActivateSelected}
              >
                ▶ Activate ({selectedEntryIds.size})
              </button>
              <button
                className="suggestion-btn"
                style={{ fontSize: 8.5, padding: '2px 6px', color: '#facc15' }}
                onClick={handlePauseSelected}
              >
                ⏸ Pause ({selectedEntryIds.size})
              </button>
              <button
                className="suggestion-btn"
                style={{ fontSize: 8.5, padding: '2px 6px', color: '#f87171', borderColor: 'rgba(239, 68, 68, 0.4)' }}
                onClick={handleRemoveSelected}
              >
                🗑 Remove ({selectedEntryIds.size})
              </button>
            </div>
          )}

          {entries.length > 3 && (
            <input
              type="text"
              placeholder="🔍 Filter targets..."
              value={searchFilter}
              onChange={(e) => setSearchFilter(e.target.value)}
              style={{
                flex: selectedEntryIds.size === 0 ? 1 : 'unset',
                maxWidth: 130,
                padding: '3px 6px',
                borderRadius: 5,
                background: 'rgba(255, 255, 255, 0.05)',
                border: '1px solid rgba(255, 255, 255, 0.1)',
                color: '#fff',
                fontSize: 9,
                outline: 'none',
              }}
            />
          )}
        </div>
      )}

      {/* Target List with Clear Remove & Toggle Buttons */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 4, maxHeight: 180, overflowY: 'auto' }}>
        {filteredEntries.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '12px 0', fontSize: 10, color: '#64748b' }}>
            {entries.length === 0 ? 'No users in Auto-Kick list. Add names above.' : 'No matching users found.'}
          </div>
        ) : (
          filteredEntries.map((entry) => {
            const isChecked = selectedEntryIds.has(entry.id);
            return (
              <div
                key={entry.id}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '6px 8px',
                  background: isChecked
                    ? 'rgba(99, 102, 241, 0.15)'
                    : entry.isEnabled
                    ? 'rgba(239, 68, 68, 0.1)'
                    : 'rgba(255, 255, 255, 0.02)',
                  border: `1px solid ${
                    isChecked
                      ? 'rgba(99, 102, 241, 0.4)'
                      : entry.isEnabled
                      ? 'rgba(239, 68, 68, 0.3)'
                      : 'rgba(255, 255, 255, 0.06)'
                  }`,
                  borderRadius: 6,
                  gap: 6,
                }}
              >
                {/* Left: Checkbox + Name */}
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, overflow: 'hidden' }}>
                  <input
                    type="checkbox"
                    checked={isChecked}
                    onChange={() => handleToggleEntrySelect(entry.id)}
                    style={{ accentColor: '#6366f1', cursor: 'pointer' }}
                  />

                  <div style={{ display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                      <span style={{ fontSize: 11, fontWeight: 700, color: entry.isEnabled ? '#fecaca' : '#64748b' }}>
                        ⛔ {entry.pattern}
                      </span>
                      <span style={{ fontSize: 8, padding: '1px 4px', borderRadius: 3, background: 'rgba(255,255,255,0.08)', color: '#94a3b8', textTransform: 'uppercase' }}>
                        {entry.type === 'name' ? 'Name' : 'ID'}
                      </span>
                    </div>
                    {entry.triggerCount > 0 && (
                      <span style={{ fontSize: 8.5, color: '#ef4444', fontWeight: 600 }}>
                        ⚡ Kicked {entry.triggerCount} time{entry.triggerCount > 1 ? 's' : ''} on join
                      </span>
                    )}
                  </div>
                </div>

                <div style={{ display: 'flex', gap: 4, alignItems: 'center' }}>
                  {/* Pause/Active Toggle */}
                  <button
                    className="suggestion-btn"
                    style={{
                      fontSize: 8.5,
                      padding: '3px 6px',
                      color: entry.isEnabled ? '#4ade80' : '#94a3b8',
                      background: entry.isEnabled ? 'rgba(74, 222, 128, 0.15)' : 'rgba(255,255,255,0.04)',
                      borderColor: entry.isEnabled ? 'rgba(74, 222, 128, 0.3)' : 'rgba(255,255,255,0.1)',
                    }}
                    onClick={() => blacklistManager.toggleEntry(entry.id)}
                    title={entry.isEnabled ? 'Click to Pause auto-kick' : 'Click to Activate auto-kick'}
                  >
                    {entry.isEnabled ? 'ACTIVE' : 'PAUSED'}
                  </button>

                  {/* Remove / Delete Button */}
                  <button
                    className="suggestion-btn"
                    style={{
                      fontSize: 9,
                      padding: '3px 7px',
                      color: '#fca5a5',
                      background: 'rgba(239, 68, 68, 0.2)',
                      borderColor: 'rgba(239, 68, 68, 0.4)',
                      fontWeight: 700,
                    }}
                    onClick={() => handleRemove(entry)}
                    title="Remove from Auto-Kick (Will no longer be kicked)"
                  >
                    🗑 Remove
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Clear All Option */}
      {entries.length > 1 && (
        <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 2 }}>
          <button
            className="suggestion-btn"
            style={{
              fontSize: 9,
              padding: '2px 8px',
              color: '#f87171',
              borderColor: 'rgba(239, 68, 68, 0.3)',
              background: 'transparent',
            }}
            onClick={handleClearAll}
          >
            🗑 Clear All ({entries.length})
          </button>
        </div>
      )}
    </div>
  );
};
