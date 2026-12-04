import { read, exists, list } from '../lib.ts';
const files = ['.agents/docs/product/selection-sheet.md', ...[1, 2, 3].map(n => '.agents/docs/product/' + (list('.agents/docs/product').find(f => f.startsWith(`flow-${n}-`)) || `flow-${n}-missing.md`))];
const good = (f: string): boolean => { if (!exists(f)) return false; const t = read(f); return /^Agent draft\./.test(t.trim()) && t.split('\n').filter(l => l.trim()).length >= 20; };
const ok = files.filter(good).length;
console.log(`${ok === 4 ? 'PASS' : 'FAIL'} ${ok} of 4 sheets exist, start with Agent draft and are not stubs`);
