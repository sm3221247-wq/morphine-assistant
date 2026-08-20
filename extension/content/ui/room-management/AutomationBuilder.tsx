import React from 'react';
import { automationRulesEngine } from '../../room-management/AutomationRules';
import { AutomationRule } from '../../room-management/types';

interface AutomationBuilderProps {
  rules: AutomationRule[];
  onClose: () => void;
}

export const AutomationBuilder: React.FC<AutomationBuilderProps> = ({ rules, onClose }) => {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <span style={{ fontSize: 11, fontWeight: 700, color: '#c7d2fe' }}>
          ⚡ Room Event Automation Rules
        </span>
        <button className="wingman-icon-btn" style={{ fontSize: 10 }} onClick={onClose}>
          ✕
        </button>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 6, maxHeight: 180, overflowY: 'auto' }}>
        {rules.map((rule) => (
          <div
            key={rule.id}
            style={{
              padding: '6px 8px',
              background: rule.enabled ? 'rgba(99, 102, 241, 0.12)' : 'rgba(255, 255, 255, 0.03)',
              border: `1px solid ${rule.enabled ? 'rgba(99, 102, 241, 0.3)' : 'rgba(255, 255, 255, 0.06)'}`,
              borderRadius: 8,
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
            }}
          >
            <div>
              <div style={{ fontSize: 10.5, fontWeight: 700, color: '#f8fafc' }}>
                {rule.name}
              </div>
              <div style={{ fontSize: 9, color: '#94a3b8' }}>
                Trigger: {rule.trigger.replace('_', ' ')} ➔ Action: {rule.action.replace('_', ' ')}
              </div>
            </div>

            <button
              className="suggestion-btn"
              style={{
                fontSize: 9.5,
                padding: '2px 8px',
                background: rule.enabled ? 'rgba(99, 102, 241, 0.4)' : 'rgba(255, 255, 255, 0.06)',
                borderColor: rule.enabled ? '#818cf8' : 'rgba(255, 255, 255, 0.1)',
                color: rule.enabled ? '#fff' : '#94a3b8',
              }}
              onClick={() => automationRulesEngine.toggleRule(rule.id)}
            >
              {rule.enabled ? 'ON' : 'OFF'}
            </button>
          </div>
        ))}
      </div>
    </div>
  );
};
