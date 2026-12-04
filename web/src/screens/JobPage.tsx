import { useParams } from 'react-router-dom';
import { api } from '../api/client';
import { Failed, Loading, useLoad, usePoll } from '../ui/kit';
import { CriteriaReview } from './job/CriteriaReview';
import { Screened } from './job/Screened';
import { t } from '../i18n';

export function JobPage() {
  const { id = '' } = useParams();
  const job = useLoad(() => api.job(id), [id]);
  // While the AI drafts, ask again every 3 seconds; this stops when it is drafted or failed.
  usePoll(job.data?.criteria_state === 'drafting' || job.data?.criteria_state === 'none', 3000, () => api.job(id).then(job.set, () => {}));
  if (job.error) return <div className="page"><Failed error={job.error} retry={job.reload} back={{ to: '/jobs', label: t('job.back') }} /></div>;
  if (!job.data) return <div className="page"><Loading rows={6} /></div>;
  const j = job.data;
  return j.status === 'draft' ? <CriteriaReview job={j} onChange={job.set} /> : <Screened job={j} onChange={job.set} />;
}
