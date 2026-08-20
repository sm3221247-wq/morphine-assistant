import React from 'react';
import { Participant, RoomRole } from '../../room-management/types';
import { bulkActionExecutor } from '../../room-management/BulkActionExecutor';
import { automationRulesEngine } from '../../room-management/AutomationRules';
import { blacklistManager } from '../../room-management/BlacklistManager';

interface BulkActionToolbarProps {
  selectedParticipants: Participant[];
  allParticipants: Participant[];
  localRole: RoomRole;
  localUserName: string;
  onRequestKickConfirm: (targets: Participant[]) => void;
}

const label: React.CSSProperties = {
  fontSize: 9,
  color: '#64748b',
  fontWeight: 700,
  textTransform: 'uppercase' as const,
  letterSpacing: '0.05em',
  marginTop: 4,
  marginBottom: 2,
};

const row: React.CSSProperties = { display: 'flex', gap: 4, flexWrap: 'wrap' as const, width: '100%' };

function Btn({
  children,
  onClick,
  disabled,
  danger,
  accent,
  title,
}: {
  children: React.ReactNode;
  onClick: () => void;
  disabled?: boolean;
  danger?: boolean;
  accent?: boolean;
  title?: string;
}) {
  const base: React.CSSProperties = {
    flex: '1 1 auto',
    minWidth: 0,
    fontSize: 9.5,
    padding: '4px 6px',
    fontWeight: 700,
    opacity: disabled ? 0.38 : 1,
    cursor: disabled ? 'not-allowed' : 'pointer',
    whiteSpace: 'nowrap',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
  };
  const style: React.CSSProperties = danger
    ? { ...base, color: '#fca5a5', borderColor: 'rgba(239,68,68,0.35)', background: 'rgba(239,68,68,0.12)' }
    : accent
    ? { ...base, color: '#fde68a', borderColor: 'rgba(251,191,36,0.35)', background: 'rgba(251,191,36,0.08)' }
    : { ...base, color: '#e2e8f0', borderColor: 'rgba(255,255,255,0.15)', background: 'rgba(255,255,255,0.08)' };
  return (
    <button className="suggestion-btn" style={style} disabled={disabled} onClick={onClick} title={title}>
      {children}
    </button>
  );
}

