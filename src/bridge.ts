import type { Config } from './config.ts';
import {
  api,
  CommunityRealtimeClient,
  configureFromConfig,
  makeTicketFetcher,
  type CommunityMessageEvent,
} from './sdk.ts';
import { TelegramClient, formatMessage } from './telegram.ts';
import { BridgeStore, type BridgedEvent } from './store.ts';
import { startDashboard } from './dashboard.ts';

export async function run(cfg: Config): Promise<void> {
  configureFromConfig(cfg);

  const tg = new TelegramClient(cfg);
  const me = await tg.getMe();
  if (!me.ok) {
    throw new Error(`telegram getMe failed: ${me.description ?? 'unknown'}`);
  }
  console.log(`[bridge] telegram bot @${me.username} ready`);

  const store = new BridgeStore();
  for (const r of cfg.routes) store.registerRoute(r.tokenAddress, r.chatId, r.label);

  const dash = startDashboard(cfg, store);
  const disposers: Array<() => void> = [dash.stop];

  for (const route of cfg.routes) {
    const short = `${route.tokenAddress.slice(0, 8)}…`;
    const log = (m: string) => console.log(`[${short}] ${m}`);

    const client = CommunityRealtimeClient.getOrCreate({
      baseUrl: cfg.cc.baseUrl,
      tokenAddress: route.tokenAddress,
      auth: { getTicket: makeTicketFetcher(route.tokenAddress) },
    });

    const dispose = client.subscribe({
      onConnect: () => { store.setConnected(route.tokenAddress, true); log('connected'); },
      onDisconnect: () => { store.setConnected(route.tokenAddress, false); log('disconnected'); },
      onGap: () => log('gap'),
      onMessage: async (event: CommunityMessageEvent) => {
        const now = new Date().toISOString();
        const base: BridgedEvent = {
          id: event.id,
          tokenAddress: route.tokenAddress,
          username: event.username,
          userId: event.userId,
          content: event.content,
          isSpam: Boolean(event.isSpam),
          isHarmful: Boolean(event.isHarmful),
          followerCount: Number(event.followerCount ?? 0),
          createdAt: event.createdAt,
          bridgedAt: now,
          telegramOk: false,
          chatId: route.chatId,
        };

        // Filters
        if (cfg.filters.skipSpam && base.isSpam) {
          store.recordEvent({ ...base, telegramError: 'filtered: spam' }, 'skipped');
          return;
        }
        if (cfg.filters.skipHarmful && base.isHarmful) {
          store.recordEvent({ ...base, telegramError: 'filtered: harmful' }, 'skipped');
          return;
        }
        if (base.followerCount < cfg.filters.minFollowers) {
          store.recordEvent({ ...base, telegramError: `filtered: <${cfg.filters.minFollowers} followers` }, 'skipped');
          return;
        }

        const text = formatMessage(cfg.telegram.formatTemplate, {
          username: base.username,
          content: base.content,
          tokenAddress: base.tokenAddress,
          messageId: base.id,
          followerCount: base.followerCount,
        });
        const res = await tg.sendMessage(route.chatId, text);
        if (res.ok) {
          store.recordEvent({ ...base, telegramOk: true }, 'bridged');
          log(`→ TG @${base.username}: ${base.content.slice(0, 60)}`);
        } else {
          store.recordEvent({ ...base, telegramError: res.description ?? 'unknown' }, 'error');
          log(`✗ TG error: ${res.description}`);
        }
      },
      onModeration: () => {},
      onLike: () => {},
    });
    disposers.push(dispose);
    log(`attached → ${route.chatId}`);
  }

  console.log(`[bridge] running ${cfg.routes.length} route(s). Ctrl-C to stop.`);

  const shutdown = () => {
    console.log('\n[bridge] shutting down…');
    for (const d of disposers) {
      try { d(); } catch { /* ignore */ }
    }
    process.exit(0);
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);

  // Quick health: confirm all server-key auth works by reading the first route.
  try {
    await api.getMessagesServer({
      path: { token_address: cfg.routes[0]!.tokenAddress },
      query: { limit: 1 } as never,
    });
  } catch (e) {
    console.error(`[bridge] WARNING: server-key read failed: ${(e as Error).message}`);
  }
}
