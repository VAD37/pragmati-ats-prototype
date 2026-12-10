// A CV above the AI input budget reaches human review. A sibling on the same upload completes its own screening.
import { Client, LEAD, freshCv, md5id, runEvents, runOf, templateJob, test } from './lib.mjs';

test('step 93 AI input size', async (check) => {
  const c = await Client.as(LEAD.silico);
  const job = await templateJob(c, md5id('unit:silico:pod_eu_fintech'));
  const minutes = 'Prepared monthly reports and reviewed account reconciliations. '.repeat(11);
  const large = freshCv({ extra: Array(105).fill(minutes) });
  const sibling = freshCv();
  const { run } = await runOf(c, job.id, [large, sibling], { client: 'silico' });
  const { items } = await c.ok('GET', `/api/jobs/${job.id}/applications`);
  const manual = items.find((/** @type {any} */ row) => row.card?.name === large.person);
  const scored = items.find((/** @type {any} */ row) => row.card?.name === sibling.person);
  check(run.status === 'done' && items.length === 2, 'the mixed upload completes both files');
  check(manual?.screened_by === 'needs_person' && manual.band === null, 'long evidence goes to human review without a band');
  check(scored?.screened_by === 'ai' && scored.band, 'the other CV gets a normal AI-assisted screening');
  const blocked = await runEvents(c, run.id, 'ai.call_blocked');
  check(blocked.length === 1 && blocked[0].details.reason === 'input_too_large', 'one size refusal is recorded');
  const calls = await c.ok('GET', `/api/ai/calls?run_id=${run.id}`);
  const reads = calls.items.filter((/** @type {any} */ row) => row.kind === 'read');
  check(reads.length === 1 && reads[0].cv?.id === scored?.card?.cv_id &&
    !calls.items.some((/** @type {any} */ row) => row.cv?.id === manual?.card?.cv_id),
    'the ordinary CV has a read receipt and the oversized CV has no call receipt');
});
