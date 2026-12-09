import { useEffect, useRef, useState } from 'react';
import { HttpError } from '../api/client';
import { t } from '../i18n';
import { BandChip, Dialog, Empty, Failed, Loading, Menu, Tabs, toast } from '../ui/kit';
import { CloseButton } from '../ui/CloseButton';
import { Icon, type IconName } from '../ui/Icon';

// /system: every shared primitive on one page, for owners and for `shots.mjs /system` in each world and theme.
// Not in the navigation. The sample words are the product's own (sys.* keys), no lorem ipsum.

const ICONS: IconName[] = ['plus', 'check', 'x', 'close', 'chevron-left', 'chevron-right', 'chevron-up', 'chevron-down', 'page-prev', 'page-next', 'zoom-in', 'zoom-out', 'copy', 'external', 'calendar', 'clock', 'kebab', 'more-h', 'filter', 'edit', 'trash', 'undo', 'upload', 'import', 'send', 'mail', 'phone', 'star', 'star-filled', 'search', 'alert', 'info', 'inbox', 'chart', 'grid', 'activity', 'link', 'lock', 'eye', 'user'];

export function SystemPage() {
  const [tab, setTab] = useState<'summary' | 'cv' | 'notes'>('summary');
  const [dialog, setDialog] = useState(false);
  const [drawer, setDrawer] = useState(false);
  const [menu, setMenu] = useState<{ x: number; y: number } | null>(null);
  const cells = ['met', 'met', 'met', 'partly', 'met', 'not_found', 'not_checked'];
  return (
    <div className="page system">
      <div className="head">
        <div className="grow">
          <h1>{t('sys.h1')}</h1>
        </div>
        <div className="head-actions">
          <button className="btn ghost">
            <Icon name="filter" />
            {t('sys.filter')}
          </button>
          <button className="btn">
            <Icon name="upload" />
            {t('sys.upload')}
          </button>
          <button className="btn primary">
            <Icon name="send" />
            {t('sys.send', { n: 3 })}
          </button>
        </div>
      </div>

      <section className="sys-block">
        <h2>{t('sys.buttons')}</h2>
        <div className="row wrap">
          <button className="btn primary">
            <Icon name="plus" />
            {t('sys.newJob')}
          </button>
          <button className="btn">{t('sys.save')}</button>
          <button className="btn ghost">{t('sys.cancel')}</button>
          <button className="btn small">
            <Icon name="copy" />
            {t('sys.copy')}
          </button>
          <button className="btn icon" aria-label={t('sys.more')} title={t('sys.more')} onClick={(e) => setMenu({ x: e.clientX, y: e.clientY })}>
            <Icon name="kebab" />
          </button>
          <button className="btn danger">
            <Icon name="trash" />
            {t('sys.remove')}
          </button>
          <button className="btn" disabled>
            {t('sys.save')}
          </button>
          <button className="linkbtn">{t('sys.link')}</button>
        </div>
        <div className="row wrap">
          <div className="seg" role="group" aria-label={t('sys.fit')}>
            <button aria-pressed="true">{t('sys.all')}</button>
            <button aria-pressed="false">{t('band.strong')}</button>
            <button aria-pressed="false">{t('band.good')}</button>
          </div>
          <span className="chip">{t('sys.chip')}</span>
          <BandChip band="strong" />
          <BandChip band="good" />
          <BandChip band="partial" />
          <BandChip band="low" />
          <span className="strip" role="img" aria-label="5 / 7">
            <span className="strip-cells" aria-hidden="true">
              {cells.map((c, i) => (
                <i key={i} className={c} />
              ))}
            </span>
            <span className="strip-n fig">
              5<small>/7</small>
            </span>
          </span>
        </div>
        <div className="row wrap">
          <label className="field sys-field">
            <span>{t('sys.title')}</span>
            <input className="input" defaultValue={t('sys.jobTitle')} />
          </label>
          <label className="field sys-field">
            <span>{t('sys.pod')}</span>
            <select className="input">
              <option>SG Logistics Platform</option>
            </select>
          </label>
        </div>
        <p className="notice">{t('sys.notice')}</p>
        <p className="notice warn">{t('sys.warn')}</p>
        <p className="notice bad">{t('sys.bad')}</p>
      </section>

      <section className="sys-block">
        <h2>{t('sys.tabs')}</h2>
        <Tabs
          label={t('sys.tabs')}
          value={tab}
          onChange={setTab}
          items={[
            { id: 'summary', label: t('sys.summary') },
            { id: 'cv', label: t('sys.cv') },
            { id: 'notes', label: t('sys.notes'), n: 2 },
          ]}
        />
      </section>

      <section className="panel sys-list" aria-labelledby="sys-list-h">
        <div className="panel-head">
          <h2 id="sys-list-h">
            {t('sys.list')} <span className="num muted">3</span>
          </h2>
          <a className="panel-link" href="#sys-list-h">
            {t('sys.all')}
            <Icon name="chevron-right" />
          </a>
        </div>
        <ul className="rows">
          {['Đặng Khánh Lâm', 'Nguyễn Diệu Hương', 'Trường Hợp Ữ'].map((n, i) => (
            <li key={n}>
              <button className="row-main" type="button">
                <b>{n}</b>
                <span className="hint">{t('sys.rowSub', { n: 8 - i })}</span>
              </button>
              <span className="row-end">
                <BandChip band={i ? 'partial' : 'strong'} />
                <button className="btn small">
                  <Icon name="star" />
                  {t('sys.shortlist')}
                </button>
              </span>
            </li>
          ))}
        </ul>
      </section>

      <section className="sys-block">
        <h2>{t('sys.table')}</h2>
        <div className="tablewrap">
          <table className="t stack">
            <thead>
              <tr>
                <th>{t('sys.title')}</th>
                <th>{t('sys.pod')}</th>
                <th className="r">CVs</th>
                <th className="r">{t('sys.shortlist')}</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>DevOps Engineer, Platform Team</td>
                <td>SG Logistics Platform</td>
                <td className="r">49</td>
                <td className="r">3</td>
              </tr>
              <tr>
                <td>Senior Frontend Engineer (React)</td>
                <td>EU Fintech</td>
                <td className="r">120</td>
                <td className="r">11</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <section className="sys-block">
        <h2>{t('sys.states')}</h2>
        <div className="sys-states">
          <Loading rows={3} />
          <Empty title={t('sys.emptyH')} action={<button className="btn">{t('sys.upload')}</button>}>
            {t('sys.emptyP')}
          </Empty>
          <Failed error={new HttpError(500, 'x', t('sys.failP'))} retry={() => toast(t('sys.toast'))} />
        </div>
      </section>

      <section className="sys-block">
        <h2>{t('sys.layers')}</h2>
        <div className="row wrap">
          <button className="btn" onClick={() => setDialog(true)}>
            {t('sys.dialog')}
          </button>
          <button className="btn" onClick={() => setDrawer(true)}>
            {t('sys.drawer')}
          </button>
          <button className="btn" onClick={() => toast(t('sys.toast'))}>
            {t('sys.toastBtn')}
          </button>
        </div>
      </section>

      <section className="sys-block">
        <h2>{t('sys.icons')}</h2>
        <ul className="sys-icons">
          {ICONS.map((n) => (
            <li key={n}>
              <Icon name={n} size={20} />
              <span className="hint">{n}</span>
            </li>
          ))}
        </ul>
      </section>

      {dialog && (
        <Dialog
          title={t('sys.dialogH')}
          onClose={() => setDialog(false)}
          footer={
            <>
              <button className="btn ghost" onClick={() => setDialog(false)}>
                {t('sys.cancel')}
              </button>
              <button className="btn primary" onClick={() => setDialog(false)}>
                <Icon name="send" />
                {t('sys.send', { n: 3 })}
              </button>
            </>
          }
        >
          <p>{t('sys.dialogP')}</p>
        </Dialog>
      )}
      {drawer && <SysDrawer onClose={() => setDrawer(false)} />}
      {menu && <Menu x={menu.x} y={menu.y} label={t('sys.more')} onClose={() => setMenu(null)} items={[{ label: t('sys.copy') }, { label: t('sys.save') }, 'sep', { label: t('sys.remove'), danger: true }]} />}
    </div>
  );
}

function SysDrawer({ onClose }: { onClose: () => void }) {
  const box = useRef<HTMLElement>(null);
  useEffect(() => box.current?.focus(), []); // once, when it opens: a ref callback would take the focus back on every render
  return (
    <aside className="drawer" role="dialog" aria-label={t('sys.drawer')} tabIndex={-1} onKeyDown={(e) => e.key === 'Escape' && onClose()} ref={box}>
      <div className="drawer-head">
        <div className="grow">
          <h2>Đặng Khánh Lâm</h2>
          <p className="muted">{t('sys.rowSub', { n: 8 })}</p>
        </div>
        <button className="btn primary small">
          <Icon name="star" />
          {t('sys.shortlist')}
        </button>
        <CloseButton onClick={onClose} label={t('common.close')} />
      </div>
      <div className="drawer-body">
        <p>{t('sys.dialogP')}</p>
      </div>
    </aside>
  );
}
