// Steps 12 to 16 through the real screens against a real server.
//   node web/scripts/wire-share.mjs <base URL> [--only 0|1|2] [--combos light-en,dark-vi,...] [--sql]
// Each client (sign-in card 0, 1, 2), each theme and language: shortlist add and remove, hide identity with the before and after,
// send for review, link and password shown once, Links page, Shortlists page, the reviewer's page with no sign-in
// (wrong password, right password, answers, locked after 5, taken back, ended with --sql on a local stack), Needs you on Home and in the bell,
// the check with the reviewer's comments, Confirm, the next stage. Screenshots: .agents/local/wire/. Exit 1 when a step fails.
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import { BASE, args, chromium, codeOf, items, log, makeApi, must, newCtx, opt, out, re, recorder, sleep, smallProblems, tally, watch } from './wire-lib.mjs';

const only = opt('--only');
const combos = (opt('--combos') || 'light-en,dark-vi,light-vi,dark-en').split(',').map((c) => c.split('-'));
const SQL = args.includes('--sql');



const browser = await chromium.launch();

/** @param {number} card @param {string} theme @param {string} lang */
async function flow(card, theme, lang) {
  const tag = `c${card}-${theme}-${lang}`;
  const ctx = await newCtx(browser, theme, lang);
  const p = await ctx.newPage();
  const errs = watch(p);
  const api = makeApi(ctx);
  const { L, shot, need, expect, small, unexpected } = recorder(p, tag);
  try {
    // sign in from the card
    await need('sign in from the card', async () => {
      await p.goto(BASE + '/sign-in', { waitUntil: 'networkidle' });
      await p.locator('.client-card .go').nth(card).click();
      await p.waitForURL((/** @type {URL} */ u) => !u.pathname.startsWith('/sign-in'), { timeout: 15000 });
    });
    const me = (await api('GET', '/api/session')).body;
    const next = me.client.next_stage_label;
    // a confirmed job with screened people
    const job = await need('pick a job with screened people', async () => {
      const jobs = items(await api('GET', '/api/jobs')).filter((j) => j.status === 'confirmed');
      for (const j of jobs) {
        const a = (await api('GET', `/api/jobs/${j.id}/applications?limit=50`)).body;
        const free = items({ body: a }).filter((x) => !x.shortlisted && x.status === 'screened').length;
        if (free >= 3 || items({ body: a }).filter((x) => x.shortlisted).length >= 3) return j;
      }
      throw new Error('no job with 3 people to shortlist');
    });
    await p.goto(`${BASE}/jobs/${job.id}`, { waitUntil: 'networkidle' });
    await p.waitForSelector('.sharebar', { timeout: 15000 });
    await p.waitForSelector('.cv-sl', { timeout: 15000 });
    await shot('1-job');
    await small('job page');
    const count = async () => Number(await p.locator('.sb-count b').innerText());
    const count0 = (await api('GET', `/api/jobs/${job.id}/applications?shortlisted=true&limit=50`)).body.items.length;
    expect(await count() === count0, `the count on the job (${count0}) equals the server's`);
    // clear the shortlist through the screen, then add three
    await need('take everyone off the shortlist', async () => {
      for (let i = 0; i < 60 && (await p.locator('.cv-sl.on').count()) > 0; i++) {
        const before = await p.locator('.cv-sl.on').count();
        await p.locator('.cv-sl.on').first().click();
        // wait for the server's answer to show on the list (one person fewer on) before the next click (a slow server)
        await p.waitForFunction((/** @type {number} */ n) => document.querySelectorAll('.cv-sl.on').length < n, before, { timeout: 20000 });
      }
      await p.waitForFunction(() => document.querySelector('.sb-count b')?.textContent === '0', null, { timeout: 20000 });
      if ((await p.locator('.cv-sl.on').count()) > 0) throw new Error('still on');
      if ((await count()) !== 0) throw new Error('count ' + (await count()));
    });
    const picked = await need('add three people', async () => {
      const names = [];
      for (let i = 0; i < 3; i++) {
        const btn = p.locator('.cv-sl:not(.on)').nth(i);
        names.push(await btn.getAttribute('aria-label'));
      }
      for (let i = 0; i < 3; i++) {
        await p.locator('.cv-sl:not(.on)').first().click();
        // one at a time: a slow server (the Pi) is still answering the last click
        await p.waitForFunction((/** @type {number} */ n) => document.querySelector('.sb-count b')?.textContent === String(n), i + 1, { timeout: 20000 });
      }
      return names;
    });
    const srv = (await api('GET', `/api/jobs/${job.id}/applications?shortlisted=true&limit=50`)).body.items;
    expect(srv.length === 3, `server holds 3 on the shortlist (${srv.length})`);
    await need('remove one, add it back', async () => {
      await p.locator('.cv-sl.on').first().click();
      await p.waitForFunction(() => document.querySelector('.sb-count b')?.textContent === '2', null, { timeout: 8000 });
      await p.locator('.cv-sl:not(.on)').first().click();
      await p.waitForFunction(() => document.querySelector('.sb-count b')?.textContent === '3', null, { timeout: 8000 });
    });
    // the preview over the list has the shortlist action (DONE 90)
    await p.locator('.cvrow-main').first().click();
    await p.waitForSelector('.ql-over', { timeout: 8000 });
    expect(await p.locator('.ql-over .ql-head .btn').count() > 0, 'the preview offers the shortlist action');
    await p.keyboard.press('Escape');
    await p.waitForSelector('.ql-over', { state: 'detached', timeout: 4000 }).catch(() => {});
    // hide identity, before and after
    await need('hide identity in one click', async () => {
      await p.locator('.sb-actions > .btn').first().click();
      await p.waitForSelector('.sb-result', { timeout: 15000 });
    });
    await shot('2-hidden');
    await need('before and after view', async () => {
      await p.locator('.sb-actions > .btn').nth(1).click();
      await p.waitForSelector('.ba', { timeout: 10000 });
      const txt = await p.locator('.ba').innerText();
      if (txt.length < 40) throw new Error('empty before and after');
      await shot('3-before-after');
      await small('before and after');
      await p.keyboard.press('Escape');
      await p.waitForSelector('.ba', { state: 'detached', timeout: 4000 });
    });
    // send for review: reviewers from the unit's route, link end from the quick choices
    const route = (await api('GET', `/api/jobs/${job.id}/recipients`)).body;
    await need('send for review: reviewers filled in from the unit route', async () => {
      await p.locator('.sb-actions > .btn').nth(2).click();
      await p.waitForSelector('.picks', { timeout: 10000 });
      const names = await p.locator('.pick-who b').allInnerTexts();
      const want = items({ body: route }).filter((s) => s.link?.state !== 'live').map((s) => s.reviewer.label);
      const open = want.length ? want : items({ body: route }).map((s) => s.reviewer.label);
      if (!names.length || !names.every((/** @type {string} */ n) => open.includes(n))) throw new Error(`dialog ${names} vs route ${open}`);
    });
    await shot('4-send');
    await small('send dialog');
    const days = must([3, 7, 14][(card + (lang === 'vi' ? 1 : 0)) % 3]);
    await need(`pick the end with the quick choice (${days} days)`, async () => {
      await p.locator('.endpick .seg button').nth([3, 7, 14].indexOf(days)).click();
      await sleep(200);
    });
    const before = new Set(items(await api('GET', `/api/links?job_id=${job.id}`)).map((l) => l.id));
    const made = await need('link and password shown once', async () => {
      await p.locator('.dialog footer .btn.primary').click();
      await p.waitForSelector('.secret', { timeout: 45000 });
      const secrets = [];
      for (const s of await p.locator('.secret').all()) {
        secrets.push({ who: await s.locator('.secret-h b').innerText(), url: await s.locator('.secret-v').nth(0).innerText(), pw: await s.locator('.secret-v.mono').innerText() });
      }
      if (!secrets.every((s) => /\/r\/#?[A-Za-z0-9]{6,}/.test(s.url) && s.pw.length >= 8)) throw new Error('bad link or password ' + JSON.stringify(secrets));
      return secrets;
    });
    await shot('5-secret');
    await small('link shown');
    const links = items(await api('GET', `/api/links?job_id=${job.id}`));
    const mine = links.filter((l) => !before.has(l.id) && l.state === 'live');
    expect(mine.length === made.length, `server lists ${mine.length} new live links for the ${made.length} shown`);
    const ends = mine.map((l) => (Date.parse(l.ends_at) - Date.parse(l.sent_at)) / 86400000);
    expect(ends.every((d) => Math.abs(d - days) < 0.05), `the link ends in ${days} days as picked (server: ${ends.map((d) => d.toFixed(2))})`);
    await p.locator('.dialog footer .btn.primary').click();
    await p.waitForSelector('.dialog', { state: 'detached', timeout: 5000 }).catch(() => {});
    const L1 = must(mine[0]);
    const first = must(made[0]);
    const code = codeOf(first.url);
    // an extra link for a second reviewer, made through the server, to lock, take back and end later
    const reviewers = items(await api('GET', '/api/reviewers'));
    const spare = reviewers.filter((r) => !mine.some((l) => l.reviewer.id === r.id));
    /** @type {{id: string, url: string, pw: string}[]} */
    const extra = [];
    for (const r of spare.slice(0, 3)) {
      const m = await api('POST', `/api/jobs/${job.id}/links`, { reviewer_id: r.id, level: L1.level, expires_in_days: 3 });
      if (m.status < 300) extra.push({ id: m.body.id, url: m.body.url, pw: m.body.password });
      else console.log('   extra link refused', m.status, JSON.stringify(m.body).slice(0, 160));
    }
    expect(extra.length >= 2, `${extra.length} extra links made for lock and take back tests`);

    // Links page
    await need('Links page lists the new link as waiting, with Take back', async () => {
      await p.goto(`${BASE}/links?job=${job.id}`, { waitUntil: 'networkidle' });
      await p.waitForSelector('table.links tbody tr', { timeout: 10000 });
      if ((await p.locator('table.links tbody tr').filter({ hasText: must(made[0]).who }).count()) < 1) throw new Error('reviewer not in table');
      if ((await p.locator('table.links tbody tr .btn').filter({ hasText: re('Take back', 'Thu hồi') }).count()) < 1) throw new Error('no take back');
    });
    await shot('6-links');
    await small('links page');
    await need('Shortlists page shows the job with who and what waits', async () => {
      await p.goto(`${BASE}/shortlists`, { waitUntil: 'networkidle' });
      await p.waitForSelector('.sl-card', { timeout: 10000 });
      const txt = await p.locator('.sl-card').filter({ hasText: job.title }).first().innerText();
      if (!txt.includes(srv[0].card.name) && !txt.includes(String(3))) throw new Error('card does not show people: ' + txt.slice(0, 120));
    });
    await shot('7-shortlists');
    await small('shortlists page');

    // the reviewer's page: no sign-in, own context, phone width
    const g = await newCtx(browser, theme, lang, { width: 390, height: 844 });
        const gp = await g.newPage();
    const gerr = watch(gp);
    const gshot = (/** @type {string} */ n) => gp.screenshot({ path: join(out, `${tag}-g-${n}.png`) }).catch(() => {});
    /** @param {string} url @param {string} pw @param {boolean} expectBad */
    const open = async (url, pw, expectBad) => {
      await gp.goto('about:blank');
      await gp.goto(url, { waitUntil: 'networkidle' });
      await gp.waitForSelector('#g-pw', { timeout: 10000 });
      await gp.fill('#g-pw', pw);
      await gp.keyboard.press('Enter');
      if (expectBad) { await gp.waitForSelector('.g-msg.bad', { timeout: 8000 }); return (await gp.locator('.g-msg.bad').first().innerText()).trim(); }
      await gp.waitForSelector('.g-person', { timeout: 10000 });
      return '';
    };
    const guestUrl = (/** @type {string} */ c) => `${BASE}/r/#${c}`;
    await need('reviewer page: wrong password is refused in plain words', async () => {
      const m = await open(guestUrl(code), 'wrong-pass-1', true);
      if (!m || /undefined|\[object|^\s*$/.test(m)) throw new Error('message "' + m + '"');
      if (lang === 'vi' && !/[à-ỹ]/i.test(m)) throw new Error('not Vietnamese: ' + m);
    });
    await gshot('1-wrong');
    await need('reviewer page: right password shows the list at its level, no sign-in', async () => {
      await open(guestUrl(code), first.pw, false);
      const n = await gp.locator('.g-person').count();
      if (n !== 3) throw new Error('people shown ' + n);
    });
    await gshot('2-list');
    expect(!(await gp.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1)), 'reviewer page at phone width: no sideways scroll');
    const gsmall = await smallProblems(gp);
    expect(gsmall.tiny.length === 0, `reviewer page: no text under 14 px ${gsmall.tiny.join('|')}`);
    /** @type {[string, string][]} */
    const answers = [['yes', `Strong fit, meet them. (${tag})`], ['hold', `Not sure yet. (${tag})`], ['no', `Not for this role. (${tag})`]];
    await need('reviewer answers yes, hold, no with a comment each', async () => {
      for (let i = 0; i < 3; i++) {
        const row = gp.locator('.g-person').nth(i);
        await row.locator(`.g-choice.${must(answers[i])[0]}`).click();
        await row.locator('textarea').fill(must(answers[i])[1]);
        await row.locator('.g-answer .btn.primary').click();
        await row.locator('.g-answered').waitFor({ timeout: 10000 });
      }
    });
    await gshot('3-answered');
    await need('a reload keeps the visit: the answers are still there, no password asked', async () => {
      await gp.reload({ waitUntil: 'networkidle' });
      await gp.waitForSelector('.g-answered', { timeout: 10000 });
      if ((await gp.locator('.g-answered').count()) !== 3) throw new Error('answered ' + (await gp.locator('.g-answered').count()));
      if ((await gp.locator('input[type=password]').count()) !== 0) throw new Error('the password was asked again');
    });
    // locked after 5
    const lockLink = must(extra[0]);
    await need('reviewer page: locked after 5 wrong passwords, even the right one', async () => {
      const c = codeOf(lockLink.url);
      let m = '';
      for (let i = 0; i < 5; i++) m = await open(guestUrl(c), `nope-${i}-xx`, true);
      await gshot('4-locked-5th');
      const again = await open(guestUrl(c), lockLink.pw, true);
      if (again === m && false) throw new Error('same words');
      if (!/lock|khóa|khoá/i.test(again)) throw new Error('right password after 5: "' + again + '"');
    });
    await gshot('5-locked');
    // taken back, from the Links page
    const backLink = must(extra[1]);
    await need('take back from the Links page, then the reviewer page says so', async () => {
      await p.goto(`${BASE}/links?job=${job.id}`, { waitUntil: 'networkidle' });
      await p.waitForSelector('table.links tbody tr', { timeout: 10000 });
      const who = (await api('GET', `/api/links/${backLink.id}`)).body.reviewer.label;
      const row = p.locator('table.links tbody tr').filter({ hasText: who }).filter({ has: p.locator('.btn', { hasText: re('Take back', 'Thu hồi') }) }).first();
      await row.locator('.btn', { hasText: re('Take back', 'Thu hồi') }).click();
      await p.waitForSelector('.dialog', { timeout: 5000 });
      await shot('8-take-back-dialog');
      await p.locator('.dialog footer .btn.primary, .dialog footer .btn.danger').last().click();
      await p.waitForSelector('.dialog', { state: 'detached', timeout: 8000 });
      const st = (await api('GET', `/api/links/${backLink.id}`)).body.state;
      if (st !== 'taken_back') throw new Error('state ' + st);
      const c = codeOf(backLink.url);
      const m = await open(guestUrl(c), backLink.pw, true);
      if (!/back|thu hồi|rút/i.test(m)) throw new Error('message "' + m + '"');
    });
    await gshot('6-taken-back');
    // ended: only with --sql on a local stack
    const endedLink = extra[2];
    if (SQL && endedLink) {
      await need('reviewer page: ended link says it ended', async () => {
        const id = endedLink.id;
        execFileSync('docker', ['compose', '-p', 'pragmati-dev', 'exec', '-T', 'db', 'sh', '-c', `psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -c "UPDATE links SET ends_at = now() - interval '1 hour' WHERE id = '${id}'"`], { stdio: 'pipe' });
        const m = await open(guestUrl(codeOf(endedLink.url)), endedLink.pw, true);
        if (!/end|hết|kết thúc/i.test(m)) throw new Error('message "' + m + '"');
      });
      await gshot('7-ended');
    }
    await g.close();
    expect(gerr.length === 0, `reviewer page: no script error ${gerr.join('|')}`);

    // Needs you, Home and bell
    await need('Home shows Needs you for the answered link', async () => {
      await p.goto(`${BASE}/`, { waitUntil: 'networkidle' });
      await p.waitForSelector('.needs', { timeout: 10000 });
      if ((await p.locator('.needs a').count()) < 1) throw new Error('no link in Needs you');
    });
    await shot('9-home');
    await small('home');
    await need('the bell counts it and lists it', async () => {
      await p.locator('.bell-btn').click();
      await p.waitForSelector('.bell-panel, .recent, [role=dialog], .bellbox', { timeout: 5000 });
      const txt = await p.locator('body').innerText();
      if (!txt.includes(must(made[0]).who)) throw new Error('the reviewer is not in the bell: ' + txt.slice(0, 200).replace(/\n/g, ' '));
    });
    await shot('10-bell');
    await p.keyboard.press('Escape');
    await p.mouse.click(5, 400);
    // the check
    await need('the check shows each reviewer comment', async () => {
      await p.goto(`${BASE}/links/${L1.id}`, { waitUntil: 'networkidle' });
      await p.waitForSelector('.answers .answer', { timeout: 10000 });
      const txt = await p.locator('.answers').innerText();
      for (const [, c] of answers) if (!txt.includes(c)) throw new Error('comment missing: ' + c);
    });
    await shot('11-check');
    await small('the check');
    const sgl = (await api('GET', `/api/links/${L1.id}`)).body;
    expect(sgl.answers?.length === 3 && sgl.answers.every((/** @type {any} */ a) => a.comment), 'GET /api/links/{id} carries 3 answers with comments');
    await need('Confirm moves the yes person to the next stage, by the client\'s label', async () => {
      await p.locator('.check .btn.primary').click();
      await p.waitForSelector('.check .notice.good', { timeout: 10000 });
      const t = await p.locator('.check .notice.good').innerText();
      if (!t.includes(next)) throw new Error(`stage "${next}" not in "${t}"`);
    });
    await shot('12-confirmed');
    const after = items(await api('GET', `/api/jobs/${job.id}/applications?limit=50`));
    const moved = must(sgl.answers.find((/** @type {any} */ a) => a.value === 'yes'));
    const row = after.find((x) => x.id === moved.application_id);
    expect(row && row.status !== 'screened', `the yes person is now "${row?.status}"`);
    const left = (await api('GET', '/api/needs-you')).body;
    expect(!JSON.stringify(left).includes(L1.id), 'Needs you no longer lists the confirmed link');
    expect(errs.length === 0, `no page error or 5xx in the recruiter's browser ${errs.slice(0, 3).join(' | ')}`);
  } catch (e) {
    await unexpected(e);
  } finally {
    await ctx.close();
  }
}

const t0 = Date.now();
for (const card of [0, 1, 2]) {
  if (only != null && Number(only) !== card) continue;
  for (const [theme = 'light', lang = 'en'] of combos) {
    console.log(`\n== client card ${card}, ${theme}, ${lang}`);
    await flow(card, theme, lang);
  }
}
await browser.close();
console.log(`\nwire-share: ${tally.ok} ok, ${tally.failed} failed, ${Math.round((Date.now() - t0) / 1000)} s against ${BASE}`);
process.exit(tally.failed ? 1 : 0);
