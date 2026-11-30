import React from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import Loader from '../components/common/Loader';

import AdminLayout from '../layouts/AdminLayout';
import ViewerLayout from '../layouts/ViewerLayout';

import Login from '../pages/admin/Login';
import Dashboard from '../pages/admin/Dashboard';
import Tournaments from '../pages/admin/Tournaments';
import Teams from '../pages/admin/Teams';
import Players from '../pages/admin/Players';
import Fixtures from '../pages/admin/Fixtures';
import TossPlayingXI from '../pages/admin/TossPlayingXI';
import LiveScoring from '../pages/admin/LiveScoring';
import MatchResults from '../pages/admin/MatchResults';
import AdminPointsTable from '../pages/admin/PointsTable';
import Reports from '../pages/admin/Reports';

import Home from '../pages/viewer/Home';
import LiveScore from '../pages/viewer/LiveScore';
import Scorecard from '../pages/viewer/Scorecard';
import Commentary from '../pages/viewer/Commentary';
import ViewerFixtures from '../pages/viewer/Fixtures';
import Results from '../pages/viewer/Results';
import ViewerPointsTable from '../pages/viewer/PointsTable';
import TeamsPlayers from '../pages/viewer/TeamsPlayers';
import Statistics from '../pages/viewer/Statistics';

function ProtectedAdminRoute({ children }) {
  const { isAuthenticated, loading } = useAuth();
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F5F5F0]">
        <Loader label="Checking admin session..." />
      </div>
    );
  }
  if (!isAuthenticated) {
    return <Navigate to="/admin/login" replace />;
  }
  return children;
}

export default function AppRoutes() {
  return (
    <Routes>
      {/* Public Viewer Website */}
      <Route element={<ViewerLayout />}>
        <Route path="/" element={<Home />} />
        <Route path="/live-score" element={<LiveScore />} />
        <Route path="/scorecard" element={<Scorecard />} />
        <Route path="/commentary" element={<Commentary />} />
        <Route path="/fixtures" element={<ViewerFixtures />} />
        <Route path="/results" element={<Results />} />
        <Route path="/points-table" element={<ViewerPointsTable />} />
        <Route path="/teams-players" element={<TeamsPlayers />} />
        <Route path="/statistics" element={<Statistics />} />
      </Route>

      {/* Admin Login */}
      <Route path="/admin/login" element={<Login />} />

      {/* Protected Admin Control Room */}
      <Route
        path="/admin"
        element={
          <ProtectedAdminRoute>
            <AdminLayout />
          </ProtectedAdminRoute>
        }
      >
        <Route index element={<Navigate to="/admin/dashboard" replace />} />
        <Route path="dashboard" element={<Dashboard />} />
        <Route path="tournaments" element={<Tournaments />} />
        <Route path="teams" element={<Teams />} />
        <Route path="players" element={<Players />} />
        <Route path="fixtures" element={<Fixtures />} />
        <Route path="toss-playing-xi" element={<TossPlayingXI />} />
        <Route path="live-scoring" element={<LiveScoring />} />
        <Route path="match-results" element={<MatchResults />} />
        <Route path="points-table" element={<AdminPointsTable />} />
        <Route path="reports" element={<Reports />} />
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
