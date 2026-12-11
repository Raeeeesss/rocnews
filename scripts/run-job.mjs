#!/usr/bin/env node
// Run a scheduled job locally: `npm run jobs:run -- ingest`, `npm run jobs:run -- tick`,
// `npm run jobs:run -- ingest --slugs=bbc-world,the-hindu-kerala --force`.
import { loadEnv } from './load-env.mjs';

loadEnv();
const { JOBS, runJob, runDueJobs } = await import('../lib/jobs/registry.js');
const { closeDb } = await import('../lib/db/index.js');

const [name, ...rest] = process.argv.slice(2);
const flags = Object.fromEntries(
  rest.filter((a) => a.startsWith('--')).map((a) => {
    const [k, v] = a.slice(2).split('=');
    return [k, v ?? true];
  }),
);

if (!name || name === '--help') {
  console.log('Usage: node scripts/run-job.mjs <job|tick> [--slugs=a,b] [--force] [--limit=N]\n\nJobs:');
  for (const [k, v] of Object.entries(JOBS)) console.log(`  ${k.padEnd(20)} every ${String(v.everyMinutes).padStart(4)} min  ${v.description}`);
  process.exit(0);
}

const params = {};
if (flags.slugs) params.slugs = String(flags.slugs).split(',');
if (flags.force) params.force = true;
if (flags.limit) params.limit = Number(flags.limit);

try {
  const result = name === 'tick' ? await runDueJobs({ trigger: 'cli' }) : await runJob(name, { trigger: 'cli', params });
  console.log(JSON.stringify(result, null, 2));
  const failed = [result].flat().some((r) => r.status === 'failed');
  process.exitCode = failed ? 1 : 0;
} finally {
  await closeDb();
}
