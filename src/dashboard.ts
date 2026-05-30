import type { Config } from './config.ts';
import type { BridgeStore } from './store.ts';
import { readFile } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));

export function startDashboard(cfg: Config, store: BridgeStore): { stop: () => void } {
  if (!cfg.dashboard.enable) return { stop: () => {} };

  const server = Bun.serve({
    port: cfg.dashboard.port,
    async fetch(req) {
      const url = new URL(req.url);
      if (url.pathname === '/' || url.pathname === '/index.html') {
        try {
          const html = await readFile(join(__dirname, '..', 'public', 'index.html'), 'utf8');
          return new Response(html, { headers: { 'content-type': 'text/html; charset=utf-8' } });
        } catch {
          return new Response('dashboard html missing', { status: 500 });
        }
      }
      if (url.pathname === '/api/status') {
        return Response.json(store.snapshot());
      }
      return new Response('not found', { status: 404 });
    },
  });

  console.log(`[bridge] dashboard at http://localhost:${server.port}`);
  return { stop: () => server.stop(true) };
}
