import { writeFileSync, mkdirSync } from 'node:fs';
import { z } from 'zod';
import { Deal, Org, Property, FxTable } from '../src/schema.ts';

mkdirSync('schema', { recursive: true });
for (const [name, schema] of Object.entries({ deal: Deal, org: Org, property: Property, fx: FxTable })) {
  const json = z.toJSONSchema(schema, { io: 'input', unrepresentable: 'any' });
  writeFileSync(`schema/${name}.schema.json`, JSON.stringify(json, null, 2) + '\n');
}
console.log('JSON Schemas written to schema/');
