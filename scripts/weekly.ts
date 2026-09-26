/**
 * npm run weekly — the one command for the weekly run:
 * collect → review (interactive) → validate → corrections → brief → build.
 * Stops at the first failing step.
 */
import { spawnSync } from 'node:child_process';

const steps: Array<[string, string[]]> = [
  ['Collect', ['tsx', 'src/collect/cli.ts', ...process.argv.slice(2)]],
  ['Review', ['tsx', 'src/review/cli.ts']],
  ['Corrections', ['tsx', 'scripts/corrections.ts']],
  ['Validate', ['tsx', 'scripts/validate.ts', '--quiet']],
  ['Brief', ['tsx', 'src/brief/cli.ts']],
  ['Build', ['tsx', 'src/site/build.ts']],
];

for (const [name, args] of steps) {
  console.log(`\n══ ${name} ══`);
  const r = spawnSync('npx', args, { stdio: 'inherit' });
  if (r.status !== 0) {
    console.error(`\n${name} failed; stopping.`);
    process.exit(r.status ?? 1);
  }
}
console.log('\nDone. Review the diff, then commit data/, CORRECTIONS.md and briefs/.');
