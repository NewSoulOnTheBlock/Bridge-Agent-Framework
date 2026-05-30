import { api, configureApi } from '@coin-communities/sdk/react';
import { realtime } from '@coin-communities/sdk/react';
import type { Config } from './config.ts';

export const { CommunityRealtimeClient } = realtime;
export type CommunityMessageEvent = realtime.CommunityMessageEvent;
export type ModerationUpdatePayload = realtime.ModerationUpdatePayload;
export { api };

export function configureFromConfig(cfg: Config): void {
  configureApi({
    baseUrl: cfg.cc.baseUrl,
    headers: {
      'x-api-key': cfg.cc.apiKey,
      'x-server-key': cfg.cc.serverKey,
      'x-server-secret': cfg.cc.serverSecret,
    },
  });
}

export function makeTicketFetcher(tokenAddress: string): () => Promise<string> {
  return async () => {
    const { data, error } = await api.getWsTicketServer({
      path: { token_address: tokenAddress },
    });
    if (error || !data?.ticket) {
      const msg = (error as { message?: string } | undefined)?.message ?? 'unknown';
      throw new Error(`getWsTicketServer failed for ${tokenAddress}: ${msg}`);
    }
    return data.ticket;
  };
}
