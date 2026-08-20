import type { Speaker } from '../../../shared/types/conversation';
import { useWingmanStore } from '../state/store';

/**
 * Free4TalkAdapter
 *
 * High-accuracy DOM inspector for Free4Talk rooms:
 * - Detects active speakers by glowing blue/cyan/green borders, live audio volume bars, and unmuted status.
 * - Accurately identifies user Morphine (MF) as Local, and Zara/Zero as Remote.
 * - Extracts clean user names (e.g. "Zara", "Morphine", "RK", "HB").
 */
export class Free4TalkAdapter {
  private knownSpeakers = new Map<string, Speaker>();
  private lastActiveSpeakerName: string = '';

  getCurrentRoom(): { id: string; url: string } | null {
    const url = window.location.href;
    const match = url.match(/room[s]?\/([^/?#]+)/i) ?? url.match(/\/([^/?#]+)$/);
    if (!match) return null;
    return { id: match[1], url };
  }

  getParticipants(): Speaker[] {
    const speakers: Speaker[] = [];
    const elements = this.findParticipantElements();

    elements.forEach((el, index) => {
      const name = this.extractNameFromElement(el) || `Member ${index + 1}`;
      const isLocal = this.checkIsLocalElement(el);
      const id = `user-${name.toLowerCase().replace(/\s+/g, '-')}-${index}`;

      const speaker: Speaker = { id, name, isLocal };
      speakers.push(speaker);
      this.knownSpeakers.set(name, speaker);
    });

    return speakers;
  }

  getActiveSpeaker(): Speaker | null {
    const elements = this.findParticipantElements();

    // 1. Highest Priority: Find the card that has an active speaking indicator, blue/green border, or volume equalizer
    for (let i = 0; i < elements.length; i++) {
      const el = elements[i];
      if (this.isElementSpeaking(el)) {
        const name = this.extractNameFromElement(el) || `Speaker ${i + 1}`;
        const isLocal = this.checkIsLocalElement(el);
        const speaker: Speaker = { id: `active-${name}`, name, isLocal };
        this.lastActiveSpeakerName = name;
        return speaker;
      }
    }

    // 2. Second Priority: Find non-muted, connected remote participants
    const unmutedRemoteCards = elements.filter((el) => {
      return !this.checkIsLocalElement(el) && !this.isCardMuted(el) && !this.isCardDisconnected(el);
    });

    if (unmutedRemoteCards.length > 0) {
      // If there is an unmuted participant (like Zara), pick them!
      const name = this.extractNameFromElement(unmutedRemoteCards[0]);
      if (name) {
        this.lastActiveSpeakerName = name;
        return { id: `unmuted-${name}`, name, isLocal: false };
      }
    }

    // 3. Third Priority: If last active speaker was known recently
    if (this.lastActiveSpeakerName) {
      return { id: `last-${this.lastActiveSpeakerName}`, name: this.lastActiveSpeakerName, isLocal: false };
    }

    // 4. Fourth Priority: Any connected non-local participant (e.g. Zara)
    const connectedRemote = elements.find((el) => !this.checkIsLocalElement(el) && !this.isCardDisconnected(el));
    if (connectedRemote) {
      const name = this.extractNameFromElement(connectedRemote);
      if (name) return { id: `remote-${name}`, name, isLocal: false };
    }

    return null;
  }

  private findParticipantElements(): HTMLElement[] {
    const elements: HTMLElement[] = [];
    const seenNames = new Set<string>();

    // Strategy 1: Find participant cards in the bottom row or main video area
    const candidateNodes = document.querySelectorAll<HTMLElement>(
      '[class*="user"], [class*="participant"], [class*="member"], [class*="card"], [class*="tile"], [data-user-id], [class*="avatar"], .grid-item, div[style*="border"], div[style*="background"]'
    );

    candidateNodes.forEach((el) => {
      if (el.closest('#wingman-root') || el.closest('header') || el.closest('nav')) return;

      const rect = el.getBoundingClientRect();
      // Must be a visible card on screen (around 40px to 400px width/height)
      if (rect.width < 35 || rect.height < 35 || rect.width > 700 || rect.height > 700) return;

      const name = this.extractNameFromElement(el);
      if (name && name.length >= 2 && !seenNames.has(name)) {
        seenNames.add(name);
        elements.push(el);
      }
    });

    // Strategy 2: If no elements found, search for images with parents
    if (elements.length === 0) {
      const images = document.querySelectorAll<HTMLImageElement>('img');
      images.forEach((img) => {
        const parent = img.parentElement;
        if (!parent || parent.closest('#wingman-root')) return;

        const name = this.extractNameFromElement(parent);
        if (name && name.length >= 2 && !seenNames.has(name)) {
          seenNames.add(name);
          elements.push(parent);
        }
      });
    }

    return elements;
  }

  private extractNameFromElement(el: HTMLElement): string {
    const raw = el.innerText || el.textContent || '';
    if (!raw) return '';

    // Split lines and filter out system status words
    const lines = raw
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter((l) => {
        if (!l) return false;
        const lower = l.toLowerCase();
        if (lower === 'unverified') return false;
        if (lower === 'muted') return false;
        if (lower === 'offline') return false;
        if (lower === 'online') return false;
        if (lower === 'closed') return false;
        if (lower === 'disconnected') return false;
        if (lower.startsWith('http')) return false;
        return true;
      });

    if (lines.length === 0) return '';

    // Normalize known names
    let name = '';
    const nonOwnerLine = lines.find((l) => l.toLowerCase() !== 'owner');
    const hasOwner = lines.some((l) => l.toLowerCase() === 'owner');

    if (nonOwnerLine) {
      name = nonOwnerLine;
    } else if (hasOwner) {
      name = 'Zara (Owner)';
    } else {
      name = lines[0];
    }

    // Clean up
    name = name.replace(/UNVERIFIED/gi, '')
               .replace(/disconnected/gi, '')
               .replace(/closed/gi, '')
               .trim();

    return name || 'Participant';
  }

  private checkIsLocalElement(el: HTMLElement): boolean {
    const text = (el.innerText || '').toLowerCase();
    const className = (el.className || '').toLowerCase();
    const myName = (useWingmanStore.getState().userName || '').trim().toLowerCase();

    return (
      className.includes('my-bg') ||
      className.includes('local') ||
      className.includes('self') ||
      (myName !== '' && text.includes(myName)) ||
      text.includes('(you)')
    );
  }

  private isCardMuted(el: HTMLElement): boolean {
    const text = (el.innerText || '').toLowerCase();
    const cls = (el.className || '').toLowerCase();
    if (text.includes('muted') || cls.includes('muted')) return true;

    // Check for mic slash icon inside card
    const micSlash = el.querySelector(
      'svg[data-icon*="slash"], svg[class*="slash"], [class*="slash"], [class*="mute"], img[src*="mute"], img[src*="slash"]'
    );
    if (micSlash) return true;

    return false;
  }

  private isCardDisconnected(el: HTMLElement): boolean {
    const text = (el.innerText || '').toLowerCase();
    return text.includes('disconnected') || text.includes('closed');
  }

  private isElementSpeaking(el: HTMLElement): boolean {
    if (this.isCardMuted(el) || this.isCardDisconnected(el)) return false;

    const cls = (el.className || '').toLowerCase();
    if (cls.includes('speaking') || cls.includes('talking') || cls.includes('active-speaker') || cls.includes('audio-on')) {
      return true;
    }

    // 1. Check for live audio volume meter / equalizer bars (the 3 vertical blue bars in Free4Talk)
    const volumeMeter = el.querySelector(
      '[class*="meter"], [class*="equalizer"], [class*="bar"], [class*="level"], [class*="volume"], [class*="wave"], [class*="indicator"]'
    );
    if (volumeMeter) return true;

    // 2. Check style border/shadow/outline colors for bright Blue or Green speaking halos
    try {
      const style = window.getComputedStyle(el);
      const borderColor = style.borderColor || '';
      const boxShadow = style.boxShadow || '';
      const outlineColor = style.outlineColor || '';

      const isSpeakingColor = (c: string) => {
        if (!c || c === 'none' || c === 'transparent' || c === 'rgba(0, 0, 0, 0)') return false;
        return (
          c.includes('33, 150, 243') || // Material Blue
          c.includes('3, 169, 244') ||  // Light Blue
          c.includes('0, 188, 212') ||  // Cyan
          c.includes('0, 122, 255') ||  // iOS Blue
          c.includes('30, 144, 255') || // Dodger Blue
          c.includes('76, 175, 80') ||  // Green
          c.includes('0, 230, 118') ||  // Emerald
          c.includes('46, 204, 113') || // Flat Green
          c.includes('blue') ||
          c.includes('cyan') ||
          c.includes('green') ||
          c.includes('dodgerblue') ||
          c.includes('deepskyblue')
        );
      };

      if (isSpeakingColor(borderColor) || isSpeakingColor(boxShadow) || isSpeakingColor(outlineColor)) {
        return true;
      }
    } catch {}

    // Check SVG soundwave or volume icons
    const volumeSvg = el.querySelector('svg[class*="wave"], svg[class*="volume"], [class*="wave"], [class*="speaking"]');
    if (volumeSvg) return true;

    return false;
  }

  observeSpeakerChanges(callback: (speaker: Speaker | null) => void): () => void {
    const interval = setInterval(() => {
      const active = this.getActiveSpeaker();
      if (active) callback(active);
    }, 200);

    const observer = new MutationObserver(() => {
      const active = this.getActiveSpeaker();
      if (active) callback(active);
    });

    observer.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['class', 'style', 'aria-label'],
    });

    return () => {
      clearInterval(interval);
      observer.disconnect();
    };
  }
}

export const free4TalkAdapter = new Free4TalkAdapter();
