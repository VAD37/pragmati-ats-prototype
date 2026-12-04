// A language switch remounts the app under the provider so every word is read again. A form the person had half filled would be lost with it,
// so what stands in the fields is read before the switch and put back after it (fields found again by tag, type, id, name and order).
type Field = HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement;
export type Snap = { sig: string; value: string; checked: boolean }[];

const fieldsOf = (root: ParentNode): { sig: string; el: Field }[] => {
  const seen: Record<string, number> = {};
  const out: { sig: string; el: Field }[] = [];
  root.querySelectorAll<Field>('input, textarea, select').forEach((el) => {
    const type = el instanceof HTMLInputElement ? el.type : '';
    if (type === 'file' || type === 'password' || type === 'hidden' || type === 'submit' || type === 'button') return;
    const base = `${el.tagName}|${type}|${el.id}|${el.getAttribute('name') || ''}|${type === 'radio' ? el.getAttribute('value') : ''}`;
    seen[base] = (seen[base] || 0) + 1;
    out.push({ sig: `${base}|${seen[base]}`, el });
  });
  return out;
};

export function snapshot(root: ParentNode | null): Snap {
  if (!root) return [];
  return fieldsOf(root).map(({ sig, el }) => ({ sig, value: el.value, checked: el instanceof HTMLInputElement ? el.checked : false }));
}

const setValue = (el: Field, value: string) => {
  const proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : el instanceof HTMLSelectElement ? HTMLSelectElement.prototype : HTMLInputElement.prototype;
  Object.getOwnPropertyDescriptor(proto, 'value')?.set?.call(el, value);
  el.dispatchEvent(new Event(el instanceof HTMLSelectElement ? 'change' : 'input', { bubbles: true }));
};

/** Put the snapshot back. Data the screen loads later may not be there yet, so it tries again a few times. Returns when it is done. */
export function restore(root: ParentNode | null, snap: Snap): void {
  if (!root || !snap.length) return;
  const apply = (): boolean => {
    const now = new Map(fieldsOf(root).map((f) => [f.sig, f.el]));
    let all = true;
    for (const s of snap) {
      const el = now.get(s.sig);
      if (!el) {
        all = false;
        continue;
      }
      if (el instanceof HTMLInputElement && (el.type === 'checkbox' || el.type === 'radio')) {
        if (el.checked !== s.checked) el.click();
      } else if (s.value !== '' && el.value !== s.value) {
        setValue(el, s.value);
        if (el.value !== s.value) all = false; // a select whose options have not arrived yet
      }
    }
    return all;
  };
  [0, 150, 500, 1200].forEach((ms) => setTimeout(apply, ms));
}
