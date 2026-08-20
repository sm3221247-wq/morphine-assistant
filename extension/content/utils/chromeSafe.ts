/**
 * Safe wrapper around Chrome APIs to prevent "Extension context invalidated" errors
 */

export function isChromeRuntimeValid(): boolean {
  try {
    return typeof chrome !== 'undefined' && Boolean(chrome.runtime?.id);
  } catch {
    return false;
  }
}

export function safeStorageGet(keys: string[], callback: (result: Record<string, any>) => void): void {
  try {
    if (isChromeRuntimeValid() && chrome.storage?.local?.get) {
      chrome.storage.local.get(keys, (res) => {
        try {
          if (chrome.runtime?.lastError) {
            callback({});
          } else {
            callback(res || {});
          }
        } catch {
          callback({});
        }
      });
    } else {
      callback({});
    }
  } catch {
    callback({});
  }
}

export function safeStorageSet(items: Record<string, any>, callback?: () => void): void {
  try {
    if (isChromeRuntimeValid() && chrome.storage?.local?.set) {
      chrome.storage.local.set(items, () => {
        try {
          callback?.();
        } catch {}
      });
    }
  } catch {}
}

export function safeSendMessage(msg: any, callback?: (response: any) => void): void {
  try {
    if (isChromeRuntimeValid() && chrome.runtime?.sendMessage) {
      chrome.runtime.sendMessage(msg, (response) => {
        try {
          if (chrome.runtime?.lastError) {
            // Silently ignore context invalidation
            return;
          }
          callback?.(response);
        } catch {}
      });
    }
  } catch {}
}
