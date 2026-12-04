// One skill tag list per client: the data role's seed (db/seed/040_skill_tags.sql, from db/tools/make-seed.mjs)
// plus the AI owner's additions (evals/tags/extra.json). Writes evals/tags/skill-tags.json and rewrites 040.
// Run from the repo root after make-seed: node evals/tags/make-tags.mjs
import fs from 'node:fs';

const SEED = 'db/seed/040_skill_tags.sql';
const SEED_PLAIN = 'db/seed/072_third_client_skill_tags.sql';
const extra = JSON.parse(fs.readFileSync('evals/tags/extra.json', 'utf8'));
const sql = fs.readFileSync(SEED, 'utf8');

const unq = (s) => s.replace(/^'|'$/g, '').replace(/''/g, "'");
const arrOf = (s) => (s.startsWith('ARRAY[') ? [...s.matchAll(/'((?:[^']|'')*)'/g)].map((m) => unq(`'${m[1]}'`)) : []);
const lists = { carbon: new Map(), silico: new Map() };
const ROW = /^\s*\(md5\('client:(\w+)'\)::uuid, (\d+), '((?:[^']|'')*)', '(\w+)', (ARRAY\[.*?\]::text\[\]|'\{\}'::text\[\]), (ARRAY\[.*?\]::text\[\]|'\{\}'::text\[\])\)/;
let version = 1;
for (const line of sql.split('\n')) {
  const m = line.match(ROW);
  if (!m || (m[1] !== 'carbon' && m[1] !== 'silico')) continue;   // a row of another client (the plain client's) is not read
  version = Number(m[2]);
  lists[m[1]].set(unq(`'${m[3]}'`), { kind: m[4], names: arrOf(m[5]), implies: arrOf(m[6]) });
}
if (!lists.carbon.size || !lists.silico.size) throw new Error(`could not read ${SEED}`);

const apply = (code, id, x) => {
  const t = lists[code].get(id) ?? { kind: x.kind ?? 'skill', names: [], implies: [] };
  if (x.kind) t.kind = x.kind;
  if (x.set) t.names = [...x.set];
  for (const n of x.add ?? []) if (!t.names.some((k) => k.toLowerCase() === n.toLowerCase())) t.names.push(n);
  for (const i of x.implies ?? []) if (!t.implies.includes(i)) t.implies.push(i);
  lists[code].set(id, t);
};
for (const code of ['carbon', 'silico']) {
  for (const [id, x] of Object.entries(extra.both)) if (lists[code].has(id)) apply(code, id, x);
  for (const [id, x] of Object.entries(extra[code])) apply(code, id, x);
}

const out = { version, note: 'One skill tag list per client. Made by evals/tags/make-tags.mjs from db/seed/040 and evals/tags/extra.json.',
  aliases: extra.aliases, clients: {} };
for (const code of ['carbon', 'silico']) {
  out.clients[code] = [...lists[code]].sort(([a], [b]) => a.localeCompare(b)).map(([id, t]) => ({ id, ...t }));
}
fs.writeFileSync('evals/tags/skill-tags.json', JSON.stringify(out, null, 1) + '\n');

const q = (s) => `'${String(s).replace(/'/g, "''")}'`;
const arr = (a) => (a.length ? `ARRAY[${a.map(q).join(',')}]::text[]` : `'{}'::text[]`);
/** @type {any} */
const clients = out.clients;
/** @param {string} code @param {any[]} list */
const rowsOf = (code, list) => list.map((t) =>
  `  (md5('client:${code}')::uuid, ${version}, ${q(t.id)}, ${q(t.kind)}, ${arr(t.names)}, ${arr(t.implies)})`);
const insert = (rows) => `SET client_min_messages = warning;

INSERT INTO skill_tags (client_id, list_version, tag_id, kind, names, implies) VALUES
${rows.join(',\n')}
ON CONFLICT (client_id, list_version, tag_id) DO UPDATE SET kind = excluded.kind, names = excluded.names, implies = excluded.implies;
`;
const text = `-- Skill tag lists per client (version ${version}): the spike list, the tags the seeded criteria use, and the AI
-- owner's additions for the test data's tags (evals/tags/extra.json). Written by evals/tags/make-tags.mjs after
-- db/tools/make-seed.mjs. Do not edit by hand. Safe to run twice.

${insert([...rowsOf('carbon', clients.carbon), ...rowsOf('silico', clients.silico)])}`;
fs.writeFileSync(SEED, text);
// The plain client (no module) hires from the same CV pool: the second pilot's list, additions included. Its own file, loaded
// after 070 (the client row is made there).
fs.writeFileSync(SEED_PLAIN, `-- The plain third client's skill tag list (version ${version}): the second pilot's list, additions included. Written by
-- evals/tags/make-tags.mjs after db/tools/make-seed.mjs. Do not edit by hand. Safe to run twice.

${insert(rowsOf('northwind', clients.silico))}`);
console.log(`skill tags: carbon ${clients.carbon.length}, silico ${clients.silico.length}, northwind ${clients.silico.length}, version ${version}`);
