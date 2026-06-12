import React, { useState } from 'react';
import InternalSidebar from './InternalSidebar';
import { useAgencyModules } from '@/lib/agencyModules';
import { useAuth } from '@/lib/AuthContext';

export default function InternalLayout({ children, currentPageName, viewState }) {
  const [collapsed, setCollapsed] = useState(false);
  const { user, isLoadingAuth } = useAuth();
  const { enabledModules } = useAgencyModules();

  if (isLoadingAuth) {
    return (
      <div className="min-h-screen bg-[#F5F7FA] flex items-center justify-center">
        <div className="text-center">
          <div className="w-12 h-12 rounded-lg bg-gradient-to-br from-[#2DD4BF] to-[#14B8A6] mx-auto mb-4 animate-pulse" />
          <p className="text-gray-600">Loading...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F5F7FA]">
      <InternalSidebar collapsed={collapsed} setCollapsed={setCollapsed} user={user} viewState={viewState} enabledModules={enabledModules} />
      <main
        className="transition-all duration-300"
        style={{
          marginLeft: collapsed ? '72px' : '260px',
        }}
      >
        {children}
      </main>
    </div>
  );
}