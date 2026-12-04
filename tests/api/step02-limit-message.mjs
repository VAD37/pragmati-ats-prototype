// Step 2: the size limit has one source (the client's `upload_limits` setting): the session carries it, and the
// message of a refused file reads it (gate 1 fail 8: the screen said 95 MB, the real limit for a CV was 10).
import { Client, LEAD, md5id, runOf, templateJob, test } from './lib.mjs';

test('step 2 one size limit', async (check) => {
  for (const [who, unit] of /** @type {[string, string][]} */ ([['silico', md5id('unit:silico:pod_sg_platform')]])) {
    const c = await Client.as(LEAD[/** @type {'silico'} */ (who)]);
    const ss = await c.ok('GET', '/api/session');
    const lim = ss.client.upload_limits;
    const set = (await c.ok('GET', '/api/settings')).values?.upload_limits;
    check(lim && lim.file_mb === 10 && lim.request_mb === 95 && lim.zip_mb === 95, `${who}: the session carries the limits (${JSON.stringify(lim)})`);
    if (set) check(set.file_mb === lim.file_mb, `${who}: and they are the setting's numbers (${set.file_mb})`);
    const job = await templateJob(c, unit);
    const big = Buffer.concat([Buffer.from('%PDF-1.4\n'), Buffer.alloc((lim.file_mb + 1) * 1024 * 1024, 32)]);
    const { run } = await runOf(c, job.id, [{ name: 'too-big.pdf', bytes: big }], { client: who });
    const items = (await c.ok('GET', `/api/runs/${run.id}/items`)).items;
    check(items.length === 1 && items[0].fail_code === 'file_too_large', `${who}: a CV over ${lim.file_mb} MB is refused (${items[0]?.fail_code})`);
    check(items[0]?.message?.includes(`${lim.file_mb} MB`) && !/95/.test(items[0].message), `${who}: its message reads the limit: "${items[0]?.message}"`);
  }
});
