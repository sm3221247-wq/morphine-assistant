import React from 'react';
import type { AudioStatus } from '../../shared/types';

interface StatusIndicatorProps {
  label: string;
  icon: string;
  status: AudioStatus | 'connected' | 'disconnected' | 'error';
}

export function StatusIndicator({ label, icon, status }: StatusIndicatorProps) {
  const dotClass =
    status === 'active' || status === 'connected' ? 'active'
    : status === 'error' ? 'error'
    : 'inactive';

  return (
    <div className="status-item">
      <span>{icon}</span>
      <div className={`status-dot ${dotClass}`} />
      <span>{label}</span>
    </div>
  );
}
