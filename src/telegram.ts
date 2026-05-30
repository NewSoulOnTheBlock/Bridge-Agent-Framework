import type { Config } from './config.ts';

const TG_API = 'https://api.telegram.org/bot';

function escapeMarkdown(s: string): string {
  // Telegram MarkdownV2 reserved characters
  return s.replace(/[_*[\]()~`>#+\-=|{}.!\\]/g, '\\$&');
}

export interface FormatInput {
  username: string;
  content: string;
  tokenAddress: string;
  messageId: string;
  followerCount?: number;
}

export function formatMessage(template: string, m: FormatInput): string {
  const tokenShort = `${m.tokenAddress.slice(0, 4)}…${m.tokenAddress.slice(-4)}`;
  return template
    .replaceAll('{username}', escapeMarkdown(m.username))
    .replaceAll('{content}', escapeMarkdown(m.content))
    .replaceAll('{tokenAddress}', escapeMarkdown(m.tokenAddress))
    .replaceAll('{tokenShort}', escapeMarkdown(tokenShort))
    .replaceAll('{messageId}', escapeMarkdown(m.messageId))
    .replaceAll('{followerCount}', escapeMarkdown(String(m.followerCount ?? 0)));
}

export class TelegramClient {
  constructor(private readonly cfg: Config) {}

  async sendMessage(chatId: string, text: string): Promise<{ ok: boolean; description?: string }> {
    const url = `${TG_API}${this.cfg.telegram.botToken}/sendMessage`;
    const body = {
      chat_id: chatId,
      text,
      parse_mode: 'MarkdownV2',
      disable_web_page_preview: this.cfg.telegram.disablePreview,
    };
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(body),
      });
      const json = (await res.json()) as { ok: boolean; description?: string };
      return json;
    } catch (e) {
      return { ok: false, description: (e as Error).message };
    }
  }

  async getMe(): Promise<{ ok: boolean; username?: string; description?: string }> {
    const url = `${TG_API}${this.cfg.telegram.botToken}/getMe`;
    try {
      const res = await fetch(url);
      const json = (await res.json()) as { ok: boolean; result?: { username?: string }; description?: string };
      return { ok: json.ok, username: json.result?.username, description: json.description };
    } catch (e) {
      return { ok: false, description: (e as Error).message };
    }
  }
}
