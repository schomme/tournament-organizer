import type { Tournament } from '../engine';

const CHANNEL_NAME = 'tournament-organizer-sync-v1';

export type SyncMessage =
  | { type: 'tournament-updated'; tournament: Tournament }
  | { type: 'tournament-deleted'; tournamentId: string }
  | { type: 'theme-updated'; theme: 'light' | 'dark' }
  | { type: 'language-updated'; language: 'en' | 'de' };

type Listener = (msg: SyncMessage) => void;

class TabSyncBus {
  private channel: BroadcastChannel | null = null;
  private listeners = new Set<Listener>();
  private initialized = false;

  init(): void {
    if (this.initialized || typeof window === 'undefined') return;
    this.initialized = true;

    if (typeof BroadcastChannel !== 'undefined') {
      this.channel = new BroadcastChannel(CHANNEL_NAME);
      this.channel.onmessage = (event: MessageEvent<SyncMessage>) => {
        if (event.data && typeof event.data === 'object') {
          this.listeners.forEach((fn) => fn(event.data));
        }
      };
    }

    // Storage event fallback for environments where BroadcastChannel is unavailable
    window.addEventListener('storage', (event: StorageEvent) => {
      if (!event.key) return;
      if (event.key.startsWith('to_v1_tournament_') && event.newValue) {
        try {
          const tournament = JSON.parse(event.newValue) as Tournament;
          this.listeners.forEach((fn) => fn({ type: 'tournament-updated', tournament }));
        } catch {
          // ignore
        }
      } else if (event.key.startsWith('to_v1_tournament_') && !event.newValue) {
        const tournamentId = event.key.replace('to_v1_tournament_', '');
        this.listeners.forEach((fn) => fn({ type: 'tournament-deleted', tournamentId }));
      } else if (event.key === 'to_v1_theme' && (event.newValue === 'light' || event.newValue === 'dark')) {
        this.listeners.forEach((fn) => fn({ type: 'theme-updated', theme: event.newValue as 'light' | 'dark' }));
      } else if (event.key === 'to_v1_language' && (event.newValue === 'en' || event.newValue === 'de')) {
        this.listeners.forEach((fn) => fn({ type: 'language-updated', language: event.newValue as 'en' | 'de' }));
      }
    });
  }

  publish(msg: SyncMessage): void {
    this.init();
    try {
      this.channel?.postMessage(msg);
    } catch {
      // ignore if channel closed
    }
  }

  subscribe(listener: Listener): () => void {
    this.init();
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }
}

export const tabSync = new TabSyncBus();
