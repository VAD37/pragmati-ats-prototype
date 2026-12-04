// Step 7: five filter changes, then the same job again: 5 filter events, 0 new AI calls.
import { Client, LEAD, test } from './lib.mjs';
import { sleep } from './lib.mjs';

test('step 7 filters and repeat run', async (check) => {
  const si = await Client.as(LEAD.silico);
  const job = (await si.ok('GET', '/api/jobs?status=confirmed&limit=50')).items.find((j) => j.counts.cvs > 0);
  if (!job) throw new Error('no confirmed job with CVs: run scripts/seed-demo.mjs first');
  const before = (await si.ok('GET', `/api/events?job_id=${job.id}&name=list.filtered`)).total;
  const sources = (await si.ok('GET', '/api/sources')).items;
  const filters = ['band=low', 'band=good,strong', `source_id=${sources[0].id}`, 'sort=missing_first', 'decision=hold'];
  let added = 0;
  for (const f of filters) added += (await si.ok('GET', `/api/jobs/${job.id}/applications?${f}&track=filter`)).ai.calls_added;
  const after = (await si.ok('GET', `/api/events?job_id=${job.id}&name=list.filtered`)).total;
  check(after - before === 5, `5 filter events (${after - before})`);
  check(added === 0, `added AI calls on filters: ${added}`);
  let run = await si.ok('POST', `/api/jobs/${job.id}/rescreen`);
  const t = Date.now();
  while (run.status === 'running' && Date.now() - t < 120000) { await sleep(1000); run = await si.ok('GET', `/api/runs/${run.id}`); }
  check(run.kind === 'rescreen' && run.status === 'done', `the repeat run ends (${run.status})`);
  check(run.ai_calls === 0 && run.cost_usd === 0, `new AI calls on the repeat: ${run.ai_calls}, $${run.cost_usd}`);
  check(run.total === job.counts.cvs, `every CV on the job scored again (${run.total}/${job.counts.cvs})`);
  const list = await si.ok('GET', `/api/jobs/${job.id}/applications`);
  check(list.ai.calls_added === 0 && list.ai.cost_added_usd === 0, 'the list shows $0 added');
});
