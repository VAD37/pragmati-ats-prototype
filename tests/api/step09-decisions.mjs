// Step 9: move a CV up with a reason, reject one with a reason. 20 characters or more. Both values show. The event
// holds role, old and new, no free text. A decision cannot be changed.
import { Client, LEAD, test } from './lib.mjs';

test('step 9 decisions', async (check) => {
  const cb = await Client.as(LEAD.carbon);
  const job = (await cb.ok('GET', '/api/jobs?status=confirmed&limit=50')).items.find((j) => j.counts.cvs >= 2);
  if (!job) throw new Error('no confirmed job with 2 CVs: run scripts/seed-demo.mjs first');
  const rows = (await cb.ok('GET', `/api/jobs/${job.id}/applications?limit=200`)).items;
  const up = rows.find((r) => (r.person_band || r.band) !== 'strong') || rows[0];
  const short = await cb.call('POST', `/api/applications/${up.id}/decisions`, { field: 'band', value: 'good', reason: 'too short' });
  check(short.status === 422 && short.body.error.code === 'reason_too_short', 'a reason under 20 characters is refused');
  const reason = 'Strong payments background, worth a second look';
  const moved = await cb.ok('POST', `/api/applications/${up.id}/decisions`, { action: 'move_up', reason });
  check(moved.band === up.band && moved.person_band && moved.person_band !== (up.person_band || up.band), `AI band ${moved.band} and person band ${moved.person_band} both show`);
  const other = rows.find((r) => r.id !== up.id);
  const rej = await cb.ok('POST', `/api/applications/${other.id}/decisions`, { field: 'decision', value: 'reject', reason: 'Missing the must-have certificate for this role' });
  check(rej.decision === 'reject', 'reject with a reason');
  const evs = (await cb.ok('GET', `/api/events?job_id=${job.id}&name=application.decided&limit=10`)).items;
  const last = evs[0];
  check(last && last.actor_role && 'old' in last.details && last.details.new === 'reject', `event with role ${last?.actor_role}, old and new`);
  check(evs.every((e) => !JSON.stringify(e.details).includes(reason.slice(0, 12)) && !('reason' in e.details)), 'no free text in the events');
  const put = await cb.call('PUT', `/api/applications/${up.id}/decisions`, { field: 'band', value: 'low', reason });
  check(put.status === 405 || put.status === 404, `a decision cannot be changed (PUT ${put.status})`);
});