export const BulkActionToolbar: React.FC<BulkActionToolbarProps> = ({
  selectedParticipants,
  allParticipants,
  localRole,
  localUserName,
  onRequestKickConfirm,
}) => {
  const isOwner = localRole === 'owner';
  const isMod = localRole === 'owner' || localRole === 'co_owner';
  const count = selectedParticipants.length;
  const nonMods = allParticipants.filter((p) => !p.isLocal && p.role !== 'owner' && p.role !== 'co_owner');
  const coOwners = allParticipants.filter((p) => !p.isLocal && p.role === 'co_owner');
  const everyone = allParticipants.filter((p) => !p.isLocal && p.role !== 'owner');

  const handleAutoKickSelected = () => {
    selectedParticipants.forEach((p) => {
      if (!blacklistManager.isBlacklisted(p.name)) {
        blacklistManager.addEntry(p.name, 'name');
      }
    });
    bulkActionExecutor.executeBulkAction('kick', selectedParticipants, localUserName);
  };

  const handleAutoKickAll = () => {
    everyone.forEach((p) => {
      if (!blacklistManager.isBlacklisted(p.name)) {
        blacklistManager.addEntry(p.name, 'name');
      }
    });
    bulkActionExecutor.executeBulkAction('kick', everyone, localUserName);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 3, marginTop: 8 }}>

      {/* ── Selected participants ── */}
      <div style={label}>Selected ({count})</div>
      <div style={row}>
        <Btn disabled={count === 0} onClick={() => bulkActionExecutor.executeBulkAction('mute', selectedParticipants, localUserName)} title="Mute selected">
          🔇 Mute ({count})
        </Btn>
        <Btn disabled={count === 0} onClick={() => bulkActionExecutor.executeBulkAction('unmute', selectedParticipants, localUserName)} title="Unmute selected">
          🔊 Unmute ({count})
        </Btn>
        <Btn danger disabled={count === 0} onClick={() => bulkActionExecutor.executeBulkAction('kick', selectedParticipants, localUserName)} title="Kick selected">
          🚪 Kick ({count})
        </Btn>
        <Btn danger disabled={count === 0} onClick={handleAutoKickSelected} title="Add selected to Auto-Kick blacklist & kick them">
          ⛔ Auto-Kick ({count})
        </Btn>
      </div>

      {/* ── Mute presets ── */}
      <div style={label}>Mute Presets</div>
      <div style={row}>
        <Btn disabled={!isMod} onClick={() => automationRulesEngine.presetMuteAllGuests(allParticipants, localUserName)} title="Mute all Guests only">
          🔇 Guests
        </Btn>
        <Btn disabled={!isMod} onClick={() => automationRulesEngine.presetMuteAllMembers(allParticipants, localUserName)} title="Mute everyone (non-mods)">
          🔇 Members ({nonMods.length})
        </Btn>
        <Btn disabled={!isMod} onClick={() => automationRulesEngine.presetUnmuteEveryone(allParticipants, localUserName)} title="Unmute everyone via their mic toggle">
          🔊 Unmute All
        </Btn>
      </div>

      {/* ── Kick presets ── */}
      <div style={label}>Kick Presets (Owner & Co-Owner)</div>
      <div style={row}>
        <Btn danger disabled={!isMod || nonMods.length === 0} onClick={() => automationRulesEngine.presetKickAllMembers(allParticipants, localUserName)} title="Kick all regular members & guests">
          🚪 Members ({nonMods.length})
        </Btn>
        <Btn danger disabled={!isMod || coOwners.length === 0} onClick={() => automationRulesEngine.presetKickCoOwners(allParticipants, localUserName)} title="Kick all other Co-Owners">
          🚪 Co-Owners ({coOwners.length})
        </Btn>
        <Btn danger disabled={!isMod || everyone.length === 0} onClick={() => automationRulesEngine.presetKickAll(allParticipants, localUserName)} title="Kick all participants in room (except Room Owner)">
          🚪 Kick All ({everyone.length})
        </Btn>
        <Btn danger disabled={!isMod || everyone.length === 0} onClick={handleAutoKickAll} title="Add everyone in room to persistent Auto-Kick blacklist & kick them">
          ⛔ Auto-Kick All ({everyone.length})
        </Btn>
        <Btn danger disabled={!isMod} onClick={() => automationRulesEngine.presetCleanRoom(allParticipants, localUserName)} title="Clean Room: kick all non-mods">
          🧹 Clean
        </Btn>
      </div>

      {/* ── Role management (Owner only) ── */}
      {isOwner && (
        <>
          <div style={label}>Role Management (Owner)</div>
          <div style={row}>
            <Btn accent onClick={() => automationRulesEngine.presetSetAllCoOwner(allParticipants, localUserName)} title="Set all members as Co-Owner">
              👑 All → Co-Owner ({nonMods.length})
            </Btn>
            <Btn disabled={!isOwner || coOwners.length === 0} onClick={() => automationRulesEngine.presetUnsetAllCoOwner(allParticipants, localUserName)} title="Demote all Co-Owners back to member">
              🔓 Remove Co-Owners
            </Btn>
          </div>
          <div style={row}>
            <Btn disabled={count === 0} onClick={() => bulkActionExecutor.executeBulkAction('set_co_owner', selectedParticipants, localUserName)} title="Promote selected to Co-Owner">
              👑 Promote ({count})
            </Btn>
            <Btn disabled={count === 0} onClick={() => bulkActionExecutor.executeBulkAction('unset_co_owner', selectedParticipants, localUserName)} title="Demote selected Co-Owners">
              🔓 Demote ({count})
            </Btn>
            <Btn disabled={count === 0} onClick={() => bulkActionExecutor.executeBulkAction('lower_hand', selectedParticipants, localUserName)} title="Lower hands of selected">
              ✋ Lower Hand ({count})
            </Btn>
          </div>
        </>
      )}
    </div>
  );
};
