import { RoomRole } from './types';

/**
 * Free4Talk Role Detector
 * Parses role badges and React state to identify participant and local user permissions.
 */
export class RoleDetector {
  /**
   * Normalizes raw role string into standard RoomRole
   */
  public static normalizeRole(rawRole?: string | null): RoomRole {
    if (!rawRole) return 'member';
    const clean = rawRole.trim().toLowerCase();
    if (clean.includes('co-owner') || clean.includes('coowner') || clean.includes('mod')) {
      return 'co_owner';
    }
    if (clean.includes('owner')) {
      return 'owner';
    }
    if (clean.includes('guest')) {
      return 'guest';
    }
    if (clean.includes('member')) {
      return 'member';
    }
    return 'member';
  }

  /**
   * Detects role of a participant by inspecting their video tile in the DOM
   */
  public static detectRoleFromTile(tileElement: Element): RoomRole {
    // Check role badge text inside the tile
    const badgeEl = tileElement.querySelector('.role, .role-badge, [class*="role"], .ant-tag');
    if (badgeEl && badgeEl.textContent) {
      return this.normalizeRole(badgeEl.textContent);
    }

    // Check inner text for Owner / Co-Owner / Guest keywords
    const allSpans = tileElement.querySelectorAll('span, div');
    for (let i = 0; i < allSpans.length; i++) {
      const txt = (allSpans[i].textContent || '').trim();
      if (txt === 'Owner' || txt === 'Co-Owner' || txt === 'Guest' || txt === 'Member') {
        return this.normalizeRole(txt);
      }
    }

    return 'member';
  }

  /**
   * Detects local user's current role in the room
   */
  public static detectLocalRole(localUserName: string = ''): RoomRole {
    // 1. Inspect local video tile (.gutter4.my-bg or tile matching local username)
    const localTile = document.querySelector('.gutter4.my-bg, [class*="my-bg"]');
    if (localTile) {
      const role = this.detectRoleFromTile(localTile);
      if (role !== 'member') return role;
    }

    // 2. Search for local user's name tile
    if (localUserName) {
      const tiles = document.querySelectorAll('[class*="video-tile"], [class*="participant"], .gutter4');
      for (let i = 0; i < tiles.length; i++) {
        const t = tiles[i];
        const text = t.textContent || '';
        if (text.toLowerCase().includes(localUserName.toLowerCase())) {
          const r = this.detectRoleFromTile(t);
          if (r !== 'member') return r;
        }
      }
    }

    return 'member';
  }
}
