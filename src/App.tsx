import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import { TournamentHubPage } from './pages/TournamentHubPage';
import { SetupPage } from './pages/SetupPage';
import { LiveOperationsPage } from './pages/LiveOperationsPage';
import { GraphicsPage } from './pages/GraphicsPage';
import { AnalysisPage } from './pages/AnalysisPage';
import { ProjectorPage } from './pages/ProjectorPage';

export function App() {
  return (
    <HashRouter>
      <Routes>
        <Route path="/" element={<TournamentHubPage />} />
        <Route path="/t/:id/setup" element={<SetupPage />} />
        <Route path="/t/:id/live" element={<LiveOperationsPage />} />
        <Route path="/t/:id/graphics" element={<GraphicsPage />} />
        <Route path="/t/:id/analysis" element={<AnalysisPage />} />
        <Route path="/projector/:id" element={<ProjectorPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </HashRouter>
  );
}

export default App;
