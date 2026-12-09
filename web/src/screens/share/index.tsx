import { lazy, Suspense, type ComponentProps } from 'react';
import { Loading } from '../../ui/kit';

// The sharing screens load when they are first used, so the main script stays small.
const ShareBarLazy = lazy(() => import('./ShareBar'));
const AnswersPanelLazy = lazy(() => import('./NeedsYou'));
const LinksLazy = lazy(() => import('./Links'));
const GuestLazy = lazy(() => import('../guest/Guest'));
const ShortlistsLazy = lazy(() => import('./Shortlists'));
const LinkPageLazy = lazy(() => import('./LinkPage'));

export const ShareBar = (p: ComponentProps<typeof ShareBarLazy>) => (
  <Suspense fallback={null}>
    <ShareBarLazy {...p} />
  </Suspense>
);
export const AnswersPanel = (p: ComponentProps<typeof AnswersPanelLazy>) => (
  <Suspense fallback={<Loading rows={3} />}>
    <AnswersPanelLazy {...p} />
  </Suspense>
);
export const LinksPage = () => (
  <Suspense fallback={<div className="page"><Loading rows={4} /></div>}>
    <LinksLazy />
  </Suspense>
);
export const ShortlistsPage = () => (
  <Suspense fallback={<div className="page"><Loading rows={4} /></div>}>
    <ShortlistsLazy />
  </Suspense>
);
export const LinkPage = () => (
  <Suspense fallback={<div className="page"><Loading rows={4} /></div>}>
    <LinkPageLazy />
  </Suspense>
);
export const GuestPage = () => (
  <Suspense fallback={<div className="guest-wait" role="status">&#8203;</div>}>
    <GuestLazy />
  </Suspense>
);
