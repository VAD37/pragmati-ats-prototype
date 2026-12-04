// AI check 10: the band is worked out in code; recomputed from the stored results it is the same; no reply schema
// carries an overall score.
import fs from 'node:fs';
import { evalRun, band, say } from './lib.ts';
import type { Pair } from './lib.ts';
const r = evalRun();
if (!r) { say(false, 'no evaluation run stored'); process.exit(0); }
const diff = r.rows.filter((p: Pair) => band(p.verdicts) !== p.got).length;
const src = fs.readFileSync('app/ai/calls.py', 'utf8');
const schemas = src.slice(src.indexOf('READ_SCHEMA'), src.indexOf('def schema_for'));
const scoreField = /"(score|overall|rating|fit|band)"\s*:/.test(schemas);
say(diff === 0 && !scoreField, `recomputed bands that differ: ${diff} of ${r.rows.length}; overall score in reply schemas: ${scoreField}`);
