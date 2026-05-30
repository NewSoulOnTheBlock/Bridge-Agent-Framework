import { z } from 'zod';
import { readFile, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';

export const RouteSchema = z.object({
  tokenAddress: z.string().min(20),
  chatId: z.string().min(1),
  label: z.string().optional(),
});

export const ConfigSchema = z.object({
  cc: z.object({
    baseUrl: z.string().url().default('https://api.coin-communities.xyz'),
    apiKey: z.string().min(10),
    serverKey: z.string().min(10),
    serverSecret: z.string().min(10),
  }),
  telegram: z.object({
    botToken: z.string().min(10),
    formatTemplate: z.string().default('💬 *{username}* in *{tokenShort}*\n{content}'),
    disablePreview: z.boolean().default(true),
  }),
  routes: z.array(RouteSchema).min(1),
  dashboard: z.object({
    port: z.number().int().positive().default(4317),
    enable: z.boolean().default(true),
  }),
  filters: z.object({
    skipSpam: z.boolean().default(true),
    skipHarmful: z.boolean().default(true),
    minFollowers: z.number().int().min(0).default(0),
  }).default({ skipSpam: true, skipHarmful: true, minFollowers: 0 }),
});

export type Config = z.infer<typeof ConfigSchema>;
export type Route = z.infer<typeof RouteSchema>;

export const CONFIG_PATH = 'bridge.config.json';

export async function loadConfig(): Promise<Config | null> {
  if (!existsSync(CONFIG_PATH)) return null;
  const raw = await readFile(CONFIG_PATH, 'utf8');
  return ConfigSchema.parse(JSON.parse(raw));
}

export async function saveConfig(cfg: Config): Promise<void> {
  await writeFile(CONFIG_PATH, JSON.stringify(cfg, null, 2), 'utf8');
}
