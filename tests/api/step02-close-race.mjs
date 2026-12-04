// Step 2: 20 uploads in flight into one run while the run is closed, ten times over (the close comes at a different
// moment each round, while the worker is already reading and screening the first files): no answer is a 500 (a deadlock
// between the upload and the close gave one on the live site), each upload is accepted (202) or told the batch is
// closed (409), and the run ends holding exactly the files that were accepted.
import { Client, LEAD, freshCv, md5id, sleep, templateJob, test } from './lib.mjs';

const ROUNDS = Number(process.env.RACE_ROUNDS || 10);

test('step 2 close while uploads are in flight', async (check) => {
  const c = await Client.as(LEAD.silico);
  const job = await templateJob(c, md5id('unit:silico:pod_sg_platform'));
  for (let round = 1; round <= ROUNDS; round++) {
    const run = await c.ok('POST', '/api/runs', { job_id: job.id, kind: 'upload' });
    const files = Array.from({ length: 20 }, () => freshCv({}));
    const sends = files.map((f, i) => (async () => { await sleep(i * 40); return c.call('PUT', `/api/runs/${run.id}/files`, undefined, { name: f.name, bytes: f.bytes }); })());
    const closing = (async () => { await sleep(100 + round * 90); return c.call('POST', `/api/runs/${run.id}/close`); })();
    const answers = await Promise.all(sends);
    const closed = await closing;
    const codes = answers.map((a) => a.status);
    const taken = codes.filter((s) => s === 202).length;
    check(codes.every((s) => s === 202 || s === 409) && closed.status === 200, `round ${round}: no 500 (uploads ${codes.filter((s) => s === 202).length} accepted, ${codes.filter((s) => s === 409).length} told closed, others ${JSON.stringify(codes.filter((s) => s !== 202 && s !== 409))}; close ${closed.status})`);
    if (closed.status !== 200) continue;
    await c.call('POST', `/api/runs/${run.id}/close`); // closing again is harmless: a close that came before the last upload ended
    let r = await c.ok('GET', `/api/runs/${run.id}`);
    for (let i = 0; i < 100 && r.status === 'running'; i++) { await sleep(1500); r = await c.ok('GET', `/api/runs/${run.id}`); }
    check(r.status === 'done' && r.total === taken, `round ${round}: the run ends with exactly the ${taken} accepted files (${r.status}, ${r.total})`);
  }
});
