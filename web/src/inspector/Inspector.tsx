import { useCallback, useEffect, useRef, useState } from 'react';
import { t } from '../i18n';
import { track } from '../telemetry';
import { store } from '../ui/store';
import { Controls } from './Controls';
import { Events } from './Events';
import './inspector.css';

type Tab = 'events' | 'controls';
const tabs: Tab[] = ['events', 'controls'];
function lastTab(): Tab {
  const last = store.get('inspector.tab');
  return last === 'controls' ? last : 'events';
}
export function Inspector({role}: {role: string}) {
  return role === 'admin' ? <Drawer/> : null;
}
function Drawer() {
  const [open,setOpen] = useState(false);
  const [tab,setTab] = useState(lastTab);
  const [dialog,setDialog] = useState(false);
  const toggle = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLElement>(null);
  const visible = useRef(false);
  const show = useCallback((next: boolean) => {
    visible.current = next;
    setOpen(next);
    track('inspector.toggled', {on: next});
  }, []);
  useEffect(() => {
    function key(e: KeyboardEvent) {
      const target = e.target instanceof HTMLElement ? e.target : null;
      if (e.key !== 'i' || e.repeat || e.ctrlKey || e.metaKey || e.altKey || target?.isContentEditable ||
          /^(INPUT|TEXTAREA|SELECT)$/.test(target?.tagName || '') || document.querySelector('.scrim')) return;
      show(!visible.current);
    }
    function look() {
      setDialog(Boolean(document.querySelector('.scrim')));
    }
    look();
    const observer = new MutationObserver(look);
    observer.observe(document.body, {subtree:true, childList:true, attributes:false});
    window.addEventListener('keydown', key);
    return () => { observer.disconnect(); window.removeEventListener('keydown', key); };
  }, [show]);
  useEffect(() => {
    if (open) panel.current?.querySelector<HTMLButtonElement>('[aria-selected=true]')?.focus();
    return () => { if (open) toggle.current?.focus(); };
  }, [open]);
  function select(next: Tab) {setTab(next); store.set('inspector.tab', next);}
  return <>
    <button ref={toggle} className="insp-btn" hidden={dialog || open} aria-label={t('insp.open')} title={t('insp.open')} onClick={() => show(true)}>{t('insp.title')}</button>
    {open && <aside ref={panel} className="insp" aria-label={t('insp.title')} onKeyDown={e => {
      if(e.key === 'Escape'){ e.stopPropagation(); show(false); }
    }}>
      <header className="insp-head"><b>{t('insp.title')}</b><button onClick={() => show(false)}>{t('insp.close')}</button></header>
      <div role="tablist" className="insp-tabs" aria-label={t('insp.title')}>{tabs.map((item,i) =>
        <button key={item} id={`insp-${item}`} role="tab" aria-selected={item === tab} aria-controls="insp-panel" tabIndex={item === tab ? 0 : -1}
          onClick={() => select(item)} onKeyDown={e => {
            const next = {ArrowRight: tabs[(i+1)%tabs.length], ArrowLeft: tabs[(i+tabs.length-1)%tabs.length], Home: tabs[0], End: tabs[tabs.length-1]}[e.key];
            if(next){ e.preventDefault(); select(next); document.getElementById(`insp-${next}`)?.focus(); }
          }}>{t(`insp.tab.${item}`)}</button>)}</div>
      <div className="insp-list" id="insp-panel" role="tabpanel" aria-labelledby={`insp-${tab}`}>
        {tab === 'events' && <Events/>}
        {tab === 'controls' && <Controls onEvents={() => select('events')}/>}
      </div>
    </aside>}
  </>;
}
