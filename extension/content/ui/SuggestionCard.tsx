import React from 'react';

interface SuggestionCardProps {
  icon: string;
  label: string;
  text: string;
  onCopy?: () => void;
}

export function SuggestionCard({ icon, label, text, onCopy }: SuggestionCardProps) {
  const [copied, setCopied] = React.useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      onCopy?.();
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // Clipboard unavailable
    }
  };

  return (
    <div className="suggestion-card">
      <div className="suggestion-label">
        <span>{icon}</span>
        <span>{label}</span>
      </div>
      <div className="suggestion-text" onClick={handleCopy} title="Click to copy">
        {text}
      </div>
      <div className="suggestion-actions">
        <button className="suggestion-btn" onClick={handleCopy}>
          {copied ? '✓ Copied' : 'Copy'}
        </button>
      </div>
    </div>
  );
}
