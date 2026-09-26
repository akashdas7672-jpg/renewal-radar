import { writeFileSync } from 'node:fs';
import { loadDatasetOrThrow } from '../src/lib/load.ts';
import { renderCorrections, correctionEntries } from '../src/lib/corrections.ts';

const ds = loadDatasetOrThrow();
writeFileSync('CORRECTIONS.md', renderCorrections(ds));
console.log(`CORRECTIONS.md written (${correctionEntries(ds).length} correction(s)).`);
