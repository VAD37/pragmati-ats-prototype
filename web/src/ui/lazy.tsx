import { lazy, Suspense, type ComponentType } from 'react';
import { Loading } from './kit';

/** A page loaded on demand: its code arrives when its route is first opened, so the main script stays small. */
export function lazyPage<K extends string>(load: () => Promise<Record<K, () => JSX.Element>>, name: K): ComponentType {
  const Page = lazy(() => load().then((m) => ({ default: m[name] }))) as unknown as ComponentType;
  return function LazyPage() {
    return (
      <Suspense
        fallback={
          <div className="page">
            <Loading rows={4} />
          </div>
        }
      >
        <Page />
      </Suspense>
    );
  };
}
