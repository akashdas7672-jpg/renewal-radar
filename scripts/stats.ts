/** npm run stats — the dataset's headline counts, from the same function the site and brief use. */
import { loadDatasetOrThrow } from '../src/lib/load.ts';
import { buildViews } from '../src/lib/derive.ts';
import { datasetCounts } from '../src/lib/counts.ts';
import { today } from '../src/lib/dates.ts';

const t = today();
const c = datasetCounts(buildViews(loadDatasetOrThrow(), t), t);
console.log(JSON.stringify(c, null, 2));
