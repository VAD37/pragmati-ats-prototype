import { createRoot } from 'react-dom/client';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
// Type (DESIGN.md): Archivo (variable weight and width, Vietnamese subset) for the Ink and Seal worlds;
// Bricolage Grotesque for Ochre's headings and figures; Be Vietnam Pro for Ochre's text; Inter for Seal's text.
import '@fontsource-variable/archivo/wdth.css';
import '@fontsource-variable/bricolage-grotesque/opsz.css';
import '@fontsource/be-vietnam-pro/400.css';
import '@fontsource/be-vietnam-pro/500.css';
import '@fontsource/be-vietnam-pro/600.css';
import '@fontsource/inter/400.css';
import '@fontsource/inter/500.css';
import '@fontsource/inter/600.css';
import './styles.css';
import './worlds/index.css';
import { SessionProvider, RequireSession } from './session';
import { Shell } from './shell';
import { SignIn } from './screens/SignIn';
import { Home } from './screens/Home';
import { Jobs } from './screens/Jobs';
import { NewJob } from './screens/NewJob';
import { JobPage } from './screens/JobPage';
const Upload = lazyPage(() => import('./screens/Upload'), 'Upload');
const Runs = lazyPage(() => import('./screens/Runs'), 'Runs');
const RunPage = lazyPage(() => import('./screens/RunPage'), 'RunPage');
const Library = lazyPage(() => import('./screens/Library'), 'Library');
const CostPage = lazyPage(() => import('./screens/Cost'), 'CostPage');
const AiCheckPage = lazyPage(() => import('./screens/AiCheck'), 'AiCheckPage');
const AiCallsPage = lazyPage(() => import('./screens/AiCalls'), 'AiCallsPage');
const Activity = lazyPage(() => import('./screens/Activity'), 'Activity');
const Settings = lazyPage(() => import('./screens/Settings'), 'Settings');
const SystemPage = lazyPage(() => import('./screens/System'), 'SystemPage');
const ModulesPage = lazyPage(() => import('./screens/modules/ModulesPage'), 'ModulesPage');
const OpsPage = lazyPage(() => import('./screens/admin/pages'), 'OpsPage');
const NumbersPage = lazyPage(() => import('./screens/admin/pages'), 'NumbersPage');
const ErasuresPage = lazyPage(() => import('./screens/admin/pages'), 'ErasuresPage');
import { GuestPage, LinkPage, LinksPage, ShortlistsPage } from './screens/share';
import { Toaster } from './ui/kit';
import { LangProvider, startLang } from './i18n';
import { startTheme } from './ui/prefs';
import { startUi } from './ui/lowhw';
import { Boundary } from './ui/Boundary';
import { lazyPage } from './ui/lazy';

function App() {
  return (
    <Boundary whole>
    <BrowserRouter>
      <LangProvider>
      <SessionProvider>
        <Routes>
          <Route path="/sign-in" element={<SignIn />} />
          <Route path="/r" element={<GuestPage />} />
          <Route
            element={
              <RequireSession>
                <Shell />
              </RequireSession>
            }
          >
            <Route index element={<Home />} />
            <Route path="jobs" element={<Jobs />} />
            <Route path="jobs/new" element={<NewJob />} />
            <Route path="jobs/:id" element={<JobPage />} />
            <Route path="jobs/:id/upload" element={<Upload />} />
            <Route path="cvs" element={<Library />} />
            <Route path="runs" element={<Runs />} />
            <Route path="runs/:id" element={<RunPage />} />
            <Route path="shortlists" element={<ShortlistsPage />} />
            <Route path="links" element={<LinksPage />} />
            <Route path="links/:id" element={<LinkPage />} />
            <Route path="activity" element={<Activity />} />
            <Route path="cost" element={<CostPage />} />
            <Route path="ai-check" element={<AiCheckPage />} />
            <Route path="ai-calls" element={<AiCallsPage />} />
            <Route path="modules" element={<ModulesPage />} />
            <Route path="settings" element={<Settings />} />
            <Route path="system" element={<SystemPage />} />
            <Route path="ops" element={<OpsPage />} />
            <Route path="numbers" element={<NumbersPage />} />
            <Route path="erasures" element={<ErasuresPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Routes>
        <Toaster />
      </SessionProvider>
      </LangProvider>
    </BrowserRouter>
    </Boundary>
  );
}

startTheme();
startUi();
void startLang().then(() => createRoot(document.getElementById('root')!).render(<App />));
