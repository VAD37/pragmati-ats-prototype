import { Link } from 'react-router-dom';
import type { Need } from '../../api/share';
import { t } from '../../i18n';
import { ago } from '../../ui/kit';
import { stagger } from '../../ui/motion';
import { Icon } from '../../ui/Icon';

/** One line for one thing that waits for the recruiter. */
export function NeedLine({ n, i = 0 }: { n: Need; i?: number }) {
  const job = n.job?.title || '';
  // the reviewer's name only: the label also carries role and company, which the line does not need
  const who = (n.reviewer || '').split(',')[0];
  return (
    <li style={stagger(i)} className="need">
      <Link to={n.to}>
        <span className="need-ico" aria-hidden="true">
          <Icon name={n.kind === 'answer' ? 'mail' : n.kind === 'criteria' ? 'criteria' : 'link'} />
        </span>
        <span className="grow">
          <b className="need-what">
            {n.kind === 'answer'
              ? t('ny.answer', { who, job, yes: n.yes, hold: n.hold, no: n.no, a: n.decided, b: n.total })
              : n.kind === 'criteria'
                ? t('ny.criteria', { job })
                : t('ny.ended', { who, job })}
          </b>
          {n.at && <span className="hint">{ago(n.at)}</span>}
        </span>
        <span className="btn small">{n.kind === 'answer' ? t('ny.check') : n.kind === 'criteria' ? t('ny.criteriaGo') : t('ny.again')}</span>
      </Link>
    </li>
  );
}
