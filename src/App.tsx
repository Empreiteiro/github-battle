import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './auth/AuthContext';
import Layout from './components/Layout';
import Home from './pages/Home';
import Create from './pages/Create';
import BattleRoom from './pages/BattleRoom';
import Embed from './pages/Embed';
import TournamentView from './pages/TournamentView';
import Leaderboard from './pages/Leaderboard';
import Badges from './pages/Badges';
import WrappedHome from './pages/WrappedHome';
import WrappedStory from './pages/WrappedStory';

function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          {/* Embed route — no layout */}
          <Route path="/embed/:id" element={<Embed />} />

          {/* Git Wrapped story — full screen, no layout */}
          <Route path="/wrapped/:username" element={<WrappedStory />} />

          {/* Main routes with layout */}
          <Route element={<Layout />}>
            <Route path="/" element={<Home />} />
            <Route path="/create" element={<Create />} />
            <Route path="/create-tournament" element={<Navigate to="/create" replace />} />
            <Route path="/battle/:id" element={<BattleRoom />} />
            <Route path="/tournament/:id" element={<TournamentView />} />
            <Route path="/leaderboard" element={<Leaderboard />} />
            <Route path="/badges" element={<Badges />} />
            <Route path="/wrapped" element={<WrappedHome />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;
