import { intro, outro, text, password, confirm, isCancel, cancel, group } from '@clack/prompts';
import { ConfigSchema, saveConfig, type Config } from './config.ts';

function bail(): never {
  cancel('setup cancelled');
  process.exit(0);
}

export async function setup(): Promise<void> {
  intro('🌉 Bridge — Coin Communities → Telegram');

  const cc = await group(
    {
      apiKey: () => password({ message: 'CC API key (cc_…)' }),
      serverKey: () => password({ message: 'CC server key (cck_…)' }),
      serverSecret: () => password({ message: 'CC server secret (ccs_…)' }),
    },
    { onCancel: bail },
  );

  const tg = await group(
    {
      botToken: () => password({ message: 'Telegram bot token (from @BotFather)' }),
    },
    { onCancel: bail },
  );

  // Collect routes
  const routes: Array<{ tokenAddress: string; chatId: string; label?: string }> = [];
  let more = true;
  while (more) {
    const r = await group(
      {
        tokenAddress: () => text({ message: 'Community token address (mint)', validate: (v) => (v.length > 20 ? undefined : 'invalid') }),
        chatId: () => text({ message: 'Telegram chat ID (negative for groups, e.g. -100…)', validate: (v) => (v.length > 0 ? undefined : 'required') }),
        label: () => text({ message: 'Label (optional)', placeholder: '$TOKEN' }),
      },
      { onCancel: bail },
    );
    routes.push({
      tokenAddress: r.tokenAddress as string,
      chatId: r.chatId as string,
      label: (r.label as string) || undefined,
    });
    const c = await confirm({ message: 'Add another route?', initialValue: false });
    if (isCancel(c)) bail();
    more = c as boolean;
  }

  const portRaw = await text({ message: 'Dashboard port', initialValue: '4317' });
  if (isCancel(portRaw)) bail();

  const cfg: Config = ConfigSchema.parse({
    cc: {
      baseUrl: 'https://api.coin-communities.xyz',
      apiKey: cc.apiKey,
      serverKey: cc.serverKey,
      serverSecret: cc.serverSecret,
    },
    telegram: {
      botToken: tg.botToken,
      formatTemplate: '💬 *{username}* in *{tokenShort}*\n{content}',
      disablePreview: true,
    },
    routes,
    dashboard: { port: Number(portRaw), enable: true },
    filters: { skipSpam: true, skipHarmful: true, minFollowers: 0 },
  });

  await saveConfig(cfg);
  outro('saved bridge.config.json — run `bun start` to begin bridging.');
}
