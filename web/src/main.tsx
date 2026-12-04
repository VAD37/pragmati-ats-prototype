import { createRoot } from 'react-dom/client';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import '@fontsource/inter/400.css';
import '@fontsource/inter/500.css';
import '@fontsource/inter/600.css';
import '@fontsource/be-vietnam-pro/500.css';
import '@fontsource/be-vietnam-pro/600.css';
import './styles.css';
import { SessionProvider, RequireSession } from './session';
import { Shell } from './shell';
import { SignIn } from './screens/SignIn';
import { Home } from './screens/Home';
import { Jobs } from './screens/Jobs';
import { NewJob } from './screens/NewJob';
import { JobPage } from './screens/JobPage';
import { Upload } from './screens/Upload';
import { Runs } from './screens/Runs';
import { RunPage } from './screens/RunPage';
import { Library } from './screens/Library';
import { CostPage } from './screens/Cost';
import { AiCheckPage } from './screens/AiCheck';
import { Activity } from './screens/Activity';
import { Settings } from './screens/Settings';
import { Toaster } from './ui/kit';
import { LangProvider, startLang } from './i18n';
import { startTheme } from './ui/prefs';
import { Boundary } from './ui/Boundary';

function App() {
  return (
    <Boundary whole>
    <BrowserRouter>
      <LangProvider>
      <SessionProvider>
        <Routes>
          <Route path="/sign-in" element={<SignIn />} />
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
            <Route path="activity" element={<Activity />} />
            <Route path="cost" element={<CostPage />} />
            <Route path="ai-check" element={<AiCheckPage />} />
            <Route path="settings" element={<Settings />} />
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
void startLang().then(() => createRoot(document.getElementById('root')!).render(<App />));
