import { api } from '../api/client';
import { useMe } from '../session';
import { plural, useLoad } from '../ui/kit';
import { unitLabel, unitWord } from '../ui/brand';
import { GlowGroup } from '../ui/motion';

// DONE 63 and 68: one Settings page, open to every signed-in user. Editing comes in a later slice;
// for now the page lists what will be editable here, with what is set today.

const LEVEL: Record<string, string> = { masked: 'Masked: no ID number, phone or pay', anonymous: 'Anonymous: no name or contact details', full: 'Full CV' };

export function Settings() {
  const me = useMe();
  const templates = useLoad(() => api.templates(), []);
  const sources = useLoad(() => api.sources(), []);
  const tags = useLoad(() => api.tags().catch(() => ({ items: [], total: 0 })), []);
  const kinds = [...new Set(me.units.map((u) => u.kind))];
  const unitsTitle = kinds.map((k) => cap(unitWord(k, 2))).join(' and ');

  return (
    <div className="page" style={{ maxWidth: 1000 }}>
      <div className="head">
        <div className="grow">
          <h1>Settings</h1>
          <p className="muted">What {me.client.name} sets for itself, with no call to support. Editing opens here in the next version; today the page shows what is set.</p>
        </div>
      </div>
      <GlowGroup className="setgrid stagger">
        <Card title={unitsTitle} what={`Each ${unitLabel(me.units).toLowerCase()} with its manager and the people who check its shortlists.`}>
          {me.units.slice(0, 6).map((u) => (
            <li key={u.id}>{u.name}</li>
          ))}
          {me.units.length > 6 && <li className="muted">and {me.units.length - 6} more</li>}
        </Card>
        <Card title="Users" what="Who signs in, and which units and pay bands each one sees.">
          <li className="muted">You: {me.user.name}</li>
        </Card>
        <Card title="Job templates" what="Saved jobs to start a new job from, with their criteria.">
          {(templates.data?.items || []).slice(0, 5).map((t) => (
            <li key={t.id}>{t.title}</li>
          ))}
          {templates.data && <li className="muted">{plural(templates.data.items.length, 'template')} in all</li>}
        </Card>
        <Card title="Sources" what="Where CVs come from: job boards, referrals, agencies.">
          {(sources.data?.items || []).slice(0, 5).map((s) => (
            <li key={s.id}>{s.name}</li>
          ))}
        </Card>
        <Card title="Tags" what="The shared tags everyone at this client filters by.">
          {tags.data && <li>{plural(tags.data.items.length, 'tag')}</li>}
        </Card>
        <Card title="Link settings" what="What an outside reviewer sees when a shortlist is shared.">
          {me.client.link_levels.map((l) => (
            <li key={l}>{LEVEL[l] || l}</li>
          ))}
        </Card>
      </GlowGroup>
    </div>
  );
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

function Card({ title, what, children }: { title: string; what: string; children: React.ReactNode }) {
  return (
    <section className="panel panel-pad glow setcard">
      <h2>{title}</h2>
      <p className="muted">{what}</p>
      <ul className="plain">{children}</ul>
    </section>
  );
}
