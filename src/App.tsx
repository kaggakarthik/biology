/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { AppShell } from './components/AppShell';
import { AuthView } from './pages/AuthView';
import { DashboardPage } from './pages/DashboardPage';
import { MaterialsPage } from './pages/MaterialsPage';
import { PotDesignPage } from './pages/PotDesignPage';
import { ManufacturingPage } from './pages/ManufacturingPage';
import { TestingPage } from './pages/TestingPage';
import { PlantGrowthPage } from './pages/PlantGrowthPage';
import { ComparisonPage } from './pages/ComparisonPage';
import { CostAnalysisPage } from './pages/CostAnalysisPage';
import { ReportsPage } from './pages/ReportsPage';
import { SettingsPage } from './pages/SettingsPage';
import { NavPageId } from './types/ecogrow';

function EcoGrowWorkspace() {
  const { user, loading } = useAuth();
  const [activePage, setActivePage] = useState<NavPageId>('dashboard');
  const [notification, setNotification] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  const notify = (type: 'success' | 'error', message: string) => {
    setNotification({ type, message });
    setTimeout(() => {
      setNotification((prev) => (prev?.message === message ? null : prev));
    }, 5000);
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F8FAFC] text-slate-600 text-sm">
        Initializing EcoGrow Engineering Workspace...
      </div>
    );
  }

  if (!user) {
    return <AuthView />;
  }

  return (
    <AppShell
      activePage={activePage}
      onNavigate={setActivePage}
      notification={notification}
      onDismissNotification={() => setNotification(null)}
    >
      {activePage === 'dashboard' && <DashboardPage onNavigate={setActivePage} />}
      {activePage === 'materials' && <MaterialsPage onNotify={notify} />}
      {activePage === 'designs' && <PotDesignPage onNotify={notify} />}
      {activePage === 'manufacturing' && <ManufacturingPage onNotify={notify} />}
      {activePage === 'testing' && <TestingPage onNotify={notify} />}
      {activePage === 'growth' && <PlantGrowthPage onNotify={notify} />}
      {activePage === 'comparison' && <ComparisonPage />}
      {activePage === 'costs' && <CostAnalysisPage onNotify={notify} />}
      {activePage === 'reports' && <ReportsPage />}
      {activePage === 'settings' && <SettingsPage onNotify={notify} />}
    </AppShell>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <EcoGrowWorkspace />
    </AuthProvider>
  );
}
