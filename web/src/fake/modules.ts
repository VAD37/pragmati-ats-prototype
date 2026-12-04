// Fake mode only: the clients' modules (DONE 83), the light-screen setting (DONE 85), the HCM question on a new job (DONE 86)
// and the third client, a plain one with no module (DONE 84). Client names appear here and nowhere else in the screens.

type Reply = { status: number; body: unknown; retryAfter?: number };
const ago = (min: number) => new Date(Date.now() - min * 60000).toISOString();

// What each client's modules are and what each last did. In the real product these come from GET /api/modules.
const COMMON = (n: number) => [
  { code: 'linkedin', name: 'LinkedIn import', description: 'Pulls the new CVs that wait on LinkedIn into a run, on one click.', enabled: true, last: { at: ago(95), text: `Imported ${n} CVs from LinkedIn` } },
  { code: 'mock_import', name: 'Sample CV import', description: 'Adds a batch of ready-made sample CVs to a job, safe to click many times.', enabled: true, last: { at: ago(210), text: 'Imported 25 sample CVs, 3 skipped, already seen' } },
  { code: 'mock_notify', name: 'Email and notifications', description: 'Shows each message on screen and writes a line in the log. Nothing is really sent.', enabled: true, last: { at: ago(12), text: 'Showed the link email for a shortlist' } },
];
const MODULES: Record<string, any[]> = {
  'carbon-bank': [
    { code: 'hcm', name: 'HCM positions', description: 'Checks that the position of a new job exists in HCM and has a budget; asks before going on if not.', enabled: true, last: { at: ago(38), text: 'Asked about a position with no budget; the recruiter went on' } },
    { code: 'light_screen', name: 'Light screens', description: 'Draws the screens with no animation and tighter spacing, for machines with little memory.', enabled: true, last: { at: ago(600), text: 'Applied to every sign-in' } },
    { code: 'carbon_numbers', name: 'Numbers lines', description: "Adds this client's own figures to the numbers page.", enabled: true, last: null },
    ...COMMON(14),
  ],
  silico: [
    { code: 'silico_pod_wall', name: 'Client pod wall', description: 'Keeps each client pod\'s people and jobs apart from the others.', enabled: true, last: { at: ago(20), text: 'Hid 4 CVs from another pod\'s list' } },
    { code: 'silico_client_review', name: 'Anonymous client review', description: 'Sends a shortlist to the client with names and contact details hidden.', enabled: true, last: { at: ago(75), text: 'Sent an anonymous shortlist of 5 people' } },
    { code: 'silico_placed_person', name: 'Placed-person restriction', description: 'Keeps a person who was accepted to the pod of the job they were accepted for.', enabled: true, last: { at: ago(75), text: 'Kept 2 accepted people to their pod' } },
    { code: 'silico_numbers', name: 'Numbers lines', description: "Adds this client's own figures to the numbers page.", enabled: true, last: null },
    ...COMMON(9),
  ],
  northwind: [],
};

const NW = 'ten_northwind';
const uid = () => crypto.randomUUID();

