export interface BridgedEvent {
  id: string;          // CC message id
  tokenAddress: string;
  username: string;
  userId: string;
  content: string;
  isSpam: boolean;
  isHarmful: boolean;
  followerCount: number;
  createdAt: string;   // ISO
  bridgedAt: string;   // ISO
  telegramOk: boolean;
  telegramError?: string;
  chatId: string;
}

export interface RouteStatus {
  tokenAddress: string;
  chatId: string;
  label?: string;
  connected: boolean;
  lastEventAt?: string;
  totalEvents: number;
  totalBridged: number;
  totalSkipped: number;
  totalErrors: number;
}

const MAX_HISTORY = 200;

export class BridgeStore {
  readonly events: BridgedEvent[] = [];
  readonly routes = new Map<string, RouteStatus>();
  readonly startedAt = new Date().toISOString();

  registerRoute(tokenAddress: string, chatId: string, label?: string): void {
    this.routes.set(tokenAddress, {
      tokenAddress,
      chatId,
      label,
      connected: false,
      totalEvents: 0,
      totalBridged: 0,
      totalSkipped: 0,
      totalErrors: 0,
    });
  }

  setConnected(tokenAddress: string, connected: boolean): void {
    const r = this.routes.get(tokenAddress);
    if (r) r.connected = connected;
  }

  recordEvent(ev: BridgedEvent, outcome: 'bridged' | 'skipped' | 'error'): void {
    this.events.unshift(ev);
    if (this.events.length > MAX_HISTORY) this.events.length = MAX_HISTORY;
    const r = this.routes.get(ev.tokenAddress);
    if (!r) return;
    r.totalEvents += 1;
    r.lastEventAt = ev.bridgedAt;
    if (outcome === 'bridged') r.totalBridged += 1;
    else if (outcome === 'skipped') r.totalSkipped += 1;
    else r.totalErrors += 1;
  }

  snapshot() {
    return {
      startedAt: this.startedAt,
      routes: [...this.routes.values()],
      recent: this.events.slice(0, 50),
    };
  }
}
