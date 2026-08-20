import React from 'react';
import { QueueItem } from '../../room-management/types';
import { actionQueue } from '../../room-management/ActionQueue';

interface ProgressPanelProps {
  queueItems: QueueItem[];
  isRunning: boolean;
  isPaused: boolean;
}

export const ProgressPanel: React.FC<ProgressPanelProps> = ({
  queueItems,
  isRunning,
  isPaused,
}) => {
  if (queueItems.length === 0) return null;

  const total = queueItems.length;
  const completed = queueItems.filter((i) => i.status === 'completed').length;
  const failed = queueItems.filter((i) => i.status === 'failed').length;
  const skipped = queueItems.filter((i) => i.status === 'skipped').length;
  const done = completed + failed + skipped;
  const percent = total > 0 ? Math.round((done / total) * 100) : 0;

  return (
    <div
      style={{
        background: 'rgba(255, 255, 255, 0.04)',
        border: '1px solid rgba(255, 255, 255, 0.1)',
        borderRadius: 8,
        padding: 8,
        marginBottom: 8,
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10, color: '#c7d2fe', marginBottom: 4 }}>
        <span>
          ⚙ Queue Progress: <b>{done} / {total}</b> ({percent}%)
        </span>
        <div style={{ display: 'flex', gap: 6 }}>
          <span style={{ color: '#4ade80' }}>✓ {completed}</span>
          {failed > 0 && <span style={{ color: '#f87171' }}>⚠ {failed}</span>}
          {skipped > 0 && <span style={{ color: '#94a3b8' }}>↷ {skipped}</span>}
        </div>
      </div>

      {/* Progress Bar */}
      <div
        style={{
          width: '100%',
          height: 6,
          background: 'rgba(255, 255, 255, 0.1)',
          borderRadius: 3,
          overflow: 'hidden',
          marginBottom: 6,
        }}
      >
        <div
          style={{
            width: `${percent}%`,
            height: '100%',
            background: failed > 0 ? 'rgba(239, 68, 68, 0.85)' : 'rgba(255, 255, 255, 0.85)', boxShadow: '0 0 10px rgba(255, 255, 255, 0.25)',
            transition: 'width 0.2s ease',
          }}
        />
      </div>

      {/* Controls */}
      <div style={{ display: 'flex', gap: 4, justifyContent: 'flex-end' }}>
        {isRunning && (
          <button
            className="suggestion-btn"
            style={{ fontSize: 9.5, padding: '2px 6px' }}
            onClick={() => actionQueue.setPaused(!isPaused)}
          >
            {isPaused ? '▶ Resume' : '⏸ Pause'}
          </button>
        )}
        <button
          className="suggestion-btn"
          style={{ fontSize: 9.5, padding: '2px 6px', color: '#f87171', borderColor: 'rgba(239, 68, 68, 0.2)' }}
          onClick={() => actionQueue.cancelRemaining()}
        >
          ⏹ Stop
        </button>
        {failed > 0 && !isRunning && (
          <button
            className="suggestion-btn"
            style={{ fontSize: 9.5, padding: '2px 6px', color: '#fde047' }}
            onClick={() => actionQueue.retryFailed()}
          >
            🔄 Retry Failed ({failed})
          </button>
        )}
        {!isRunning && done === total && (
          <button
            className="suggestion-btn"
            style={{ fontSize: 9.5, padding: '2px 6px' }}
            onClick={() => actionQueue.clear()}
          >
            ✕ Clear Queue
          </button>
        )}
      </div>
    </div>
  );
};
