import { t, type Key } from '../../i18n';

// The four steps of a new job, shown while a job is being set up, so the user always sees where they are.
const STEPS: Key[] = ['steps.make', 'steps.confirm', 'steps.upload', 'steps.see'];

export function JobSteps({ now }: { now: number }) {
  return (
    <ol className="steps" aria-label={t('steps.label')}>
      {STEPS.map((s, i) => (
        <li key={s} className={i < now ? 'done' : i === now ? 'now' : ''} aria-current={i === now ? 'step' : undefined}>
          {t(s)}
        </li>
      ))}
    </ol>
  );
}

// Jobs made in this tab are marked "New" in the jobs list until the tab closes.
const KEY = 'newJobs';
const read = (): string[] => {
  try {
    return JSON.parse(sessionStorage.getItem(KEY) || '[]');
  } catch {
    return [];
  }
};
export const markNew = (id: string) => sessionStorage.setItem(KEY, JSON.stringify([id, ...read().filter((x) => x !== id)].slice(0, 20)));
export const isNew = (id: string) => read().includes(id);
