import { loadConfig } from './config.ts';
import { setup } from './setup.ts';
import { run } from './bridge.ts';

const cmd = process.argv[2] ?? 'run';

if (cmd === 'setup') {
  await setup();
  process.exit(0);
}

if (cmd === 'run') {
  const cfg = await loadConfig();
  if (!cfg) {
    console.error('no bridge.config.json — run `bun setup` first');
    process.exit(1);
  }
  await run(cfg);
} else {
  console.error(`unknown command: ${cmd}. usage: bun src/index.ts [setup|run]`);
  process.exit(1);
}
