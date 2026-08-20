type DOMChangeListener = (mutations: MutationRecord[]) => void;

export class DOMObserver {
  private observer: MutationObserver | null = null;
  private listeners: DOMChangeListener[] = [];

  observe(target: Element, options?: MutationObserverInit): void {
    this.observer?.disconnect();
    this.observer = new MutationObserver((mutations) => {
      this.listeners.forEach((l) => l(mutations));
    });
    this.observer.observe(target, options ?? {
      childList: true,
      subtree: true,
      attributes: true,
    });
  }

  on(listener: DOMChangeListener): void {
    this.listeners.push(listener);
  }

  disconnect(): void {
    this.observer?.disconnect();
    this.listeners = [];
  }
}