/** Called once when the fake server starts: the client's light-screen setting on every session, and the third client. */
export function installModules(D: any) {
  for (const u of D.users) {
    if (u.session.client.code === 'carbon-bank') u.session.client.ui = { motion: 'off', density: 'compact' };
  }
  // One budgeted position with no open budget, so the question on a new job can be tried.
  const pos = D.hr_positions.find((h: any) => h.id === 'POS-CB-9001');
  if (pos) pos.open = 0;

  // The third client: plain, no module. Made up.
  const unitRows = [
    { key: 'nw_region_north', name: 'North Region', kind: 'region', kind_label: 'region', kind_label_plural: 'regions', parent: null },
    { key: 'nw_store_harbour', name: 'Harbour Street Store', kind: 'store', kind_label: 'store', kind_label_plural: 'stores', parent: 'nw_region_north' },
    { key: 'nw_store_mill', name: 'Mill Lane Store', kind: 'store', kind_label: 'store', kind_label_plural: 'stores', parent: 'nw_region_north' },
  ];
  const ids = new Map(unitRows.map((r, i) => [r.key, `5e1f0000-0000-4000-a000-00000000000${i + 1}`])); // fixed, so a unit remembered by the browser survives a reload
  const units = unitRows.map((r) => ({ id: ids.get(r.key), name: r.name, kind: r.kind, parent_id: r.parent ? ids.get(r.parent) : null, kind_label: r.kind_label, kind_label_plural: r.kind_label_plural, key: r.key }));
  D.units[NW] = units;
  const sessionUnits = units.map(({ key: _k, ...u }) => u);
  D.users.push({
    code: 'nw-recruiter',
    name: 'Sam Okafor',
    role: 'recruiter',
    title: 'Recruiter',
    primary: true,
    client_key: NW,
    unit_keys: unitRows.map((r) => r.key),
    pay_bands: null,
    session: {
      user: { code: 'nw-recruiter', name: 'Sam Okafor', role: 'recruiter', title: 'Recruiter' },
      client: {
        code: 'northwind',
        name: 'Northwind Retail Group',
        next_stage_label: 'Next step',
        link_levels: ['masked'],
        accent: '#B4540A',
        logo: 'northwind', // no file on purpose: the mark is made from the initials
        job_ref: null,
        unit_kinds: [{ kind: 'region', word: 'region', plural: 'regions' }, { kind: 'store', word: 'store', plural: 'stores' }],
      },
      units: sessionUnits,
      pay_top: null,
      idle_minutes: 30,
    },
  });
  const sil = Object.keys(D.sources).find((k) => k !== 'ten_carbon_bank') ?? '';
  D.sources[NW] = D.sources[sil].slice(0, 3).map((s: any) => ({ ...s, id: uid() }));
  D.tags[NW] = D.tags[sil].slice(0, 12).map((x: any) => ({ id: uid(), name: x.name }));
  D.cost[NW] = { ...structuredClone(D.cost[sil]), runs: [], spent_usd: 0, held_usd: 0, outside_product_usd: 0 };
  // Two job templates, copied from another client's sample set with new ids.
  const tpls = D.templates.filter((t: any) => t._client === sil).slice(0, 2);
  for (const t of tpls) {
    const id = uid();
    D.template_criteria[id] = structuredClone(D.template_criteria[t.id]);
    D.templates.push({ ...t, id, _client: NW, _key: `${t._key}_nw` });
  }
  const mk = (title: string, status: string, unit: string, minutes: number) => ({
    id: uid(), title, unit: { id: ids.get(unit), name: units.find((u) => u.key === unit)!.name }, external_ref: null, level: 'mid', place: '', pay_band: null, made_from: 'text',
    status, criteria_state: status === 'draft' ? 'drafted' : 'drafted', nice_half: 0.5,
    confirmed: status === 'draft' ? null : { role: 'recruiter', name: 'Sam Okafor', at: ago(minutes) },
    criteria: [], counts: { cvs: 0, shortlisted: 0, by_band: { strong: 0, good: 0, partial: 0, low: 0, none: 0 }, by_source: [] }, tags: [], note_count: 0,
    description: title, _client: NW, _unit: unit, _payband: null, _created: ago(minutes + 30),
  });
  D.jobs.push(mk('Store Supervisor', 'draft', 'nw_store_harbour', 300), mk('Warehouse Assistant', 'confirmed', 'nw_store_mill', 3000));
}

