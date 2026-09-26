import { readFileSync, existsSync } from 'node:fs';
import { loadDataset } from '../src/lib/load.ts';
import { validateDataset } from '../src/lib/validate.ts';
import { renderCorrections } from '../src/lib/corrections.ts';
import { today } from '../src/lib/dates.ts';

const { dataset, issues } = loadDataset();
const findings = validateDataset(dataset, today());
const errors = [
  ...issues.map((i) => `schema  ${i.file}: ${i.message}`),
  ...findings.filter((f) => f.level === 'error').map((f) => `error   ${f.id}: ${f.message}`),
];
const warnings = findings.filter((f) => f.level === 'warning').map((f) => `warning ${f.id}: ${f.message}`);

const expected = renderCorrections(dataset);
const actual = existsSync('CORRECTIONS.md') ? readFileSync('CORRECTIONS.md', 'utf8') : '';
if (expected !== actual) errors.push('CORRECTIONS.md is out of date: run `npm run corrections` and commit the result');

const quiet = process.argv.includes('--quiet');
if (!quiet || errors.length) for (const w of warnings) console.warn(w);
for (const e of errors) console.error(e);
console.log(
  `${dataset.deals.length} deals, ${dataset.orgs.size} orgs, ${dataset.properties.size} properties — ` +
    `${errors.length} error(s), ${warnings.length} warning(s)`,
);
process.exit(errors.length ? 1 : 0);
