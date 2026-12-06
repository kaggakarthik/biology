import React, { useState } from 'react';
import {
  BarChart3,
  Beaker,
  ClipboardCheck,
  Cog,
  DollarSign,
  FileText,
  Layers,
  LayoutDashboard,
  Leaf,
  LogOut,
  Menu,
  Scale,
  Settings,
  Sprout,
  X,
} from 'lucide-react';
import { NavPageId } from '../types/ecogrow';
import { useAuth } from '../context/AuthContext';

export interface NavItem {
  id: NavPageId;
  label: string;
  section: string;
  icon: React.ComponentType<{ className?: string }>;
}

export const NAV_ITEMS: NavItem[] = [
  { id: 'dashboard', label: 'Main Dashboard', section: 'Overview', icon: LayoutDashboard },
  { id: 'materials', label: 'Material Selection', section: 'Design & Materials', icon: Layers },
  { id: 'designs', label: 'Pot Design', section: 'Design & Materials', icon: Beaker },
  { id: 'manufacturing', label: 'Manufacturing Process', section: 'Fabrication & QA', icon: Cog },
  { id: 'testing', label: 'Experimental Testing', section: 'Fabrication & QA', icon: ClipboardCheck },
  { id: 'growth', label: 'Plant Growth', section: 'Agronomy & Analysis', icon: Sprout },
  { id: 'comparison', label: 'Material Comparison', section: 'Agronomy & Analysis', icon: Scale },
  { id: 'costs', label: 'Cost & Sustainability', section: 'Agronomy & Analysis', icon: DollarSign },
  { id: 'reports', label: 'Reports & Export', section: 'Documentation', icon: FileText },
  { id: 'settings', label: 'User Settings', section: 'System', icon: Settings },
];

interface AppShellProps {
  activePage: NavPageId;
  onNavigate: (page: NavPageId) => void;
  notification: { type: 'success' | 'error'; message: string } | null;
  onDismissNotification: () => void;
  children: React.ReactNode;
}

export function AppShell({
  activePage,
  onNavigate,
  notification,
  onDismissNotification,
  children,
}: AppShellProps) {
  const { profile, user, signOut } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);

  const activeNav = NAV_ITEMS.find((n) => n.id === activePage) || NAV_ITEMS[0];
  const sections = Array.from(new Set(NAV_ITEMS.map((item) => item.section)));

  const handleNavClick = (id: NavPageId) => {
    onNavigate(id);
    setMobileOpen(false);
  };

  const SidebarContent = (
    <div className="flex h-full flex-col bg-white border-r border-slate-200">
      <div className="flex items-center justify-between px-5 py-5 border-b border-slate-200">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-700 text-white shrink-0">
            <Leaf className="h-5 w-5" />
          </div>
          <div>
            <span className="font-display text-base font-bold tracking-tight text-slate-900 block leading-tight">
              EcoGrow
            </span>
            <span className="text-xs text-slate-500 block">
              Biodegradable Pot Lab
            </span>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="lg:hidden p-2 text-slate-500 hover:text-slate-900 rounded-md"
          aria-label="Close navigation"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
        {sections.map((section) => (
          <div key={section}>
            <div className="px-3 mb-1.5 text-xs font-medium text-slate-400">
              {section}
            </div>
            <div className="space-y-0.5">
              {NAV_ITEMS.filter((item) => item.section === section).map((item) => {
                const Icon = item.icon;
                const isActive = activePage === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleNavClick(item.id)}
                    className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors text-left whitespace-nowrap ${
                      isActive
                        ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                        : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900 border border-transparent'
                    }`}
                  >
                    <Icon
                      className={`h-4 w-4 shrink-0 ${
                        isActive ? 'text-emerald-700' : 'text-slate-400'
                      }`}
                    />
                    <span className="truncate">{item.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      <div className="p-4 border-t border-slate-200 bg-slate-50/70">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="text-sm font-semibold text-slate-900 truncate">
              {profile?.displayName || user?.displayName || 'Researcher'}
            </p>
            <p className="text-xs text-slate-500 truncate">
              {profile?.role || 'Bio-Materials Engineer'}
            </p>
          </div>
          <button
            type="button"
            onClick={signOut}
            title="Sign out"
            className="p-2 text-slate-500 hover:text-rose-600 hover:bg-white rounded-lg border border-transparent hover:border-slate-200 transition-colors shrink-0"
            aria-label="Sign out"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[#F8FAFC] text-slate-900">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen">
        {SidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative z-10 w-72 max-w-full h-full">{SidebarContent}</div>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-slate-200 px-4 sm:px-6 lg:px-8 py-3.5 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 -ml-2 text-slate-600 hover:text-slate-900 rounded-lg border border-slate-200"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex items-center gap-2 text-sm text-slate-500 min-w-0">
              <span className="hidden sm:inline font-medium text-slate-400 whitespace-nowrap">
                EcoGrow Workspace
              </span>
              <span className="hidden sm:inline text-slate-300" aria-hidden="true">
                /
              </span>
              <h1 className="font-display text-base sm:text-lg font-bold text-slate-900 truncate">
                {activeNav.label}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <span className="hidden md:inline text-xs text-slate-500 whitespace-nowrap">
              {profile?.institution || 'EcoGrow Bio-Materials Lab'}
            </span>
            <button
              type="button"
              onClick={() => handleNavClick('reports')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <BarChart3 className="h-3.5 w-3.5" />
              <span>Export Reports</span>
            </button>
          </div>
        </header>

        {notification && (
          <div className="mx-4 sm:mx-6 lg:mx-8 mt-4 no-print">
            <div
              className={`flex items-center justify-between gap-3 px-4 py-3 rounded-lg border text-sm ${
                notification.type === 'success'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                  : 'bg-rose-50 border-rose-200 text-rose-900'
              }`}
              role="status"
            >
              <span className="font-medium">{notification.message}</span>
              <button
                type="button"
                onClick={onDismissNotification}
                className="text-xs font-semibold underline shrink-0"
              >
                Dismiss
              </button>
            </div>
          </div>
        )}

        <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 max-w-[1440px] w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
