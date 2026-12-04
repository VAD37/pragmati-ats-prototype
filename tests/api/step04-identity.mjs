// Step 4: identity is hidden before any AI call; one event per CV with counts by kind.
// The test plants a name, an email, phones in three countries' formats, an ID number and a link in CVs it makes,
// then reads the masked text (what the AI is sent) and finds none of them. Counts are exact.
import { Client, LEAD, cvText, digits, freshCv, letters, md5id, runEvents, runOf, templateJob, test } from './lib.mjs';

/** @param {string} s */
const fold = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase();
/** @param {string} s */
const onlyDigits = (s) => s.replace(/\D/g, '');
/** @param {string} text @param {string} mark */
const count = (text, mark) => text.split(mark).length - 1;

test('step 4 identity hidden', async (check) => {
  const si = await Client.as(LEAD.silico);
  const job = await templateJob(si, md5id('unit:silico:pod_eu_fintech'));
  // Three people; each phone is written twice, in two ways. Vietnam, the UK, the US.
  const plant = [
    { family: 'Nguyễn Thị', national: `9${digits(8)}`, write: (/** @type {string} */ n) => [`+84 ${n.slice(0, 3)} ${n.slice(3, 6)} ${n.slice(6)}`, `0${n.slice(0, 3)}.${n.slice(3, 6)}.${n.slice(6)}`] },
    { family: 'Smith', national: `7${digits(9)}`, write: (/** @type {string} */ n) => [`+44 ${n.slice(0, 4)} ${n.slice(4)}`, `(0${n.slice(0, 4)}) ${n.slice(4, 7)}-${n.slice(7)}`] },
    { family: 'Trần Văn', national: `415${digits(7)}`, write: (/** @type {string} */ n) => [`+1 (${n.slice(0, 3)}) ${n.slice(3, 6)}-${n.slice(6)}`, `${n.slice(0, 3)}-${n.slice(3, 6)}-${n.slice(6)}`] },
  ].map((p) => {
    const mark = letters(10);
    const [phoneA, phoneB] = p.write(p.national);
    const email = `${mark}.work@example.com`;
    const id = `0${digits(11)}`;
    const link = `linkedin.com/in/${mark}-profile`;
    const cv = freshCv({ family: p.family, mark, email, phone: phoneA,
      extra: [`Mobile ${phoneB}, also ${email.replace('@', ' (at) ').replace(/\.com$/, ' (dot) com')}`, `ID number ${id}. Profile: ${link}`, 'Signed by NAME_HERE on 12/2024.'] });
    cv.bytes = Buffer.from(cv.text.replace('NAME_HERE', cv.person), 'utf8');
    return { ...p, cv, email, id, link, phones: [phoneA, phoneB] };
  });
  // A fourth CV whose name no rule finds: it must stop before any AI call.
  const noName = freshCv({ mark: letters(10) });
  noName.bytes = Buffer.from(noName.text.split('\n').slice(1).join('\n').replace(/^/, '张伟\n'), 'utf8');

  const { run } = await runOf(si, job.id, [...plant.map((p) => p.cv), noName], { client: 'silico', source: 'referral' });
  check(run.status === 'done', `the run ends (${run.status})`);
  const items = (await si.ok('GET', `/api/runs/${run.id}/items`)).items;
  const ok = items.filter((/** @type {any} */ x) => x.outcome === 'ok');
  check(items.length === 4 && ok.length === 3, `4 items, 3 screened (${items.length}, ${ok.length})`);
  const stopped = items.find((/** @type {any} */ x) => x.no === 4);
  check(stopped?.outcome === 'failed' && stopped?.fail_code === 'no_name_found', `the CV with no name the rules find stops: no_name_found (${stopped?.outcome} ${stopped?.fail_code})`);

  const hidden = await runEvents(si, run.id, 'cv.identity_hidden');
  const scored = await runEvents(si, run.id, 'cv.scored');
  check(hidden.length === 3 && scored.length === 3, `identity-hidden events equal CVs sent to the AI: ${hidden.length} and ${scored.length} (3 expected)`);
  const calls = scored.reduce((/** @type {number} */ n, /** @type {any} */ e) => n + 1 + (e.details.judge_calls ?? 0), 0);
  check(run.ai_calls === calls, `the run's ${run.ai_calls} AI calls are those of the 3 screened CVs (${calls}); 0 for the stopped one`);

  for (const [i, p] of plant.entries()) {
    const it = items.find((/** @type {any} */ x) => x.no === i + 1);
    const raw = await cvText(si, it.cv.id, 'read');
    const m = await cvText(si, it.cv.id, 'masked');
    check(raw.text.includes(p.email) && raw.text.includes(p.phones[0]) && raw.text.includes(p.cv.given) && raw.text.includes(p.id),
      `item ${it.no}: the text as read holds the planted name, email, phone and ID`);
    const left = [];
    if (m.text.toLowerCase().includes(p.email)) left.push('email');
    if (/@|\(at\)/i.test(m.text)) left.push('an email sign');
    if (onlyDigits(m.text).includes(p.national)) left.push('phone digits');
    for (const ph of p.phones) if (m.text.includes(ph)) left.push(`phone ${ph}`);
    if (m.text.includes(p.id)) left.push('ID number');
    if (m.text.toLowerCase().includes(p.cv.mark + '-profile')) left.push('link');
    for (const w of fold(p.cv.person).split(' ')) if (new RegExp(`(^|[^a-z])${w}([^a-z]|$)`).test(fold(m.text))) left.push(`name word ${w}`);
    check(left.length === 0, `item ${it.no}: the masked text holds none of the planted details (${left.join(', ') || 'none left'})`);
    check(m.masked && m.masked.scan_ok === true && m.masked.version === 'mask.v3', `item ${it.no}: scan ok, ${m.masked?.version}`);
    const evs = hidden.filter((/** @type {any} */ e) => e.subject && e.subject.cv_id === it.cv.id);
    const d = evs[0]?.details || {};
    check(evs.length === 1, `item ${it.no}: exactly one identity-hidden event (${evs.length})`);
    const marks = { name: count(m.text, '[NAME]'), email: count(m.text, '[EMAIL]'), phone: count(m.text, '[PHONE]'), id_number: count(m.text, '[ID]'), link: count(m.text, '[LINK]') };
    check(d.name === marks.name && d.email === marks.email && d.phone === marks.phone && d.id_number === marks.id_number && d.link === marks.link,
      `item ${it.no}: the event's counts equal the marks in the masked text (name ${d.name}/${marks.name}, email ${d.email}/${marks.email}, phone ${d.phone}/${marks.phone}, ID ${d.id_number}/${marks.id_number}, link ${d.link}/${marks.link})`);
    check(marks.name >= 2 && marks.email === 2 && marks.phone === 2 && marks.id_number === 1 && marks.link === 1,
      `item ${it.no}: every planted detail was replaced: 2 emails, 2 phones, 1 ID, 1 link, the name twice or more`);
    check(d.scan_ok === true && !/@|\d{7}/.test(JSON.stringify(d)), `item ${it.no}: the event holds counts only`);
  }
  const none = hidden.filter((/** @type {any} */ e) => e.subject && e.subject.cv_id === stopped?.cv?.id);
  const m4 = stopped?.cv?.id ? await cvText(si, stopped.cv.id, 'masked') : null;
  check(none.length === 0 && (!m4 || !m4.masked || m4.masked.scan_ok === false), 'the stopped CV has no identity-hidden event and no masked text the AI may read');
});
