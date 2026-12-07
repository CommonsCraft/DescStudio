// @module: descstudio.features.editor.ariaAnnouncer
// @purpose: Persistent aria-live status announcer with debounced updates to prevent screen-reader stutter.
// @depends-on: none
// @exports: AriaAnnouncer, createDebouncedAnnouncer

export interface AriaAnnouncer {
  announceImmediate: (message: string) => void;
  announceDebounced: (message: string) => void;
  cancel: () => void;
}

export function createDebouncedAnnouncer(
  getEl: () => HTMLElement | null,
  delayMs = 350
): AriaAnnouncer {
  let timer: ReturnType<typeof setTimeout> | null = null;
  let lastMessage = "";

  const write = (message: string): void => {
    const el = getEl();
    if (!el || message === lastMessage) {
      return;
    }
    lastMessage = message;
    el.textContent = message;
  };

  return {
    announceImmediate(message: string): void {
      if (timer !== null) {
        clearTimeout(timer);
        timer = null;
      }
      write(message);
    },
    announceDebounced(message: string): void {
      if (timer !== null) {
        clearTimeout(timer);
      }
      timer = setTimeout(() => {
        timer = null;
        write(message);
      }, delayMs);
    },
    cancel(): void {
      if (timer !== null) {
        clearTimeout(timer);
        timer = null;
      }
    }
  };
}
