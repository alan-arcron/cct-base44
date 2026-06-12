import React, { useState, createContext, useContext } from 'react';
import { isInternalUser as checkInternal, isAdmin as checkAdmin, isMasterAdmin as checkMasterAdmin } from '@/lib/rbac';
import Sidebar from './components/layout/Sidebar';
import InternalLayout from './components/layout/InternalLayout';
import { useAuth } from '@/lib/AuthContext';

const ViewContext = createContext();

export function useViewContext() {
  return useContext(ViewContext);
}

export default function Layout({ children, currentPageName }) {
  const [collapsed, setCollapsed] = useState(false);
  const [currentView, setCurrentView] = useState('auto');
  const { user, isLoadingAuth } = useAuth();

  const toggleView = () => {
    setCurrentView(prev => {
      if (prev === 'internal') return 'client';
      if (prev === 'client') return 'internal';
      return 'auto';
    });
  };

  if (isLoadingAuth) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="w-12 h-12 rounded-lg bg-gradient-to-br from-[#2DD4BF] to-[#14B8A6] mx-auto mb-4 animate-pulse" />
          <p className="text-gray-600">Loading...</p>
        </div>
      </div>
    );
  }

  if (currentPageName === 'Brand') {
    return <>{children}</>;
  }

  // Redirect internal users from root to InternalDashboard
  if (user && checkInternal(user)) {
    if (!currentPageName || currentPageName === 'Dashboard' || currentPageName === 'Home' || window.location.pathname === '/') {
      window.location.href = '/InternalDashboard';
      return null;
    }
  }

  // Role-based portal separation
  const internal = checkInternal(user);
  const isInternalAdmin = checkAdmin(user) || checkMasterAdmin(user);

  // Compliance role redirect
  if (user?.role === 'compliance' || user?.role === 'processing') {
    if (!currentPageName || currentPageName === 'Dashboard' || currentPageName === 'Home' || window.location.pathname === '/') {
      window.location.href = '/DashboardCompliance';
      return null;
    }
  }

  // Agency/internal users → InternalLayout
  if (internal) {
    return (
      <ViewContext.Provider value={{ currentView, setCurrentView, toggleView, isInternalAdmin }}>
        <InternalLayout currentPageName={currentPageName} viewState={{ currentView, toggleView, isInternalAdmin }}>
          {children}
        </InternalLayout>
      </ViewContext.Provider>
    );
  }

  // Client users → client Sidebar + client portal
  return (
    <ViewContext.Provider value={{ currentView, setCurrentView, toggleView, isInternalAdmin: false }}>
      <div className="min-h-screen bg-[#F5F7FA]">
        <Sidebar collapsed={collapsed} setCollapsed={setCollapsed} />
        <main
          className="transition-all duration-300"
          style={{ marginLeft: collapsed ? '72px' : '260px' }}
        >
          {currentPageName === 'Dashboard' ? children : (
            <div className="p-6 max-w-[1440px]">
              {children}
            </div>
          )}
        </main>
      </div>
    </ViewContext.Provider>
  );
}