/** The Vietnamese form of each module's two lines, as the server sends them under `translations.vi`. */
const VI: Record<string, { title: string; description: string }> = {
  hcm: { title: 'HCM', description: 'Kiểm tra vị trí của từng công việc trong HCM, hệ thống nhân sự. Khi vị trí thiếu hoặc không có ngân sách, hệ thống hỏi có tiếp tục không.' },
  light_screen: { title: 'Màn hình nhẹ', description: 'Tắt chuyển động và hiệu ứng sáng, xếp màn hình gọn hơn, cho máy yếu và màn hình nhỏ.' },
  linkedin: { title: 'LinkedIn', description: 'Cho biết có bao nhiêu CV mới đang chờ trên LinkedIn và nhập chúng vào một công việc chỉ với một lần bấm.' },
  mock_import: { title: 'CV mẫu', description: 'Nhập một số CV mẫu chuẩn bị sẵn chỉ với một lần bấm, khoảng một phần mười là CV lặp lại.' },
  mock_notify: { title: 'Email và thông báo', description: 'Hiện một tin nhắn trên màn hình và ghi một dòng vào nhật ký khi có việc cần một người. Không có gì thực sự được gửi đi.' },
  silico_pod_wall: { title: 'Tường ngăn nhóm khách hàng', description: 'Giữ nhóm của từng khách hàng cuối tách biệt.' },
  silico_client_review: { title: 'Duyệt ẩn danh của khách hàng', description: 'Gửi cho khách hàng cuối một shortlist đã ẩn tên và thông tin liên lạc.' },
  silico_placed_person: { title: 'Hạn chế người đã được nhận', description: 'Giữ người được khách hàng cuối nhận trong nhóm của khách hàng.' },
  carbon_numbers: { title: 'Số liệu của ngân hàng', description: 'Đặt số liệu trong tài liệu cạnh số sản phẩm này đo được.' },
  silico_numbers: { title: 'Số liệu của trung tâm', description: 'Đặt số liệu trong tài liệu cạnh số sản phẩm này đo được.' },
};
/** The stable code of what each module last did, as the server sends it in `last.code`. */
const LAST_CODE: Record<string, string> = { hcm: 'module.confirmed', linkedin: 'import.started', mock_import: 'import.started', mock_notify: 'link.opened', silico_client_review: 'link.made', silico_placed_person: 'person.restricted' };

/** Routes of the modules, answered before the rest: GET /modules, and the HCM question on POST /jobs. Null: not mine. */
export function modulesRoute(D: any, user: any, method: string, p: string, body: any): Reply | null {
  const code: string = user.session.client.code;
  if (p === '/modules' && method === 'GET') {
    // the server's shape: name is the code, title the short name, on the state
    const items = (MODULES[code] || []).map((m: any, i: number) => ({
      name: m.code,
      title: m.name,
      description: m.description,
      translations: VI[m.code] ? { vi: VI[m.code] } : {},
      on: m.enabled,
      position: i + 1,
      last: m.last ? { ...m.last, event: LAST_CODE[m.code] || 'module.ran', code: LAST_CODE[m.code] || 'module.ran', values: { files: 25, repeats: 3, people: 5, accepted: 2, held: 1, declined: 2 } } : null,
    }));
    return { status: 200, body: { items, total: items.length } };
  }
  const conf = /^\/jobs\/([^/]+)\/confirm$/.exec(p);
  const ref = p === '/jobs' ? body?.external_ref : conf ? D.jobs.find((j: any) => j.id === conf[1])?.external_ref : null;
  if ((p === '/jobs' || conf) && method === 'POST' && code === 'carbon-bank' && ref && !body?.confirmed) {
    const pos = D.hr_positions.find((h: any) => h.id === ref);
    const question = !pos
      ? `Position ${ref} is missing from HCM. Continue anyway?`
      : pos.open <= 0
        ? `Position ${pos.id}, ${pos.title}, has no budget in HCM. Continue anyway?`
        : null;
    if (question) return { status: 409, body: { error: { code: 'confirm_needed', message: question, field: 'external_ref', module: 'hcm', reason: pos ? 'position_no_budget' : 'position_missing' } } };
  }
  return null;
}
